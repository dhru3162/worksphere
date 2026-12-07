"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { buttonVariants } from "@heroui/react";
import {
  AlertTriangle,
  Briefcase,
  Shield,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useWorkspace } from "../../../hooks/use-workspace";
import { cn } from "../../../lib/cn";
import { PageHeader } from "../../../components/ui/page-header";

interface SettingsLink {
  label: string;
  href: string;
  icon: LucideIcon;
}

const WORKSPACE_LINKS: SettingsLink[] = [
  { label: "General", href: "/settings/workspace", icon: Briefcase },
  { label: "Members", href: "/settings/members", icon: Users },
];

const ACCOUNT_LINKS: SettingsLink[] = [
  { label: "Profile", href: "/settings/profile", icon: User },
  { label: "Security", href: "/settings/security", icon: Shield },
  { label: "Account", href: "/settings/account", icon: AlertTriangle },
];

function NavGroup({
  title,
  links,
  pathname,
}: {
  title: string;
  links: SettingsLink[];
  pathname: string;
}) {
  return (
    <div className="space-y-1">
      <p className="px-3 pb-2 font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-subtle">
        {title}
      </p>
      {links?.map((link) => {
        const Icon = link.icon;
        const active = pathname === link.href;
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={buttonVariants({
              variant: active ? "secondary" : "ghost",
              className:
                "relative w-full justify-start gap-2.5 px-3 text-[13.5px] font-medium transition-colors duration-200",
            })}
          >
            <Icon
              className={cn("size-4", active ? "text-ink" : "text-muted")}
            />
            {link.label}
            {active && <span className="ml-auto size-1 rounded-full bg-ink" />}
          </Link>
        );
      })}
    </div>
  );
}

export default function SettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { currentWorkspace } = useWorkspace();

  return (
    <div className="space-y-9">
      <PageHeader
        title="Settings"
        description="Manage your workspace, its people and your own account."
      />

      <div className="flex flex-col gap-6 lg:flex-row lg:gap-10">
        <aside className="shrink-0 space-y-6 lg:sticky lg:top-20 lg:w-50 lg:self-start">
          {currentWorkspace && (
            <NavGroup
              title="Workspace"
              links={WORKSPACE_LINKS}
              pathname={pathname}
            />
          )}
          <NavGroup title="Account" links={ACCOUNT_LINKS} pathname={pathname} />
        </aside>

        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
