'use client';

import React from 'react';
import {
  Permission,
  WorkspaceRole,
  ProjectRole,
  hasPermission,
} from '../../lib/rbac';

interface CanProps {
  permission?: Permission;
  role?: (WorkspaceRole | ProjectRole) | (WorkspaceRole | ProjectRole)[];
  workspaceRole?: WorkspaceRole | null;
  projectRole?: ProjectRole | null;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function Can({
  permission,
  role,
  workspaceRole,
  projectRole,
  children,
  fallback = null,
}: CanProps) {
  let isAllowed = true;

  if (permission) {
    isAllowed = hasPermission({ workspaceRole, projectRole }, permission);
  }

  if (isAllowed && role) {
    const requiredRoles = Array.isArray(role) ? role : [role];
    const userRoles = [workspaceRole, projectRole].filter(Boolean) as (
      | WorkspaceRole
      | ProjectRole
    )[];
    isAllowed = requiredRoles.some((r) => userRoles.includes(r));
  }

  if (!isAllowed) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
