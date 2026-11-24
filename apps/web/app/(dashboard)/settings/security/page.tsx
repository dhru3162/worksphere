'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../../../hooks/use-auth';
import { usersApi } from '../../../../lib/api/users';
import { PasswordInput } from '../../../../components/auth/password-input';
import { PasswordStrength } from '../../../../components/auth/password-strength';
import { AuthInput } from '../../../../components/auth/auth-input';
import { AuthButton } from '../../../../components/auth/auth-button';
import { notify } from '../../../../components/ui/toast-provider';
import { KeyRound, Mail, AlertCircle, CheckCircle2, ShieldCheck } from 'lucide-react';

export default function SecuritySettingsPage() {
  const { user, clearAuth } = useAuth();
  const router = useRouter();

  // Change Password State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordErrors, setPasswordErrors] = useState<{
    currentPassword?: string;
    newPassword?: string;
    confirmPassword?: string;
  }>({});

  // Email Change State
  const [newEmail, setNewEmail] = useState('');
  const [emailCurrentPassword, setEmailCurrentPassword] = useState('');
  const [isRequestingEmail, setIsRequestingEmail] = useState(false);
  const [emailErrors, setEmailErrors] = useState<{
    newEmail?: string;
    currentPassword?: string;
  }>({});
  const [emailRequestedSuccess, setEmailRequestedSuccess] = useState<string | null>(null);

  // 1. Handle Change Password
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: typeof passwordErrors = {};

    if (!currentPassword) {
      errors.currentPassword = 'Enter your current password.';
    }

    if (!newPassword) {
      errors.newPassword = 'Enter a new password.';
    } else if (newPassword.length < 12) {
      errors.newPassword = 'New password must be at least 12 characters.';
    } else if (newPassword === currentPassword) {
      errors.newPassword = 'New password must be different from current password.';
    }

    if (newPassword !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    if (Object.keys(errors).length > 0) {
      setPasswordErrors(errors);
      return;
    }

    setIsChangingPassword(true);
    setPasswordErrors({});

    try {
      await usersApi.changePassword({
        currentPassword,
        newPassword,
      });

      notify.success(
        'Password changed successfully! All active sessions have been invalidated. Please log in with your new password.',
        'Password Updated',
      );

      // Invalidate local session state and redirect to login
      clearAuth();
      router.push('/login');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update password.';
      notify.error(msg, 'Password Change Failed');
      setPasswordErrors({ currentPassword: msg });
    } finally {
      setIsChangingPassword(false);
    }
  };

  // 2. Handle Request Email Change
  const handleRequestEmailChange = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: typeof emailErrors = {};

    const trimmedEmail = newEmail.trim().toLowerCase();
    if (!trimmedEmail) {
      errors.newEmail = 'Enter a valid new email address.';
    } else if (trimmedEmail === user?.email?.toLowerCase()) {
      errors.newEmail = 'New email must be different from your current email.';
    }

    if (!emailCurrentPassword) {
      errors.currentPassword = 'Enter your current password for security verification.';
    }

    if (Object.keys(errors).length > 0) {
      setEmailErrors(errors);
      return;
    }

    setIsRequestingEmail(true);
    setEmailErrors({});
    setEmailRequestedSuccess(null);

    try {
      const res = await usersApi.requestEmailChange({
        newEmail: trimmedEmail,
        currentPassword: emailCurrentPassword,
      });

      setEmailRequestedSuccess(
        `Verification email dispatched to ${trimmedEmail}. Click the secure link inside the email within 30 minutes to complete the change.`,
      );
      notify.success(
        'Verification link sent. Please inspect your new email inbox.',
        'Request Sent',
      );

      setNewEmail('');
      setEmailCurrentPassword('');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to request email change.';
      notify.error(msg, 'Request Failed');
      setEmailErrors({ currentPassword: msg });
    } finally {
      setIsRequestingEmail(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Change Password Card */}
      <div className="p-6 sm:p-8 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/30 space-y-6">
        <div className="flex items-start gap-4 pb-5 border-b border-neu-border/30">
          <div className="w-10 h-10 rounded-2xl bg-neu-card shadow-neu-inset flex items-center justify-center text-neu-accent shrink-0 mt-0.5">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-neu-text">Change Password</h2>
            <p className="text-xs text-neu-muted mt-0.5 leading-relaxed">
              Updating your password immediately increments your security token version and revokes all active sessions across all devices.
            </p>
          </div>
        </div>

        <form onSubmit={handleChangePassword} className="space-y-4 max-w-lg">
          <PasswordInput
            label="Current Password"
            value={currentPassword}
            onChange={(e) => {
              setCurrentPassword(e.target.value);
              if (passwordErrors.currentPassword) {
                setPasswordErrors((prev) => ({ ...prev, currentPassword: undefined }));
              }
            }}
            error={passwordErrors.currentPassword}
            placeholder="••••••••••••"
            required
            autoComplete="current-password"
          />

          <PasswordInput
            label="New Password"
            value={newPassword}
            onChange={(e) => {
              setNewPassword(e.target.value);
              if (passwordErrors.newPassword) {
                setPasswordErrors((prev) => ({ ...prev, newPassword: undefined }));
              }
            }}
            error={passwordErrors.newPassword}
            placeholder="Minimum 12 characters"
            required
            autoComplete="new-password"
          />

          <PasswordStrength password={newPassword} />

          <PasswordInput
            label="Confirm New Password"
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              if (passwordErrors.confirmPassword) {
                setPasswordErrors((prev) => ({ ...prev, confirmPassword: undefined }));
              }
            }}
            error={passwordErrors.confirmPassword}
            placeholder="Re-enter new password"
            required
            autoComplete="new-password"
          />

          <div className="pt-2">
            <AuthButton type="submit" isLoading={isChangingPassword}>
              Update Password & Revoke Sessions
            </AuthButton>
          </div>
        </form>
      </div>

      {/* Request Email Change Card */}
      <div className="p-6 sm:p-8 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/30 space-y-6">
        <div className="flex items-start gap-4 pb-5 border-b border-neu-border/30">
          <div className="w-10 h-10 rounded-2xl bg-neu-card shadow-neu-inset flex items-center justify-center text-neu-accent shrink-0 mt-0.5">
            <Mail className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-neu-text">Change Email Address</h2>
            <p className="text-xs text-neu-muted mt-0.5 leading-relaxed">
              Current primary email:{' '}
              <span className="font-semibold text-neu-text">{user?.email}</span>. A
              cryptographic 64-character verification token will be dispatched to your new address.
            </p>
          </div>
        </div>

        {emailRequestedSuccess && (
          <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-medium flex items-start gap-3 animate-neu-enter">
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
            <p className="leading-relaxed">{emailRequestedSuccess}</p>
          </div>
        )}

        <form onSubmit={handleRequestEmailChange} className="space-y-4 max-w-lg">
          <AuthInput
            label="New Email Address"
            type="email"
            value={newEmail}
            onChange={(e) => {
              setNewEmail(e.target.value);
              if (emailErrors.newEmail) {
                setEmailErrors((prev) => ({ ...prev, newEmail: undefined }));
              }
            }}
            error={emailErrors.newEmail}
            placeholder="new.work.email@example.com"
            required
            autoComplete="email"
            icon={<Mail className="w-4 h-4" />}
          />

          <PasswordInput
            label="Current Password Confirmation"
            value={emailCurrentPassword}
            onChange={(e) => {
              setEmailCurrentPassword(e.target.value);
              if (emailErrors.currentPassword) {
                setEmailErrors((prev) => ({ ...prev, currentPassword: undefined }));
              }
            }}
            error={emailErrors.currentPassword}
            placeholder="Enter current password to authorize change"
            required
            autoComplete="current-password"
          />

          <div className="pt-2">
            <AuthButton type="submit" isLoading={isRequestingEmail} variant="secondary">
              Dispatch Verification Email
            </AuthButton>
          </div>
        </form>
      </div>
    </div>
  );
}
