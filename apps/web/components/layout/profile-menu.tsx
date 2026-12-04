"use client";

import { Dropdown } from "worksphere-ui/dropdown";

import React from "react";
import { useRouter } from "next/navigation";
import { Label, Separator } from "@heroui/react";
import { LogOut, Settings } from "lucide-react";
import { useAuth } from "../../hooks/use-auth";
import { UserAvatar } from "../ui/user-avatar";

/** Account menu in the header: profile settings and sign out. */
export function ProfileMenu() {
  const router = useRouter();
  const { user, logout } = useAuth();

  return (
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
            if (key === "profile") router.push("/settings/profile");
            if (key === "signout") void logout();
          }}
        >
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
  );
}
