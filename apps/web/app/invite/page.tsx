"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Alert,
  Button,
  buttonVariants,
  Card,
  Chip,
  Spinner,
} from "@heroui/react";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { AuthBranding } from "../../components/auth/auth-branding";
import { ThemeToggle } from "../../components/theme/theme-toggle";
import { notify } from "../../components/ui/toast-provider";
import { RoleBadge } from "../../components/rbac/role-badge";
import { Reveal } from "../../components/ui/motion";
import { WorkspaceMark } from "../../components/ui/workspace-mark";
import { invitationsApi } from "../../lib/api/invitations";
import { ApiError } from "../../lib/api-client";
import { pendingInvite } from "../../lib/pending-invite";
import { useAuth } from "../../hooks/use-auth";
import { useWorkspace } from "../../hooks/use-workspace";
import type { InvitationPreview } from "../../types/invitation";

const ACTIVE_WORKSPACE_KEY = "worksphere_active_workspace_id";

const INACTIVE_COPY: Record<string, { title: string; body: string }> = {
  EXPIRED: {
    title: "This invitation has expired",
    body: "Ask a workspace admin to send you a new invitation.",
  },
  REVOKED: {
    title: "This invitation was revoked",
    body: "The workspace admin cancelled it. Ask them to invite you again.",
  },
  ACCEPTED: {
    title: "This invitation was already used",
    body: "If you already joined, you can open the workspace from your dashboard.",
  },
  DECLINED: {
    title: "This invitation was declined",
    body: "Ask a workspace admin to send you a new invitation.",
  },
};

function formatExpiry(iso: string) {
  const days = Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000);
  if (days <= 1) return "Expires today";
  return `Expires in ${days} days`;
}

function DetailRow({
  icon: Icon,
  label,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 rounded-control border border-border bg-surface-secondary/50 px-3.5 py-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-tile bg-default text-muted">
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-muted">{label}</p>
        <p className="truncate text-sm font-semibold">{children}</p>
      </div>
    </div>
  );
}

function InviteContent() {
  const router = useRouter();
  const token = useSearchParams().get("token") ?? "";
  const { user, isAuthenticated, isLoading: authLoading, logout } = useAuth();
  const { refreshWorkspaces } = useWorkspace();

  const [preview, setPreview] = useState<InvitationPreview | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"accept" | "decline" | null>(null);

  useEffect(() => {
    if (!token) {
      setLoadError("This invitation link is missing its token.");
      return;
    }
    let cancelled = false;
    invitationsApi
      .preview(token)
      .then((data) => {
        if (cancelled) return;
        setPreview(data);
        // Carry the invite through login / register / OAuth automatically.
        if (data.status === "PENDING") pendingInvite.set(token);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadError(
          err instanceof ApiError && err.statusCode === 404
            ? "This invitation link is not valid."
            : "We could not load this invitation. Please try again.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const goAuth = useCallback(
    (path: "/login" | "/register") => {
      pendingInvite.set(token);
      const email = preview?.email
        ? `?email=${encodeURIComponent(preview.email)}`
        : "";
      router.push(path === "/register" ? `/register${email}` : "/login");
    },
    [router, token, preview],
  );

  const accept = async () => {
    setBusy("accept");
    try {
      const joined = await invitationsApi.accept(token);
      pendingInvite.clear();
      localStorage.setItem(ACTIVE_WORKSPACE_KEY, joined.workspaceId);
      await refreshWorkspaces();
      notify.success(
        `You joined ${joined.workspaceName}.`,
        "Invitation accepted",
      );
      router.replace("/dashboard");
    } catch (err) {
      notify.error(
        err instanceof Error ? err.message : "Could not accept the invitation.",
        "Invitation",
      );
      setBusy(null);
    }
  };

  const decline = async () => {
    setBusy("decline");
    try {
      await invitationsApi.decline(token);
      pendingInvite.clear();
      notify.info("Invitation declined.", "Invitation");
      router.replace("/dashboard");
    } catch (err) {
      notify.error(
        err instanceof Error
          ? err.message
          : "Could not decline the invitation.",
        "Invitation",
      );
      setBusy(null);
    }
  };

  const emailMismatch =
    isAuthenticated &&
    preview &&
    user?.email &&
    user.email.toLowerCase() !== preview.email.toLowerCase();

  let body: React.ReactNode;

  if (loadError) {
    body = (
      <div className="p-6 sm:p-8">
        <Alert status="danger">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Invitation unavailable</Alert.Title>
            <Alert.Description>{loadError}</Alert.Description>
          </Alert.Content>
        </Alert>
      </div>
    );
  } else if (!preview || authLoading) {
    body = (
      <div className="flex items-center justify-center gap-2 p-12 text-sm text-muted">
        <Spinner size="sm" />
        Loading invitation…
      </div>
    );
  } else if (preview.status !== "PENDING") {
    const copy = INACTIVE_COPY[preview.status] ?? INACTIVE_COPY.EXPIRED!;
    body = (
      <div className="space-y-5 p-6 sm:p-8">
        <Alert status="warning">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{copy.title}</Alert.Title>
            <Alert.Description>{copy.body}</Alert.Description>
          </Alert.Content>
        </Alert>
        <Link
          href={isAuthenticated ? "/dashboard" : "/login"}
          className={buttonVariants({
            variant: "primary",
            size: "lg",
            fullWidth: true,
          })}
        >
          {isAuthenticated ? "Go to dashboard" : "Sign in"}
        </Link>
      </div>
    );
  } else {
    body = (
      <>
        {/* Identity */}
        <div className="relative overflow-hidden border-b border-separator px-6 pb-7 pt-8 text-center sm:px-8">
          <div
            aria-hidden="true"
            className="bg-dots pointer-events-none absolute inset-0 opacity-60"
          />
          <div className="relative flex flex-col items-center">
            <WorkspaceMark
              name={preview.workspaceName}
              size="lg"
              className="size-16 rounded-card text-xl"
            />
            <Chip className="mt-5" color="accent" size="sm" variant="soft">
              You’re invited
            </Chip>
            <h1 className="font-(family-name:--font-display) text-[42px] font-normal leading-none sm:text-[52px] mt-3 max-w-full truncate tracking-tight">
              {preview.workspaceName}
            </h1>
            <p className="mt-2 flex flex-wrap items-center justify-center gap-1.5 text-sm text-muted">
              <span>
                <span className="font-semibold text-foreground">
                  {preview.inviterName}
                </span>{" "}
                invited you as
              </span>
              <RoleBadge role={preview.role} />
            </p>
          </div>
        </div>

        {/* Details + actions */}
        <div className="space-y-5 p-6 sm:p-8">
          <div className="space-y-2">
            <DetailRow icon={Mail} label="Invitation for">
              <span className="font-mono">{preview.email}</span>
            </DetailRow>
            <DetailRow icon={CalendarClock} label="Valid until">
              {formatExpiry(preview.expiresAt)}
            </DetailRow>
          </div>

          {!isAuthenticated && (
            <div className="space-y-3">
              <Button fullWidth size="lg" onPress={() => goAuth("/register")}>
                Create account <ArrowRight className="size-4" />
              </Button>
              <Button
                fullWidth
                size="lg"
                variant="tertiary"
                onPress={() => goAuth("/login")}
              >
                I already have an account
              </Button>
              <p className="flex items-start justify-center gap-1.5 text-center text-xs leading-relaxed text-muted">
                <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />
                Use {preview.email}. You’ll join this workspace automatically —
                no setup needed.
              </p>
            </div>
          )}

          {isAuthenticated && emailMismatch && (
            <div className="space-y-3">
              <Alert status="warning">
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Title>Different account</Alert.Title>
                  <Alert.Description>
                    You are signed in as {user?.email}, but this invitation is
                    for {preview.email}. Sign in with the invited email to
                    accept.
                  </Alert.Description>
                </Alert.Content>
              </Alert>
              <Button
                fullWidth
                size="lg"
                onPress={() => {
                  pendingInvite.set(token);
                  void logout();
                }}
              >
                Sign out and switch account
              </Button>
            </div>
          )}

          {isAuthenticated && !emailMismatch && (
            <div className="space-y-3">
              <Button
                fullWidth
                size="lg"
                isPending={busy === "accept"}
                isDisabled={busy !== null}
                onPress={() => void accept()}
              >
                <CheckCircle2 className="size-4" />
                Accept invitation
              </Button>
              <Button
                fullWidth
                size="lg"
                variant="tertiary"
                isPending={busy === "decline"}
                isDisabled={busy !== null}
                onPress={() => void decline()}
              >
                Decline
              </Button>
            </div>
          )}
        </div>
      </>
    );
  }

  return (
    <div className="app-canvas flex min-h-screen flex-col text-foreground">
      <header className="flex h-16 items-center justify-between px-5 sm:px-8">
        <AuthBranding size="sm" />
        <ThemeToggle />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 pb-16">
        <Reveal className="w-full max-w-md">
          <Card className="overflow-hidden p-0">{body}</Card>
        </Reveal>
      </main>
    </div>
  );
}

export default function InvitePage() {
  return (
    <Suspense fallback={null}>
      <InviteContent />
    </Suspense>
  );
}
