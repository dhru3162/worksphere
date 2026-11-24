'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Briefcase,
  Plus,
  Users,
  FolderGit2,
  Calendar,
  Shield,
  ArrowRight,
  CheckCircle2,
  RefreshCw,
  Search,
} from 'lucide-react';
import { useWorkspace } from '../../../hooks/use-workspace';
import { UserAvatar } from '../../../components/ui/user-avatar';
import { CreateWorkspaceDialog } from '../../../components/workspaces/create-workspace-dialog';
import type { Workspace, WorkspaceRole } from '../../../types/workspace';

function getRoleBadge(role: WorkspaceRole) {
  switch (role) {
    case 'OWNER':
      return {
        label: 'Owner',
        color:
          'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30',
      };
    case 'ADMIN':
      return {
        label: 'Admin',
        color:
          'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30',
      };
    case 'MEMBER':
      return {
        label: 'Member',
        color:
          'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
      };
    case 'GUEST':
      return {
        label: 'Guest',
        color:
          'bg-zinc-500/10 text-zinc-600 dark:text-zinc-400 border-zinc-500/30',
      };
  }
}

export default function WorkspacesPage() {
  const {
    workspaces,
    currentWorkspace,
    selectWorkspace,
    isLoading,
    error,
    refreshWorkspaces,
  } = useWorkspace();

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredWorkspaces = workspaces.filter((ws) =>
    ws.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (ws.description &&
      ws.description.toLowerCase().includes(searchQuery.toLowerCase())),
  );

  return (
    <div className="space-y-8 animate-neu-enter">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-neu-text flex items-center gap-2.5">
            <Briefcase className="w-6 h-6 text-neu-accent" />
            <span>Workspaces</span>
          </h1>
          <p className="text-xs text-neu-muted mt-1">
            Manage your collaborative team workspaces, settings, and project hubs
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => refreshWorkspaces()}
            title="Refresh workspace list"
            disabled={isLoading}
            className="p-2.5 rounded-2xl bg-neu-card shadow-neu-raised-sm hover:shadow-neu-raised active:shadow-neu-button-pressed border border-neu-border/30 text-neu-muted hover:text-neu-text transition-all cursor-pointer disabled:opacity-50"
          >
            <RefreshCw
              className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`}
            />
          </button>

          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-neu-accent text-white dark:text-zinc-950 text-xs font-bold shadow-neu-button hover:opacity-95 active:shadow-neu-button-pressed transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create Workspace</span>
          </button>
        </div>
      </div>

      {/* Search and Filters Bar */}
      {workspaces.length > 0 && (
        <div className="flex items-center gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-neu-muted" />
            <input
              type="text"
              placeholder="Search workspaces by name or description..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-2xl bg-neu-bg shadow-neu-inset text-xs text-neu-text border border-neu-border/40 focus:outline-none focus:ring-2 focus:ring-neu-accent transition-all"
            />
          </div>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="p-4 rounded-3xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 flex items-center justify-between gap-3 text-xs"
        >
          <span>{error}</span>
          <button
            onClick={() => refreshWorkspaces()}
            className="px-3 py-1 rounded-xl bg-rose-600 text-white font-semibold shadow-neu-button hover:bg-rose-700 transition-colors cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading Skeletons */}
      {isLoading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="p-6 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/30 space-y-4 animate-pulse"
            >
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-2xl bg-neu-bg" />
                <div className="w-16 h-5 rounded-md bg-neu-bg" />
              </div>
              <div className="space-y-2">
                <div className="w-3/4 h-4 rounded bg-neu-bg" />
                <div className="w-full h-3 rounded bg-neu-bg" />
              </div>
              <div className="pt-4 border-t border-neu-border/30 flex justify-between">
                <div className="w-20 h-4 rounded bg-neu-bg" />
                <div className="w-20 h-4 rounded bg-neu-bg" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!isLoading && workspaces.length === 0 && !error && (
        <div className="p-12 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/30 text-center space-y-4 max-w-md mx-auto">
          <div className="w-16 h-16 rounded-3xl bg-neu-bg shadow-neu-inset text-neu-muted flex items-center justify-center mx-auto">
            <Briefcase className="w-8 h-8 text-neu-accent" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-neu-text">
              No Workspaces Yet
            </h3>
            <p className="text-xs text-neu-muted max-w-xs mx-auto">
              Workspaces organize your team, projects, tasks, and communications.
              Create your first workspace to get started.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-neu-accent text-white dark:text-zinc-950 text-xs font-bold shadow-neu-button hover:opacity-95 active:shadow-neu-button-pressed transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create First Workspace</span>
          </button>
        </div>
      )}

      {/* Workspace Grid */}
      {!isLoading && workspaces.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredWorkspaces.map((ws: Workspace) => {
            const isCurrent = ws.id === currentWorkspace?.id;
            const badge = getRoleBadge(ws.userRole);

            return (
              <div
                key={ws.id}
                className={`p-6 rounded-3xl bg-neu-card shadow-neu-raised border transition-all flex flex-col justify-between space-y-5 hover:shadow-neu-raised-lg relative ${
                  isCurrent
                    ? 'border-neu-accent/50 ring-2 ring-neu-accent/20'
                    : 'border-neu-border/40'
                }`}
              >
                {/* Active Indicator Pin */}
                {isCurrent && (
                  <div className="absolute -top-2.5 right-6 px-2.5 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-bold shadow-sm flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Active Workspace</span>
                  </div>
                )}

                <div className="space-y-3">
                  {/* Top Bar: Icon + Role Badge */}
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-2xl bg-neu-bg shadow-neu-inset flex items-center justify-center text-neu-accent shrink-0">
                      <Briefcase className="w-5 h-5" />
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold border uppercase tracking-wider ${badge.color}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  {/* Title & Description */}
                  <div>
                    <h2 className="text-base font-bold text-neu-text truncate">
                      {ws.name}
                    </h2>
                    <p className="text-xs text-neu-muted mt-1 line-clamp-2 min-h-[2rem]">
                      {ws.description || 'No description provided.'}
                    </p>
                  </div>
                </div>

                {/* Metrics & Owner Info */}
                <div className="space-y-4 pt-4 border-t border-neu-border/30">
                  <div className="grid grid-cols-2 gap-2 text-xs text-neu-muted">
                    <div className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-neu-accent shrink-0" />
                      <span className="font-semibold text-neu-text">
                        {ws.memberCount}
                      </span>
                      <span>{ws.memberCount === 1 ? 'member' : 'members'}</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <FolderGit2 className="w-3.5 h-3.5 text-neu-accent shrink-0" />
                      <span className="font-semibold text-neu-text">
                        {ws.projectCount}
                      </span>
                      <span>{ws.projectCount === 1 ? 'project' : 'projects'}</span>
                    </div>
                  </div>

                  {/* Owner Avatar & Created Date */}
                  <div className="flex items-center justify-between pt-2 text-[11px] text-neu-muted">
                    <div className="flex items-center gap-2 min-w-0">
                      <UserAvatar
                        src={ws.owner.avatarUrl}
                        userId={ws.owner.id}
                        name={ws.owner.name}
                        email={ws.owner.email}
                        size="xs"
                        shape="circle"
                      />
                      <span className="truncate max-w-[120px]">
                        {ws.owner.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0 text-[10px]">
                      <Calendar className="w-3 h-3 text-neu-muted/70" />
                      <span>{new Date(ws.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>

                  {/* Bottom Action Buttons */}
                  <div className="flex items-center gap-2 pt-2">
                    {!isCurrent && (
                      <button
                        type="button"
                        onClick={() => selectWorkspace(ws)}
                        className="flex-1 py-2 px-3 rounded-xl bg-neu-card shadow-neu-raised-sm hover:shadow-neu-raised active:shadow-neu-button-pressed border border-neu-border/40 text-xs font-semibold text-neu-accent hover:text-neu-text transition-all cursor-pointer text-center"
                      >
                        Switch To
                      </button>
                    )}

                    <Link
                      href={`/workspaces/${ws.id}`}
                      className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold transition-all ${
                        isCurrent
                          ? 'flex-1 bg-neu-accent text-white dark:text-zinc-950 shadow-neu-button font-bold hover:opacity-90'
                          : 'bg-neu-bg shadow-neu-inset text-neu-text hover:bg-neu-border/30'
                      }`}
                    >
                      <span>Details & Settings</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* No results for search filter */}
      {!isLoading && workspaces.length > 0 && filteredWorkspaces.length === 0 && (
        <div className="p-8 text-center text-xs text-neu-muted rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/30">
          No workspaces match your search &ldquo;{searchQuery}&rdquo;.
        </div>
      )}

      <CreateWorkspaceDialog
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
      />
    </div>
  );
}
