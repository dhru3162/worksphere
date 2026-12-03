import { AvatarUrlService } from '../../infrastructure/storage/avatar-url.service.js';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service.js';
import { AppLoggerService } from '../../common/services/app-logger.service.js';
import { CreateWorkspaceDto } from './dto/create-workspace.dto.js';
import { UpdateWorkspaceDto } from './dto/update-workspace.dto.js';
import { WorkspaceRole } from '../../generated/prisma/enums.js';
import { resolvePermissions } from './workspace-permissions.js';

@Injectable()
export class WorkspacesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
    private readonly avatars: AvatarUrlService,
  ) {}

  private async formatOwner(owner: {
    id: string;
    name: string;
    email: string;
    avatarUrl: string | null;
  }) {
    return {
      ...owner,
      avatarUrl: await this.avatars.resolve(owner.avatarUrl),
    };
  }

  /**
   * Create a new workspace and automatically register the creator as OWNER member.
   */
  async createWorkspace(userId: string, dto: CreateWorkspaceDto) {
    const trimmedName = dto.name.trim();
    if (!trimmedName) {
      throw new BadRequestException('Workspace name cannot be empty');
    }

    const trimmedDescription = dto.description?.trim() || null;

    return this.prisma.$transaction(async (tx) => {
      const workspace = await tx.workspace.create({
        data: {
          name: trimmedName,
          description: trimmedDescription,
          ownerId: userId,
        },
        include: {
          owner: {
            select: {
              id: true,
              name: true,
              email: true,
              avatarUrl: true,
            },
          },
        },
      });

      // Automatically register the owner as an explicit workspace member with role OWNER
      await tx.workspaceMember.create({
        data: {
          workspaceId: workspace.id,
          userId,
          role: WorkspaceRole.OWNER,
        },
      });

      this.logger.log(
        `Workspace '${workspace.name}' (${workspace.id}) created by user ${userId}`,
        WorkspacesService.name,
      );

      return {
        id: workspace.id,
        name: workspace.name,
        description: workspace.description,
        ownerId: workspace.ownerId,
        owner: await this.formatOwner(workspace.owner),
        userRole: WorkspaceRole.OWNER,
        permissions: resolvePermissions(WorkspaceRole.OWNER, false, []),
        memberCount: 1,
        projectCount: 0,
        createdAt: workspace.createdAt,
        updatedAt: workspace.updatedAt,
      };
    });
  }

  /**
   * List all workspaces the authenticated user belongs to (either as owner or as member).
   */
  async getUserWorkspaces(userId: string) {
    const workspaces = await this.prisma.workspace.findMany({
      where: {
        OR: [
          { ownerId: userId },
          {
            members: {
              some: {
                userId,
              },
            },
          },
        ],
      },
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
            avatarUrl: true,
          },
        },
        members: {
          where: { userId },
          select: {
            role: true,
            joinedAt: true,
            customPermissions: true,
            permissions: true,
          },
        },
        _count: {
          select: {
            members: true,
            projects: true,
          },
        },
      },
      orderBy: {
        updatedAt: 'desc',
      },
    });

    return Promise.all(
      workspaces.map(async (ws) => {
        const userRole =
          ws.ownerId === userId
            ? WorkspaceRole.OWNER
            : ws.members[0]?.role || WorkspaceRole.MEMBER;

        return {
          id: ws.id,
          name: ws.name,
          description: ws.description,
          ownerId: ws.ownerId,
          owner: await this.formatOwner(ws.owner),
          userRole,
          permissions: resolvePermissions(
            userRole,
            ws.members[0]?.customPermissions ?? false,
            ws.members[0]?.permissions ?? [],
          ),
          memberCount: ws._count.members,
          projectCount: ws._count.projects,
          createdAt: ws.createdAt,
          updatedAt: ws.updatedAt,
        };
      }),
    );
  }

  /**
   * Get single workspace details. Enforces workspace membership check.
   */
  async getWorkspaceById(userId: string, workspaceId: string) {
    if (!workspaceId) {
      throw new BadRequestException('Workspace ID is required');
    }

    const workspace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
            avatarUrl: true,
          },
        },
        members: {
          where: { userId },
          select: {
            role: true,
            joinedAt: true,
            customPermissions: true,
            permissions: true,
          },
        },
        _count: {
          select: {
            members: true,
            projects: true,
          },
        },
      },
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    const isOwner = workspace.ownerId === userId;
    const isMember = workspace.members.length > 0;

    if (!isOwner && !isMember) {
      throw new ForbiddenException('You do not have access to this workspace');
    }

    const userRole = isOwner ? WorkspaceRole.OWNER : workspace.members[0].role;

    return {
      id: workspace.id,
      name: workspace.name,
      description: workspace.description,
      ownerId: workspace.ownerId,
      owner: await this.formatOwner(workspace.owner),
      userRole,
      permissions: resolvePermissions(
        userRole,
        workspace.members[0]?.customPermissions ?? false,
        workspace.members[0]?.permissions ?? [],
      ),
      memberCount: workspace._count.members,
      projectCount: workspace._count.projects,
      createdAt: workspace.createdAt,
      updatedAt: workspace.updatedAt,
    };
  }

  /**
   * Update workspace details. Only OWNER and ADMIN can update workspace details.
   */
  async updateWorkspace(
    userId: string,
    workspaceId: string,
    dto: UpdateWorkspaceDto,
  ) {
    if (!workspaceId) {
      throw new BadRequestException('Workspace ID is required');
    }

    const data: {
      name?: string;
      description?: string | null;
    } = {};

    if (dto.name !== undefined) {
      const trimmed = dto.name.trim();
      if (!trimmed) {
        throw new BadRequestException('Workspace name cannot be empty');
      }
      data.name = trimmed;
    }

    if (dto.description !== undefined) {
      data.description = dto.description?.trim() || null;
    }

    if (Object.keys(data).length === 0) {
      throw new BadRequestException(
        'At least one field must be provided to update',
      );
    }

    const workspace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
      include: {
        members: {
          where: { userId },
          select: { role: true, customPermissions: true, permissions: true },
        },
        _count: {
          select: {
            members: true,
            projects: true,
          },
        },
      },
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    const isOwner = workspace.ownerId === userId;
    const memberRole = workspace.members[0]?.role;

    if (!isOwner && !memberRole) {
      throw new ForbiddenException('You do not have access to this workspace');
    }

    const effectiveRole = isOwner ? WorkspaceRole.OWNER : memberRole;

    if (
      effectiveRole !== WorkspaceRole.OWNER &&
      effectiveRole !== WorkspaceRole.ADMIN
    ) {
      throw new ForbiddenException(
        'Only workspace owners or admins can update workspace details',
      );
    }

    const updated = await this.prisma.workspace.update({
      where: { id: workspaceId },
      data,
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
            avatarUrl: true,
          },
        },
        _count: {
          select: {
            members: true,
            projects: true,
          },
        },
      },
    });

    this.logger.log(
      `Workspace '${updated.name}' (${workspaceId}) updated by user ${userId}`,
      WorkspacesService.name,
    );

    return {
      id: updated.id,
      name: updated.name,
      description: updated.description,
      ownerId: updated.ownerId,
      owner: await this.formatOwner(updated.owner),
      userRole: effectiveRole,
      permissions: resolvePermissions(
        effectiveRole,
        workspace.members[0]?.customPermissions ?? false,
        workspace.members[0]?.permissions ?? [],
      ),
      memberCount: updated._count.members,
      projectCount: updated._count.projects,
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
    };
  }

  /**
   * Delete a workspace. ONLY the workspace owner can delete the workspace.
   */
  async deleteWorkspace(userId: string, workspaceId: string) {
    if (!workspaceId) {
      throw new BadRequestException('Workspace ID is required');
    }

    const workspace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: {
        id: true,
        name: true,
        ownerId: true,
      },
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    if (workspace.ownerId !== userId) {
      throw new ForbiddenException(
        'Only the workspace owner can delete the workspace',
      );
    }

    await this.prisma.workspace.delete({
      where: { id: workspaceId },
    });

    this.logger.log(
      `Workspace '${workspace.name}' (${workspaceId}) deleted by owner ${userId}`,
      WorkspacesService.name,
    );

    return {
      message: 'Workspace deleted successfully',
    };
  }
}
