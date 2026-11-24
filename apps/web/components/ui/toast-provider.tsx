"use client";

import React from "react";
import { Toaster, sileo } from "sileo";
import "sileo/styles.css";
import { usePathname } from "next/navigation";
import { useTheme } from "../theme/theme-provider";

// Feature actions share Sileo through one stable notification API.
export const notify = {
  success: (description: string, title = "Success") =>
    sileo.success({ title, description }),
  error: (description: string, title = "Error") =>
    sileo.error({ title, description }),
  info: (description: string, title = "Notice") =>
    sileo.info({ title, description }),
  warning: (description: string, title = "Warning") =>
    sileo.warning({ title, description }),
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const { resolvedTheme } = useTheme();
  const pathname = usePathname();
  const floatingTheme = pathname === "/login" || pathname === "/register";

  return (
    <>
      <Toaster
        position="top-right"
        theme={resolvedTheme}
        offset={floatingTheme ? { bottom: 72, right: 8 } : undefined}
        options={{ fill: "var(--bg-surface)", duration: 5000 }}
      />
      {children}
    </>
  );
}
