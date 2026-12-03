"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Alert,
  Button,
  Card,
  FieldError,
  InputGroup,
  Label,
  ProgressBar,
  TextField,
} from "@heroui/react";
import { Check, Eye, EyeOff, KeyRound, Mail, X } from "lucide-react";
import { useAuth } from "../../../../hooks/use-auth";
import { usersApi } from "../../../../lib/api/users";
import { notify } from "../../../../components/ui/toast-provider";

interface PasswordFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  placeholder?: string;
  autoComplete?: string;
  isDisabled?: boolean;
}

function PasswordField({
  label,
  value,
  onChange,
  error,
  placeholder,
  autoComplete,
  isDisabled,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  return (
    <TextField
      fullWidth
      isRequired
      value={value}
      onChange={onChange}
      isInvalid={!!error}
      isDisabled={isDisabled}
      autoComplete={autoComplete}
    >
      <Label>{label}</Label>
      <InputGroup fullWidth>
        <InputGroup.Input
          type={visible ? "text" : "password"}
          placeholder={placeholder}
        />
        <InputGroup.Suffix className="pr-1">
          <Button
            isIconOnly
            size="sm"
            variant="ghost"
            aria-label={
              visible
                ? `Hide ${label.toLowerCase()}`
                : `Show ${label.toLowerCase()}`
            }
            onPress={() => setVisible((v) => !v)}
          >
            {visible ? (
              <EyeOff className="size-4" />
            ) : (
              <Eye className="size-4" />
            )}
          </Button>
        </InputGroup.Suffix>
      </InputGroup>
      <FieldError>{error}</FieldError>
    </TextField>
  );
}

function StrengthMeter({ password }: { password: string }) {
  if (!password) return null;

  const requirements = [
    { label: "At least 12 characters", met: password.length >= 12 },
    { label: "Contains uppercase letter", met: /[A-Z]/.test(password) },
    { label: "Contains lowercase letter", met: /[a-z]/.test(password) },
    { label: "Contains a number", met: /[0-9]/.test(password) },
    { label: "Contains special symbol", met: /[^A-Za-z0-9]/.test(password) },
  ];
  const score = requirements.filter((r) => r.met).length;

  const strength =
    score <= 1
      ? { value: 20, color: "danger" as const, text: "Weak" }
      : score <= 3
        ? { value: 60, color: "warning" as const, text: "Moderate" }
        : score === 4
          ? { value: 80, color: "success" as const, text: "Strong" }
          : { value: 100, color: "accent" as const, text: "Very strong" };

  return (
    <div className="space-y-2">
      <ProgressBar
        aria-label="Password strength"
        value={strength.value}
        color={strength.color}
        size="sm"
      >
        <Label>Password strength</Label>
        <ProgressBar.Output>{strength.text}</ProgressBar.Output>
        <ProgressBar.Track>
          <ProgressBar.Fill />
        </ProgressBar.Track>
      </ProgressBar>
      <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
        {requirements.map((req) => (
          <li
            key={req.label}
            className={`flex items-center gap-1.5 text-xs ${
              req.met ? "font-medium text-success" : "text-muted"
            }`}
          >
            {req.met ? (
              <Check className="size-3.5 shrink-0" />
            ) : (
              <X className="size-3.5 shrink-0" />
            )}
            <span>{req.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function SecuritySettingsPage() {
  const { user, clearAuth } = useAuth();
  const router = useRouter();

  // Change Password State
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordErrors, setPasswordErrors] = useState<{
    currentPassword?: string;
    newPassword?: string;
    confirmPassword?: string;
  }>({});

  // Email Change State
  const [newEmail, setNewEmail] = useState("");
  const [emailCurrentPassword, setEmailCurrentPassword] = useState("");
  const [isRequestingEmail, setIsRequestingEmail] = useState(false);
  const [emailErrors, setEmailErrors] = useState<{
    newEmail?: string;
    currentPassword?: string;
  }>({});
  const [emailRequestedSuccess, setEmailRequestedSuccess] = useState<
    string | null
  >(null);

  // 1. Handle Change Password
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: typeof passwordErrors = {};

    if (!currentPassword) {
      errors.currentPassword = "Enter your current password.";
    }

    if (!newPassword) {
      errors.newPassword = "Enter a new password.";
    } else if (newPassword.length < 12) {
      errors.newPassword = "New password must be at least 12 characters.";
    } else if (newPassword === currentPassword) {
      errors.newPassword =
        "New password must be different from current password.";
    }

    if (newPassword !== confirmPassword) {
      errors.confirmPassword = "Passwords do not match.";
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
        "Password changed successfully! All active sessions have been invalidated. Please log in with your new password.",
        "Password Updated",
      );

      // Invalidate local session state and redirect to login
      clearAuth();
      router.push("/login");
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to update password.";
      notify.error(msg, "Password Change Failed");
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
      errors.newEmail = "Enter a valid new email address.";
    } else if (trimmedEmail === user?.email?.toLowerCase()) {
      errors.newEmail = "New email must be different from your current email.";
    }

    if (!emailCurrentPassword) {
      errors.currentPassword =
        "Enter your current password for security verification.";
    }

    if (Object.keys(errors).length > 0) {
      setEmailErrors(errors);
      return;
    }

    setIsRequestingEmail(true);
    setEmailErrors({});
    setEmailRequestedSuccess(null);

    try {
      await usersApi.requestEmailChange({
        newEmail: trimmedEmail,
        currentPassword: emailCurrentPassword,
      });

      setEmailRequestedSuccess(
        `Verification email dispatched to ${trimmedEmail}. Click the secure link inside the email within 30 minutes to complete the change.`,
      );
      notify.success(
        "Verification link sent. Please inspect your new email inbox.",
        "Request Sent",
      );

      setNewEmail("");
      setEmailCurrentPassword("");
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to request email change.";
      notify.error(msg, "Request Failed");
      setEmailErrors({ currentPassword: msg });
    } finally {
      setIsRequestingEmail(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-ink">
          Account
        </p>
        <h2 className="text-[22px] font-semibold tracking-tight">Security</h2>
        <p className="mt-1 text-sm text-muted">
          Manage your password and the email address tied to your account.
        </p>
      </div>

      {/* Change Password */}
      <Card className="gap-5 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-control bg-soft text-ink">
            <KeyRound className="size-5" />
          </div>
          <div>
            <h3 className="text-base font-bold tracking-tight">
              Change password
            </h3>
            <p className="mt-0.5 text-xs leading-relaxed text-muted">
              Updating your password immediately revokes all active sessions
              across all devices.
            </p>
          </div>
        </div>

        <form onSubmit={handleChangePassword} className="max-w-lg space-y-4">
          <PasswordField
            label="Current password"
            value={currentPassword}
            onChange={(v) => {
              setCurrentPassword(v);
              if (passwordErrors.currentPassword) {
                setPasswordErrors((prev) => ({
                  ...prev,
                  currentPassword: undefined,
                }));
              }
            }}
            error={passwordErrors.currentPassword}
            placeholder="Enter current password"
            autoComplete="current-password"
            isDisabled={isChangingPassword}
          />

          <PasswordField
            label="New password"
            value={newPassword}
            onChange={(v) => {
              setNewPassword(v);
              if (passwordErrors.newPassword) {
                setPasswordErrors((prev) => ({
                  ...prev,
                  newPassword: undefined,
                }));
              }
            }}
            error={passwordErrors.newPassword}
            placeholder="Minimum 12 characters"
            autoComplete="new-password"
            isDisabled={isChangingPassword}
          />

          <StrengthMeter password={newPassword} />

          <PasswordField
            label="Confirm new password"
            value={confirmPassword}
            onChange={(v) => {
              setConfirmPassword(v);
              if (passwordErrors.confirmPassword) {
                setPasswordErrors((prev) => ({
                  ...prev,
                  confirmPassword: undefined,
                }));
              }
            }}
            error={passwordErrors.confirmPassword}
            placeholder="Re-enter new password"
            autoComplete="new-password"
            isDisabled={isChangingPassword}
          />

          <div className="flex justify-end">
            <Button type="submit" isPending={isChangingPassword}>
              Update password and revoke sessions
            </Button>
          </div>
        </form>
      </Card>

      {/* Change Email */}
      <Card className="gap-5 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-control bg-soft text-ink">
            <Mail className="size-5" />
          </div>
          <div>
            <h3 className="text-base font-bold tracking-tight">
              Change email address
            </h3>
            <p className="mt-0.5 text-xs leading-relaxed text-muted">
              Current primary email:{" "}
              <span className="font-semibold text-foreground">
                {user?.email}
              </span>
              . A verification link will be sent to your new address.
            </p>
          </div>
        </div>

        {emailRequestedSuccess && (
          <Alert status="success">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>Verification email sent</Alert.Title>
              <Alert.Description>{emailRequestedSuccess}</Alert.Description>
            </Alert.Content>
          </Alert>
        )}

        <form
          onSubmit={handleRequestEmailChange}
          className="max-w-lg space-y-4"
        >
          <TextField
            fullWidth
            isRequired
            type="email"
            autoComplete="email"
            value={newEmail}
            onChange={(v) => {
              setNewEmail(v);
              if (emailErrors.newEmail) {
                setEmailErrors((prev) => ({ ...prev, newEmail: undefined }));
              }
            }}
            isInvalid={!!emailErrors.newEmail}
            isDisabled={isRequestingEmail}
          >
            <Label>New email address</Label>
            <InputGroup fullWidth>
              <InputGroup.Prefix>
                <Mail className="size-4 text-muted" />
              </InputGroup.Prefix>
              <InputGroup.Input placeholder="new.work.email@example.com" />
            </InputGroup>
            <FieldError>{emailErrors.newEmail}</FieldError>
          </TextField>

          <PasswordField
            label="Current password"
            value={emailCurrentPassword}
            onChange={(v) => {
              setEmailCurrentPassword(v);
              if (emailErrors.currentPassword) {
                setEmailErrors((prev) => ({
                  ...prev,
                  currentPassword: undefined,
                }));
              }
            }}
            error={emailErrors.currentPassword}
            placeholder="Enter current password to authorize change"
            autoComplete="current-password"
            isDisabled={isRequestingEmail}
          />

          <div className="flex justify-end">
            <Button
              type="submit"
              variant="secondary"
              isPending={isRequestingEmail}
            >
              Send verification email
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
