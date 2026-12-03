import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service.js';
import { WorkspaceRole } from '../../generated/prisma/enums.js';
import { resolvePermissions } from './workspace-permissions.js';

export interface WorkspaceMembership {
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
  permissions: string[];
}

/**
 * Single source of truth for "does this user belong to this workspace, and as what?".
 * Always reads the database so role changes and removals apply immediately,
 * independent of any token claims.
 */
@Injectable()
export class WorkspaceAccessService {
  constructor(private readonly prisma: PrismaService) {}

  async getMembership(
    userId: string,
    workspaceId: string,
  ): Promise<WorkspaceMembership> {
    const workspace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: {
        ownerId: true,
        members: {
          where: { userId },
          select: { role: true, customPermissions: true, permissions: true },
        },
      },
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    const member = workspace.members[0];
    const memberRole = member?.role;

    if (workspace.ownerId === userId) {
      return {
        workspaceId,
        userId,
        role: WorkspaceRole.OWNER,
        permissions: resolvePermissions(WorkspaceRole.OWNER, false, []),
      };
    }

    if (!memberRole) {
      throw new ForbiddenException('You do not have access to this workspace');
    }

    return {
      workspaceId,
      userId,
      role: memberRole,
      permissions: resolvePermissions(
        memberRole,
        member?.customPermissions ?? false,
        member?.permissions ?? [],
      ),
    };
  }

  async assertRole(
    userId: string,
    workspaceId: string,
    allowed: readonly WorkspaceRole[],
  ): Promise<WorkspaceMembership> {
    const membership = await this.getMembership(userId, workspaceId);

    if (allowed.length > 0 && !allowed.includes(membership.role)) {
      throw new ForbiddenException(
        'Your workspace role does not permit this action',
      );
    }

    return membership;
  }
}
