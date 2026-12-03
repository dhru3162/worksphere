"use client";

import React, { Suspense, useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useAuth } from "../../../hooks/use-auth";
import { usersApi } from "../../../lib/api/users";
import { AuthLayout } from "../../../components/auth/auth-layout";
import { AuthCard } from "../../../components/auth/auth-card";
import {
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Loader2,
  Mail,
} from "lucide-react";

function VerifyEmailChangeContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const { clearAuth } = useAuth();

  const [status, setStatus] = useState<"validating" | "success" | "error">(
    token ? "validating" : "error",
  );
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState(
    token ? "" : "No verification token was provided in the link.",
  );

  const verificationAttemptedRef = useRef(false);

  useEffect(() => {
    if (!token || verificationAttemptedRef.current) return;
    verificationAttemptedRef.current = true;

    usersApi
      .verifyEmailChange({ token })
      .then((res) => {
        setVerifiedEmail(res.email);
        setStatus("success");
        // Revoke any existing active in-memory session since tokenVersion incremented
        clearAuth();
      })
      .catch((err: unknown) => {
        setStatus("error");
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "Invalid or expired email verification token.",
        );
      });
  }, [token, clearAuth]);

  return (
    <AuthCard
      title="Verify Email Change"
      subtitle="Finalize updating your primary WorkSphere account email address."
    >
      {status === "validating" && (
        <div className="py-8 text-center space-y-4 animate-neu-enter">
          <div className="w-14 h-14 mx-auto rounded-card bg-surface flex items-center justify-center text-(--neu-accent)">
            <Loader2 className="w-7 h-7 animate-spin" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-foreground">
              Verifying Security Token...
            </h3>
            <p className="text-xs text-muted">
              Please wait while we validate your email change handshake.
            </p>
          </div>
        </div>
      )}

      {status === "success" && (
        <div className="py-6 text-center space-y-5 animate-neu-enter">
          <div className="w-14 h-14 mx-auto rounded-card bg-success/10 border border-success/20 flex items-center justify-center text-success">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <h3 className="text-lg font-semibold text-foreground">
              Email Verified Successfully!
            </h3>
            <p className="text-xs text-muted leading-relaxed">
              Your primary WorkSphere account email has been updated to:
              <br />
              <strong className="text-foreground font-semibold">
                {verifiedEmail}
              </strong>
            </p>
          </div>

          <div className="p-3.5 rounded-card bg-background text-left text-xs text-muted leading-relaxed">
            All previous active sessions have been securely terminated. Please
            sign in with your updated email address to continue.
          </div>

          <div className="pt-2">
            <Link
              href="/login"
              className="w-full py-2.5 px-4 rounded-control font-medium text-sm transition-all flex items-center justify-center gap-2 bg-accent hover:opacity-90 text-accent-foreground active:shadow-(--shadow-neu-button-pressed)"
            >
              <span>Proceed to Login</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      )}

      {status === "error" && (
        <div className="py-6 text-center space-y-5 animate-neu-enter">
          <div className="w-14 h-14 mx-auto rounded-card bg-danger/10 border border-danger/20 flex items-center justify-center text-danger">
            <AlertCircle className="w-8 h-8" />
          </div>

          <div className="space-y-1.5">
            <h3 className="text-lg font-semibold text-foreground">
              Verification Failed
            </h3>
            <p className="text-xs text-danger font-medium max-w-xs mx-auto">
              {errorMessage}
            </p>
            <p className="text-xs text-muted leading-relaxed pt-1">
              Verification links expire after 30 minutes and can only be used
              once. Please request a new verification link from your account
              settings.
            </p>
          </div>

          <div className="pt-2 flex flex-col gap-2">
            <Link
              href="/login"
              className="w-full py-2.5 px-4 rounded-control font-medium text-sm transition-all flex items-center justify-center gap-2 bg-surface hover:bg-default border border-border text-foreground"
            >
              <span>Back to Login</span>
            </Link>
          </div>
        </div>
      )}
    </AuthCard>
  );
}

export default function VerifyEmailChangePage() {
  return (
    <AuthLayout>
      <Suspense
        fallback={
          <AuthCard title="Verify Email Change">
            <div className="py-12 text-center text-xs text-muted">
              Loading verification parameters...
            </div>
          </AuthCard>
        }
      >
        <VerifyEmailChangeContent />
      </Suspense>
    </AuthLayout>
  );
}
