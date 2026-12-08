"use client";

import { Button } from "@heroui/react";
import type { ChatStatus } from "@repo/types/chat";
import { useEffect, useState, type FormEvent } from "react";
import { Modal } from "worksphere-ui/modal";
import { DropdownField } from "../ui/dropdown-field";
import { apiClient } from "../../lib/api-client";
import { chatErrorMessage } from "../../lib/chat-error";
import {
  chatAvailabilityLabels,
  chatWorkspacePath,
  fetchChatPresence,
} from "../../lib/chat-presence";

const fieldClass =
  "w-full rounded-control border border-border bg-background px-3 py-2 text-sm text-foreground";
const availabilityChoices = (["AUTO", "AWAY", "BUSY", "FOCUS"] as const).map(
  (value) => ({ value, label: chatAvailabilityLabels[value] }),
);
const durations = [
  { value: "keep", label: "Keep current expiration" },
  { value: "hour", label: "In 1 hour" },
  { value: "today", label: "At the end of today" },
  { value: "week", label: "In 1 week" },
  { value: "never", label: "Until I clear it" },
] as const;
type StatusDuration = (typeof durations)[number]["value"];

function expiry(duration: StatusDuration, previous: string | null) {
  const date = new Date();
  switch (duration) {
    case "keep":
      return previous;
    case "hour":
      return new Date(date.getTime() + 3_600_000).toISOString();
    case "today":
      date.setHours(24, 0, 0, 0);
      return date.toISOString();
    case "week":
      return new Date(date.getTime() + 7 * 86_400_000).toISOString();
    case "never":
      return null;
  }
}

export function ChatStatusDialog({
  workspace,
  userId,
  open,
  onOpenChange,
}: {
  workspace: string;
  userId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Modal isOpen={open} onOpenChange={onOpenChange}>
      <Modal.Backdrop>
        <Modal.Container size="sm">
          <Modal.Dialog>
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>Set your status</Modal.Heading>
              <p className="text-sm text-muted">
                People in this workspace can see your availability and status
                message.
              </p>
            </Modal.Header>
            <StatusForm
              key={workspace + ":" + userId}
              workspace={workspace}
              userId={userId}
              onSaved={() => onOpenChange(false)}
            />
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}

function StatusForm({
  workspace,
  userId,
  onSaved,
}: {
  workspace: string;
  userId: string;
  onSaved: () => void;
}) {
  const [status, setStatus] = useState<ChatStatus | null>(null);
  const [duration, setDuration] = useState<StatusDuration>("never");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void fetchChatPresence(workspace, [userId], controller.signal)
      .then(([current]) => {
        if (controller.signal.aborted) return;
        setStatus(
          current ?? { availability: "AUTO", text: null, expiresAt: null },
        );
        setDuration(current?.expiresAt ? "keep" : "never");
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("Couldn’t load your status.");
      });
    return () => controller.abort();
  }, [workspace, userId, attempt]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!status || saving) return;
    setSaving(true);
    setError("");
    const text = status.text?.trim() || null;
    try {
      await apiClient<ChatStatus>(chatWorkspacePath(workspace) + "/status", {
        method: "PATCH",
        body: JSON.stringify({
          availability: status.availability,
          text,
          expiresAt: text ? expiry(duration, status.expiresAt) : null,
        } satisfies ChatStatus),
        reportConnectivity: false,
      });
      onSaved();
    } catch (error) {
      setError(
        chatErrorMessage(error, "We couldn’t save your status. Please try again."),
      );
    } finally {
      setSaving(false);
    }
  }

  if (!status) {
    return (
      <Modal.Body>
        <p role="status">{error || "Loading your status…"}</p>
        {error && (
          <Button
            size="sm"
            variant="secondary"
            className="mt-3"
            onPress={() => {
              setError("");
              setAttempt((value) => value + 1);
            }}
          >
            Try again
          </Button>
        )}
      </Modal.Body>
    );
  }

  return (
    <form onSubmit={save}>
      <Modal.Body className="space-y-4">
        <DropdownField
          label="Availability"
          value={status.availability}
          choices={availabilityChoices}
          disabled={saving}
          onChange={(availability) => setStatus({ ...status, availability })}
        />
        <label className="block space-y-1.5">
          <span className="block text-sm font-medium text-foreground">
            Custom status message
          </span>
          <input
            className={fieldClass}
            placeholder="What are you up to?"
            value={status.text ?? ""}
            maxLength={120}
            disabled={saving}
            onChange={(event) =>
              setStatus({ ...status, text: event.target.value })
            }
          />
        </label>
        {status.text?.trim() && (
          <DropdownField
            label="Clear status message"
            value={duration}
            choices={
              status.expiresAt
                ? durations
                : durations.filter(({ value }) => value !== "keep")
            }
            disabled={saving}
            onChange={setDuration}
          />
        )}
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
      </Modal.Body>
      <Modal.Footer>
        <Button type="submit" variant="primary" isPending={saving}>
          Save status
        </Button>
      </Modal.Footer>
    </form>
  );
}
