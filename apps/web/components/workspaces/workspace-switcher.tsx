"use client";

import { Popover } from "worksphere-ui/popover";

import React, { useState } from "react";
import Link from "next/link";
import { Button, SearchField } from "@heroui/react";
import { Check, ChevronsUpDown, Plus, Settings } from "lucide-react";
import { useWorkspace } from "../../hooks/use-workspace";
import { WorkspaceMark } from "../ui/workspace-mark";
import { cn } from "../../lib/cn";
import { CreateWorkspaceDialog } from "./create-workspace-dialog";
import type { WorkspaceRole } from "../../types/workspace";

const ROLE_LABEL: Record<WorkspaceRole, string> = {
  OWNER: "Owner",
  ADMIN: "Admin",
  MEMBER: "Member",
  GUEST: "Guest",
};

const rowClass =
  "flex w-full cursor-pointer items-center gap-2.5 rounded-control px-2.5 py-2 text-left text-sm outline-none transition-colors hover:bg-default focus-visible:bg-default";

/**
 * Workspace picker. `sidebar` is a full-width card that opens downward;
 * `header` is a compact trigger that opens downward.
 */
export function WorkspaceSwitcher({
  variant = "sidebar",
}: {
  variant?: "header" | "sidebar";
}) {
  const { workspaces, currentWorkspace, selectWorkspace, isLoading } =
    useWorkspace();
  const [open, setOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [query, setQuery] = useState("");
  const sidebar = variant === "sidebar";

  const term = query.trim().toLowerCase();
  const filtered = workspaces.filter((ws) =>
    ws.name.toLowerCase().includes(term),
  );

  const name = isLoading
    ? "Loading…"
    : (currentWorkspace?.name ?? "Select workspace");

  return (
    <>
      <Popover isOpen={open} onOpenChange={setOpen}>
        <Popover.Trigger
          className={cn(
            "ws-trigger h-auto justify-start gap-2.5 text-left",
            sidebar
              ? "w-full border border-border bg-background p-2"
              : "max-w-60 py-1.5 pl-1.5 pr-2.5",
          )}
        >
          <WorkspaceMark
            name={currentWorkspace?.name ?? "?"}
            size={sidebar ? "md" : "sm"}
          />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{name}</span>
            {sidebar && currentWorkspace && (
              <span className="block truncate text-xs font-normal text-muted">
                {ROLE_LABEL[currentWorkspace.userRole]} ·{" "}
                {currentWorkspace.memberCount}{" "}
                {currentWorkspace.memberCount === 1 ? "member" : "members"}
              </span>
            )}
          </span>
          <ChevronsUpDown className="size-3.5 shrink-0 text-muted" />
        </Popover.Trigger>

        <Popover.Content
          placement="bottom start"
          offset={8}
          className="w-72 max-w-[calc(100vw-2rem)] p-1.5"
        >
          <Popover.Dialog
            aria-label="Choose workspace"
            className="space-y-1.5 outline-none"
          >
            <SearchField
              aria-label="Search workspaces"
              value={query}
              onChange={setQuery}
              autoFocus
            >
              <SearchField.Group>
                <SearchField.SearchIcon />
                <SearchField.Input placeholder="Search workspaces" />
                <SearchField.ClearButton />
              </SearchField.Group>
            </SearchField>

            <p className="px-2.5 pt-1 text-xs font-medium text-muted">
              Your workspaces
            </p>

            <ul className="max-h-56 space-y-0.5 overflow-y-auto">
              {filtered.map((ws) => {
                const selected = ws.id === currentWorkspace?.id;
                return (
                  <li key={ws.id}>
                    <button
                      type="button"
                      className={cn(rowClass, selected && "bg-soft")}
                      onClick={() => {
                        selectWorkspace(ws);
                        setOpen(false);
                      }}
                    >
                      <WorkspaceMark name={ws.name} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">
                          {ws.name}
                        </span>
                        <span className="block text-xs text-muted">
                          {ROLE_LABEL[ws.userRole]}
                        </span>
                      </span>
                      {selected && (
                        <Check className="size-4 shrink-0 text-ink" />
                      )}
                    </button>
                  </li>
                );
              })}
              {filtered.length === 0 && (
                <li className="px-2.5 py-3 text-center text-sm text-muted">
                  {workspaces.length === 0 ? "No workspaces yet" : "No matches"}
                </li>
              )}
            </ul>

            <div className="space-y-0.5 border-t border-separator pt-1.5">
              <button
                type="button"
                className={cn(rowClass, "font-medium text-ink")}
                onClick={() => {
                  setOpen(false);
                  setCreateOpen(true);
                }}
              >
                <Plus className="size-4" />
                New workspace
              </button>
              {currentWorkspace && (
                <Link
                  href="/settings/workspace"
                  className={cn(rowClass, "text-muted hover:text-foreground")}
                  onClick={() => setOpen(false)}
                >
                  <Settings className="size-4" />
                  Workspace settings
                </Link>
              )}
            </div>
          </Popover.Dialog>
        </Popover.Content>
      </Popover>

      <CreateWorkspaceDialog
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
      />
    </>
  );
}
