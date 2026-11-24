"use client";

import React from "react";
import Link from "next/link";
import { useAuth } from "../../../hooks/use-auth";
import { UserAvatar } from "../../../components/ui/user-avatar";
import {
  ShieldCheck,
  Smartphone,
  LogOut,
  Users,
  Settings,
  FolderGit2,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  Calendar,
  Lock,
  Layers,
  Clock,
} from "lucide-react";

export default function DashboardPage() {
  const { user, logout, logoutAll, isLoading } = useAuth();

  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  });

  return (
    <div className="space-y-8 animate-neu-enter">
      {/* Welcome Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/30 relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative z-10">
          <div className="flex items-center gap-5">
            <UserAvatar
              src={user?.avatarUrl}
              userId={user?.id}
              name={user?.name}
              email={user?.email}
              size="xl"
              shape="rounded"
              isCurrentUser={true}
              className="shadow-neu-inset"
            />

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Authenticated Session
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] text-neu-muted font-medium">
                  <Calendar className="w-3.5 h-3.5" />
                  {today}
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-neu-text">
                Welcome back, {user?.name || "User"}
              </h1>
              <p className="text-xs sm:text-sm text-neu-muted max-w-xl leading-relaxed">
                WorkSphere Enterprise Platform — Unified collaboration, project
                tracking, and secure multi-device sessions.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-auto">
            <Link
              href="/settings/profile"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-semibold bg-neu-card shadow-neu-raised-sm hover:shadow-neu-raised active:shadow-neu-button-pressed text-neu-text border border-neu-border/30 transition-all cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-neu-accent" />
              <span>Edit Profile</span>
            </Link>

            <Link
              href="/users"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-semibold bg-neu-accent text-white dark:text-zinc-950 shadow-neu-button active:shadow-neu-button-pressed transition-all cursor-pointer"
            >
              <Users className="w-3.5 h-3.5" />
              <span>Explore Team</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Projects */}
        <div className="p-5 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/30 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-neu-muted uppercase tracking-wider">
              Active Projects
            </span>
            <div className="p-2 rounded-xl bg-neu-card shadow-neu-inset text-neu-accent">
              <FolderGit2 className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-2xl font-black text-neu-text">3</p>
            <p className="text-[11px] text-emerald-500 font-semibold flex items-center gap-1 mt-0.5">
              <Sparkles className="w-3 h-3" />
              All systems operational
            </p>
          </div>
        </div>

        {/* Metric 2: Open Tasks */}
        <div className="p-5 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/30 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-neu-muted uppercase tracking-wider">
              Pending Tasks
            </span>
            <div className="p-2 rounded-xl bg-neu-card shadow-neu-inset text-indigo-500">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-2xl font-black text-neu-text">12</p>
            <p className="text-[11px] text-neu-muted font-medium flex items-center gap-1 mt-0.5">
              <Clock className="w-3 h-3" />4 tasks due this week
            </p>
          </div>
        </div>

        {/* Metric 3: Team Collaborators */}
        <Link
          href="/users"
          className="p-5 rounded-3xl bg-neu-card shadow-neu-raised hover:shadow-neu-raised-lg border border-neu-border/30 transition-all space-y-3 group cursor-pointer block"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-neu-muted uppercase tracking-wider group-hover:text-neu-accent transition-colors">
              Team Directory
            </span>
            <div className="p-2 rounded-xl bg-neu-card shadow-neu-inset text-amber-500 group-hover:text-neu-accent transition-colors">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-2xl font-black text-neu-text">Discover</p>
            <p className="text-[11px] text-neu-accent font-semibold flex items-center gap-1 mt-0.5">
              <span>View collaborators</span>
              <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
            </p>
          </div>
        </Link>

        {/* Metric 4: Session Security */}
        <div className="p-5 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/30 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-neu-muted uppercase tracking-wider">
              Session Security
            </span>
            <div className="p-2 rounded-xl bg-neu-card shadow-neu-inset text-emerald-500">
              <Lock className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-2xl font-black text-neu-text">Active</p>
            <p className="text-[11px] text-emerald-500 font-semibold flex items-center gap-1 mt-0.5">
              <ShieldCheck className="w-3 h-3" />
              Argon2id + HttpOnly
            </p>
          </div>
        </div>
      </div>

      {/* Main Dashboard Content: Projects & Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Workspace Projects Overview */}
        <div className="lg:col-span-2 p-6 sm:p-7 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/30 space-y-5">
          <div className="flex items-center justify-between border-b border-neu-border/30 pb-4">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-neu-accent" />
              <h2 className="text-base font-extrabold text-neu-text">
                Active Projects & Workstreams
              </h2>
            </div>
            <span className="text-[11px] text-neu-muted font-semibold">
              3 Projects
            </span>
          </div>

          <div className="space-y-3">
            {/* Project 1 */}
            <div className="p-4 rounded-2xl bg-neu-bg shadow-neu-inset border border-neu-border/20 space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold text-neu-text">
                    Enterprise Modular Monolith API
                  </h3>
                  <p className="text-[11px] text-neu-muted">
                    NestJS, PostgreSQL Prisma ORM, Redis session queues
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/10 text-indigo-500 border border-indigo-500/20">
                  In Progress
                </span>
              </div>
              <div className="w-full bg-neu-card h-2 rounded-full overflow-hidden shadow-neu-inset">
                <div className="bg-indigo-500 h-full rounded-full w-4/5" />
              </div>
            </div>

            {/* Project 2 */}
            <div className="p-4 rounded-2xl bg-neu-bg shadow-neu-inset border border-neu-border/20 space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold text-neu-text">
                    WorkSphere Web Portal
                  </h3>
                  <p className="text-[11px] text-neu-muted">
                    Next.js App Router, Tailwind CSS v4, neumorphic design
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                  Active
                </span>
              </div>
              <div className="w-full bg-neu-card h-2 rounded-full overflow-hidden shadow-neu-inset">
                <div className="bg-emerald-500 h-full rounded-full w-[90%]" />
              </div>
            </div>

            {/* Project 3 */}
            <div className="p-4 rounded-2xl bg-neu-bg shadow-neu-inset border border-neu-border/20 space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold text-neu-text">
                    Cloud Storage & Profile Avatars
                  </h3>
                  <p className="text-[11px] text-neu-muted">
                    Backblaze B2 S3 private bucket, 15-min signed URLs
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-500 border border-amber-500/20">
                  Completed
                </span>
              </div>
              <div className="w-full bg-neu-card h-2 rounded-full overflow-hidden shadow-neu-inset">
                <div className="bg-amber-500 h-full rounded-full w-full" />
              </div>
            </div>
          </div>
        </div>

        {/* Quick Navigation & Multi-Device Sessions */}
        <div className="space-y-6">
          {/* Quick Actions Card */}
          <div className="p-6 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/30 space-y-4">
            <h2 className="text-sm font-extrabold text-neu-text flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-neu-accent" />
              <span>Quick Shortcuts</span>
            </h2>

            <div className="space-y-2">
              <Link
                href="/settings/profile"
                className="flex items-center justify-between p-3 rounded-2xl bg-neu-bg shadow-neu-inset hover:bg-neu-bg/80 text-xs font-semibold text-neu-text transition-all group"
              >
                <span>Profile & Avatar</span>
                <ArrowRight className="w-3.5 h-3.5 text-neu-muted group-hover:text-neu-accent group-hover:translate-x-1 transition-all" />
              </Link>

              <Link
                href="/users"
                className="flex items-center justify-between p-3 rounded-2xl bg-neu-bg shadow-neu-inset hover:bg-neu-bg/80 text-xs font-semibold text-neu-text transition-all group"
              >
                <span>Team Directory</span>
                <ArrowRight className="w-3.5 h-3.5 text-neu-muted group-hover:text-neu-accent group-hover:translate-x-1 transition-all" />
              </Link>

              <Link
                href="/settings/security"
                className="flex items-center justify-between p-3 rounded-2xl bg-neu-bg shadow-neu-inset hover:bg-neu-bg/80 text-xs font-semibold text-neu-text transition-all group"
              >
                <span>Security & Password</span>
                <ArrowRight className="w-3.5 h-3.5 text-neu-muted group-hover:text-neu-accent group-hover:translate-x-1 transition-all" />
              </Link>
            </div>
          </div>

          {/* Session Security Card */}
          <div className="p-6 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/30 space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-2xl bg-neu-card shadow-neu-inset text-neu-accent">
                <Smartphone className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-neu-text">
                  Multi-Device Sessions
                </h3>
                <p className="text-[10px] text-neu-muted">
                  PostgreSQL Session Control
                </p>
              </div>
            </div>

            <p className="text-xs text-neu-muted leading-relaxed">
              Refresh tokens are securely hashed with SHA-256 and rotated on
              each request.
            </p>

            <div className="pt-1 space-y-2">
              <button
                type="button"
                onClick={() => logoutAll()}
                disabled={isLoading}
                className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-rose-500 bg-rose-500/10 hover:bg-rose-500/20 active:scale-95 transition-all cursor-pointer"
              >
                Revoke All Device Sessions
              </button>

              <button
                type="button"
                onClick={() => logout()}
                disabled={isLoading}
                className="w-full py-2 px-4 rounded-xl text-xs font-semibold text-neu-muted hover:text-neu-text bg-neu-card shadow-neu-raised-sm hover:shadow-neu-raised transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out This Device</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
