'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { usersApi } from '../../../../lib/api/users';
import type { PublicUserProfile } from '../../../../types/user';
import { UserAvatar } from '../../../../components/ui/user-avatar';
import {
  ArrowLeft,
  Calendar,
  AlertCircle,
  Building,
  ShieldCheck,
} from 'lucide-react';

export default function PublicUserProfilePage() {
  const params = useParams();
  const id = params?.id as string;

  const [profile, setProfile] = useState<PublicUserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [isNotFound, setIsNotFound] = useState(false);

  useEffect(() => {
    if (!id) return;

    let isSubscribed = true;
    setIsLoading(true);
    setErrorMessage('');
    setIsNotFound(false);

    usersApi
      .getPublicProfile(id)
      .then((data) => {
        if (isSubscribed) {
          setProfile(data);
        }
      })
      .catch((err: unknown) => {
        if (isSubscribed) {
          if (
            err instanceof Error &&
            (err.message.includes('404') ||
              err.message.toLowerCase().includes('not found'))
          ) {
            setIsNotFound(true);
          } else {
            setErrorMessage(
              err instanceof Error ? err.message : 'Failed to retrieve profile',
            );
          }
        }
      })
      .finally(() => {
        if (isSubscribed) {
          setIsLoading(false);
        }
      });

    return () => {
      isSubscribed = false;
    };
  }, [id]);

  if (isLoading) {
    return (
      <div className="max-w-2xl mx-auto p-12 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/30 flex flex-col items-center justify-center gap-3 py-20">
        <div className="w-8 h-8 border-3 border-neu-accent border-t-transparent rounded-full animate-spin" />
        <p className="text-xs text-neu-muted font-medium">Loading user profile...</p>
      </div>
    );
  }

  if (isNotFound) {
    return (
      <div className="max-w-xl mx-auto p-8 sm:p-10 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/30 text-center space-y-5 animate-neu-enter">
        <div className="w-16 h-16 mx-auto rounded-3xl bg-neu-card shadow-neu-inset flex items-center justify-center text-amber-500">
          <AlertCircle className="w-8 h-8" />
        </div>

        <div className="space-y-1.5">
          <h2 className="text-xl font-extrabold text-neu-text">
            Profile Unavailable
          </h2>
          <p className="text-xs text-neu-muted max-w-sm mx-auto leading-relaxed">
            This user profile could not be found, or you do not share any active workspace memberships with this user.
          </p>
        </div>

        <div className="pt-2">
          <Link
            href="/users"
            className="inline-flex items-center gap-2 py-2.5 px-5 rounded-xl text-xs font-semibold text-neu-text bg-neu-card shadow-neu-raised-sm hover:shadow-neu-raised active:shadow-neu-button-pressed transition-all"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to Team Directory</span>
          </Link>
        </div>
      </div>
    );
  }

  if (errorMessage && !profile) {
    return (
      <div className="max-w-xl mx-auto p-8 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/30 text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
        <h2 className="text-lg font-bold text-neu-text">Error Loading Profile</h2>
        <p className="text-xs text-neu-muted">{errorMessage}</p>
        <Link
          href="/users"
          className="inline-flex items-center gap-1.5 py-2 px-4 rounded-xl text-xs font-semibold bg-neu-card shadow-neu-raised-sm text-neu-text"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Directory</span>
        </Link>
      </div>
    );
  }

  const creationDate = profile?.createdAt
    ? new Date(profile.createdAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : 'Unknown';

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-neu-enter">
      {/* Back Button */}
      <Link
        href="/users"
        className="inline-flex items-center gap-2 py-2 px-3.5 rounded-xl text-xs font-semibold text-neu-muted hover:text-neu-text bg-neu-card shadow-neu-raised-sm hover:shadow-neu-raised transition-all w-fit"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to Team Directory</span>
      </Link>

      {/* Profile Card */}
      <div className="p-8 sm:p-10 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/30 space-y-8">
        {/* User Identity Header */}
        <div className="flex flex-col sm:flex-row items-center sm:items-start text-center sm:text-left gap-6">
          <UserAvatar
            src={profile?.avatarUrl}
            userId={profile?.id}
            name={profile?.name}
            size="2xl"
            shape="rounded"
          />

          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Workspace Colleague</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-neu-text">
              {profile?.name}
            </h1>

            <div className="flex items-center justify-center sm:justify-start gap-1.5 text-xs text-neu-muted">
              <Calendar className="w-3.5 h-3.5 shrink-0" />
              <span>Member since {creationDate}</span>
            </div>
          </div>
        </div>

        {/* Bio Section */}
        <div className="p-6 rounded-2xl bg-neu-bg shadow-neu-inset space-y-2 text-left">
          <span className="text-[10px] font-bold uppercase tracking-wider text-neu-muted block">
            About &amp; Role
          </span>
          <p className="text-sm text-neu-text leading-relaxed whitespace-pre-wrap">
            {profile?.bio || (
              <span className="italic text-neu-muted">
                This colleague has not published a biography yet.
              </span>
            )}
          </p>
        </div>

        {/* Privacy Note: Explicit notice that emails are kept private per 18.3 */}
        <div className="p-3.5 rounded-2xl bg-neu-card border border-neu-border/40 text-[11px] text-neu-muted text-center">
          WorkSphere respects account privacy. Contact details are managed within project channels.
        </div>
      </div>
    </div>
  );
}
