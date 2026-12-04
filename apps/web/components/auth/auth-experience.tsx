"use client";

import React, { createContext, useCallback, useContext, useRef } from "react";
import { usePathname } from "next/navigation";
import { Button } from "worksphere-ui/button";
import { useTheme } from "../theme/theme-provider";
import { AuthBackground, type AuthSyncWave } from "./auth-background";
import { AuthNavigationProvider } from "./auth-navigation";

const AuthWaveContext = createContext<AuthSyncWave>(() => undefined);
export const useAuthSyncWave = () => useContext(AuthWaveContext);

export function AuthExperience({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const active = pathname === "/login" || pathname === "/register";
  const waveRef = useRef<AuthSyncWave | null>(null);
  const { resolvedTheme, setTheme } = useTheme();
  const triggerSyncWave = useCallback(
    (accent?: boolean) => waveRef.current?.(accent),
    [],
  );
  // Theme Toggle Handler with Circular Transition
  const handleToggleTheme = (e: React.MouseEvent<HTMLButtonElement>) => {
    const nextTheme = resolvedTheme === "dark" ? "light" : "dark";
    triggerSyncWave(true);

    const btn = e.currentTarget;
    const rect = btn.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxRadius = Math.hypot(
      Math.max(cx, window.innerWidth - cx),
      Math.max(cy, window.innerHeight - cy),
    );

    if (document.documentElement.dataset.authNavigation === "native") {
      setTheme(nextTheme);
      return;
    }

    const doc = document as unknown as {
      startViewTransition?: (cb: () => void) => { ready: Promise<void> };
    };
    if (
      doc.startViewTransition &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      const transition = doc.startViewTransition(() => {
        setTheme(nextTheme);
      });
      transition.ready
        .then(() => {
          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${cx}px ${cy}px)`,
                `circle(${maxRadius}px at ${cx}px ${cy}px)`,
              ],
            },
            {
              duration: 500,
              easing: "cubic-bezier(0.16, 1, 0.3, 1)",
              pseudoElement: "::view-transition-new(root)",
            },
          );
        })
        .catch(() => {
          /* Theme already applied if the reveal is interrupted. */
        });
    } else {
      setTheme(nextTheme);
    }
  };

  if (!active) return children;
  return (
    <AuthNavigationProvider>
      <AuthWaveContext.Provider value={triggerSyncWave}>
        <div className="auth-experience relative isolate min-h-dvh overflow-x-clip bg-background">
          <AuthBackground waveRef={waveRef} />
          {children}
          <Button
            variant="unstyled"
            type="button"
            onClick={handleToggleTheme}
            className="theme-btn inline-flex size-9 cursor-pointer items-center justify-center overflow-hidden rounded-[10px] border border-border bg-[var(--bg-surface-translucent)] text-foreground backdrop-blur-[12px] transition-[border-color,background-color,transform] duration-200 ease-[var(--ease-out-expo)] hover:border-ink hover:bg-hover active:scale-[0.94] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none fixed right-[max(16px,env(safe-area-inset-right))] bottom-[max(16px,env(safe-area-inset-bottom))] z-30 sm:right-[max(20px,env(safe-area-inset-right))] sm:bottom-[max(20px,env(safe-area-inset-bottom))]"
            data-interactive
            aria-label="Toggle color theme"
            title="Toggle color theme"
          >
            <svg
              className="absolute size-4 rotate-180 scale-[0.35] opacity-0 transition-[rotate,scale,opacity] duration-[460ms] ease-[var(--ease-spring)] dark:rotate-0 dark:scale-100 dark:opacity-100 motion-reduce:transition-none"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.85"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
            </svg>
            <svg
              className="absolute size-4 rotate-0 scale-100 opacity-100 transition-[rotate,scale,opacity] duration-[460ms] ease-[var(--ease-spring)] dark:-rotate-180 dark:scale-[0.35] dark:opacity-0 motion-reduce:transition-none"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.85"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
            </svg>
          </Button>
        </div>
      </AuthWaveContext.Provider>
    </AuthNavigationProvider>
  );
}
