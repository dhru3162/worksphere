'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Mail, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { AuthLayout } from '../../../components/auth/auth-layout';
import { AuthCard } from '../../../components/auth/auth-card';
import { AuthInput } from '../../../components/auth/auth-input';
import { AuthButton } from '../../../components/auth/auth-button';
import { useAuth } from '../../../hooks/use-auth';

export default function ForgotPasswordPage() {
  const { forgotPassword, isLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!email) {
      setErrorMessage('Please enter your email address.');
      return;
    }

    try {
      await forgotPassword(email);
      setIsSubmitted(true);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to request reset.',
      );
    }
  };

  return (
    <AuthLayout>
      <AuthCard
        title={isSubmitted ? 'Check your inbox' : 'Forgot password?'}
        subtitle={
          isSubmitted
            ? `If an account is associated with ${email}, we have sent instructions to reset your password.`
            : 'Enter your account email and we will send you a secure password reset link.'
        }
      >
        {errorMessage && (
          <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-medium animate-neu-enter">
            {errorMessage}
          </div>
        )}

        {isSubmitted ? (
          <div className="space-y-6 pt-2 text-center animate-neu-enter">
            <div className="w-16 h-16 mx-auto rounded-3xl bg-neu-card shadow-neu-raised flex items-center justify-center text-emerald-500">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <p className="text-xs text-neu-muted leading-relaxed">
              Didn&apos;t receive the email? Check your spam folder or try
              requesting another link.
            </p>

            <Link href="/login" className="block">
              <AuthButton variant="secondary">Return to Sign In</AuthButton>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <AuthInput
              label="Email address"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex.rivera@example.com"
              required
              autoComplete="email"
              icon={<Mail className="w-4 h-4" />}
            />

            <div className="pt-2">
              <AuthButton type="submit" isLoading={isLoading}>
                Send Reset Link
              </AuthButton>
            </div>

            <div className="text-center pt-2">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-neu-muted hover:text-neu-text transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Sign In
              </Link>
            </div>
          </form>
        )}
      </AuthCard>
    </AuthLayout>
  );
}
