import { WorkspaceRole } from '../../generated/prisma/enums.js';

const ROLE_RANK: Record<WorkspaceRole, number> = {
  [WorkspaceRole.GUEST]: 0,
  [WorkspaceRole.MEMBER]: 1,
  [WorkspaceRole.ADMIN]: 2,
  [WorkspaceRole.OWNER]: 3,
};

export function roleRank(role: WorkspaceRole): number {
  return ROLE_RANK[role];
}

/** True when `actor` strictly outranks `target`. */
export function outranks(actor: WorkspaceRole, target: WorkspaceRole): boolean {
  return roleRank(actor) > roleRank(target);
}

/** Roles that may be granted through invitations / role changes (never OWNER). */
export const ASSIGNABLE_ROLES = [
  WorkspaceRole.ADMIN,
  WorkspaceRole.MEMBER,
  WorkspaceRole.GUEST,
] as const;
