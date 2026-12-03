"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Checkbox,
  Description,
  Label,
  Radio,
  RadioGroup,
  Skeleton,
  Switch,
} from "@heroui/react";
import { Check, Lock, Minus } from "lucide-react";
import { accessApi } from "../../lib/api/invitations";
import { cn } from "../../lib/cn";
import type { AccessCatalog, AssignableRole } from "../../types/invitation";
import type { WorkspaceRole } from "../../types/workspace";

export interface AccessValue {
  role: AssignableRole;
  /** true → `permissions` replaces the role defaults for customizable access */
  custom: boolean;
  permissions: string[];
}

const ROLE_LABEL: Record<WorkspaceRole, string> = {
  OWNER: "Owner",
  ADMIN: "Admin",
  MEMBER: "Member",
  GUEST: "Guest",
};

export function useAccessCatalog() {
  const [catalog, setCatalog] = useState<AccessCatalog | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    accessApi
      .getCatalog()
      .then((data) => !cancelled && setCatalog(data))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  return { catalog, failed };
}

/** What a role (with optional custom access) can do, mirroring the server. */
export function effectivePermissions(
  catalog: AccessCatalog,
  role: WorkspaceRole,
  custom: boolean,
  selected: string[],
): Set<string> {
  const defaults =
    catalog.roles.find((r) => r.role === role)?.permissions ?? [];
  if (!custom || role === "ADMIN" || role === "OWNER") return new Set(defaults);

  const customizable = new Set(
    catalog.groups.flatMap((g) =>
      g.permissions.filter((p) => p.customizable).map((p) => p.key),
    ),
  );
  const bound = defaults.filter((p) => !customizable.has(p));
  return new Set([...bound, ...selected.filter((p) => customizable.has(p))]);
}

export function AccessPicker({
  value,
  onChange,
  grantableRoles,
  actorPermissions,
  disabled = false,
}: {
  value: AccessValue;
  onChange: (next: AccessValue) => void;
  grantableRoles: AssignableRole[];
  /** Permissions the person granting access holds — they cannot grant more. */
  actorPermissions: string[];
  disabled?: boolean;
}) {
  const { catalog, failed } = useAccessCatalog();

  const effective = useMemo(
    () =>
      catalog
        ? effectivePermissions(
            catalog,
            value.role,
            value.custom,
            value.permissions,
          )
        : new Set<string>(),
    [catalog, value],
  );

  if (failed) {
    return (
      <p className="text-sm text-danger">
        Could not load access details. Close and try again.
      </p>
    );
  }
  if (!catalog) {
    return <Skeleton className="h-48 rounded-card" aria-busy="true" />;
  }

  const customizableKeys = new Set(
    catalog.groups.flatMap((g) =>
      g.permissions.filter((p) => p.customizable).map((p) => p.key),
    ),
  );
  const roleDefaults = (role: WorkspaceRole) =>
    catalog.roles.find((r) => r.role === role)?.permissions ?? [];

  // Switching role drops any customisation so defaults are always predictable.
  const setRole = (role: AssignableRole) =>
    onChange({ role, custom: false, permissions: [] });

  const setCustom = (custom: boolean) =>
    onChange({
      ...value,
      custom,
      // Start from what the role already grants so nothing silently disappears.
      permissions: custom
        ? roleDefaults(value.role).filter((p) => customizableKeys.has(p))
        : [],
    });

  const setPermission = (key: string, selected: boolean) =>
    onChange({
      ...value,
      permissions: selected
        ? [...new Set([...value.permissions, key])]
        : value.permissions.filter((p) => p !== key),
    });

  const customAllowed = value.role !== "ADMIN";

  return (
    <div className="space-y-4">
      {/* Role */}
      <RadioGroup
        aria-label="Role"
        orientation="horizontal"
        value={value.role}
        isDisabled={disabled}
        onChange={(next) => setRole(next as AssignableRole)}
        className="grid gap-2 sm:grid-cols-3"
      >
        {grantableRoles.map((role) => {
          const selected = value.role === role;
          return (
            <Radio
              key={role}
              value={role}
              className={cn(
                "rounded-card border p-3 transition-colors",
                selected
                  ? "border-focus bg-soft"
                  : "border-border bg-surface hover:bg-surface-hover",
              )}
            >
              <Radio.Content>
                <Radio.Control>
                  <Radio.Indicator />
                </Radio.Control>
                <span className="text-sm font-semibold">
                  {ROLE_LABEL[role]}
                </span>
              </Radio.Content>
              <Description className="mt-1 text-xs">
                {catalog.roles.find((r) => r.role === role)?.description}
              </Description>
            </Radio>
          );
        })}
      </RadioGroup>

      {/* Custom access */}
      <div className="rounded-card border border-border bg-surface-secondary px-4 py-3">
        <Switch
          isSelected={value.custom}
          isDisabled={disabled || !customAllowed}
          onChange={setCustom}
          className="w-full justify-between"
        >
          <Switch.Content>
            <Label className="text-sm font-semibold">Custom access</Label>
            <Description>
              {customAllowed
                ? "Pick exactly what this person can do."
                : "Admins always have full access."}
            </Description>
          </Switch.Content>
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
        </Switch>
      </div>

      {/* Access matrix */}
      <div className="space-y-4 rounded-card border border-border bg-surface-secondary p-4">
        <p className="text-sm font-semibold">
          What a {ROLE_LABEL[value.role].toLowerCase()}
          {value.custom ? " with custom access" : ""} can do
        </p>

        {catalog.groups.map((group) => (
          <div key={group.id} className="space-y-1.5">
            <p className="text-xs font-medium text-muted">{group.label}</p>
            <ul className="grid gap-1 sm:grid-cols-2">
              {group.permissions.map((perm) => {
                const has = effective.has(perm.key);
                const editable = value.custom && perm.customizable;
                const heldByActor = actorPermissions.includes(perm.key);
                const locked = value.custom && !perm.customizable;

                return (
                  <li key={perm.key}>
                    {editable ? (
                      <Checkbox
                        isSelected={value.permissions.includes(perm.key)}
                        isDisabled={disabled || !heldByActor}
                        onChange={(selected) =>
                          setPermission(perm.key, selected)
                        }
                        className="w-full rounded-control px-2 py-1.5"
                      >
                        <Checkbox.Content>
                          <Checkbox.Control>
                            <Checkbox.Indicator />
                          </Checkbox.Control>
                          <span className="text-sm font-medium">
                            {perm.label}
                          </span>
                        </Checkbox.Content>
                        <Description className="text-xs">
                          {heldByActor
                            ? perm.description
                            : "You cannot grant this"}
                        </Description>
                      </Checkbox>
                    ) : (
                      <div
                        className={cn(
                          "flex items-start gap-2.5 px-2 py-1.5",
                          !has && "opacity-50",
                        )}
                      >
                        <span
                          className={cn(
                            "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded",
                            has
                              ? "bg-success-soft text-success"
                              : "bg-default text-muted",
                          )}
                        >
                          {locked && has ? (
                            <Lock className="size-2.5" />
                          ) : has ? (
                            <Check className="size-3" />
                          ) : (
                            <Minus className="size-3" />
                          )}
                        </span>
                        <span>
                          <span className="block text-sm font-medium leading-tight">
                            {perm.label}
                          </span>
                          <span className="block text-xs text-muted">
                            {locked && has ? "Set by role" : perm.description}
                          </span>
                        </span>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
