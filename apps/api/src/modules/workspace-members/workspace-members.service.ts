import { AvatarUrlService } from '../../infrastructure/storage/avatar-url.service.js';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service.js';
import { AppLoggerService } from '../../common/services/app-logger.service.js';
import { WorkspaceRole } from '../../generated/prisma/enums.js';
import { outranks } from '../workspaces/workspace-role.util.js';
import {
  findInvalidCustomPermissions,
  resolvePermissions,
} from '../workspaces/workspace-permissions.js';
import type { WorkspaceMembership } from '../workspaces/workspace-access.service.js';
import type { UpdateMemberRoleDto } from './dto/update-member-role.dto.js';

@Injectable()
export class WorkspaceMembersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
    private readonly avatars: AvatarUrlService,
  ) {}

  async listMembers(workspaceId: string) {
    const [workspace, members] = await Promise.all([
      this.prisma.workspace.findUniqueOrThrow({
        where: { id: workspaceId },
        select: { ownerId: true },
      }),
      this.prisma.workspaceMember.findMany({
        where: { workspaceId },
        include: {
          user: {
            select: { id: true, name: true, email: true, avatarUrl: true },
          },
        },
        orderBy: { joinedAt: 'asc' },
      }),
    ]);

    return Promise.all(
      members.map(async (m) => {
        const role =
          m.userId === workspace.ownerId ? WorkspaceRole.OWNER : m.role;
        return {
          userId: m.userId,
          role,
          customPermissions: m.customPermissions,
          permissions: resolvePermissions(
            role,
            m.customPermissions,
            m.permissions,
          ),
          joinedAt: m.joinedAt,
          user: {
            ...m.user,
            avatarUrl: await this.avatars.resolve(m.user.avatarUrl),
          },
        };
      }),
    );
  }

  async updateAccess(
    actor: WorkspaceMembership,
    targetUserId: string,
    dto: UpdateMemberRoleDto,
  ) {
    if (
      dto.role === undefined &&
      dto.permissions === undefined &&
      !dto.resetToRoleDefaults
    ) {
      throw new BadRequestException('Nothing to update');
    }

    const target = await this.getTarget(actor.workspaceId, targetUserId);

    if (target.userId === actor.userId) {
      throw new BadRequestException('You cannot change your own access');
    }
    if (target.role === WorkspaceRole.OWNER) {
      throw new ForbiddenException(
        'The workspace owner access cannot be changed',
      );
    }
    // Actors may only manage members strictly below them. Admins may only grant
    // roles below their own; the owner may additionally grant ADMIN.
    if (!outranks(actor.role, target.role)) {
      throw new ForbiddenException(
        'You cannot manage a member of equal or higher role',
      );
    }
    if (
      dto.role !== undefined &&
      actor.role !== WorkspaceRole.OWNER &&
      !outranks(actor.role, dto.role)
    ) {
      throw new ForbiddenException(
        'You cannot grant a role equal to or above your own',
      );
    }

    const nextRole = dto.role ?? target.role;
    const data: {
      role: WorkspaceRole;
      customPermissions?: boolean;
      permissions?: string[];
    } = { role: nextRole };

    if (dto.permissions !== undefined) {
      if (nextRole === WorkspaceRole.ADMIN) {
        throw new BadRequestException('Admins always have full access');
      }
      const permissions = [...new Set(dto.permissions)];
      const invalid = findInvalidCustomPermissions(permissions);
      if (invalid.length > 0) {
        throw new BadRequestException(
          `These permissions cannot be customised: ${invalid.join(', ')}`,
        );
      }
      const notHeld = permissions.filter((p) => !actor.permissions.includes(p));
      if (notHeld.length > 0) {
        throw new ForbiddenException(
          `You cannot grant permissions you do not have: ${notHeld.join(', ')}`,
        );
      }
      data.customPermissions = true;
      data.permissions = permissions;
    } else if (dto.resetToRoleDefaults || dto.role !== undefined) {
      // A role change (or explicit reset) returns the member to role defaults.
      data.customPermissions = false;
      data.permissions = [];
    }

    const updated = await this.prisma.workspaceMember.update({
      where: {
        workspaceId_userId: {
          workspaceId: actor.workspaceId,
          userId: targetUserId,
        },
      },
      data,
      select: {
        userId: true,
        role: true,
        customPermissions: true,
        permissions: true,
      },
    });

    this.logger.log(
      `User ${actor.userId} updated access of ${targetUserId} in workspace ${actor.workspaceId} (role ${updated.role}, custom ${updated.customPermissions})`,
      WorkspaceMembersService.name,
    );

    return {
      userId: updated.userId,
      role: updated.role,
      customPermissions: updated.customPermissions,
      permissions: resolvePermissions(
        updated.role,
        updated.customPermissions,
        updated.permissions,
      ),
    };
  }

  async removeMember(actor: WorkspaceMembership, targetUserId: string) {
    if (targetUserId === actor.userId) {
      throw new BadRequestException('Use "leave workspace" to remove yourself');
    }

    const target = await this.getTarget(actor.workspaceId, targetUserId);

    if (target.role === WorkspaceRole.OWNER) {
      throw new ForbiddenException('The workspace owner cannot be removed');
    }
    if (!outranks(actor.role, target.role)) {
      throw new ForbiddenException(
        'You cannot remove a member of equal or higher role',
      );
    }

    await this.revokeAccess(actor.workspaceId, targetUserId);

    this.logger.log(
      `User ${actor.userId} removed ${targetUserId} from workspace ${actor.workspaceId}`,
      WorkspaceMembersService.name,
    );

    return { message: 'Member removed successfully' };
  }

  async leaveWorkspace(actor: WorkspaceMembership) {
    if (actor.role === WorkspaceRole.OWNER) {
      throw new ForbiddenException(
        'The workspace owner cannot leave. Delete the workspace instead.',
      );
    }

    await this.revokeAccess(actor.workspaceId, actor.userId);

    this.logger.log(
      `User ${actor.userId} left workspace ${actor.workspaceId}`,
      WorkspaceMembersService.name,
    );

    return { message: 'You have left the workspace' };
  }

  private async getTarget(workspaceId: string, userId: string) {
    const [workspace, member] = await Promise.all([
      this.prisma.workspace.findUniqueOrThrow({
        where: { id: workspaceId },
        select: { ownerId: true },
      }),
      this.prisma.workspaceMember.findUnique({
        where: { workspaceId_userId: { workspaceId, userId } },
        select: { userId: true, role: true },
      }),
    ]);

    if (!member) {
      throw new NotFoundException('Member not found in this workspace');
    }

    return {
      userId: member.userId,
      role:
        member.userId === workspace.ownerId ? WorkspaceRole.OWNER : member.role,
    };
  }

  /**
   * Removes membership and everything that granted access through it:
   * project memberships and task assignments inside this workspace.
   */
  private async revokeAccess(workspaceId: string, userId: string) {
    await this.prisma.$transaction([
      this.prisma.taskAssignee.deleteMany({
        where: { userId, task: { project: { workspaceId } } },
      }),
      this.prisma.projectMember.deleteMany({
        where: { userId, project: { workspaceId } },
      }),
      this.prisma.workspaceMember.delete({
        where: { workspaceId_userId: { workspaceId, userId } },
      }),
    ]);
  }
}
