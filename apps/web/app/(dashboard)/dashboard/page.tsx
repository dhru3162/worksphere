"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { buttonVariants, Card, ProgressCircle, Skeleton } from "@heroui/react";
import {
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  CheckCircle2,
  Circle,
  FolderKanban,
  Mail,
  Settings,
  ShieldCheck,
  UserCircle,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "../../../hooks/use-auth";
import { useWorkspace } from "../../../hooks/use-workspace";
import { invitationsApi, membersApi } from "../../../lib/api/invitations";
import { cn } from "../../../lib/cn";
import { UserAvatar } from "../../../components/ui/user-avatar";
import { RoleBadge } from "../../../components/rbac/role-badge";
import { StatCard } from "../../../components/ui/stat-card";
import { WorkspaceMark } from "../../../components/ui/workspace-mark";
import { Reveal, Stagger } from "../../../components/ui/motion";
import type { WorkspaceMember } from "../../../types/invitation";

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function QuickAction({
  href,
  icon: Icon,
  title,
  description,
}: {
  href: string;
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-3 rounded-control border border-border bg-surface-secondary/50 p-3 outline-none transition-all duration-200 hover:-translate-y-0.5 hover:border-ink/40 hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-focus"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-control bg-soft text-ink transition-transform duration-200 group-hover:scale-110">
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{title}</span>
        <span className="block truncate text-xs text-muted">{description}</span>
      </span>
      <ArrowUpRight className="size-4 shrink-0 text-muted transition-all duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink" />
    </Link>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { workspaces, currentWorkspace, selectWorkspace } = useWorkspace();

  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [pending, setPending] = useState<number | null>(null);
  const [loadingMembers, setLoadingMembers] = useState(true);

  const workspaceId = currentWorkspace?.id;
  const role = currentWorkspace?.userRole;
  const isManager = role === "OWNER" || role === "ADMIN";

  useEffect(() => {
    if (!workspaceId) return;
    let cancelled = false;
    setLoadingMembers(true);

    membersApi
      .list(workspaceId)
      .then((data) => !cancelled && setMembers(data))
      .catch(() => !cancelled && setMembers([]))
      .finally(() => !cancelled && setLoadingMembers(false));

    if (isManager) {
      invitationsApi
        .list(workspaceId)
        .then((data) => !cancelled && setPending(data.length))
        .catch(() => !cancelled && setPending(null));
    } else {
      setPending(null);
    }

    return () => {
      cancelled = true;
    };
  }, [workspaceId, isManager, currentWorkspace?.memberCount]);

  if (!currentWorkspace || !role) return null;

  const firstName = user?.name?.split(" ")[0] ?? "there";
  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  const checklist = [
    {
      done: currentWorkspace.memberCount > 1,
      label: "Invite your first teammate",
      href: "/settings/members",
      show: isManager,
    },
    {
      done: Boolean(currentWorkspace.description),
      label: "Describe what this workspace is for",
      href: "/settings/workspace",
      show: isManager,
    },
    {
      done: Boolean(user?.avatarUrl),
      label: "Add a profile photo",
      href: "/settings/profile",
      show: true,
    },
    {
      done: currentWorkspace.projectCount > 0,
      label: "Start your first project",
      href: "/dashboard",
      show: isManager,
    },
  ].filter((item) => item.show);

  const completed = checklist.filter((item) => item.done).length;
  const progress = checklist.length
    ? Math.round((completed / checklist.length) * 100)
    : 100;

  return (
    <div className="space-y-6">
      {/* Hero */}
      <Reveal>
        <Card className="relative overflow-hidden p-6 sm:p-8">
          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-4">
              <WorkspaceMark name={currentWorkspace.name} size="lg" />
              <div className="min-w-0">
                <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-subtle">
                  {today}
                </p>
                <h1 className="font-(family-name:--font-display) text-[42px] font-normal leading-none sm:text-[52px] mt-1 tracking-tight">
                  {greeting()}, <span className="text-ink">{firstName}</span>
                </h1>
                <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
                  <span className="truncate font-medium text-foreground">
                    {currentWorkspace.name}
                  </span>
                  <RoleBadge role={role} />
                </p>
                {currentWorkspace.description && (
                  <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">
                    {currentWorkspace.description}
                  </p>
                )}
                <div className="mt-5 flex flex-wrap items-center gap-2">
                  {isManager && (
                    <Link
                      href="/settings/members"
                      className={buttonVariants({ variant: "primary" })}
                    >
                      <UserPlus className="size-4" />
                      Invite people
                    </Link>
                  )}
                  <Link
                    href="/settings/workspace"
                    className={buttonVariants({ variant: "secondary" })}
                  >
                    Workspace settings
                  </Link>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-4 self-start rounded-card border border-border bg-background p-4 lg:self-auto">
              <div className="relative">
                <ProgressCircle
                  aria-label="Setup progress"
                  size="lg"
                  value={progress}
                >
                  <ProgressCircle.Track>
                    <ProgressCircle.TrackCircle />
                    <ProgressCircle.FillCircle />
                  </ProgressCircle.Track>
                </ProgressCircle>
                <span className="absolute inset-0 grid place-items-center text-xs font-bold tabular-nums">
                  {progress}%
                </span>
              </div>
              <div>
                <p className="text-sm font-semibold">
                  {progress === 100 ? "All set" : "Setup progress"}
                </p>
                <p className="text-xs text-muted">
                  {completed} of {checklist.length} steps done
                </p>
              </div>
            </div>
          </div>
        </Card>
      </Reveal>

      {/* KPIs */}
      <Stagger
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
        childClassName="h-full"
        start={100}
      >
        <StatCard
          icon={Users}
          label="Members"
          value={currentWorkspace.memberCount}
          hint="People with access"
          href="/settings/members"
        />
        <StatCard
          icon={FolderKanban}
          label="Projects"
          value={currentWorkspace.projectCount}
          hint={
            currentWorkspace.projectCount === 0
              ? "None yet"
              : "In this workspace"
          }
        />
        {isManager ? (
          <StatCard
            icon={Mail}
            label="Pending invites"
            value={pending ?? "–"}
            hint="Waiting to be accepted"
            href="/settings/members"
          />
        ) : (
          <StatCard
            icon={ShieldCheck}
            label="Your access"
            value={role.charAt(0) + role.slice(1).toLowerCase()}
            hint="Role in this workspace"
          />
        )}
        <StatCard
          icon={Briefcase}
          label="Workspaces"
          value={workspaces.length}
          hint="You belong to"
        />
      </Stagger>

      {/* Bento */}
      <Reveal delay={260}>
        <div className="grid gap-4 lg:grid-cols-3">
          {/* Team */}
          <Card className="gap-4 p-5 sm:p-6 lg:col-span-2 lg:row-span-2">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold tracking-tight">
                  Your team
                </h2>
                <p className="text-xs text-muted">
                  Everyone in {currentWorkspace.name}
                </p>
              </div>
              <Link
                href="/settings/members"
                className="group inline-flex items-center gap-1 text-sm font-medium text-ink"
              >
                {isManager ? "Manage" : "View all"}
                <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
            </div>

            {loadingMembers ? (
              <div className="space-y-2" aria-busy="true">
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-12 rounded-control" />
                ))}
              </div>
            ) : (
              <ul className="divide-y divide-separator">
                {members.slice(0, 7).map((m, index) => (
                  <li
                    key={m.userId}
                    className="flex animate-in items-center gap-3 py-2.5 duration-300 fade-in slide-in-from-left-2 fill-mode-backwards"
                    style={{ animationDelay: `${300 + index * 50}ms` }}
                  >
                    <UserAvatar
                      src={m.user.avatarUrl}
                      name={m.user.name}
                      email={m.user.email}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {m.user.name}
                        {m.userId === user?.id && (
                          <span className="ml-1.5 text-xs font-normal text-muted">
                            (you)
                          </span>
                        )}
                      </p>
                      <p className="truncate text-xs text-muted">
                        {m.user.email}
                      </p>
                    </div>
                    <RoleBadge role={m.role} />
                  </li>
                ))}
                {members.length > 7 && (
                  <li className="pt-3 text-xs text-muted">
                    + {members.length - 7} more
                  </li>
                )}
              </ul>
            )}
          </Card>

          {/* Quick actions */}
          <Card className="gap-3 p-5 sm:p-6">
            <h2 className="text-base font-bold tracking-tight">
              Quick actions
            </h2>
            <div className="space-y-2">
              {isManager && (
                <QuickAction
                  href="/settings/members"
                  icon={UserPlus}
                  title="Invite people"
                  description="Add teammates with the right access"
                />
              )}
              <QuickAction
                href="/settings/workspace"
                icon={Settings}
                title="Workspace settings"
                description="Name, details and ownership"
              />
              <QuickAction
                href="/settings/profile"
                icon={UserCircle}
                title="Your profile"
                description="Photo, bio and security"
              />
            </div>
          </Card>

          {/* Checklist */}
          <Card className="gap-3 p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold tracking-tight">
                Get started
              </h2>
              <span className="text-xs font-semibold tabular-nums text-muted">
                {completed}/{checklist.length}
              </span>
            </div>
            <ul className="space-y-0.5">
              {checklist.map((item) => (
                <li key={item.label}>
                  <Link
                    href={item.href}
                    className="flex items-center gap-3 rounded-control px-2 py-2 outline-none transition-colors hover:bg-default focus-visible:bg-default"
                  >
                    {item.done ? (
                      <CheckCircle2 className="size-4.5 shrink-0 text-success" />
                    ) : (
                      <Circle className="size-4.5 shrink-0 text-muted" />
                    )}
                    <span
                      className={cn(
                        "text-sm",
                        item.done
                          ? "text-muted line-through"
                          : "font-medium text-foreground",
                      )}
                    >
                      {item.label}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>

          {/* Other workspaces */}
          {workspaces.length > 1 && (
            <Card className="gap-3 p-5 sm:p-6 lg:col-span-3">
              <h2 className="text-base font-bold tracking-tight">
                Switch workspace
              </h2>
              <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {workspaces
                  .filter((ws) => ws.id !== currentWorkspace.id)
                  .slice(0, 6)
                  .map((ws) => (
                    <li key={ws.id}>
                      <button
                        type="button"
                        onClick={() => selectWorkspace(ws)}
                        className="group flex w-full cursor-pointer items-center gap-3 rounded-control border border-border p-3 text-left outline-none transition-all duration-200 hover:-translate-y-0.5 hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-focus"
                      >
                        <WorkspaceMark name={ws.name} size="md" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">
                            {ws.name}
                          </span>
                          <span className="block text-xs text-muted">
                            {ws.memberCount}{" "}
                            {ws.memberCount === 1 ? "member" : "members"}
                          </span>
                        </span>
                        <ArrowRight className="size-3.5 text-muted transition-transform duration-200 group-hover:translate-x-0.5" />
                      </button>
                    </li>
                  ))}
              </ul>
            </Card>
          )}
        </div>
      </Reveal>
    </div>
  );
}
