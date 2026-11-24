"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { getAuthErrorMessage } from "../../lib/auth-config";
import { notify } from "../ui/toast-provider";

type Provider = "google" | "github";
interface OAuthFeedback {
  unavailable: Record<Provider, boolean>;
  markUnavailable: (provider: Provider) => void;
}
const FeedbackContext = createContext<OAuthFeedback | null>(null);

export function OAuthFeedbackProvider({ children }: { children: ReactNode }) {
  // Keep unavailable providers disabled across auth routes, without storing a stale
  // server-configuration result permanently in the browser.
  const [unavailable, setUnavailable] = useState({
    google: false,
    github: false,
  });
  const markUnavailable = useCallback((provider: Provider) => {
    setUnavailable((previous) =>
      previous[provider] ? previous : { ...previous, [provider]: true },
    );
  }, []);
  const value = useMemo(
    () => ({ unavailable, markUnavailable }),
    [unavailable, markUnavailable],
  );
  return (
    <FeedbackContext.Provider value={value}>
      {children}
    </FeedbackContext.Provider>
  );
}

export function useOAuthFeedback(authError?: string) {
  const context = useContext(FeedbackContext);
  if (!context)
    throw new Error(
      "OAuth feedback requires the shared authentication layout.",
    );
  const { unavailable, markUnavailable } = context;
  const notifiedError = useRef<string | undefined>(undefined);

  useEffect(() => {
    const message = getAuthErrorMessage(authError);
    if (!authError || !message || notifiedError.current === authError) return;
    notifiedError.current = authError;
    if (authError === "google_disabled" || authError === "github_disabled") {
      const provider = authError === "google_disabled" ? "google" : "github";
      markUnavailable(provider);
      notify.warning(
        message,
        `${provider === "google" ? "Google" : "GitHub"} unavailable`,
      );
    } else if (authError.endsWith("_cancelled")) {
      notify.info(message, "Sign-in cancelled");
    } else {
      notify.error(message, "Sign-in unsuccessful");
    }
  }, [authError, markUnavailable]);

  // The returned error disables the button on its first render, before effects run.
  return {
    googleUnavailable: unavailable.google || authError === "google_disabled",
    githubUnavailable: unavailable.github || authError === "github_disabled",
  };
}
