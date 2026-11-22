'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Mail, User as UserIcon } from 'lucide-react';
import { AuthLayout } from '../../../components/auth/auth-layout';
import { AuthCard } from '../../../components/auth/auth-card';
import { AuthInput } from '../../../components/auth/auth-input';
import { PasswordInput } from '../../../components/auth/password-input';
import { PasswordStrength } from '../../../components/auth/password-strength';
import { AuthButton } from '../../../components/auth/auth-button';
import { useAuth } from '../../../hooks/use-auth';

export default function RegisterPage() {
  const { register, isLoading } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!name || !email || !password || !confirmPassword) {
      setErrorMessage('Please fill in all required fields.');
      return;
    }

    if (password.length < 12) {
      setErrorMessage('Password must be at least 12 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please verify.');
      return;
    }

    try {
      await register(name, email, password);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Registration failed.',
      );
    }
  };

  return (
    <AuthLayout>
      <AuthCard
        title="Create an account"
        subtitle="Join WorkSphere to collaborate with your team across projects."
      >
        {errorMessage && (
          <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-medium animate-neu-enter">
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <AuthInput
            label="Full name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Alex Rivera"
            required
            autoComplete="name"
            icon={<UserIcon className="w-4 h-4" />}
          />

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
            placeholder="Minimum 12 characters"
            required
            autoComplete="new-password"
          />

          <PasswordStrength password={password} />

          <PasswordInput
            label="Confirm password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter password"
            required
            autoComplete="new-password"
          />

          <div className="pt-2">
            <AuthButton type="submit" isLoading={isLoading}>
              Create WorkSphere Account
            </AuthButton>
          </div>
        </form>

        <div className="text-center text-xs text-neu-muted pt-3">
          Already have an account?{' '}
          <Link
            href="/login"
            className="text-neu-accent hover:underline font-semibold"
          >
            Sign in
          </Link>
        </div>
      </AuthCard>
    </AuthLayout>
  );
}
