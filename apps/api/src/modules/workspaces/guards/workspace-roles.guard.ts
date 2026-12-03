import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import {
  WorkspaceAccessService,
  type WorkspaceMembership,
} from '../workspace-access.service.js';
import { WORKSPACE_ROLES_KEY } from '../decorators/workspace-roles.decorator.js';
import type { WorkspaceRole } from '../../../generated/prisma/enums.js';
import type { AuthenticatedUser } from '../../../common/interfaces/authenticated-user.interface.js';

export interface WorkspaceScopedRequest extends Request {
  user?: AuthenticatedUser;
  workspaceMembership?: WorkspaceMembership;
}

/**
 * Resolves the caller's membership for `:id` (the workspace) from the database
 * and enforces `@WorkspaceRoles(...)`. Runs after the global JwtAuthGuard.
 */
@Injectable()
export class WorkspaceRolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly access: WorkspaceAccessService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<WorkspaceScopedRequest>();
    const userId = request.user?.id;
    const workspaceId = request.params['id'];

    if (!userId || typeof workspaceId !== 'string') {
      throw new BadRequestException('Workspace context is required');
    }

    const allowed =
      this.reflector.getAllAndOverride<WorkspaceRole[]>(WORKSPACE_ROLES_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];

    request.workspaceMembership = await this.access.assertRole(
      userId,
      workspaceId,
      allowed,
    );

    return true;
  }
}
