import {
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service.js';
import {
  PROJECT_ROLE_PERMISSIONS,
  ProjectRole,
  WORKSPACE_ROLE_PERMISSIONS,
  WorkspaceRole,
} from '../authorization/permissions.constant.js';

export interface AuthorizationContext {
  workspaceId?: string;
  projectId?: string;
  taskId?: string;
}

@Injectable()
export class AuthorizationService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Retrieves user role in the target workspace.
   * If user is the workspace owner, returns 'OWNER'.
   */
  async getWorkspaceRole(
    userId: string,
    workspaceId: string,
  ): Promise<WorkspaceRole | null> {
    const workspace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: { ownerId: true },
    });

    if (!workspace) {
      return null;
    }

    if (workspace.ownerId === userId) {
      return 'OWNER';
    }

    const membership = await this.prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId,
          userId,
        },
      },
      select: { role: true },
    });

    return (membership?.role as WorkspaceRole) ?? null;
  }

  /**
   * Retrieves user role in the target project.
   * If user is Workspace OWNER or ADMIN, they inherit PROJECT_ADMIN rights.
   */
  async getProjectRole(
    userId: string,
    projectId: string,
  ): Promise<ProjectRole | null> {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { workspaceId: true, createdById: true },
    });

    if (!project) {
      return null;
    }

    // Check project creator
    if (project.createdById === userId) {
      return 'PROJECT_ADMIN';
    }

    // Check project membership
    const projectMember = await this.prisma.projectMember.findUnique({
      where: {
        projectId_userId: {
          projectId,
          userId,
        },
      },
      select: { role: true },
    });

    if (projectMember) {
      return projectMember.role as ProjectRole;
    }

    // Workspace OWNER or ADMIN inherit full project administration
    const workspaceRole = await this.getWorkspaceRole(
      userId,
      project.workspaceId,
    );
    if (workspaceRole === 'OWNER' || workspaceRole === 'ADMIN') {
      return 'PROJECT_ADMIN';
    }

    return null;
  }

  /**
   * Resolves effective permissions for a user within a context.
   */
  async getEffectivePermissions(
    userId: string,
    context: AuthorizationContext,
  ): Promise<Set<string>> {
    const permissions = new Set<string>();

    let workspaceId = context.workspaceId;
    let projectId = context.projectId;

    // Validate and resolve workspace and project from taskId
    if (context.taskId) {
      const task = await this.prisma.task.findUnique({
        where: { id: context.taskId },
        select: {
          projectId: true,
          project: { select: { workspaceId: true } },
        },
      });

      if (!task) {
        return permissions;
      }

      // Prevent cross-resource tampering: taskId must match supplied projectId & workspaceId
      if (projectId && projectId !== task.projectId) {
        return permissions;
      }
      if (workspaceId && workspaceId !== task.project.workspaceId) {
        return permissions;
      }

      projectId = task.projectId;
      workspaceId = task.project.workspaceId;
    }

    // Validate and resolve workspace from projectId
    if (projectId) {
      const project = await this.prisma.project.findUnique({
        where: { id: projectId },
        select: { workspaceId: true },
      });

      if (!project) {
        return permissions;
      }

      // Prevent cross-resource tampering: projectId must belong to supplied workspaceId
      if (workspaceId && workspaceId !== project.workspaceId) {
        return permissions;
      }

      workspaceId = project.workspaceId;
    }

    // 1. Workspace role permissions
    if (workspaceId) {
      const wsRole = await this.getWorkspaceRole(userId, workspaceId);
      if (wsRole && WORKSPACE_ROLE_PERMISSIONS[wsRole]) {
        for (const perm of WORKSPACE_ROLE_PERMISSIONS[wsRole]) {
          permissions.add(perm);
        }
      }
    }

    // 2. Project role permissions
    if (projectId) {
      const projRole = await this.getProjectRole(userId, projectId);
      if (projRole && PROJECT_ROLE_PERMISSIONS[projRole]) {
        for (const perm of PROJECT_ROLE_PERMISSIONS[projRole]) {
          permissions.add(perm);
        }
      }
    }

    return permissions;
  }

  /**
   * Verifies if a user holds a specific permission in the target context.
   */
  async hasPermission(
    userId: string,
    permission: string,
    context: AuthorizationContext,
  ): Promise<boolean> {
    const effective = await this.getEffectivePermissions(userId, context);
    return effective.has(permission);
  }

  /**
   * Verifies if user has one of the allowed roles in workspace or project.
   */
  async hasRole(
    userId: string,
    allowedRoles: string[],
    context: AuthorizationContext,
  ): Promise<boolean> {
    let workspaceId = context.workspaceId;
    let projectId = context.projectId;

    if (context.taskId) {
      const task = await this.prisma.task.findUnique({
        where: { id: context.taskId },
        select: {
          projectId: true,
          project: { select: { workspaceId: true } },
        },
      });

      if (!task) return false;
      if (projectId && projectId !== task.projectId) return false;
      if (workspaceId && workspaceId !== task.project.workspaceId) return false;

      projectId = task.projectId;
      workspaceId = task.project.workspaceId;
    }

    if (projectId) {
      const project = await this.prisma.project.findUnique({
        where: { id: projectId },
        select: { workspaceId: true },
      });

      if (!project) return false;
      if (workspaceId && workspaceId !== project.workspaceId) return false;

      workspaceId = project.workspaceId;

      const projRole = await this.getProjectRole(userId, projectId);
      if (projRole && allowedRoles.includes(projRole)) {
        return true;
      }
    }

    if (workspaceId) {
      const wsRole = await this.getWorkspaceRole(userId, workspaceId);
      if (wsRole && allowedRoles.includes(wsRole)) {
        return true;
      }
    }

    return false;
  }

  /**
   * Enforces that the user has all required permissions, or throws ForbiddenException.
   */
  async enforcePermissions(
    userId: string,
    requiredPermissions: string[],
    context: AuthorizationContext,
  ): Promise<void> {
    const effective = await this.getEffectivePermissions(userId, context);
    const missing = requiredPermissions.filter((perm) => !effective.has(perm));

    if (missing.length > 0) {
      throw new ForbiddenException(
        `Access denied. Missing required permission(s): ${missing.join(', ')}`,
      );
    }
  }
}
