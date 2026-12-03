"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { usersApi } from "../../../../lib/api/users";
import type { PublicUserProfile } from "../../../../types/user";
import { UserAvatar } from "../../../../components/ui/user-avatar";
import { Alert, Card, Chip, Skeleton, buttonVariants } from "@heroui/react";
import { ArrowLeft, Calendar, AlertCircle, ShieldCheck } from "lucide-react";

export default function PublicUserProfilePage() {
  const params = useParams();
  const id = params?.id as string;

  const [profile, setProfile] = useState<PublicUserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [isNotFound, setIsNotFound] = useState(false);

  useEffect(() => {
    if (!id) return;

    let isSubscribed = true;
    setIsLoading(true);
    setErrorMessage("");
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
            (err.message.includes("404") ||
              err.message.toLowerCase().includes("not found"))
          ) {
            setIsNotFound(true);
          } else {
            setErrorMessage(
              err instanceof Error ? err.message : "Failed to retrieve profile",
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
      <div className="mx-auto max-w-2xl space-y-4" aria-busy="true">
        <Skeleton className="h-9 w-44 rounded-control" />
        <Skeleton className="h-72 rounded-card" />
      </div>
    );
  }

  if (isNotFound) {
    return (
      <Card className="mx-auto max-w-xl items-center gap-4 p-8 text-center animate-neu-enter">
        <div className="flex size-14 items-center justify-center rounded-control bg-soft text-ink">
          <AlertCircle className="size-7" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-[22px] font-semibold tracking-tight">
            Profile unavailable
          </h2>
          <p className="mx-auto max-w-sm text-sm leading-relaxed text-muted">
            This user profile could not be found, or you do not share any active
            workspace memberships with this user.
          </p>
        </div>
        <Link
          href="/users"
          className={buttonVariants({ variant: "secondary" })}
        >
          <ArrowLeft className="size-4" />
          Return to team directory
        </Link>
      </Card>
    );
  }

  if (errorMessage && !profile) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <Alert status="danger">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Error loading profile</Alert.Title>
            <Alert.Description>{errorMessage}</Alert.Description>
          </Alert.Content>
        </Alert>
        <Link
          href="/users"
          className={buttonVariants({ variant: "secondary" })}
        >
          <ArrowLeft className="size-4" />
          Back to directory
        </Link>
      </div>
    );
  }

  const creationDate = profile?.createdAt
    ? new Date(profile.createdAt).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "Unknown";

  return (
    <div className="mx-auto max-w-2xl space-y-4 animate-neu-enter">
      <Link
        href="/users"
        className={buttonVariants({ variant: "ghost", size: "sm" })}
      >
        <ArrowLeft className="size-4" />
        Back to team directory
      </Link>

      <Card className="gap-6 p-5 sm:p-8">
        <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:items-start sm:text-left">
          <UserAvatar
            src={profile?.avatarUrl}
            userId={profile?.id}
            name={profile?.name}
            size="2xl"
            shape="rounded"
          />

          <div className="space-y-2">
            <Chip size="sm" variant="soft" color="success">
              <ShieldCheck className="size-3.5" />
              <Chip.Label>Workspace colleague</Chip.Label>
            </Chip>

            <h1 className="font-(family-name:--font-display) text-[42px] font-normal leading-none sm:text-[52px] tracking-tight">
              {profile?.name}
            </h1>

            <div className="flex items-center justify-center gap-1.5 text-xs text-muted sm:justify-start">
              <Calendar className="size-3.5 shrink-0" />
              <span>Member since {creationDate}</span>
            </div>
          </div>
        </div>

        <div className="space-y-2 rounded-card bg-default p-5">
          <p className="text-xs font-medium text-muted">About</p>
          <p className="whitespace-pre-wrap text-sm leading-relaxed">
            {profile?.bio || (
              <span className="italic text-muted">
                This colleague has not published a biography yet.
              </span>
            )}
          </p>
        </div>

        <p className="text-center text-xs text-muted">
          WorkSphere respects account privacy. Contact details are managed
          within project channels.
        </p>
      </Card>
    </div>
  );
}
