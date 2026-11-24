"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useAuthNavigation } from "./auth-navigation";

export function AuthRouteStage({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const stageRef = useRef<HTMLDivElement>(null);
  const navigation = useAuthNavigation();
  const active = pathname === "/login" || pathname === "/register";

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!active || !stage) return;
    // This marker stays on this mounted screen after the native transition ends.
    // Removing the root transition flag must not restart entrance animations.
    if (
      document.documentElement.dataset.authNavigation === "native" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      stage.dataset.authEntry = "none";
    }
    let observer: MutationObserver | undefined;
    const notifyCommit = () => {
      const screen = stage.querySelector<HTMLElement>(
        `[data-auth-screen="${pathname}"]`,
      );
      if (!screen) return false;
      navigation?.committed(pathname);
      observer?.disconnect();
      return true;
    };
    // A pathname can change before a streamed destination screen actually mounts.
    if (!notifyCommit()) {
      observer = new MutationObserver(notifyCommit);
      observer.observe(stage, { childList: true, subtree: true });
    }
    return () => observer?.disconnect();
  }, [active, navigation, pathname]);

  if (!active) return children;
  return (
    <div
      ref={stageRef}
      className="auth-page-stage relative z-[1] min-h-dvh"
      data-auth-route
      data-auth-entry="settle"
    >
      {children}
    </div>
  );
}
