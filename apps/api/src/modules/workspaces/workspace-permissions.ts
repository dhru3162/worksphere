import { WorkspaceRole } from '../../generated/prisma/enums.js';

/**
 * Workspace access catalog — the single source of truth for what each role can
 * do and which permissions may be customised per member. The web app reads it
 * from `GET /access-control/catalog` instead of keeping its own copy.
 */

export interface PermissionDefinition {
  key: string;
  label: string;
  description: string;
  /** Custom access may toggle this; role-bound permissions are fixed per role. */
  customizable: boolean;
}

export interface PermissionGroup {
  id: string;
  label: string;
  permissions: PermissionDefinition[];
}

export const PERMISSION_GROUPS: PermissionGroup[] = [
  {
    id: 'projects',
    label: 'Projects',
    permissions: [
      {
        key: 'projects.view',
        label: 'View projects',
        description: 'See projects and their progress',
        customizable: true,
      },
      {
        key: 'projects.create',
        label: 'Create projects',
        description: 'Start new projects',
        customizable: true,
      },
      {
        key: 'projects.edit',
        label: 'Edit projects',
        description: 'Rename and update project details',
        customizable: true,
      },
      {
        key: 'projects.delete',
        label: 'Delete projects',
        description: 'Permanently remove projects',
        customizable: true,
      },
    ],
  },
  {
    id: 'tasks',
    label: 'Tasks',
    permissions: [
      {
        key: 'tasks.view',
        label: 'View tasks',
        description: 'See tasks and their status',
        customizable: true,
      },
      {
        key: 'tasks.create',
        label: 'Create tasks',
        description: 'Add new tasks to projects',
        customizable: true,
      },
      {
        key: 'tasks.edit',
        label: 'Edit tasks',
        description: 'Change status, priority and details',
        customizable: true,
      },
      {
        key: 'tasks.assign',
        label: 'Assign tasks',
        description: 'Assign tasks to teammates',
        customizable: true,
      },
      {
        key: 'tasks.delete',
        label: 'Delete tasks',
        description: 'Permanently remove tasks',
        customizable: true,
      },
    ],
  },
  {
    id: 'collaboration',
    label: 'Collaboration',
    permissions: [
      {
        key: 'comments.create',
        label: 'Comment',
        description: 'Comment on tasks',
        customizable: true,
      },
    ],
  },
  {
    id: 'administration',
    label: 'Administration',
    permissions: [
      {
        key: 'members.view',
        label: 'View members',
        description: 'See who belongs to the workspace',
        customizable: false,
      },
      {
        key: 'members.invite',
        label: 'Invite people',
        description: 'Send workspace invitations',
        customizable: false,
      },
      {
        key: 'members.manage',
        label: 'Manage members',
        description: 'Change roles and remove members',
        customizable: false,
      },
      {
        key: 'workspace.settings',
        label: 'Workspace settings',
        description: 'Edit workspace name and details',
        customizable: false,
      },
    ],
  },
];

export const ALL_PERMISSIONS: string[] = PERMISSION_GROUPS.flatMap((g) =>
  g.permissions.map((p) => p.key),
);

export const CUSTOMIZABLE_PERMISSIONS: string[] = PERMISSION_GROUPS.flatMap(
  (g) => g.permissions.filter((p) => p.customizable).map((p) => p.key),
);

const ADMIN_BOUND = [
  'members.view',
  'members.invite',
  'members.manage',
  'workspace.settings',
];

export const ROLE_DEFAULT_PERMISSIONS: Record<WorkspaceRole, string[]> = {
  [WorkspaceRole.OWNER]: ALL_PERMISSIONS,
  [WorkspaceRole.ADMIN]: ALL_PERMISSIONS,
  [WorkspaceRole.MEMBER]: [
    'projects.view',
    'projects.create',
    'projects.edit',
    'tasks.view',
    'tasks.create',
    'tasks.edit',
    'tasks.assign',
    'comments.create',
    'members.view',
  ],
  [WorkspaceRole.GUEST]: [
    'projects.view',
    'tasks.view',
    'comments.create',
    'members.view',
  ],
};

export const ROLE_DESCRIPTIONS: Record<WorkspaceRole, string> = {
  [WorkspaceRole.OWNER]: 'Full control, including deleting the workspace.',
  [WorkspaceRole.ADMIN]: 'Manages people, settings and all work.',
  [WorkspaceRole.MEMBER]: 'Creates and edits projects and tasks.',
  [WorkspaceRole.GUEST]: 'Read-only access; can comment on tasks.',
};

/**
 * Effective permissions of a member. Owners/admins are always role-derived.
 * For others, a custom set replaces the customizable part of the role default
 * while role-bound (administration) permissions always come from the role.
 */
export function resolvePermissions(
  role: WorkspaceRole,
  customPermissions: boolean,
  permissions: readonly string[],
): string[] {
  const defaults = ROLE_DEFAULT_PERMISSIONS[role];

  if (
    !customPermissions ||
    role === WorkspaceRole.OWNER ||
    role === WorkspaceRole.ADMIN
  ) {
    return [...defaults];
  }

  const bound = defaults.filter((p) => ADMIN_BOUND.includes(p));
  const custom = permissions.filter((p) =>
    CUSTOMIZABLE_PERMISSIONS.includes(p),
  );
  return [...new Set([...bound, ...custom])];
}

export function findInvalidCustomPermissions(
  permissions: readonly string[],
): string[] {
  return permissions.filter((p) => !CUSTOMIZABLE_PERMISSIONS.includes(p));
}
