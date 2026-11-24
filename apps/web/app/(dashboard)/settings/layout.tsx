"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { User, Shield, AlertTriangle } from "lucide-react";

export default function SettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  const tabs = [
    {
      label: "Profile",
      href: "/settings/profile",
      icon: User,
      description: "Public identity & bio",
    },
    {
      label: "Security",
      href: "/settings/security",
      icon: Shield,
      description: "Password & email",
    },
    {
      label: "Account",
      href: "/settings/account",
      icon: AlertTriangle,
      description: "Deactivation & limits",
    },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-neu-enter">
      {/* Settings Header */}
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-neu-text">
          Settings
        </h1>
        <p className="text-xs sm:text-sm text-neu-muted">
          Manage your personal profile, security credentials, and account
          settings.
        </p>
      </div>

      {/* Neumorphic Navigation Tabs */}
      <div className="flex flex-wrap gap-2 p-1.5 rounded-2xl bg-neu-card shadow-neu-raised-sm border border-neu-border/30">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = pathname === tab.href;

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex-1 min-w-35 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold transition-all select-none ${
                isActive
                  ? "bg-neu-accent text-white dark:text-zinc-950 shadow-neu-button"
                  : "text-neu-muted hover:text-neu-text hover:bg-neu-bg"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="animate-neu-enter">{children}</div>
    </div>
  );
}
