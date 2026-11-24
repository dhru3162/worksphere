'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../../../hooks/use-auth';
import { usersApi } from '../../../../lib/api/users';
import { PasswordInput } from '../../../../components/auth/password-input';
import { AuthButton } from '../../../../components/auth/auth-button';
import { notify } from '../../../../components/ui/toast-provider';
import { AlertTriangle, ShieldX, X, Lock } from 'lucide-react';

export default function AccountSettingsPage() {
  const { user, clearAuth } = useAuth();
  const router = useRouter();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isDeactivating, setIsDeactivating] = useState(false);

  const handleOpenDialog = () => {
    setCurrentPassword('');
    setErrorMessage('');
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    if (isDeactivating) return;
    setIsDialogOpen(false);
    setCurrentPassword('');
    setErrorMessage('');
  };

  const handleDeactivate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword) {
      setErrorMessage('Current password is required to authorize deactivation.');
      return;
    }

    setIsDeactivating(true);
    setErrorMessage('');

    try {
      await usersApi.deactivateAccount({
        currentPassword,
      });

      notify.info(
        'Your WorkSphere account has been deactivated. All active sessions have been terminated.',
        'Account Deactivated',
      );

      clearAuth();
      router.push('/login');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to deactivate account.';
      setErrorMessage(msg);
      notify.error(msg, 'Deactivation Failed');
      setIsDeactivating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Danger Zone Card */}
      <div className="p-6 sm:p-8 rounded-3xl bg-neu-card shadow-neu-raised border border-rose-500/20 space-y-6">
        <div className="flex items-start gap-4 pb-5 border-b border-neu-border/30">
          <div className="w-10 h-10 rounded-2xl bg-rose-500/10 flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0 mt-0.5">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-neu-text flex items-center gap-2">
              <span>Danger Zone</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                Irreversible
              </span>
            </h2>
            <p className="text-xs text-neu-muted mt-0.5 leading-relaxed">
              Permanent account termination and session revocation.
            </p>
          </div>
        </div>

        {/* Informative Explanation of Consequences */}
        <div className="p-4 rounded-2xl bg-rose-500/5 border border-rose-500/15 space-y-2 text-xs text-neu-muted leading-relaxed">
          <p className="font-semibold text-neu-text text-sm flex items-center gap-2">
            <ShieldX className="w-4 h-4 text-rose-500 shrink-0" />
            Consequences of Account Deactivation:
          </p>
          <ul className="list-disc list-inside space-y-1.5 pl-1 pt-1">
            <li>
              Your login credentials will be disabled and all active browser/mobile sessions will be terminated immediately.
            </li>
            <li>
              You will be removed from all assigned task queues and active workspace collaborations.
            </li>
            <li>
              Pending email verification tokens and session refresh cookies will be completely revoked.
            </li>
            <li>
              Account reactivation is not self-service.
            </li>
          </ul>
        </div>

        {/* Trigger Button */}
        <div className="pt-2 flex justify-start">
          <button
            type="button"
            onClick={handleOpenDialog}
            className="py-2.5 px-5 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 active:scale-[0.99] shadow-neu-button transition-all cursor-pointer flex items-center gap-2"
          >
            <AlertTriangle className="w-4 h-4" />
            <span>Deactivate WorkSphere Account</span>
          </button>
        </div>
      </div>

      {/* Confirmation Modal Dialog */}
      {isDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-neu-enter">
          <div className="w-full max-w-md p-6 sm:p-7 rounded-3xl bg-neu-card shadow-neu-raised-lg border border-rose-500/30 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-neu-border/30">
              <div className="flex items-center gap-2.5 text-rose-600 dark:text-rose-400">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <h3 className="font-bold text-base text-neu-text">
                  Confirm Account Deactivation
                </h3>
              </div>
              <button
                type="button"
                onClick={handleCloseDialog}
                disabled={isDeactivating}
                className="p-1 rounded-lg text-neu-muted hover:text-neu-text transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-neu-muted leading-relaxed">
              You are about to deactivate account for{' '}
              <strong className="text-neu-text">{user?.email}</strong>. Please enter your
              current password to authorize this destructive operation.
            </p>

            {errorMessage && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-medium animate-neu-enter">
                {errorMessage}
              </div>
            )}

            <form onSubmit={handleDeactivate} className="space-y-4">
              <PasswordInput
                label="Confirm Current Password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••••••"
                required
                autoComplete="current-password"
              />

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleCloseDialog}
                  disabled={isDeactivating}
                  className="py-2 px-4 rounded-xl text-xs font-semibold text-neu-muted hover:text-neu-text bg-neu-card border border-neu-border/40 hover:bg-neu-bg transition-all cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>

                <div className="w-44">
                  <AuthButton
                    type="submit"
                    variant="danger"
                    isLoading={isDeactivating}
                    disabled={!currentPassword}
                  >
                    Confirm Deactivation
                  </AuthButton>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
