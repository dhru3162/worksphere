'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Mail } from 'lucide-react';
import { AuthLayout } from '../../../components/auth/auth-layout';
import { AuthCard } from '../../../components/auth/auth-card';
import { AuthInput } from '../../../components/auth/auth-input';
import { PasswordInput } from '../../../components/auth/password-input';
import { AuthButton } from '../../../components/auth/auth-button';
import { useAuth } from '../../../hooks/use-auth';

export default function LoginPage() {
  const { login, isLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!email || !password) {
      setErrorMessage('Please enter both your email and password.');
      return;
    }

    try {
      await login(email, password);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Invalid email or password.',
      );
    }
  };

  return (
    <AuthLayout>
      <AuthCard
        title="Welcome back"
        subtitle="Sign in to your WorkSphere account to access your workspaces."
      >
        {errorMessage && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-medium animate-neu-enter">
            {errorMessage}
          </div>
        )}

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

          <PasswordInput
            label="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••••••"
            required
            autoComplete="current-password"
          />

          <div className="flex items-center justify-between text-xs pt-0.5">
            <label className="flex items-center gap-2 cursor-pointer select-none text-(--neu-muted) hover:text-(--neu-text) transition-colors">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 rounded border border-(--neu-border) bg-white dark:bg-[#18181b] accent-zinc-900 dark:accent-white outline-none focus-visible:ring-2 focus-visible:ring-zinc-950 dark:focus-visible:ring-white cursor-pointer"
              />
              <span>Remember me</span>
            </label>

            <Link
              href="/forgot-password"
              className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
            >
              Forgot password?
            </Link>
          </div>

          <div className="pt-2">
            <AuthButton type="submit" isLoading={isLoading}>
              Sign In to WorkSphere
            </AuthButton>
          </div>
        </form>

        <div className="text-center text-xs text-(--neu-muted) pt-2">
          Don&apos;t have an account?{' '}
          <Link
            href="/register"
            className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
          >
            Create account
          </Link>
        </div>
      </AuthCard>
    </AuthLayout>
  );
}
