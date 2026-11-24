'use client';

import React, { useEffect, useState, use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Briefcase,
  Users,
  FolderGit2,
  Calendar,
  Shield,
  Edit3,
  Trash2,
  ArrowLeft,
  Check,
  X,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { workspacesApi } from '../../../../lib/api/workspaces';
import { useWorkspace } from '../../../../hooks/use-workspace';
import { UserAvatar } from '../../../../components/ui/user-avatar';
import { DeleteWorkspaceDialog } from '../../../../components/workspaces/delete-workspace-dialog';
import { notify } from '../../../../components/ui/toast-provider';
import type { Workspace, WorkspaceRole } from '../../../../types/workspace';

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

export default function WorkspaceDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const {
    currentWorkspace,
    selectWorkspace,
    refreshWorkspaces,
  } = useWorkspace();

  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Edit State
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Delete State
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  useEffect(() => {
    let isCancelled = false;

    async function loadWorkspace() {
      try {
        setIsLoading(true);
        setError(null);
        const data = await workspacesApi.getWorkspaceById(id);
        if (!isCancelled) {
          setWorkspace(data);
          setEditName(data.name);
          setEditDescription(data.description || '');
        }
      } catch (err) {
        if (!isCancelled) {
          const msg =
            err instanceof Error
              ? err.message
              : 'Failed to load workspace details.';
          setError(msg);
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    loadWorkspace();
    return () => {
      isCancelled = true;
    };
  }, [id]);

  const canEdit =
    workspace?.userRole === 'OWNER' || workspace?.userRole === 'ADMIN';
  const isOwner = workspace?.userRole === 'OWNER';
  const isCurrentActive = currentWorkspace?.id === workspace?.id;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspace) return;

    const trimmedName = editName.trim();
    if (!trimmedName) {
      notify.error('Workspace name cannot be empty', 'Validation Error');
      return;
    }
    if (trimmedName.length < 2) {
      notify.error(
        'Workspace name must be at least 2 characters',
        'Validation Error',
      );
      return;
    }

    try {
      setIsSaving(true);
      const updated = await workspacesApi.updateWorkspace(workspace.id, {
        name: trimmedName,
        description: editDescription.trim() || null,
      });

      setWorkspace(updated);
      setIsEditing(false);
      notify.success(
        'Workspace details updated successfully!',
        'Workspace Updated',
      );
      await refreshWorkspaces();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Failed to update workspace. Please try again.';
      notify.error(msg, 'Update Failed');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelEdit = () => {
    if (workspace) {
      setEditName(workspace.name);
      setEditDescription(workspace.description || '');
    }
    setIsEditing(false);
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse max-w-4xl mx-auto">
        <div className="w-24 h-5 rounded bg-neu-card" />
        <div className="p-8 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/30 space-y-4">
          <div className="w-1/3 h-6 rounded bg-neu-bg" />
          <div className="w-2/3 h-4 rounded bg-neu-bg" />
        </div>
      </div>
    );
  }

  if (error || !workspace) {
    return (
      <div className="p-8 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/30 text-center space-y-4 max-w-md mx-auto my-12">
        <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center mx-auto">
          <Briefcase className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h2 className="text-sm font-bold text-neu-text">
            Workspace Unavailable
          </h2>
          <p className="text-xs text-neu-muted">
            {error || 'This workspace could not be found or you lack permission to access it.'}
          </p>
        </div>
        <Link
          href="/workspaces"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-neu-accent text-white dark:text-zinc-950 text-xs font-bold shadow-neu-button"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Workspaces</span>
        </Link>
      </div>
    );
  }

  const roleBadge = getRoleBadge(workspace.userRole);

  return (
    <div className="space-y-6 max-w-4xl mx-auto animate-neu-enter">
      {/* Top Breadcrumb & Navigation */}
      <div className="flex items-center justify-between">
        <Link
          href="/workspaces"
          className="flex items-center gap-1.5 text-xs font-semibold text-neu-muted hover:text-neu-text transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Workspaces</span>
        </Link>

        {isCurrentActive ? (
          <div className="flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Currently Active</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => selectWorkspace(workspace)}
            className="px-3 py-1 rounded-xl bg-neu-card shadow-neu-raised-sm hover:shadow-neu-raised active:shadow-neu-button-pressed border border-neu-border/40 text-xs font-semibold text-neu-accent hover:text-neu-text transition-all cursor-pointer"
          >
            Switch to This Workspace
          </button>
        )}
      </div>

      {/* Main Details Card */}
      <div className="p-8 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/40 space-y-6">
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-neu-border/30">
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-2xl bg-neu-bg shadow-neu-inset flex items-center justify-center text-neu-accent shrink-0">
              <Briefcase className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-black text-neu-text">
                  {workspace.name}
                </h1>
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold border uppercase tracking-wider ${roleBadge.color}`}
                >
                  {roleBadge.label}
                </span>
              </div>
              <p className="text-xs text-neu-muted mt-0.5">
                Created on {new Date(workspace.createdAt).toLocaleDateString()}
              </p>
            </div>
          </div>

          {/* Edit Actions for OWNER / ADMIN */}
          {canEdit && !isEditing && (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-neu-text bg-neu-bg shadow-neu-raised-sm hover:shadow-neu-raised active:shadow-neu-button-pressed border border-neu-border/30 transition-all cursor-pointer self-start sm:self-auto"
            >
              <Edit3 className="w-3.5 h-3.5 text-neu-accent" />
              <span>Edit Details</span>
            </button>
          )}
        </div>

        {/* View or Edit Body */}
        {isEditing ? (
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="edit-workspace-name"
                className="block text-xs font-semibold text-neu-text"
              >
                Workspace Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="edit-workspace-name"
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                disabled={isSaving}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-neu-bg shadow-neu-inset text-xs text-neu-text border border-neu-border/40 focus:outline-none focus:ring-2 focus:ring-neu-accent transition-all"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="edit-workspace-description"
                className="block text-xs font-semibold text-neu-text"
              >
                Description
              </label>
              <textarea
                id="edit-workspace-description"
                rows={4}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                disabled={isSaving}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-neu-bg shadow-neu-inset text-xs text-neu-text border border-neu-border/40 focus:outline-none focus:ring-2 focus:ring-neu-accent transition-all resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleCancelEdit}
                disabled={isSaving}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-neu-muted hover:text-neu-text bg-neu-card shadow-neu-raised-sm hover:shadow-neu-raised border border-neu-border/30 transition-all cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Cancel</span>
              </button>

              <button
                type="submit"
                disabled={isSaving}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white dark:text-zinc-950 bg-neu-accent shadow-neu-button hover:opacity-90 active:shadow-neu-button-pressed transition-all cursor-pointer disabled:opacity-50"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Save Changes</span>
                  </>
                )}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-5">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-neu-muted">
                About / Description
              </h3>
              <p className="text-xs text-neu-text mt-1.5 leading-relaxed bg-neu-bg/60 p-4 rounded-2xl border border-neu-border/30">
                {workspace.description || 'No description provided for this workspace.'}
              </p>
            </div>

            {/* Read-only notice for non-admin/non-owner members */}
            {!canEdit && (
              <div className="p-3 rounded-2xl bg-neu-bg/80 border border-neu-border/30 text-[11px] text-neu-muted flex items-center gap-2">
                <Shield className="w-3.5 h-3.5 text-neu-muted shrink-0" />
                <span>
                  You have <strong>{roleBadge.label}</strong> permissions in this
                  workspace. Only Workspace Owners and Admins can modify settings.
                </span>
              </div>
            )}
          </div>
        )}

        {/* Workspace Metrics & Owner Details */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 border-t border-neu-border/30">
          {/* Owner Info */}
          <div className="p-4 rounded-2xl bg-neu-bg shadow-neu-inset space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-neu-muted">
              Workspace Owner
            </span>
            <div className="flex items-center gap-2.5">
              <UserAvatar
                src={workspace.owner.avatarUrl}
                userId={workspace.owner.id}
                name={workspace.owner.name}
                email={workspace.owner.email}
                size="sm"
                shape="circle"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-neu-text truncate">
                  {workspace.owner.name}
                </p>
                <p className="text-[10px] text-neu-muted truncate">
                  {workspace.owner.email}
                </p>
              </div>
            </div>
          </div>

          {/* Members Metric */}
          <div className="p-4 rounded-2xl bg-neu-bg shadow-neu-inset space-y-1.5 flex flex-col justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-neu-muted">
              Team Members
            </span>
            <div className="flex items-center justify-between">
              <span className="text-xl font-black text-neu-text">
                {workspace.memberCount}
              </span>
              <div className="w-8 h-8 rounded-xl bg-neu-card shadow-neu-raised-sm flex items-center justify-center text-neu-accent">
                <Users className="w-4 h-4" />
              </div>
            </div>
          </div>

          {/* Projects Metric */}
          <div className="p-4 rounded-2xl bg-neu-bg shadow-neu-inset space-y-1.5 flex flex-col justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-neu-muted">
              Active Projects
            </span>
            <div className="flex items-center justify-between">
              <span className="text-xl font-black text-neu-text">
                {workspace.projectCount}
              </span>
              <div className="w-8 h-8 rounded-xl bg-neu-card shadow-neu-raised-sm flex items-center justify-center text-neu-accent">
                <FolderGit2 className="w-4 h-4" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Danger Zone: ONLY Visible to OWNER */}
      {isOwner && (
        <div className="p-6 rounded-3xl bg-neu-card shadow-neu-raised border border-rose-500/20 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-rose-600 dark:text-rose-400">
              Danger Zone
            </h2>
            <p className="text-xs text-neu-muted mt-0.5">
              Irreversible actions that affect the entire workspace and all its members
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-rose-500/5 border border-rose-500/20">
            <div>
              <p className="text-xs font-bold text-neu-text">
                Delete This Workspace
              </p>
              <p className="text-[11px] text-neu-muted mt-0.5">
                Permanently delete this workspace, including all projects, tasks, and data.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setDeleteModalOpen(true)}
              className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-neu-button active:shadow-neu-button-pressed transition-all cursor-pointer shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Workspace</span>
            </button>
          </div>
        </div>
      )}

      {/* Deletion confirmation dialog */}
      <DeleteWorkspaceDialog
        workspace={workspace}
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onDeleted={() => {
          router.push('/workspaces');
        }}
      />
    </div>
  );
}
