'use client';

import React, { useState } from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import { workspacesApi } from '../../lib/api/workspaces';
import { useWorkspace } from '../../hooks/use-workspace';
import { notify } from '../ui/toast-provider';
import type { Workspace } from '../../types/workspace';

interface DeleteWorkspaceDialogProps {
  workspace: Workspace | null;
  isOpen: boolean;
  onClose: () => void;
  onDeleted: () => void;
}

export function DeleteWorkspaceDialog({
  workspace,
  isOpen,
  onClose,
  onDeleted,
}: DeleteWorkspaceDialogProps) {
  const { refreshWorkspaces } = useWorkspace();
  const [confirmText, setConfirmText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !workspace) return null;

  const handleDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (confirmText !== workspace.name) {
      setError(`Please type "${workspace.name}" exactly to confirm.`);
      return;
    }

    try {
      setIsDeleting(true);
      await workspacesApi.deleteWorkspace(workspace.id);
      notify.success(
        `Workspace "${workspace.name}" has been permanently deleted.`,
        'Workspace Deleted',
      );
      await refreshWorkspaces();
      onClose();
      onDeleted();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Failed to delete workspace. Only the workspace owner can perform this action.';
      setError(msg);
      notify.error(msg, 'Deletion Failed');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-workspace-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-neu-enter"
    >
      <div
        className="w-full max-w-md bg-neu-card rounded-3xl p-6 shadow-neu-raised border border-rose-500/30 relative space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-neu-border/30">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="delete-workspace-title"
                className="text-sm font-bold text-neu-text"
              >
                Delete Workspace
              </h2>
              <p className="text-[11px] text-rose-500 font-semibold">
                Permanent and irreversible action
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="p-1.5 rounded-xl text-neu-muted hover:text-neu-text hover:bg-neu-bg transition-colors"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Warning text */}
        <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-600 dark:text-rose-400 space-y-2">
          <p className="font-semibold">
            Are you absolutely sure you want to delete{' '}
            <span className="font-bold underline text-neu-text">
              {workspace.name}
            </span>
            ?
          </p>
          <p className="text-[11px] opacity-90 leading-relaxed">
            All associated projects, tasks, comments, and memberships will be
            permanently deleted. This action cannot be undone.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/40 text-rose-600 dark:text-rose-400 text-xs font-medium"
          >
            {error}
          </div>
        )}

        {/* Confirmation Form */}
        <form onSubmit={handleDelete} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="confirm-name"
              className="block text-xs font-semibold text-neu-text"
            >
              To confirm, please type{' '}
              <span className="font-mono text-neu-accent font-bold">
                {workspace.name}
              </span>
            </label>
            <input
              id="confirm-name"
              type="text"
              required
              autoFocus
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={workspace.name}
              disabled={isDeleting}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-neu-bg shadow-neu-inset text-xs text-neu-text border border-neu-border/40 focus:outline-none focus:ring-2 focus:ring-rose-500 transition-all"
            />
          </div>

          {/* Action buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isDeleting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-neu-muted hover:text-neu-text bg-neu-card shadow-neu-raised-sm hover:shadow-neu-raised active:shadow-neu-button-pressed border border-neu-border/30 transition-all cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isDeleting || confirmText !== workspace.name}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 active:shadow-neu-button-pressed shadow-neu-button transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Deleting...</span>
                </>
              ) : (
                <span>Delete Workspace Permanently</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
