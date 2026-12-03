"use client";

import React from "react";
import { useWorkspace } from "../../../../hooks/use-workspace";
import { MembersPanel } from "../../../../components/workspaces/members-panel";

export default function MembersSettingsPage() {
  const { currentWorkspace } = useWorkspace();
  if (!currentWorkspace) return null;

  return (
    <div className="space-y-5">
      <div>
        <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-ink">
          Workspace
        </p>
        <h2 className="text-[22px] font-semibold tracking-tight">Members</h2>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          Members and roles, pending invitations and custom access for{" "}
          <span className="font-medium text-foreground">
            {currentWorkspace.name}
          </span>
          .
        </p>
      </div>

      {/* key remounts the panel when the active workspace changes */}
      <MembersPanel
        key={currentWorkspace.id}
        workspaceId={currentWorkspace.id}
        myRole={currentWorkspace.userRole}
        myPermissions={currentWorkspace.permissions ?? []}
      />
    </div>
  );
}
