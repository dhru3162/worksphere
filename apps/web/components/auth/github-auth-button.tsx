"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@heroui/react";
import { getGithubAuthUrl, githubAuthEnabled } from "../../lib/auth-config";
import { notify } from "../ui/toast-provider";

export function GithubAuthButton({
  intent,
  unavailable = false,
}: {
  intent: "login" | "signup";
  unavailable?: boolean;
}) {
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
  if (!githubAuthEnabled) return null;
  const start = () => {
    const url = getGithubAuthUrl(intent);
    if (!url || unavailable || launching.current) return;
    launching.current = true;
    setRedirecting(true);
    try {
      window.location.assign(url);
    } catch {
      launching.current = false;
      setRedirecting(false);
      notify.error(
        "Couldn't open GitHub sign-in. Please try again.",
        "Sign-in unsuccessful",
      );
    }
  };
  return (
    <Button
      variant="secondary"
      className="google-auth-button cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 aria-busy:cursor-wait"
      onPress={start}
      isDisabled={redirecting || unavailable}
      aria-busy={redirecting}
      title={
        unavailable
          ? "GitHub sign-in is currently unavailable. Please use another sign-in method."
          : undefined
      }
    >
      {redirecting ? (
        <Loader2 size={17} className="animate-spin" aria-hidden="true" />
      ) : (
        <svg
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M12 .75a11.25 11.25 0 0 0-3.558 21.923c.563.104.77-.244.77-.542 0-.267-.01-.974-.015-1.911-3.13.68-3.79-1.508-3.79-1.508-.512-1.3-1.25-1.646-1.25-1.646-1.022-.699.077-.685.077-.685 1.13.08 1.725 1.16 1.725 1.16 1.005 1.721 2.635 1.224 3.277.936.102-.728.393-1.224.715-1.505-2.499-.284-5.126-1.25-5.126-5.563 0-1.23.44-2.233 1.16-3.02-.117-.285-.503-1.43.11-2.98 0 0 .945-.303 3.095 1.153A10.79 10.79 0 0 1 12 6.193c.956.005 1.92.13 2.82.38 2.149-1.456 3.092-1.153 3.092-1.153.615 1.55.229 2.695.113 2.98.722.787 1.158 1.79 1.158 3.02 0 4.324-2.63 5.276-5.137 5.555.404.348.764 1.033.764 2.083 0 1.504-.014 2.718-.014 3.087 0 .3.204.65.775.54A11.252 11.252 0 0 0 12 .75Z" />
        </svg>
      )}
      {unavailable
        ? "GitHub unavailable"
        : redirecting
          ? "Continuing to GitHub..."
          : intent === "signup"
            ? "Sign up with GitHub"
            : "Sign in with GitHub"}
    </Button>
  );
}
