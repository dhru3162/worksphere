"use client";

import { Dropdown } from "worksphere-ui/dropdown";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Label, Separator } from "@heroui/react";
import { CircleDot, LogOut, Settings } from "lucide-react";
import { useAuth } from "../../hooks/use-auth";
import { useWorkspace } from "../../hooks/use-workspace";
import { UserAvatar } from "../ui/user-avatar";
import { ChatStatusDialog } from "./chat-status-dialog";

/** Account menu in the header: profile settings and sign out. */
export function ProfileMenu() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const { currentWorkspace } = useWorkspace();
  const [statusWorkspace, setStatusWorkspace] = useState<string | null>(null);

  return (
    <>
      <Dropdown>
        <Dropdown.Trigger
          aria-label="Account menu"
          className="cursor-pointer rounded-full outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-focus data-[hovered=true]:ring-2 data-[hovered=true]:ring-border"
        >
          <UserAvatar
            src={user?.avatarUrl}
            name={user?.name}
            email={user?.email}
            size="sm"
          />
        </Dropdown.Trigger>

        <Dropdown.Popover placement="bottom end" className="min-w-64">
          <div className="flex items-center gap-3 px-3 py-3">
            <UserAvatar
              src={user?.avatarUrl}
              name={user?.name}
              email={user?.email}
              size="md"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">
                {user?.name || "User"}
              </p>
              <p className="truncate text-xs text-muted">{user?.email}</p>
            </div>
          </div>
          <Separator />

          <Dropdown.Menu
            onAction={(key) => {
              if (key === "status" && currentWorkspace)
                setStatusWorkspace(currentWorkspace.id);
              if (key === "profile") router.push("/settings/profile");
              if (key === "signout") void logout();
            }}
          >
            {currentWorkspace && (
              <Dropdown.Item id="status" textValue="Set your status">
                <CircleDot className="size-4 text-muted" />
                <Label>Set your status</Label>
              </Dropdown.Item>
            )}
            <Dropdown.Item id="profile" textValue="Profile settings">
              <Settings className="size-4 text-muted" />
              <Label>Profile settings</Label>
            </Dropdown.Item>
            <Dropdown.Item id="signout" textValue="Sign out" variant="danger">
              <LogOut className="size-4 text-danger" />
              <Label>Sign out</Label>
            </Dropdown.Item>
          </Dropdown.Menu>
        </Dropdown.Popover>
      </Dropdown>
      {currentWorkspace && user && (
        <ChatStatusDialog
          workspace={currentWorkspace.id}
          userId={user.id}
          open={statusWorkspace === currentWorkspace.id}
          onOpenChange={(open) =>
            setStatusWorkspace(open ? currentWorkspace.id : null)
          }
        />
      )}
    </>
  );
}
