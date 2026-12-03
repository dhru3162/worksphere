import { SetMetadata } from '@nestjs/common';
import type { WorkspaceRole } from '../../../generated/prisma/enums.js';

export const WORKSPACE_ROLES_KEY = 'workspaceRoles';

/**
 * Restricts a route to members holding one of the given workspace roles.
 * Without arguments the route only requires workspace membership.
 */
export const WorkspaceRoles = (...roles: WorkspaceRole[]) =>
  SetMetadata(WORKSPACE_ROLES_KEY, roles);
