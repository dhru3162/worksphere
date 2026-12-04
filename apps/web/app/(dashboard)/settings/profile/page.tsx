"use client";

import { AlertDialog } from "worksphere-ui/alert-dialog";

import React, { useEffect, useLayoutEffect, useState, useRef } from "react";
import Link from "next/link";
import {
  Alert,
  Button,
  Card,
  Description,
  FieldError,
  Input,
  Label,
  Skeleton,
  TextArea,
  TextField,
  ProgressBar,
  Chip,
  buttonVariants,
} from "@heroui/react";
import { useAuth } from "../../../../hooks/use-auth";
import { useWorkspace } from "../../../../hooks/use-workspace";
import { usersApi } from "../../../../lib/api/users";
import type { UserProfile } from "../../../../types/user";
import { UserAvatar } from "../../../../components/ui/user-avatar";
import { notify } from "../../../../components/ui/toast-provider";
import { X, Camera, Trash2, UploadCloud, Check, Copy, Eye } from "lucide-react";

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export default function ProfileSettingsPage() {
  const { user, updateUser, refreshProfile } = useAuth();
  const { workspaces, currentWorkspace } = useWorkspace();
  const [localTime, setLocalTime] = useState("...");
  const roleLabel = currentWorkspace
    ? currentWorkspace.userRole.charAt(0) +
      currentWorkspace.userRole.slice(1).toLowerCase()
    : null;

  useEffect(() => {
    const updateLocalTime = () =>
      setLocalTime(
        new Date().toLocaleTimeString(undefined, {
          hour: "numeric",
          minute: "2-digit",
          timeZoneName: "short",
        }),
      );
    updateLocalTime();
    const interval = window.setInterval(updateLocalTime, 60_000);
    return () => window.clearInterval(interval);
  }, []);
  const [profile, setProfile] = useState<UserProfile | null>(
    (user as UserProfile | null) ?? null,
  );
  const [isLoading, setIsLoading] = useState(!user);
  const [isSaving, setIsSaving] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const [saveBarBounds, setSaveBarBounds] = useState<{
    left: number;
    width: number;
  } | null>(null);
  useLayoutEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    const align = () => {
      const { left, width } = content.getBoundingClientRect();
      setSaveBarBounds((previous) =>
        previous?.left === left && previous.width === width
          ? previous
          : { left, width },
      );
    };
    const observer = new ResizeObserver(align);
    observer.observe(content);
    window.addEventListener("resize", align);
    window.addEventListener("scroll", align, true);
    align();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", align);
      window.removeEventListener("scroll", align, true);
    };
  }, [isLoading]);

  const [errorMessage, setErrorMessage] = useState("");

  // Form state
  const [name, setName] = useState(user?.name || "");
  const [bio, setBio] = useState((user as UserProfile | null)?.bio || "");
  const [formErrors, setFormErrors] = useState<{ name?: string; bio?: string }>(
    {},
  );

  // Avatar upload, drag-and-drop & preview state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isRemovingAvatar, setIsRemovingAvatar] = useState(false);
  const [showRemoveDialog, setShowRemoveDialog] = useState(false);

  const fetchProfile = async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const data = await usersApi.getProfile();
      setProfile(data);
      setName(data.name || "");
      setBio(data.bio || "");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load profile";
      setErrorMessage(msg);
      notify.error(msg, "Error");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (user && "createdAt" in user) {
      const u = user as UserProfile;
      setProfile(u);
      setName(u.name || "");
      setBio(u.bio || "");
      setIsLoading(false);
      return;
    }
    fetchProfile();
  }, [user]);

  // Clean up preview object URL on unmount or file change
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleCancelEdit = () => {
    if (profile) {
      setName(profile.name || "");
      setBio(profile.bio || "");
    }
    setFormErrors({});
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: { name?: string; bio?: string } = {};

    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      errors.name = "Name must be at least 2 characters long.";
    } else if (trimmedName.length > 100) {
      errors.name = "Name cannot exceed 100 characters.";
    }

    if (bio && bio.length > 500) {
      errors.bio = "Bio cannot exceed 500 characters.";
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setIsSaving(true);
    try {
      const updated = await usersApi.updateProfile({
        name: trimmedName,
        bio: bio.trim() || null,
      });

      setProfile(updated);
      updateUser({
        name: updated.name,
        bio: updated.bio,
      });

      notify.success("Your profile has been updated.", "Profile Saved");
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to update profile";
      notify.error(msg, "Update Failed");
    } finally {
      setIsSaving(false);
    }
  };

  // Avatar file validation & processing
  const processSelectedFile = (file: File) => {
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      notify.error(
        "Unsupported file format. Please choose a JPEG, PNG, or WebP image.",
        "Invalid Format",
      );
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      notify.error(
        `File is ${(file.size / (1024 * 1024)).toFixed(1)} MB. Maximum allowed size is 5 MB.`,
        "File Too Large",
      );
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    const objectUrl = URL.createObjectURL(file);
    setSelectedFile(file);
    setPreviewUrl(objectUrl);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processSelectedFile(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processSelectedFile(file);
    }
  };

  const handleCancelPreview = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleUploadAvatar = async () => {
    if (!selectedFile) return;

    setIsUploadingAvatar(true);
    try {
      const updated = await usersApi.uploadAvatar(selectedFile);
      const freshUrl = updated.avatarUrl
        ? `${updated.avatarUrl}?t=${Date.now()}`
        : null;
      setProfile({ ...updated, avatarUrl: freshUrl });
      updateUser({ avatarUrl: freshUrl });
      await refreshProfile();

      handleCancelPreview();
      notify.success("Profile picture updated successfully!", "Avatar Updated");
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to upload picture";
      notify.error(msg, "Upload Failed");
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleConfirmRemove = async () => {
    setIsRemovingAvatar(true);
    try {
      const updated = await usersApi.removeAvatar();
      setProfile(updated);
      updateUser({ avatarUrl: null });
      await refreshProfile();

      setShowRemoveDialog(false);
      notify.success("Profile picture removed successfully.", "Avatar Removed");
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to remove picture";
      notify.error(msg, "Remove Failed");
    } finally {
      setIsRemovingAvatar(false);
    }
  };

  const dirty = name !== (profile?.name || "") || bio !== (profile?.bio || "");
  const strength = Math.round(
    ([
      !!profile?.name?.trim(),
      !!profile?.bio?.trim(),
      !!profile?.avatarUrl,
    ].filter(Boolean).length /
      3) *
      100,
  );
  const copyEmail = async () => {
    if (!profile?.email) return;
    try {
      await navigator.clipboard.writeText(profile.email);
      notify.success("Your email address was copied.", "Copied");
    } catch {
      notify.error(
        "Could not copy your email address. Please select and copy it manually.",
        "Copy failed",
      );
    }
  };
  const heading = (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-ink">
          Account / Profile
        </p>
        <h2 className="mt-1.5 text-[22px] font-semibold tracking-tight">
          Your profile
        </h2>
        <p className="mt-1 text-sm text-muted">
          How you appear to teammates across WorkSphere.
        </p>
      </div>
      {profile?.id && (
        <Link
          href={`/users/${profile.id}`}
          className={buttonVariants({ variant: "secondary", size: "sm" })}
        >
          <Eye className="size-3.5" />
          Preview as teammate
        </Link>
      )}
    </div>
  );

  if (isLoading) {
    return (
      <div className="space-y-5" aria-busy="true">
        {heading}
        <Card className="gap-5 p-7">
          <Skeleton className="size-22 rounded-card" />
          <Skeleton className="h-12 w-2/3 rounded-control" />
          <Skeleton className="h-36 rounded-control" />
        </Card>
      </div>
    );
  }
  if (errorMessage && !profile) {
    return (
      <div className="space-y-5">
        {heading}
        <Alert status="danger">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Unable to load your profile</Alert.Title>
            <Alert.Description>{errorMessage}</Alert.Description>
            <Button
              className="mt-3"
              variant="secondary"
              onPress={() => void fetchProfile()}
            >
              Try again
            </Button>
          </Alert.Content>
        </Alert>
      </div>
    );
  }
  const creationDate = profile?.createdAt
    ? new Date(profile.createdAt).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "Unavailable";
  const updatedDate = profile?.updatedAt
    ? new Date(profile.updatedAt).toLocaleString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "Unavailable";

  return (
    <div ref={contentRef} className="space-y-5">
      {heading}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        aria-label="Upload profile picture"
        className="hidden"
        onChange={handleFileChange}
      />
      <Card className="gap-0 overflow-hidden p-0">
        <div className="flex flex-wrap items-center gap-5 p-5 sm:p-7">
          <div
            role="button"
            tabIndex={0}
            aria-label="Change profile photo"
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onClick={() => !previewUrl && fileInputRef.current?.click()}
            onDragOver={handleDragOver}
            onDragEnter={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className="group relative shrink-0 cursor-pointer rounded-card outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <UserAvatar
              src={previewUrl || profile?.avatarUrl}
              name={profile?.name}
              email={profile?.email}
              size="xl"
              shape="rounded"
              className={isDragging ? "ring-2 ring-focus" : undefined}
            >
              <span
                className={`absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-card bg-background/90 text-foreground transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 ${isDragging ? "opacity-100" : "opacity-0"}`}
              >
                {isDragging ? (
                  <UploadCloud className="size-5" />
                ) : (
                  <Camera className="size-5" />
                )}
                <span className="text-xs">
                  {isDragging ? "Drop photo" : "Change"}
                </span>
              </span>
            </UserAvatar>
          </div>
          <div className="min-w-0 flex-1 basis-48">
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 className="break-words text-[22px] font-semibold tracking-tight">
                {profile?.name}
              </h3>
              {roleLabel && (
                <Chip size="sm" variant="soft" color="accent">
                  {roleLabel}
                </Chip>
              )}
            </div>
            <div className="mt-1.5 flex items-center gap-1 text-sm text-muted">
              <span className="min-w-0 break-all">{profile?.email}</span>
              <Button
                isIconOnly
                size="sm"
                variant="ghost"
                aria-label="Copy email address"
                onPress={() => void copyEmail()}
                className="size-7 min-w-7 shrink-0 text-subtle"
              >
                <Copy className="size-3.5" />
              </Button>
            </div>
            <p className="mt-2 text-xs text-subtle">
              JPEG, PNG or WebP - Up to 5 MB
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {previewUrl ? (
              <>
                <Button
                  size="sm"
                  variant="secondary"
                  onPress={() => void handleUploadAvatar()}
                  isPending={isUploadingAvatar}
                >
                  <Check className="size-3.5" />
                  Save photo
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onPress={handleCancelPreview}
                  isDisabled={isUploadingAvatar}
                >
                  <X className="size-3.5" />
                  Cancel
                </Button>
              </>
            ) : (
              <>
                {profile?.avatarUrl && (
                  <Button
                    size="sm"
                    variant="secondary"
                    className="border border-border text-danger"
                    onPress={() => setShowRemoveDialog(true)}
                  >
                    <Trash2 className="size-3.5" />
                    Remove
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="secondary"
                  className="border border-border-strong bg-default text-foreground"
                  onPress={() => fileInputRef.current?.click()}
                >
                  Upload photo
                </Button>
              </>
            )}
          </div>
        </div>
        <div className="mx-5 mb-5 flex flex-wrap items-center gap-4 rounded-tile border border-border bg-background p-4 sm:mx-7 sm:mb-6">
          <ProgressBar
            value={strength}
            aria-label="Profile strength"
            className="min-w-40 flex-1"
            size="sm"
          >
            <Label>Profile strength</Label>
            <ProgressBar.Output className="font-mono text-xs text-ink" />
            <ProgressBar.Track>
              <ProgressBar.Fill className="bg-ink" />
            </ProgressBar.Track>
          </ProgressBar>
          <p className="max-w-64 text-xs leading-relaxed text-muted">
            {strength === 100
              ? "Your profile is ready for your teammates."
              : "Add a photo and bio to help teammates get to know you."}
          </p>
        </div>
      </Card>

      <form
        onSubmit={handleSave}
        className={`space-y-5 ${dirty ? "pb-24" : ""}`}
      >
        <Card className="gap-5 p-5 sm:p-7">
          <div>
            <h3 className="text-[15px] font-semibold">Personal details</h3>
            <p className="mt-1 text-sm text-muted">
              Your name and email are visible to people in your workspace.
            </p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              isRequired
              fullWidth
              value={name}
              onChange={(value) => {
                setName(value);
                if (formErrors.name)
                  setFormErrors((prev) => ({ ...prev, name: undefined }));
              }}
              isInvalid={!!formErrors.name}
              isDisabled={isSaving}
            >
              <Label>Full name</Label>
              <Input placeholder="Your full name" />
              <FieldError>{formErrors.name}</FieldError>
            </TextField>
            <TextField fullWidth isReadOnly value={profile?.email ?? ""}>
              <Label>Email address</Label>
              <Input />
              <Description>Manage your email in security settings.</Description>
            </TextField>
          </div>
        </Card>
        <Card className="gap-4 p-5 sm:p-7">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h3 className="text-[15px] font-semibold">About you</h3>
              <p className="mt-1 text-sm text-muted">
                Your role, focus and what teammates can reach out about.
              </p>
            </div>
            <span className="shrink-0 font-mono text-xs text-subtle">
              {bio.length} / 500
            </span>
          </div>
          <TextField
            fullWidth
            value={bio}
            onChange={(value) => {
              setBio(value);
              if (formErrors.bio)
                setFormErrors((prev) => ({ ...prev, bio: undefined }));
            }}
            maxLength={500}
            isInvalid={!!formErrors.bio}
            isDisabled={isSaving}
            aria-label="About you"
          >
            <TextArea
              rows={4}
              placeholder="Tell your teammates a little about yourself..."
            />
            <FieldError>{formErrors.bio}</FieldError>
          </TextField>
        </Card>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ["Member since", creationDate],
            ["Last updated", updatedDate],
            [
              "Workspaces",
              `${workspaces.length}${roleLabel ? ` / ${roleLabel}` : ""}`,
            ],
            ["Local time", localTime],
          ].map(([label, value]) => (
            <Card key={label} className="gap-2 p-4">
              <p className="font-mono text-[10.5px] font-medium uppercase tracking-widest text-subtle">
                {label}
              </p>
              <p className="text-sm font-medium">{value}</p>
            </Card>
          ))}
        </div>
        <div
          className={`pointer-events-none fixed bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 flex justify-center transition-[transform,opacity,visibility] duration-300 ease-[var(--ease)] motion-reduce:transition-none ${dirty && saveBarBounds ? "visible translate-y-0 opacity-100" : "invisible translate-y-[calc(100%+2rem)] opacity-0"}`}
          aria-hidden={!dirty}
          inert={!dirty}
          style={{ left: saveBarBounds?.left, width: saveBarBounds?.width }}
        >
          <div className="pointer-events-auto flex w-full flex-wrap items-center gap-3 rounded-tile border border-border-strong bg-surface p-3 sm:pl-4">
            <span className="size-1.5 shrink-0 rounded-full bg-ink" />
            <p className="min-w-40 flex-1 text-sm text-muted" role="status">
              You have unsaved changes
            </p>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onPress={handleCancelEdit}
              isDisabled={!dirty || isSaving}
            >
              Discard
            </Button>
            <Button
              type="submit"
              size="sm"
              isPending={isSaving}
              isDisabled={!dirty || isSaving}
            >
              Save changes
            </Button>
          </div>
        </div>
      </form>
      <AlertDialog>
        <AlertDialog.Backdrop
          isOpen={showRemoveDialog}
          onOpenChange={setShowRemoveDialog}
        >
          <AlertDialog.Container>
            <AlertDialog.Dialog className="sm:max-w-100">
              <AlertDialog.CloseTrigger />
              <AlertDialog.Header>
                <AlertDialog.Icon status="danger" />
                <AlertDialog.Heading>
                  Remove profile picture?
                </AlertDialog.Heading>
              </AlertDialog.Header>
              <AlertDialog.Body>
                <p>
                  This deletes your uploaded photo and restores your initials.
                </p>
              </AlertDialog.Body>
              <AlertDialog.Footer>
                <Button data-ws-close variant="tertiary">
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  isPending={isRemovingAvatar}
                  onPress={() => void handleConfirmRemove()}
                >
                  Remove picture
                </Button>
              </AlertDialog.Footer>
            </AlertDialog.Dialog>
          </AlertDialog.Container>
        </AlertDialog.Backdrop>
      </AlertDialog>
    </div>
  );
}
