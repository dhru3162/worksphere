'use client';

import React, { useState } from 'react';
import { useAuth } from '../../../hooks/use-auth';
import {
  ShieldCheck,
  Smartphone,
  KeyRound,
  LogOut,
  Layers,
  Users,
  Settings,
  Trash2,
  PlusCircle,
  CheckCircle,
  XCircle,
  Building,
  FolderGit2,
} from 'lucide-react';
import {
  WorkspaceRole,
  ProjectRole,
  WORKSPACE_PERMISSIONS,
  PROJECT_PERMISSIONS,
  PERMISSIONS,
} from '../../../lib/rbac';
import { Can } from '../../../components/rbac/can';
import { RoleBadge } from '../../../components/rbac/role-badge';

export default function DashboardPage() {
  const { user, logout, logoutAll, isLoading } = useAuth();

  // Interactive RBAC Simulator state for testing live UI adaptation
  const [selectedWorkspaceRole, setSelectedWorkspaceRole] =
    useState<WorkspaceRole>('OWNER');
  const [selectedProjectRole, setSelectedProjectRole] =
    useState<ProjectRole>('EDITOR');

  const workspaceRoles: WorkspaceRole[] = ['OWNER', 'ADMIN', 'MEMBER', 'GUEST'];
  const projectRoles: ProjectRole[] = [
    'PROJECT_ADMIN',
    'EDITOR',
    'MEMBER',
    'VIEWER',
  ];

  const currentWorkspacePermissions =
    WORKSPACE_PERMISSIONS[selectedWorkspaceRole];

  return (
    <div className="space-y-8 animate-neu-enter">
      {/* Welcome Banner */}
      <div className="p-8 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/30 relative overflow-hidden">
        <div className="relative z-10 max-w-2xl space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="w-3.5 h-3.5" />
              Authenticated Session Active
            </span>
            <RoleBadge role={selectedWorkspaceRole} />
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-neu-text">
            Welcome back, {user?.name || 'User'}
          </h1>
          <p className="text-sm text-neu-muted leading-relaxed">
            Enterprise Modular Monolith with Argon2id credentials, rotated
            multi-device sessions, and complete Role-Based Access Control
            (RBAC).
          </p>
        </div>
      </div>

      {/* RBAC Interactive Simulator Panel */}
      <div className="p-7 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/30 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neu-border/30 pb-5">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-widest bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                Demo Simulator
              </span>
              <h2 className="text-lg font-bold text-neu-text flex items-center gap-2">
                <Building className="w-5 h-5 text-neu-accent" />
                Interactive RBAC Role & Permission Simulator
              </h2>
            </div>
            <p className="text-xs text-neu-muted max-w-xl">
              Switch roles below to preview how UI buttons, guards, and navigation adapt.
              <span className="block mt-0.5 text-[11px] text-amber-600/90 dark:text-amber-400/90 font-medium">
                Note: This frontend demo switcher strictly demonstrates UI state changes and does not override real database memberships or backend JWT guards.
              </span>
            </p>
          </div>

          {/* Role Selectors */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="space-y-1">
              <span className="text-[10px] uppercase font-bold tracking-wider text-neu-muted block">
                Workspace Role:
              </span>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-neu-bg shadow-neu-inset">
                {workspaceRoles.map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => setSelectedWorkspaceRole(role)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                      selectedWorkspaceRole === role
                        ? 'bg-neu-accent text-white shadow-neu-raised-sm'
                        : 'text-neu-muted hover:text-neu-text'
                    }`}
                  >
                    {role}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-[10px] uppercase font-bold tracking-wider text-neu-muted block">
                Project Role:
              </span>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-neu-bg shadow-neu-inset">
                {projectRoles.map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => setSelectedProjectRole(role)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                      selectedProjectRole === role
                        ? 'bg-neu-accent text-white shadow-neu-raised-sm'
                        : 'text-neu-muted hover:text-neu-text'
                    }`}
                  >
                    {role}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Dynamic Role-Guarded Actions Showcase */}
        <div className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-neu-muted">
            Role-Guarded Workspace & Project Actions
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Delete Workspace: OWNER only */}
            <Can
              role="OWNER"
              workspaceRole={selectedWorkspaceRole}
              fallback={
                <div className="p-3.5 rounded-2xl bg-neu-bg/50 border border-neu-border/20 shadow-neu-inset opacity-50 flex items-center justify-between text-xs text-neu-muted">
                  <span className="flex items-center gap-2">
                    <Trash2 className="w-4 h-4 text-neu-muted" /> Delete
                    Workspace
                  </span>
                  <span className="text-[10px] font-bold">OWNER Only</span>
                </div>
              }
            >
              <button
                type="button"
                className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-500 hover:bg-rose-500/20 active:shadow-neu-button-pressed shadow-neu-raised-sm flex items-center justify-between text-xs font-semibold transition-all cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Trash2 className="w-4 h-4" /> Delete Workspace
                </span>
                <RoleBadge role="OWNER" size="sm" />
              </button>
            </Can>

            {/* Invite Members: OWNER or ADMIN */}
            <Can
              permission="workspace.invite"
              workspaceRole={selectedWorkspaceRole}
              fallback={
                <div className="p-3.5 rounded-2xl bg-neu-bg/50 border border-neu-border/20 shadow-neu-inset opacity-50 flex items-center justify-between text-xs text-neu-muted">
                  <span className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-neu-muted" /> Invite Members
                  </span>
                  <span className="text-[10px] font-bold">ADMIN+</span>
                </div>
              }
            >
              <button
                type="button"
                className="p-3.5 rounded-2xl bg-neu-card text-neu-text hover:text-neu-accent shadow-neu-button active:shadow-neu-button-pressed flex items-center justify-between text-xs font-semibold transition-all cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-neu-accent" /> Invite Members
                </span>
                <span className="text-[10px] font-bold text-emerald-500">
                  Allowed
                </span>
              </button>
            </Can>

            {/* Manage Workspace Settings: OWNER or ADMIN */}
            <Can
              permission="workspace.update"
              workspaceRole={selectedWorkspaceRole}
              fallback={
                <div className="p-3.5 rounded-2xl bg-neu-bg/50 border border-neu-border/20 shadow-neu-inset opacity-50 flex items-center justify-between text-xs text-neu-muted">
                  <span className="flex items-center gap-2">
                    <Settings className="w-4 h-4 text-neu-muted" /> Workspace
                    Settings
                  </span>
                  <span className="text-[10px] font-bold">ADMIN+</span>
                </div>
              }
            >
              <button
                type="button"
                className="p-3.5 rounded-2xl bg-neu-card text-neu-text hover:text-neu-accent shadow-neu-button active:shadow-neu-button-pressed flex items-center justify-between text-xs font-semibold transition-all cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Settings className="w-4 h-4 text-neu-accent" /> Settings
                </span>
                <span className="text-[10px] font-bold text-emerald-500">
                  Allowed
                </span>
              </button>
            </Can>

            {/* Create Task: MEMBER+ or EDITOR+ */}
            <Can
              permission="task.create"
              workspaceRole={selectedWorkspaceRole}
              projectRole={selectedProjectRole}
              fallback={
                <div className="p-3.5 rounded-2xl bg-neu-bg/50 border border-neu-border/20 shadow-neu-inset opacity-50 flex items-center justify-between text-xs text-neu-muted">
                  <span className="flex items-center gap-2">
                    <PlusCircle className="w-4 h-4 text-neu-muted" /> Create
                    Task
                  </span>
                  <span className="text-[10px] font-bold">Read-Only</span>
                </div>
              }
            >
              <button
                type="button"
                className="p-3.5 rounded-2xl bg-neu-accent text-white shadow-neu-button active:shadow-neu-button-pressed flex items-center justify-between text-xs font-semibold transition-all cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <PlusCircle className="w-4 h-4" /> Create Task
                </span>
                <span className="text-[10px] font-bold text-white/80">
                  Allowed
                </span>
              </button>
            </Can>
          </div>
        </div>

        {/* Granular Permission Matrix for Active Role */}
        <div className="pt-2 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-neu-muted">
              Live Permission Matrix for: {selectedWorkspaceRole}
            </h3>
            <span className="text-xs text-neu-muted">
              {currentWorkspacePermissions.length} of{' '}
              {Object.keys(PERMISSIONS).length} capabilities granted
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2">
            {Object.values(PERMISSIONS).map((perm) => {
              const has = currentWorkspacePermissions.includes(perm);
              return (
                <div
                  key={perm}
                  className={`p-2.5 rounded-xl text-xs flex items-center gap-2 transition-colors ${
                    has
                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-medium'
                      : 'bg-neu-bg shadow-neu-inset text-neu-muted/50'
                  }`}
                >
                  {has ? (
                    <CheckCircle className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 shrink-0 opacity-40" />
                  )}
                  <span className="truncate">{perm}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Account Details & Multi-Device Session Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* User Identity Card */}
        <div className="p-6 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/30 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-neu-card shadow-neu-inset flex items-center justify-center text-neu-accent">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-neu-text">User Identity</h3>
              <p className="text-xs text-neu-muted">Verified via JWT & DB</p>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="p-3 rounded-2xl bg-neu-bg shadow-neu-inset space-y-1">
              <span className="text-neu-muted">ID:</span>
              <p className="font-mono text-neu-text truncate">{user?.id}</p>
            </div>
            <div className="p-3 rounded-2xl bg-neu-bg shadow-neu-inset space-y-1">
              <span className="text-neu-muted">Email:</span>
              <p className="font-medium text-neu-text truncate">{user?.email}</p>
            </div>
          </div>
        </div>

        {/* Multi-Device Sessions */}
        <div className="p-6 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/30 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-neu-card shadow-neu-inset flex items-center justify-center text-neu-accent">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-neu-text">
                Multi-Device Sessions
              </h3>
              <p className="text-xs text-neu-muted">PostgreSQL AuthSession</p>
            </div>
          </div>

          <p className="text-xs text-neu-muted leading-relaxed">
            Persistent sessions in PostgreSQL. Refresh tokens are hashed using
            SHA-256 with automatic rotation on each API renewal.
          </p>

          <div className="pt-2">
            <button
              onClick={() => logoutAll()}
              disabled={isLoading}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-rose-500 bg-rose-500/10 hover:bg-rose-500/20 active:scale-95 transition-all focus:outline-none cursor-pointer"
            >
              Revoke All Device Sessions
            </button>
          </div>
        </div>

        {/* Modular Monolith Architecture Status */}
        <div className="p-6 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/30 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-neu-card shadow-neu-inset flex items-center justify-center text-neu-accent">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-neu-text">System Status</h3>
              <p className="text-xs text-neu-muted">WorkSphere API v1</p>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-neu-bg shadow-neu-inset">
              <span className="text-neu-muted">Guards:</span>
              <span className="font-semibold text-emerald-500">
                JwtAuthGuard, RolesGuard, PermissionsGuard
              </span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-neu-bg shadow-neu-inset">
              <span className="text-neu-muted">RBAC Model:</span>
              <span className="font-semibold text-neu-text">
                Workspace & Project Hierarchies
              </span>
            </div>
          </div>

          <div className="pt-2">
            <button
              onClick={() => logout()}
              disabled={isLoading}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-neu-text bg-neu-card shadow-neu-raised-sm hover:shadow-neu-raised active:shadow-neu-button-pressed transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
