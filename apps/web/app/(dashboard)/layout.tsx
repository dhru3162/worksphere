"use client";

import { Drawer } from "worksphere-ui/drawer";
import { ScrollArea } from "worksphere-ui/scroll-area";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { Breadcrumbs, Button, buttonVariants, Spinner } from "@heroui/react";
import {
  Layers2,
  LayoutDashboard,
  Menu,
  Settings,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "../../hooks/use-auth";
import { useWorkspace } from "../../hooks/use-workspace";
import { pendingInvite } from "../../lib/pending-invite";
import { cn } from "../../lib/cn";

import { ProfileMenu } from "../../components/layout/profile-menu";
import { ThemeToggle } from "../../components/theme/theme-toggle";
import { WorkspaceSwitcher } from "../../components/workspaces/workspace-switcher";

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  match: (pathname: string) => boolean;
}

function SidebarNav({
  items,
  pathname,
}: {
  items: NavItem[];
  pathname: string;
}) {
  return (
    <nav className="space-y-0.5" aria-label="Primary">
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.match(pathname);
        return (
          <Link
            key={item.label}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={buttonVariants({
              variant: active ? "secondary" : "ghost",
              className:
                "relative w-full justify-start gap-2.5 px-2.5 text-[13.5px] font-medium transition-colors duration-200",
            })}
          >
            {active && (
              <span className="absolute right-3 top-1/2 size-1.5 -translate-y-1/2 rounded-full bg-ink" />
            )}
            <Icon
              className={cn(
                "size-4 shrink-0 transition-colors",
                active ? "text-ink" : "text-muted",
              )}
            />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarContent({
  items,
  pathname,
}: {
  items: NavItem[];
  pathname: string;
}) {
  return (
    <div className="flex h-full flex-col justify-between gap-6">
      <div className="space-y-6">
        <div className="px-2 pt-1">
          <Link
            href="/dashboard"
            className="flex items-center gap-2.5"
            aria-label="WorkSphere home"
          >
            <span className="flex size-8 items-center justify-center rounded-control bg-foreground text-background">
              <Layers2 className="size-4" />
            </span>
            <span className="text-base font-semibold tracking-tight">
              WorkSphere
            </span>
          </Link>
        </div>
        <WorkspaceSwitcher variant="sidebar" />
        <div className="space-y-1.5">
          <p className="px-2.5 pb-2 font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-subtle">
            Menu
          </p>
          <SidebarNav items={items} pathname={pathname} />
        </div>
      </div>

      <div className="border-t border-separator pt-4">
        <ThemeToggle variant="row" />
      </div>
    </div>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isAuthenticated, isLoading, isServerReachable } = useAuth();
  const {
    workspaces,
    currentWorkspace,
    isLoading: workspacesLoading,
    error: workspaceError,
  } = useWorkspace();
  const router = useRouter();
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && !isAuthenticated && isServerReachable) {
      router.push("/login");
    }
  }, [isLoading, isAuthenticated, isServerReachable, router]);

  // Post-login routing: a pending invitation wins; otherwise anyone without a
  // workspace is sent through onboarding. Invited users never reach onboarding.
  const mustOnboard =
    isAuthenticated &&
    !workspacesLoading &&
    !workspaceError &&
    workspaces.length === 0;

  useEffect(() => {
    if (!isAuthenticated || workspacesLoading) return;
    const waiting = pendingInvite.get();
    if (waiting) {
      router.replace(`/invite?token=${encodeURIComponent(waiting)}`);
      return;
    }
    if (mustOnboard) {
      router.replace("/onboarding");
    }
  }, [isAuthenticated, workspacesLoading, mustOnboard, router]);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  if (isLoading || (isAuthenticated && (workspacesLoading || mustOnboard))) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex items-center gap-3 text-sm text-muted">
          <Spinner size="sm" />
          Loading your workspace…
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  const navItems: NavItem[] = [
    {
      label: "Dashboard",
      href: "/dashboard",
      icon: LayoutDashboard,
      match: (p) => p === "/dashboard",
    },
    {
      label: "Team",
      href: "/users",
      icon: Users,
      match: (p) => p.startsWith("/users"),
    },
    {
      label: "Settings",
      href: "/settings",
      icon: Settings,
      match: (p) => p.startsWith("/settings"),
    },
  ];

  const pageTitle = (() => {
    if (pathname === "/dashboard") return "Overview";
    if (pathname.startsWith("/users")) return "Team directory";
    if (pathname.startsWith("/settings")) return "Settings";
    return "Workspace";
  })();

  const canInvite =
    currentWorkspace?.userRole === "OWNER" ||
    currentWorkspace?.userRole === "ADMIN";

  return (
    <div className="flex h-dvh overflow-hidden bg-background text-foreground">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 z-30 hidden h-dvh w-60 shrink-0 border-r border-separator bg-surface px-4 py-6 md:block">
        <SidebarContent items={navItems} pathname={pathname} />
      </aside>

      {/* Mobile navigation */}
      <Drawer isOpen={drawerOpen} onOpenChange={setDrawerOpen}>
        <Drawer.Backdrop>
          <Drawer.Content placement="left">
            <Drawer.Dialog
              className="w-72 max-w-[85vw]"
              aria-label="Workspace navigation"
            >
              <Drawer.Header>
                <Drawer.Heading>Navigation</Drawer.Heading>
                <Drawer.CloseTrigger />
              </Drawer.Header>
              <Drawer.Body>
                <SidebarContent items={navItems} pathname={pathname} />
              </Drawer.Body>
            </Drawer.Dialog>
          </Drawer.Content>
        </Drawer.Backdrop>
      </Drawer>

      {/* Main column */}
      <div className="flex h-dvh min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header className="relative z-20 flex h-14 shrink-0 items-center justify-between border-b border-separator bg-background px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              isIconOnly
              variant="ghost"
              size="sm"
              aria-label="Open menu"
              className="md:hidden"
              onPress={() => setDrawerOpen(true)}
            >
              <Menu className="size-5" />
            </Button>
            <Breadcrumbs className="min-w-0">
              <Breadcrumbs.Item className="hidden max-w-40 truncate sm:inline-flex">
                {currentWorkspace?.name ?? "WorkSphere"}
              </Breadcrumbs.Item>
              <Breadcrumbs.Item>{pageTitle}</Breadcrumbs.Item>
            </Breadcrumbs>
          </div>

          <div className="flex items-center gap-3">
            {canInvite && (
              <Link
                href="/settings/members"
                className={buttonVariants({
                  variant: "primary",
                  size: "sm",
                  className: "hidden sm:inline-flex",
                })}
              >
                <UserPlus className="size-3.5" />
                Invite people
              </Link>
            )}
            <ProfileMenu />
          </div>
        </header>

        <ScrollArea
          className="min-h-0 min-w-0 flex-1"
          viewportClassName="h-full"
        >
          <main className="mx-auto min-h-full w-full max-w-[1160px] px-4 pb-16 pt-8 sm:px-8 sm:pt-11">
            {children}
          </main>
        </ScrollArea>
      </div>
    </div>
  );
}
