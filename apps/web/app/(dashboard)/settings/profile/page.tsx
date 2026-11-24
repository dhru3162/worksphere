"use client";

import React, { useEffect, useState, useRef } from "react";
import { useAuth } from "../../../../hooks/use-auth";
import { usersApi } from "../../../../lib/api/users";
import type { UserProfile } from "../../../../types/user";
import { AuthInput } from "../../../../components/auth/auth-input";
import { AuthButton } from "../../../../components/auth/auth-button";
import { UserAvatar } from "../../../../components/ui/user-avatar";
import { notify } from "../../../../components/ui/toast-provider";
import {
  User,
  Mail,
  Calendar,
  Clock,
  Edit3,
  X,
  AlertCircle,
  Camera,
  Trash2,
  UploadCloud,
  Loader2,
  Check,
} from "lucide-react";

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export default function ProfileSettingsPage() {
  const { updateUser, refreshProfile } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // Form state
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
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
    fetchProfile();
  }, []);

  // Clean up preview object URL on unmount or file change
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleStartEdit = () => {
    if (profile) {
      setName(profile.name || "");
      setBio(profile.bio || "");
    }
    setFormErrors({});
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    if (profile) {
      setName(profile.name || "");
      setBio(profile.bio || "");
    }
    setFormErrors({});
    setIsEditing(false);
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

      setIsEditing(false);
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
      const freshUrl = updated.avatarUrl ? `${updated.avatarUrl}?t=${Date.now()}` : null;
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

  if (isLoading) {
    return (
      <div className="p-8 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/30 flex flex-col items-center justify-center gap-3 py-16">
        <div className="w-8 h-8 border-3 border-neu-accent border-t-transparent rounded-full animate-spin" />
        <p className="text-xs text-neu-muted font-medium">
          Loading user profile...
        </p>
      </div>
    );
  }

  if (errorMessage && !profile) {
    return (
      <div className="p-8 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/30 text-center space-y-4 py-12">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
        <h2 className="text-lg font-bold text-neu-text">
          Failed to Load Profile
        </h2>
        <p className="text-xs text-neu-muted max-w-sm mx-auto">
          {errorMessage}
        </p>
        <button
          onClick={fetchProfile}
          className="py-2 px-4 rounded-xl text-xs font-semibold bg-neu-card shadow-neu-raised-sm hover:shadow-neu-raised active:shadow-neu-button-pressed text-neu-text transition-all cursor-pointer"
        >
          Try Again
        </button>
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

  const updatedDate = profile?.updatedAt
    ? new Date(profile.updatedAt).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Unknown";

  return (
    <div className="space-y-6 animate-neu-enter">
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        aria-label="Upload profile picture"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Profile Overview Card with Integrated Interactive Avatar */}
      <div className="p-6 sm:p-8 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/30">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pb-6 border-b border-neu-border/30">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            {/* Interactive Avatar with Drag-and-Drop & Inside-Hover Action */}
            <div
              role="button"
              tabIndex={0}
              aria-label="Upload or change profile picture"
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
              className="relative group self-start sm:self-auto cursor-pointer select-none rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-neu-accent"
            >
              <UserAvatar
                src={previewUrl || profile?.avatarUrl}
                userId={profile?.id}
                name={profile?.name}
                email={profile?.email}
                size="xl"
                shape="rounded"
                isCurrentUser={true}
                className={`transition-all duration-200 ${
                  isDragging
                    ? "scale-105 ring-2 ring-neu-accent shadow-neu-raised"
                    : "group-hover:shadow-neu-raised"
                }`}
              >
                {/* Dragging Overlay */}
                {isDragging && (
                  <div className="absolute inset-0 z-20 bg-neu-card/95 border-2 border-dashed border-neu-accent rounded-2xl flex flex-col items-center justify-center p-2 text-center animate-pulse">
                    <UploadCloud className="w-6 h-6 text-neu-accent mb-1 animate-bounce" />
                    <span className="text-[10px] font-extrabold text-neu-text leading-tight uppercase tracking-wider">
                      Drop Photo
                    </span>
                  </div>
                )}

                {/* Hover Overlay inside image */}
                {!isDragging && !previewUrl && (
                  <div className="absolute inset-0 z-10 bg-black/60 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 transition-opacity rounded-2xl flex flex-col items-center justify-center gap-1 text-white">
                    <Camera className="w-5 h-5 text-white drop-shadow" />
                    <span className="text-[10px] font-extrabold uppercase tracking-wider drop-shadow">
                      {profile?.avatarUrl ? "Change" : "Upload"}
                    </span>
                  </div>
                )}
              </UserAvatar>
            </div>

            {/* Profile Info & Inline Confirmation */}
            <div className="space-y-2">
              <div>
                <h2 className="text-xl font-extrabold text-neu-text">
                  {profile?.name}
                </h2>
                <p className="text-xs text-neu-muted flex items-center gap-1.5 mt-0.5">
                  <Mail className="w-3.5 h-3.5 shrink-0" />
                  <span>{profile?.email}</span>
                </p>
              </div>

              {/* Actions when Previewing or Normal state */}
              {previewUrl ? (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleUploadAvatar}
                    disabled={isUploadingAvatar}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-neu-accent text-white dark:text-zinc-950 shadow-neu-button active:shadow-neu-button-pressed transition-all cursor-pointer disabled:opacity-60"
                  >
                    {isUploadingAvatar ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Check className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {isUploadingAvatar ? "Saving..." : "Save Picture"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCancelPreview}
                    disabled={isUploadingAvatar}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-neu-muted hover:text-neu-text bg-neu-card shadow-neu-raised-sm hover:shadow-neu-raised transition-all cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Cancel</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-1 pt-0.5">
                  <p className="text-[11px] text-neu-muted">
                    Drag &amp; drop or hover photo to change (JPEG, PNG, WebP up
                    to 5 MB)
                  </p>

                  {profile?.avatarUrl && (
                    <button
                      type="button"
                      onClick={() => setShowRemoveDialog(true)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-500 hover:text-rose-600 active:underline transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Remove photo</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {!isEditing && (
            <button
              onClick={handleStartEdit}
              className="inline-flex items-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold text-neu-text bg-neu-card shadow-neu-raised-sm hover:shadow-neu-raised active:shadow-neu-button-pressed border border-neu-border/30 transition-all select-none self-start sm:self-auto cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit Details</span>
            </button>
          )}
        </div>

        {/* View or Edit State */}
        {!isEditing ? (
          <div className="pt-6 space-y-6">
            {/* Bio Section */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neu-muted block">
                About / Bio
              </span>
              <p className="text-sm text-neu-text leading-relaxed whitespace-pre-wrap">
                {profile?.bio || (
                  <span className="italic text-neu-muted">
                    No biography provided yet. Click &quot;Edit Details&quot; to
                    add details about your role and expertise.
                  </span>
                )}
              </p>
            </div>

            {/* Account Metadata Badges */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div className="p-3.5 rounded-2xl bg-neu-bg shadow-neu-inset flex items-center gap-3">
                <Calendar className="w-4 h-4 text-neu-muted shrink-0" />
                <div className="text-xs">
                  <span className="text-neu-muted block text-[10px] uppercase font-bold tracking-wider">
                    Member Since
                  </span>
                  <span className="font-semibold text-neu-text">
                    {creationDate}
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-neu-bg shadow-neu-inset flex items-center gap-3">
                <Clock className="w-4 h-4 text-neu-muted shrink-0" />
                <div className="text-xs">
                  <span className="text-neu-muted block text-[10px] uppercase font-bold tracking-wider">
                    Last Updated
                  </span>
                  <span className="font-semibold text-neu-text">
                    {updatedDate}
                  </span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSave}
            className="pt-6 space-y-5 animate-neu-enter"
          >
            <AuthInput
              label="Full Name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (formErrors.name)
                  setFormErrors((prev) => ({ ...prev, name: undefined }));
              }}
              error={formErrors.name}
              icon={<User className="w-4 h-4" />}
              placeholder="e.g. John Doe"
              required
            />

            {/* Read-Only Email Display */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-neu-muted flex items-center justify-between">
                <span>Email Address</span>
                <span className="text-[10px] uppercase tracking-wider text-neu-accent font-bold">
                  Managed via Security Settings
                </span>
              </label>
              <div className="p-3.5 rounded-2xl bg-neu-bg shadow-neu-inset flex items-center justify-between border border-neu-border/20">
                <span className="text-xs text-neu-text font-medium">
                  {profile?.email}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-md bg-neu-card text-neu-muted font-bold uppercase tracking-wider border border-neu-border/30">
                  Read Only
                </span>
              </div>
            </div>

            {/* Bio Field with Live Character Counter */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-neu-text">
                  Bio / Summary
                </label>
                <span
                  className={`text-[10px] font-bold ${
                    bio.length > 500 ? "text-rose-500" : "text-neu-muted"
                  }`}
                >
                  {bio.length} / 500
                </span>
              </div>
              <textarea
                value={bio}
                onChange={(e) => {
                  setBio(e.target.value);
                  if (formErrors.bio)
                    setFormErrors((prev) => ({ ...prev, bio: undefined }));
                }}
                rows={4}
                maxLength={500}
                placeholder="Tell your team about your skills, focus areas, and timezone..."
                className="w-full p-3.5 rounded-2xl bg-neu-bg shadow-neu-inset border border-neu-border/30 text-xs text-neu-text placeholder:text-neu-muted focus:outline-none focus:ring-2 focus:ring-neu-accent/50 transition-all resize-none"
              />
              {formErrors.bio && (
                <p className="text-xs text-rose-500 font-medium">
                  {formErrors.bio}
                </p>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-neu-border/30">
              <button
                type="button"
                onClick={handleCancelEdit}
                disabled={isSaving}
                className="py-2.5 px-5 rounded-xl text-xs font-semibold text-neu-muted hover:text-neu-text bg-neu-card shadow-neu-raised-sm hover:shadow-neu-raised active:shadow-neu-button-pressed border border-neu-border/30 transition-all cursor-pointer"
              >
                Cancel
              </button>

              <AuthButton
                type="submit"
                isLoading={isSaving}
                className="w-auto py-2.5 px-6"
              >
                Save Changes
              </AuthButton>
            </div>
          </form>
        )}
      </div>

      {/* Accessible Confirmation Modal for Removing Avatar */}
      {showRemoveDialog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="remove-avatar-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-neu-enter"
          onKeyDown={(e) => {
            if (e.key === "Escape") setShowRemoveDialog(false);
          }}
        >
          <div className="w-full max-w-md p-6 sm:p-7 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/40 space-y-5 animate-neu-enter">
            <div className="flex items-start gap-4">
              <div className="p-3 rounded-2xl bg-rose-500/10 text-rose-500 shrink-0 shadow-neu-inset">
                <Trash2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3
                  id="remove-avatar-title"
                  className="text-base font-extrabold text-neu-text"
                >
                  Remove Profile Picture?
                </h3>
                <p className="text-xs text-neu-muted leading-relaxed">
                  Are you sure you want to remove your profile picture? This
                  will delete the image from cloud storage and revert your
                  avatar to your initials.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-neu-border/30">
              <button
                type="button"
                onClick={() => setShowRemoveDialog(false)}
                disabled={isRemovingAvatar}
                className="py-2.5 px-4 rounded-xl text-xs font-semibold text-neu-muted hover:text-neu-text bg-neu-card shadow-neu-raised-sm hover:shadow-neu-raised transition-all cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleConfirmRemove}
                disabled={isRemovingAvatar}
                className="inline-flex items-center gap-1.5 py-2.5 px-5 rounded-xl text-xs font-semibold text-white bg-rose-500 hover:bg-rose-600 shadow-neu-raised-sm active:scale-95 transition-all cursor-pointer disabled:opacity-60"
              >
                {isRemovingAvatar ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Removing...</span>
                  </>
                ) : (
                  <span>Remove Picture</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
