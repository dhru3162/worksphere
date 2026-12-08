"use client";

import { Drawer } from "worksphere-ui/drawer";
import { ScrollArea } from "worksphere-ui/scroll-area";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { io } from "socket.io-client";
import { Breadcrumbs, Button, buttonVariants, Spinner } from "@heroui/react";
import {
  Layers2,
  LayoutDashboard,
  MessagesSquare,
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
import { apiClient, getAccessToken } from "../../lib/api-client";
import { notify } from "../../components/ui/toast-provider";
import { trackChatActivity } from "../../lib/chat-activity";

import { ProfileMenu } from "../../components/layout/profile-menu";
import { ThemeToggle } from "../../components/theme/theme-toggle";
import { WorkspaceSwitcher } from "../../components/workspaces/workspace-switcher";

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  unread?: number;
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
            {active && !item.unread && (
              <span className="absolute right-3 top-1/2 size-1.5 -translate-y-1/2 rounded-full bg-ink" />
            )}
            <Icon
              className={cn(
                "size-4 shrink-0 transition-colors",
                active ? "text-ink" : "text-muted",
              )}
            />
            {item.label}
            {!!item.unread && (
              <span
                aria-label={`${item.unread} unread messages`}
                className="ms-auto rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-accent-foreground"
              >
                {item.unread > 99 ? "99+" : item.unread}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarContent({
  items,
  pathname,
  chatControls,
}: {
  items: NavItem[];
  pathname: string;
  chatControls?: React.ReactNode;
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

      <div className="space-y-3 border-t border-separator pt-4">
        {chatControls}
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
  const onChatPage = pathname === "/chat";
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [chatUnread, setChatUnread] = useState<{
    workspace: string;
    count: number;
  }>();
  const workspaceId = currentWorkspace?.id;
  const unreadCount =
    chatUnread?.workspace === workspaceId ? (chatUnread?.count ?? 0) : 0;

  useEffect(() => {
    if (!isAuthenticated || !workspaceId) return;
    const controller = new AbortController();
    let previous: { count: number; mentions: number } | undefined;
    let pending = false;
    let queued = false;
    let revision = 0;
    function update(count: number, mentions: number, announce: boolean) {
      if (
        announce &&
        !onChatPage &&
        previous !== undefined &&
        (count > previous.count || mentions > previous.mentions) &&
        document.visibilityState === "visible"
      ) {
        const newCount = count - previous.count;
        const newMentions = mentions - previous.mentions;
        notify.info(
          newMentions > 0
            ? newMentions === 1
              ? "You were mentioned in chat."
              : `You have ${newMentions} new mentions.`
            : newCount === 1
              ? "You have a new unread message."
              : `You have ${newCount} new unread messages.`,
          "Chat",
        );
      }
      previous = { count, mentions };
      setChatUnread({ workspace: workspaceId!, count });
    }
    async function refresh() {
      if (controller.signal.aborted || document.visibilityState !== "visible")
        return;
      if (pending) {
        queued = true;
        return;
      }
      pending = true;
      const started = revision;
      try {
        const data = await apiClient<{ count: number; mentions?: number }>(
          "/workspaces/" + encodeURIComponent(workspaceId!) + "/chat/unread",
          {
            signal: controller.signal,
            skipDedup: true,
            reportConnectivity: false,
          },
        );
        if (!controller.signal.aborted && started === revision)
          update(data.count, data.mentions ?? 0, true);
      } catch {
        // An unavailable chat summary should not interrupt navigation.
      } finally {
        pending = false;
        if (queued) {
          queued = false;
          void refresh();
        }
      }
    }
    const onChatUpdate = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          workspace: string;
          count: number;
          mentions?: number;
        }>
      ).detail;
      if (detail?.workspace !== workspaceId) return;
      revision++;
      update(detail.count, detail.mentions ?? 0, false);
    };
    window.addEventListener("worksphere:chat-unread", onChatUpdate);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    const apiBase =
      process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api/v1";
    const socketBase =
      process.env.NEXT_PUBLIC_WS_URL || apiBase.replace(/\/api\/v1\/?$/, "");
    const socket = onChatPage
      ? null
      : io(socketBase.replace(/\/$/, "") + "/chat", {
          transports: ["websocket"],
          auth: (done) => done({ token: getAccessToken(), workspaceId }),
        });
    const stopActivity = socket ? trackChatActivity(socket) : undefined;
    let retryAt = 0;
    socket?.on("connect", refresh);
    socket?.on("chat:changed", refresh);
    socket?.on(
      "connect_error",
      (error: Error & { data?: { retryAfter?: number } }) => {
        retryAt = Date.now() + (error.data?.retryAfter ?? 12) * 1000;
      },
    );
    const interval = window.setInterval(() => {
      void refresh();
      if (
        socket &&
        !socket.active &&
        Date.now() >= retryAt &&
        document.visibilityState === "visible"
      ) {
        socket.connect();
      }
    }, 12_000);
    void refresh();
    return () => {
      controller.abort();
      stopActivity?.();
      socket?.removeAllListeners();
      socket?.disconnect();
      window.clearInterval(interval);
      window.removeEventListener("worksphere:chat-unread", onChatUpdate);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [isAuthenticated, workspaceId, onChatPage]);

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
      label: "Chat",
      href: "/chat",
      icon: MessagesSquare,
      unread: unreadCount,
      match: (path) => path === "/chat",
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
    if (pathname === "/chat") return "Chat";
    return "Workspace";
  })();

  const canInvite =
    currentWorkspace?.userRole === "OWNER" ||
    currentWorkspace?.userRole === "ADMIN";

  return (
    <div className="flex h-dvh overflow-hidden bg-background text-foreground">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "sticky top-0 z-30 hidden h-dvh shrink-0 border-r border-separator bg-surface px-4 py-6 md:block",
          onChatPage ? "w-52 xl:w-58" : "w-60",
        )}
      >
        <SidebarContent
          items={navItems}
          pathname={pathname}
          chatControls={
            onChatPage && (
              <div className="hidden items-center gap-2 lg:flex">
                <ProfileMenu />
                {canInvite && (
                  <Link
                    href="/settings/members"
                    className={buttonVariants({
                      variant: "secondary",
                      size: "sm",
                    })}
                  >
                    <UserPlus aria-hidden="true" className="size-3.5" />
                    Invite people
                  </Link>
                )}
              </div>
            )
          }
        />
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
        <header
          className={cn(
            "relative z-20 flex h-14 shrink-0 items-center justify-between border-b border-separator bg-background px-4 sm:px-6 lg:px-8",
            onChatPage && "lg:hidden",
          )}
        >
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
              {!!unreadCount && (
                <span
                  aria-label={`${unreadCount} unread messages`}
                  className="absolute end-1 top-1 size-2 rounded-full bg-ink"
                />
              )}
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

        {onChatPage ? (
          <main className="grid min-h-0 min-w-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)] overflow-hidden">
            {children}
          </main>
        ) : (
          <ScrollArea
            className="min-h-0 min-w-0 flex-1"
            viewportClassName="h-full"
          >
            <main className="mx-auto min-h-full w-full max-w-[1160px] px-4 pb-16 pt-8 sm:px-8 sm:pt-11">
              {children}
            </main>
          </ScrollArea>
        )}
      </div>
    </div>
  );
}
