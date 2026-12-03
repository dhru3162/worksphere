"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@heroui/react";
import { useAuth } from "../../../../hooks/use-auth";
import { AuthBranding } from "../../../../components/auth/auth-branding";
import { AuthRouteLink } from "../../../../components/auth/auth-route-link";
import { notify } from "../../../../components/ui/toast-provider";

export default function AuthCallbackPage() {
  const { isLoading, isAuthenticated, refreshSession } = useAuth();
  const router = useRouter();
  const announced = useRef(false);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    if (!isLoading && isAuthenticated && !announced.current) {
      announced.current = true;
      notify.success("You’re signed in. Your workspace is ready.", "Welcome");
      router.replace("/dashboard");
    }
  }, [isLoading, isAuthenticated, router]);

  const retry = async () => {
    if (retrying) return;
    setRetrying(true);
    try {
      await refreshSession(true);
    } finally {
      setRetrying(false);
    }
  };

  const pending = isLoading || retrying || isAuthenticated;
  return (
    <main className="auth-callback-page auth-route-enter" data-auth-route>
      <AuthBranding />
      <section
        className="auth-callback-content"
        aria-live="polite"
        aria-busy={pending}
      >
        {pending ? (
          <>
            <Loader2 size={26} className="animate-spin" aria-hidden="true" />
            <h1>Making yourself at home.</h1>
            <p>
              We’re finishing your sign-in. Your workspace will open shortly.
            </p>
          </>
        ) : (
          <>
            <h1>Let’s try that again.</h1>
            <p>
              We couldn’t restore your session after sign-in. Please retry, or
              return to sign in.
            </p>
            <Button onPress={() => void retry()}>Retry sign-in</Button>
            <AuthRouteLink href="/login">Back to sign in</AuthRouteLink>
          </>
        )}
      </section>
    </main>
  );
}
