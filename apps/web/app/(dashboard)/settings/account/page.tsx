"use client";

import { AlertDialog } from "worksphere-ui/alert-dialog";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Alert,
  Button,
  Card,
  Chip,
  InputGroup,
  Label,
  TextField,
} from "@heroui/react";
import { AlertTriangle, Eye, EyeOff, ShieldX } from "lucide-react";
import { useAuth } from "../../../../hooks/use-auth";
import { usersApi } from "../../../../lib/api/users";
import { notify } from "../../../../components/ui/toast-provider";

const CONSEQUENCES = [
  "Your login credentials will be disabled and all active browser/mobile sessions will be terminated immediately.",
  "You will be removed from all assigned task queues and active workspace collaborations.",
  "Pending email verification tokens and session refresh cookies will be completely revoked.",
  "Account reactivation is not self-service.",
];

export default function AccountSettingsPage() {
  const { user, clearAuth } = useAuth();
  const router = useRouter();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isDeactivating, setIsDeactivating] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleOpenDialog = () => {
    setCurrentPassword("");
    setErrorMessage("");
    setShowPassword(false);
    setIsDialogOpen(true);
  };

  const handleDialogChange = (open: boolean) => {
    if (!open && isDeactivating) return;
    setIsDialogOpen(open);
    if (!open) {
      setCurrentPassword("");
      setErrorMessage("");
    }
  };

  const handleDeactivate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!currentPassword) {
      setErrorMessage(
        "Current password is required to authorize deactivation.",
      );
      return;
    }

    setIsDeactivating(true);
    setErrorMessage("");

    try {
      await usersApi.deactivateAccount({
        currentPassword,
      });

      notify.info(
        "Your WorkSphere account has been deactivated. All active sessions have been terminated.",
        "Account Deactivated",
      );

      clearAuth();
      router.push("/login");
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to deactivate account.";
      setErrorMessage(msg);
      notify.error(msg, "Deactivation Failed");
      setIsDeactivating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-ink">
          Account
        </p>
        <h2 className="text-[22px] font-semibold tracking-tight">
          Danger zone
        </h2>
        <p className="mt-1 text-sm text-muted">
          Permanent account termination and session revocation.
        </p>
      </div>

      <Card className="gap-5 border border-danger/30 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-control bg-danger-soft text-danger">
            <AlertTriangle className="size-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold tracking-tight text-danger">
                Deactivate account
              </h3>
              <Chip color="danger" size="sm" variant="soft">
                Irreversible
              </Chip>
            </div>
            <p className="mt-0.5 text-xs leading-relaxed text-muted">
              Disable your WorkSphere account and sign out everywhere.
            </p>
          </div>
        </div>

        <div className="space-y-2 rounded-card bg-default p-4 text-sm text-muted">
          <p className="flex items-center gap-2 font-semibold text-foreground">
            <ShieldX className="size-4 shrink-0 text-danger" />
            Consequences of account deactivation
          </p>
          <ul className="list-inside list-disc space-y-1.5 pl-1 text-xs leading-relaxed">
            {CONSEQUENCES.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>

        <div>
          <Button variant="danger" onPress={handleOpenDialog}>
            <AlertTriangle className="size-4" />
            Deactivate account
          </Button>
        </div>
      </Card>

      <AlertDialog>
        <AlertDialog.Backdrop
          isOpen={isDialogOpen}
          onOpenChange={handleDialogChange}
        >
          <AlertDialog.Container>
            <AlertDialog.Dialog className="sm:max-w-md">
              <AlertDialog.CloseTrigger />
              <form onSubmit={(e) => void handleDeactivate(e)}>
                <AlertDialog.Header>
                  <AlertDialog.Icon status="danger" />
                  <AlertDialog.Heading>
                    Deactivate {user?.email ?? "your account"}?
                  </AlertDialog.Heading>
                </AlertDialog.Header>
                <AlertDialog.Body className="space-y-4">
                  <p>
                    This disables your account and signs you out of every
                    device. Enter your current password to authorize this
                    action.
                  </p>

                  {errorMessage && (
                    <Alert status="danger">
                      <Alert.Indicator />
                      <Alert.Content>
                        <Alert.Title>Could not deactivate</Alert.Title>
                        <Alert.Description>{errorMessage}</Alert.Description>
                      </Alert.Content>
                    </Alert>
                  )}

                  <TextField
                    fullWidth
                    isRequired
                    value={currentPassword}
                    onChange={setCurrentPassword}
                    isDisabled={isDeactivating}
                    autoComplete="current-password"
                  >
                    <Label>Confirm current password</Label>
                    <InputGroup fullWidth>
                      <InputGroup.Input
                        type={showPassword ? "text" : "password"}
                        placeholder="Enter current password"
                      />
                      <InputGroup.Suffix className="pr-1">
                        <Button
                          isIconOnly
                          size="sm"
                          variant="ghost"
                          aria-label={
                            showPassword ? "Hide password" : "Show password"
                          }
                          onPress={() => setShowPassword((v) => !v)}
                        >
                          {showPassword ? (
                            <EyeOff className="size-4" />
                          ) : (
                            <Eye className="size-4" />
                          )}
                        </Button>
                      </InputGroup.Suffix>
                    </InputGroup>
                  </TextField>
                </AlertDialog.Body>
                <AlertDialog.Footer>
                  <Button
                    data-ws-close
                    variant="tertiary"
                    isDisabled={isDeactivating}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="danger"
                    isPending={isDeactivating}
                    isDisabled={!currentPassword}
                  >
                    Confirm deactivation
                  </Button>
                </AlertDialog.Footer>
              </form>
            </AlertDialog.Dialog>
          </AlertDialog.Container>
        </AlertDialog.Backdrop>
      </AlertDialog>
    </div>
  );
}
