'use client';

import React, { Suspense, useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '../../../hooks/use-auth';
import { usersApi } from '../../../lib/api/users';
import { AuthLayout } from '../../../components/auth/auth-layout';
import { AuthCard } from '../../../components/auth/auth-card';
import { CheckCircle2, AlertCircle, ArrowRight, Loader2, Mail } from 'lucide-react';

function VerifyEmailChangeContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const { clearAuth } = useAuth();

  const [status, setStatus] = useState<'validating' | 'success' | 'error'>(
    token ? 'validating' : 'error',
  );
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState(
    token ? '' : 'No verification token was provided in the link.',
  );

  const verificationAttemptedRef = useRef(false);

  useEffect(() => {
    if (!token || verificationAttemptedRef.current) return;
    verificationAttemptedRef.current = true;

    usersApi
      .verifyEmailChange({ token })
      .then((res) => {
        setVerifiedEmail(res.email);
        setStatus('success');
        // Revoke any existing active in-memory session since tokenVersion incremented
        clearAuth();
      })
      .catch((err: unknown) => {
        setStatus('error');
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Invalid or expired email verification token.',
        );
      });
  }, [token, clearAuth]);

  return (
    <AuthCard
      title="Verify Email Change"
      subtitle="Finalize updating your primary WorkSphere account email address."
    >
      {status === 'validating' && (
        <div className="py-8 text-center space-y-4 animate-neu-enter">
          <div className="w-14 h-14 mx-auto rounded-3xl bg-(--neu-card) shadow-(--shadow-neu-inset) flex items-center justify-center text-(--neu-accent)">
            <Loader2 className="w-7 h-7 animate-spin" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-(--neu-text)">
              Verifying Security Token...
            </h3>
            <p className="text-xs text-(--neu-muted)">
              Please wait while we validate your email change handshake.
            </p>
          </div>
        </div>
      )}

      {status === 'success' && (
        <div className="py-6 text-center space-y-5 animate-neu-enter">
          <div className="w-14 h-14 mx-auto rounded-3xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <h3 className="text-lg font-extrabold text-(--neu-text)">
              Email Verified Successfully!
            </h3>
            <p className="text-xs text-(--neu-muted) leading-relaxed">
              Your primary WorkSphere account email has been updated to:
              <br />
              <strong className="text-(--neu-text) font-semibold">
                {verifiedEmail}
              </strong>
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-(--neu-bg) shadow-(--shadow-neu-inset) text-left text-xs text-(--neu-muted) leading-relaxed">
            All previous active sessions have been securely terminated. Please sign in with your updated email address to continue.
          </div>

          <div className="pt-2">
            <Link
              href="/login"
              className="w-full py-2.5 px-4 rounded-xl font-medium text-sm transition-all flex items-center justify-center gap-2 bg-(--neu-accent) hover:bg-(--neu-accent-hover) text-white dark:text-zinc-950 shadow-(--shadow-neu-button) active:shadow-(--shadow-neu-button-pressed)"
            >
              <span>Proceed to Login</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      )}

      {status === 'error' && (
        <div className="py-6 text-center space-y-5 animate-neu-enter">
          <div className="w-14 h-14 mx-auto rounded-3xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-600 dark:text-rose-400">
            <AlertCircle className="w-8 h-8" />
          </div>

          <div className="space-y-1.5">
            <h3 className="text-lg font-extrabold text-(--neu-text)">
              Verification Failed
            </h3>
            <p className="text-xs text-rose-500 font-medium max-w-xs mx-auto">
              {errorMessage}
            </p>
            <p className="text-xs text-(--neu-muted) leading-relaxed pt-1">
              Verification links expire after 30 minutes and can only be used once. Please request a new verification link from your account settings.
            </p>
          </div>

          <div className="pt-2 flex flex-col gap-2">
            <Link
              href="/login"
              className="w-full py-2.5 px-4 rounded-xl font-medium text-sm transition-all flex items-center justify-center gap-2 bg-(--neu-card) hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-(--neu-border) text-(--neu-text) shadow-(--shadow-neu-button)"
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
            <div className="py-12 text-center text-xs text-(--neu-muted)">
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
