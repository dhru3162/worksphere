"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@heroui/react";
import { getGoogleAuthUrl, googleAuthEnabled } from "../../lib/auth-config";
import { Loader2 } from "lucide-react";
import { notify } from "../ui/toast-provider";

export interface GoogleAuthButtonProps {
  intent: "login" | "signup";
  unavailable?: boolean;
}

export function GoogleAuthButton({
  intent,
  unavailable = false,
}: GoogleAuthButtonProps) {
  const [redirecting, setRedirecting] = useState(false);
  const launching = useRef(false);

  useEffect(() => {
    const reset = () => {
      launching.current = false;
      setRedirecting(false);
    };
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  if (!googleAuthEnabled) return null;

  const startGoogleAuth = () => {
    const url = getGoogleAuthUrl(intent);
    if (!url || unavailable || launching.current) return;
    launching.current = true;
    setRedirecting(true);
    try {
      window.location.assign(url);
    } catch {
      launching.current = false;
      setRedirecting(false);
      notify.error(
        "Couldn't open Google sign-in. Please try again.",
        "Sign-in unsuccessful",
      );
    }
  };

  return (
    <Button
      variant="secondary"
      className="google-auth-button cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 aria-busy:cursor-wait"
      onPress={startGoogleAuth}
      isDisabled={redirecting || unavailable}
      aria-busy={redirecting}
      title={
        unavailable
          ? "Google sign-in is currently unavailable. Please use another sign-in method."
          : undefined
      }
    >
      {redirecting ? (
        <Loader2 size={17} className="animate-spin" aria-hidden="true" />
      ) : (
        <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="currentColor"
            d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02v2.51h3.24c1.89-1.74 2.98-4.3 2.98-7.36Z"
          />
          <path
            fill="currentColor"
            d="M12 22c2.7 0 4.96-.9 6.62-2.41l-3.24-2.51c-.9.6-2.05.97-3.38.97-2.6 0-4.8-1.76-5.59-4.12H3.07v2.59A10 10 0 0 0 12 22Z"
          />
          <path
            fill="currentColor"
            d="M6.41 13.93A6 6 0 0 1 6.1 12c0-.67.11-1.32.31-1.93V7.48H3.07A10 10 0 0 0 2 12c0 1.61.39 3.13 1.07 4.52l3.34-2.59Z"
          />
          <path
            fill="currentColor"
            d="M12 5.95c1.47 0 2.78.51 3.82 1.51l2.87-2.87A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.93 5.48l3.34 2.59C7.2 7.71 9.4 5.95 12 5.95Z"
          />
        </svg>
      )}
      {unavailable
        ? "Google unavailable"
        : redirecting
          ? "Continuing to Google…"
          : intent === "signup"
            ? "Sign up with Google"
            : "Sign in with Google"}
    </Button>
  );
}
