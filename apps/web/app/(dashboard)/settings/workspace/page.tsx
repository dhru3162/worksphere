"use client";

import { AlertDialog } from "worksphere-ui/alert-dialog";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Button,
  Card,
  Description,
  Input,
  Label,
  Skeleton,
  TextArea,
  TextField,
} from "@heroui/react";
import { Check, Shield, Trash2 } from "lucide-react";
import { workspacesApi } from "../../../../lib/api/workspaces";
import { useWorkspace } from "../../../../hooks/use-workspace";
import { UserAvatar } from "../../../../components/ui/user-avatar";
import { RoleBadge } from "../../../../components/rbac/role-badge";
import { notify } from "../../../../components/ui/toast-provider";
import type { Workspace } from "../../../../types/workspace";

export default function WorkspaceGeneralPage() {
  const router = useRouter();
  const { currentWorkspace, refreshWorkspaces } = useWorkspace();

  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const workspaceId = currentWorkspace?.id;

  useEffect(() => {
    if (!workspaceId) return;
    let cancelled = false;
    workspacesApi
      .getWorkspaceById(workspaceId)
      .then((data) => {
        if (cancelled) return;
        setWorkspace(data);
        setName(data.name);
        setDescription(data.description ?? "");
      })
      .catch((err: unknown) =>
        notify.error(
          err instanceof Error ? err.message : "Could not load workspace.",
          "Workspace",
        ),
      );
    return () => {
      cancelled = true;
    };
  }, [workspaceId]);

  if (!workspace) {
    return <Skeleton className="h-64 rounded-control" aria-busy="true" />;
  }

  const canEdit =
    workspace.userRole === "OWNER" || workspace.userRole === "ADMIN";
  const isOwner = workspace.userRole === "OWNER";
  const dirty =
    name.trim() !== workspace.name ||
    description.trim() !== (workspace.description ?? "");

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      notify.error(
        "Workspace name must be at least 2 characters.",
        "Validation",
      );
      return;
    }
    setSaving(true);
    try {
      const updated = await workspacesApi.updateWorkspace(workspace.id, {
        name: name.trim(),
        description: description.trim() || null,
      });
      setWorkspace(updated);
      notify.success("Workspace details updated.", "Saved");
      await refreshWorkspaces();
    } catch (err) {
      notify.error(
        err instanceof Error ? err.message : "Could not save changes.",
        "Workspace",
      );
    } finally {
      setSaving(false);
    }
  };

  const deleteWorkspace = async () => {
    setDeleting(true);
    try {
      await workspacesApi.deleteWorkspace(workspace.id);
      notify.success(`"${workspace.name}" was deleted.`, "Workspace deleted");
      localStorage.removeItem("worksphere_active_workspace_id");
      await refreshWorkspaces();
      router.push("/dashboard");
    } catch (err) {
      notify.error(
        err instanceof Error ? err.message : "Could not delete workspace.",
        "Workspace",
      );
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-ink">
          Workspace
        </p>
        <h2 className="text-[22px] font-semibold tracking-tight">General</h2>
        <p className="mt-1 text-sm text-muted">
          Name, description and ownership. Created on{" "}
          {new Date(workspace.createdAt).toLocaleDateString()}.
        </p>
      </div>

      <Card className="p-5 sm:p-6">
        <form onSubmit={save} className="space-y-4">
          <TextField
            value={name}
            onChange={setName}
            isDisabled={!canEdit || saving}
            maxLength={100}
            fullWidth
          >
            <Label>Workspace name</Label>
            <Input />
          </TextField>

          <TextField
            value={description}
            onChange={setDescription}
            isDisabled={!canEdit || saving}
            maxLength={500}
            fullWidth
          >
            <Label>Description</Label>
            <TextArea rows={4} placeholder="What does this team work on?" />
            <Description>
              Shown on the dashboard and in invitations.
            </Description>
          </TextField>

          {canEdit ? (
            <div className="flex justify-end">
              <Button type="submit" isPending={saving} isDisabled={!dirty}>
                <Check className="size-4" />
                Save changes
              </Button>
            </div>
          ) : (
            <p className="flex items-center gap-2 rounded-card bg-default p-3 text-sm text-muted">
              <Shield className="size-4 shrink-0" />
              Only owners and admins can edit workspace details.
            </p>
          )}
        </form>
      </Card>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="gap-2 p-4">
          <p className="text-xs font-medium text-muted">Owner</p>
          <div className="flex items-center gap-2.5">
            <UserAvatar
              src={workspace.owner.avatarUrl}
              name={workspace.owner.name}
              email={workspace.owner.email}
              size="sm"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">
                {workspace.owner.name}
              </p>
              <p className="truncate text-xs text-muted">
                {workspace.owner.email}
              </p>
            </div>
          </div>
        </Card>
        <Card className="gap-2 p-4">
          <p className="text-xs font-medium text-muted">Members</p>
          <p className="text-3xl font-semibold tracking-tight">
            {workspace.memberCount}
          </p>
        </Card>
        <Card className="gap-2 p-4">
          <p className="text-xs font-medium text-muted">Your role</p>
          <div>
            <RoleBadge role={workspace.userRole} size="md" />
          </div>
        </Card>
      </div>

      {isOwner && (
        <Card className="flex-col gap-4 border border-danger/30 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold text-danger">Delete workspace</p>
            <p className="mt-0.5 text-sm text-muted">
              Permanently removes this workspace, its projects, tasks and
              memberships.
            </p>
          </div>
          <Button variant="danger" onPress={() => setDeleteOpen(true)}>
            <Trash2 className="size-4" />
            Delete workspace
          </Button>
        </Card>
      )}

      <AlertDialog>
        <AlertDialog.Backdrop isOpen={deleteOpen} onOpenChange={setDeleteOpen}>
          <AlertDialog.Container>
            <AlertDialog.Dialog className="sm:max-w-100">
              <AlertDialog.CloseTrigger />
              <AlertDialog.Header>
                <AlertDialog.Icon status="danger" />
                <AlertDialog.Heading>
                  Delete {workspace.name}?
                </AlertDialog.Heading>
              </AlertDialog.Header>
              <AlertDialog.Body>
                <p>
                  This permanently deletes the workspace with all its projects,
                  tasks and memberships. This cannot be undone.
                </p>
              </AlertDialog.Body>
              <AlertDialog.Footer>
                <Button data-ws-close variant="tertiary">
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  isPending={deleting}
                  onPress={() => void deleteWorkspace()}
                >
                  Delete workspace
                </Button>
              </AlertDialog.Footer>
            </AlertDialog.Dialog>
          </AlertDialog.Container>
        </AlertDialog.Backdrop>
      </AlertDialog>
    </div>
  );
}
