"use client";

import { Modal } from "worksphere-ui/modal";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Button,
  Description,
  FieldError,
  Input,
  Label,
  TextArea,
  TextField,
} from "@heroui/react";
import { Briefcase } from "lucide-react";
import { workspacesApi } from "../../lib/api/workspaces";
import { useWorkspace } from "../../hooks/use-workspace";
import { notify } from "../ui/toast-provider";

const ACTIVE_WORKSPACE_KEY = "worksphere_active_workspace_id";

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
  const { refreshWorkspaces } = useWorkspace();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setName("");
    setDescription("");
    setError(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setError("Workspace name must be at least 2 characters.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const created = await workspacesApi.createWorkspace({
        name: trimmed,
        description: description.trim() || undefined,
      });
      // Make the new workspace the active one before the list refreshes.
      localStorage.setItem(ACTIVE_WORKSPACE_KEY, created.id);
      await refreshWorkspaces();
      notify.success(`"${created.name}" is ready.`, "Workspace created");
      close();
      if (onCreated) onCreated(created.id);
      else router.push("/dashboard");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to create workspace.";
      setError(message);
      notify.error(message, "Creation failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal>
      <Modal.Backdrop
        isOpen={isOpen}
        onOpenChange={(open) => {
          if (!open) close();
        }}
      >
        <Modal.Container>
          <Modal.Dialog className="sm:max-w-md">
            <Modal.CloseTrigger />
            <form onSubmit={handleSubmit}>
              <Modal.Header>
                <Modal.Icon className="bg-soft text-ink">
                  <Briefcase className="size-5" />
                </Modal.Icon>
                <Modal.Heading>Create workspace</Modal.Heading>
                <p className="text-sm text-muted">
                  A shared space for your team, projects and tasks. You will be
                  its owner.
                </p>
              </Modal.Header>

              <Modal.Body className="space-y-4">
                <TextField
                  isRequired
                  value={name}
                  onChange={(value) => {
                    setName(value);
                    setError(null);
                  }}
                  isInvalid={Boolean(error)}
                  isDisabled={submitting}
                  maxLength={100}
                  autoFocus
                >
                  <Label>Name</Label>
                  <Input placeholder="Acme Engineering" />
                  <FieldError>{error}</FieldError>
                </TextField>

                <TextField
                  value={description}
                  onChange={setDescription}
                  isDisabled={submitting}
                  maxLength={500}
                >
                  <Label>Description</Label>
                  <TextArea
                    rows={3}
                    placeholder="What does this team work on?"
                  />
                  <Description>Optional</Description>
                </TextField>
              </Modal.Body>

              <Modal.Footer>
                <Button data-ws-close variant="tertiary">
                  Cancel
                </Button>
                <Button type="submit" isPending={submitting}>
                  Create workspace
                </Button>
              </Modal.Footer>
            </form>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
