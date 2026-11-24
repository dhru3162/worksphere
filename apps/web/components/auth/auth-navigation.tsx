"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";

interface NativeTransition {
  finished: Promise<void>;
  ready: Promise<void>;
  skipTransition: () => void;
}
interface TransitionDocument {
  startViewTransition?: (update: () => Promise<void>) => NativeTransition;
}
interface PendingNavigation {
  destination: string;
  resolve: () => void;
  transition?: NativeTransition;
  timer?: ReturnType<typeof setTimeout>;
}
interface AuthNavigation {
  navigate: (href: string) => void;
  committed: (pathname: string) => void;
}
const NavigationContext = createContext<AuthNavigation | null>(null);
const isAuthRoute = (pathname: string) =>
  pathname === "/login" || pathname === "/register";
export const useAuthNavigation = () => useContext(NavigationContext);

export function AuthNavigationProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pending = useRef<PendingNavigation | null>(null);

  const release = useCallback((navigation: PendingNavigation) => {
    navigation.resolve();
    if (navigation.timer) clearTimeout(navigation.timer);
    if (pending.current !== navigation) return;
    pending.current = null;
    delete document.documentElement.dataset.authNavigation;
  }, []);

  useEffect(
    () => () => {
      const navigation = pending.current;
      if (!navigation) return;
      navigation.transition?.skipTransition();
      release(navigation);
    },
    [release],
  );

  const committed = useCallback((pathname: string) => {
    if (pending.current?.destination === pathname) pending.current.resolve();
  }, []);

  const navigate = useCallback(
    (href: string) => {
      if (pending.current) return;
      const destination = new URL(href, window.location.href);
      const doc = document as unknown as TransitionDocument;
      if (
        destination.origin !== window.location.origin ||
        !isAuthRoute(window.location.pathname) ||
        !isAuthRoute(destination.pathname) ||
        destination.pathname === window.location.pathname ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
        !doc.startViewTransition
      ) {
        router.push(href);
        return;
      }

      let resolveCommit = () => {};
      const commit = new Promise<void>((resolve) => {
        resolveCommit = resolve;
      });
      const navigation: PendingNavigation = {
        destination: destination.pathname,
        resolve: resolveCommit,
      };
      pending.current = navigation;
      document.documentElement.dataset.authNavigation = "native";
      let pushed = false;
      try {
        const transition = doc.startViewTransition(() => {
          pushed = true;
          router.push(href);
          return commit;
        });
        navigation.transition = transition;
        // Resolve/skip a slow capture or route load rather than trapping the UI behind snapshots.
        navigation.timer = setTimeout(() => {
          transition.skipTransition();
          release(navigation);
        }, 1800);
        void transition.ready.catch(() => undefined);
        void transition.finished
          .catch(() => undefined)
          .finally(() => release(navigation));
      } catch {
        release(navigation);
        if (!pushed) router.push(href);
      }
    },
    [release, router],
  );

  const value = useMemo(() => ({ navigate, committed }), [navigate, committed]);
  return (
    <NavigationContext.Provider value={value}>
      {children}
    </NavigationContext.Provider>
  );
}
