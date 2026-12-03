"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Button,
  Card,
  Description,
  FieldError,
  Input,
  Label,
  Spinner,
  TextArea,
  TextField,
} from "@heroui/react";
import { ArrowRight, Rocket } from "lucide-react";
import { AuthBranding } from "../../components/auth/auth-branding";
import { ThemeToggle } from "../../components/theme/theme-toggle";
import { notify } from "../../components/ui/toast-provider";
import { workspacesApi } from "../../lib/api/workspaces";
import { pendingInvite } from "../../lib/pending-invite";
import { useAuth } from "../../hooks/use-auth";
import { useWorkspace } from "../../hooks/use-workspace";

const ACTIVE_WORKSPACE_KEY = "worksphere_active_workspace_id";

export default function OnboardingPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading: authLoading, logout } = useAuth();
  const {
    workspaces,
    isLoading: wsLoading,
    refreshWorkspaces,
  } = useWorkspace();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) {
      router.replace("/login");
      return;
    }
    const waiting = pendingInvite.get();
    if (waiting) {
      router.replace(`/invite?token=${encodeURIComponent(waiting)}`);
      return;
    }
    // Anyone who already belongs to a workspace never needs onboarding.
    if (!wsLoading && workspaces.length > 0) {
      router.replace("/dashboard");
    }
  }, [authLoading, isAuthenticated, wsLoading, workspaces.length, router]);

  const createWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setError("Workspace name must be at least 2 characters.");
      return;
    }
    setError(null);
    setCreating(true);
    try {
      const ws = await workspacesApi.createWorkspace({
        name: trimmed,
        description: description.trim() || undefined,
      });
      localStorage.setItem(ACTIVE_WORKSPACE_KEY, ws.id);
      await refreshWorkspaces();
      notify.success(`"${ws.name}" is ready.`, "Workspace created");
      router.replace("/dashboard");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create workspace.",
      );
      setCreating(false);
    }
  };

  if (authLoading || !isAuthenticated || wsLoading || workspaces.length > 0) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Spinner size="md" />
      </div>
    );
  }

  const firstName = user?.name?.split(" ")[0] ?? "there";

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="flex h-16 items-center justify-between px-5 sm:px-8">
        <AuthBranding size="sm" />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button variant="ghost" size="sm" onPress={() => void logout()}>
            Sign out
          </Button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 pb-16 animate-in fade-in slide-in-from-bottom-3 duration-500 fill-mode-backwards">
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink">
          Welcome, {firstName}
        </p>
        <h1 className="font-(family-name:--font-display) text-[42px] font-normal leading-none sm:text-[52px] mt-2 tracking-tight">
          Let’s get you into a workspace
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          A workspace is where your team, projects and tasks live. Create yours
          to get started. If someone invited you, open the link in your
          invitation email instead — you will join their workspace
          automatically.
        </p>

        <Card className="mt-8 p-6 sm:p-8">
          <form onSubmit={createWorkspace} className="space-y-4">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-control bg-soft text-ink">
                <Rocket className="size-5" />
              </span>
              <div>
                <h2 className="text-sm font-bold">Create a workspace</h2>
                <p className="text-xs text-muted">You will be its owner.</p>
              </div>
            </div>

            <TextField
              isRequired
              fullWidth
              value={name}
              onChange={(value) => {
                setName(value);
                setError(null);
              }}
              isInvalid={Boolean(error)}
              isDisabled={creating}
              maxLength={100}
              autoFocus
            >
              <Label>Name</Label>
              <Input placeholder="Acme Engineering" />
              <FieldError>{error}</FieldError>
            </TextField>

            <TextField
              fullWidth
              value={description}
              onChange={setDescription}
              isDisabled={creating}
              maxLength={500}
            >
              <Label>Description</Label>
              <TextArea rows={3} placeholder="What does this team work on?" />
              <Description>Optional</Description>
            </TextField>

            <Button type="submit" fullWidth isPending={creating}>
              {({ isPending }) => (
                <>
                  {isPending ? (
                    <Spinner color="current" size="sm" />
                  ) : (
                    <ArrowRight className="size-4" />
                  )}
                  Create workspace
                </>
              )}
            </Button>
          </form>
        </Card>
      </main>
    </div>
  );
}
