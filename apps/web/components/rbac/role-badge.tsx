import React from "react";
import { Chip } from "@heroui/react";
import type { WorkspaceRole, ProjectRole } from "../../lib/rbac";

type ChipColor = "accent" | "default" | "success" | "warning" | "danger";

const ROLE_STYLE: Record<string, { label: string; color: ChipColor }> = {
  OWNER: { label: "Owner", color: "accent" },
  ADMIN: { label: "Admin", color: "warning" },
  PROJECT_ADMIN: { label: "Project admin", color: "warning" },
  EDITOR: { label: "Editor", color: "success" },
  MEMBER: { label: "Member", color: "success" },
  VIEWER: { label: "Viewer", color: "default" },
  GUEST: { label: "Guest", color: "default" },
};

/** Role indicator. Colour encodes privilege: owner > admin > member > guest. */
export function RoleBadge({
  role,
  size = "sm",
}: {
  role: WorkspaceRole | ProjectRole;
  size?: "sm" | "md";
}) {
  const style = ROLE_STYLE[role] ?? { label: role, color: "default" as const };
  return (
    <Chip color={style.color} size={size} variant="soft">
      {style.label}
    </Chip>
  );
}
