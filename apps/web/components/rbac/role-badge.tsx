import React from 'react';
import { WorkspaceRole, ProjectRole } from '../../lib/rbac';

interface RoleBadgeProps {
  role: WorkspaceRole | ProjectRole;
  size?: 'sm' | 'md';
}

export function RoleBadge({ role, size = 'sm' }: RoleBadgeProps) {
  const styles: Record<string, string> = {
    OWNER:
      'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30',
    ADMIN:
      'bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/30',
    PROJECT_ADMIN:
      'bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/30',
    EDITOR:
      'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30',
    MEMBER:
      'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
    VIEWER:
      'bg-slate-500/15 text-slate-600 dark:text-slate-400 border-slate-500/30',
    GUEST:
      'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
  };

  const roleLabels: Record<string, string> = {
    OWNER: 'Workspace Owner',
    ADMIN: 'Admin',
    PROJECT_ADMIN: 'Project Admin',
    EDITOR: 'Editor',
    MEMBER: 'Member',
    VIEWER: 'Viewer',
    GUEST: 'Guest',
  };

  const sizeClasses =
    size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-3 py-1 text-xs';

  return (
    <span
      className={`inline-flex items-center font-semibold rounded-full border shadow-neu-flat select-none ${
        styles[role] || 'bg-slate-500/15 text-slate-600 border-slate-500/30'
      } ${sizeClasses}`}
    >
      {roleLabels[role] || role}
    </span>
  );
}
