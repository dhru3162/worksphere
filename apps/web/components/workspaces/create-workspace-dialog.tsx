'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { X, Briefcase, Loader2 } from 'lucide-react';
import { workspacesApi } from '../../lib/api/workspaces';
import { useWorkspace } from '../../hooks/use-workspace';
import { notify } from '../ui/toast-provider';

interface CreateWorkspaceDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: (workspaceId: string) => void;
}

export function CreateWorkspaceDialog({
  isOpen,
  onClose,
  onCreated,
}: CreateWorkspaceDialogProps) {
  const router = useRouter();
  const { refreshWorkspaces, selectWorkspace } = useWorkspace();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMessage('Workspace name is required.');
      return;
    }
    if (trimmedName.length < 2) {
      setErrorMessage('Workspace name must be at least 2 characters long.');
      return;
    }
    if (trimmedName.length > 100) {
      setErrorMessage('Workspace name cannot exceed 100 characters.');
      return;
    }

    try {
      setIsSubmitting(true);
      const newWs = await workspacesApi.createWorkspace({
        name: trimmedName,
        description: description.trim() || undefined,
      });

      notify.success(
        `Workspace "${newWs.name}" created successfully!`,
        'Workspace Created',
      );

      await refreshWorkspaces();
      selectWorkspace(newWs);

      setName('');
      setDescription('');
      onClose();

      if (onCreated) {
        onCreated(newWs.id);
      } else {
        router.push(`/workspaces/${newWs.id}`);
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Failed to create workspace. Please try again.';
      setErrorMessage(msg);
      notify.error(msg, 'Creation Failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-workspace-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-neu-enter"
    >
      <div
        className="w-full max-w-md bg-neu-card rounded-3xl p-6 shadow-neu-raised border border-neu-border/40 relative space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-neu-border/30">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-neu-bg shadow-neu-inset flex items-center justify-center text-neu-accent">
              <Briefcase className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="create-workspace-title"
                className="text-sm font-bold text-neu-text"
              >
                Create Workspace
              </h2>
              <p className="text-[11px] text-neu-muted">
                Create a new space for your projects and team
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="p-1.5 rounded-xl text-neu-muted hover:text-neu-text hover:bg-neu-bg transition-colors"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Error message banner */}
        {errorMessage && (
          <div
            role="alert"
            className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-medium"
          >
            {errorMessage}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="workspace-name"
              className="block text-xs font-semibold text-neu-text"
            >
              Workspace Name <span className="text-rose-500">*</span>
            </label>
            <input
              id="workspace-name"
              type="text"
              required
              autoFocus
              maxLength={100}
              placeholder="e.g. Acme Tech, Marketing Hub..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={isSubmitting}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-neu-bg shadow-neu-inset text-xs text-neu-text placeholder:text-neu-muted/60 border border-neu-border/40 focus:outline-none focus:ring-2 focus:ring-neu-accent transition-all"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="workspace-description"
              className="block text-xs font-semibold text-neu-text"
            >
              Description <span className="text-neu-muted text-[10px]">(optional)</span>
            </label>
            <textarea
              id="workspace-description"
              rows={3}
              maxLength={500}
              placeholder="Brief description of this workspace's purpose or team..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isSubmitting}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-neu-bg shadow-neu-inset text-xs text-neu-text placeholder:text-neu-muted/60 border border-neu-border/40 focus:outline-none focus:ring-2 focus:ring-neu-accent transition-all resize-none"
            />
          </div>

          {/* Footer buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-neu-muted hover:text-neu-text bg-neu-card shadow-neu-raised-sm hover:shadow-neu-raised active:shadow-neu-button-pressed border border-neu-border/30 transition-all cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white dark:text-zinc-950 bg-neu-accent shadow-neu-button hover:opacity-90 active:shadow-neu-button-pressed transition-all cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Creating...</span>
                </>
              ) : (
                <span>Create Workspace</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
