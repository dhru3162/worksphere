'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { KeyRound, CheckCircle2 } from 'lucide-react';
import { AuthLayout } from '../../../components/auth/auth-layout';
import { AuthCard } from '../../../components/auth/auth-card';
import { PasswordInput } from '../../../components/auth/password-input';
import { PasswordStrength } from '../../../components/auth/password-strength';
import { AuthButton } from '../../../components/auth/auth-button';
import { useAuth } from '../../../hooks/use-auth';

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';
  const { resetPassword, isLoading } = useAuth();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!token) {
      setErrorMessage(
        'Invalid or missing reset token. Please request a new link.',
      );
      return;
    }

    if (newPassword.length < 12) {
      setErrorMessage('Password must be at least 12 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please verify.');
      return;
    }

    try {
      await resetPassword(token, newPassword);
      setIsSuccess(true);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Failed to reset password. The link may have expired.',
      );
    }
  };

  return (
    <AuthCard
      title={isSuccess ? 'Password reset complete' : 'Reset your password'}
      subtitle={
        isSuccess
          ? 'Your password has been securely updated. You can now log in with your new credentials.'
          : 'Choose a strong, secure password for your WorkSphere account.'
      }
    >
      {errorMessage && (
        <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-medium animate-neu-enter">
          {errorMessage}
        </div>
      )}

      {isSuccess ? (
        <div className="space-y-6 pt-2 text-center animate-neu-enter">
          <div className="w-16 h-16 mx-auto rounded-3xl bg-neu-card shadow-neu-raised flex items-center justify-center text-emerald-500">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <Link href="/login" className="block">
            <AuthButton>Proceed to Sign In</AuthButton>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {!token && (
            <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 text-xs">
              Notice: No token detected in URL. Please open the link sent to
              your email.
            </div>
          )}

          <PasswordInput
            label="New password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Minimum 12 characters"
            required
            autoComplete="new-password"
          />

          <PasswordStrength password={newPassword} />

          <PasswordInput
            label="Confirm new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter new password"
            required
            autoComplete="new-password"
          />

          <div className="pt-2">
            <AuthButton
              type="submit"
              isLoading={isLoading}
              disabled={!token}
            >
              Update Password
            </AuthButton>
          </div>
        </form>
      )}
    </AuthCard>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthLayout>
      <Suspense
        fallback={
          <div className="p-12 text-center text-neu-muted">
            Loading reset form...
          </div>
        }
      >
        <ResetPasswordForm />
      </Suspense>
    </AuthLayout>
  );
}
