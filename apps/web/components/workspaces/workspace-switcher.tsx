"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import {
  Briefcase,
  ChevronDown,
  Check,
  Plus,
  Shield,
  Layers,
  Settings as SettingsIcon,
} from "lucide-react";
import { useWorkspace } from "../../hooks/use-workspace";
import { CreateWorkspaceDialog } from "./create-workspace-dialog";
import type { WorkspaceRole } from "../../types/workspace";

function getRoleBadge(role?: WorkspaceRole) {
  switch (role) {
    case "OWNER":
      return {
        label: "Owner",
        color:
          "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30",
      };
    case "ADMIN":
      return {
        label: "Admin",
        color:
          "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30",
      };
    case "MEMBER":
      return {
        label: "Member",
        color:
          "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
      };
    case "GUEST":
      return {
        label: "Guest",
        color:
          "bg-zinc-500/10 text-zinc-600 dark:text-zinc-400 border-zinc-500/30",
      };
    default:
      return {
        label: "Member",
        color:
          "bg-zinc-500/10 text-zinc-600 dark:text-zinc-400 border-zinc-500/30",
      };
  }
}

export function WorkspaceSwitcher() {
  const { workspaces, currentWorkspace, selectWorkspace, isLoading } =
    useWorkspace();
  const [isOpen, setIsOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const roleBadge = getRoleBadge(currentWorkspace?.userRole);

  return (
    <>
      <div className="relative" ref={dropdownRef}>
        {/* Trigger Button */}
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          aria-haspopup="true"
          aria-expanded={isOpen}
          className="w-full text-left p-3.5 rounded-2xl bg-neu-bg shadow-neu-inset hover:shadow-neu-raised-sm border border-neu-border/20 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-6 h-6 rounded-xl bg-neu-card shadow-neu-raised-sm flex items-center justify-center shrink-0 text-neu-accent">
                <Briefcase className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold text-neu-text truncate group-hover:text-neu-accent transition-colors">
                  {isLoading
                    ? "Loading..."
                    : currentWorkspace?.name || "No Workspace Selected"}
                </p>
              </div>
            </div>

            <ChevronDown
              className={`w-3.5 h-3.5 text-neu-muted transition-transform shrink-0 ${
                isOpen ? "rotate-180" : ""
              }`}
            />
          </div>

          <div className="flex items-center justify-between mt-2 text-[10px] text-neu-muted font-medium">
            <span className="flex items-center gap-1">
              <Shield className="w-3 h-3 text-emerald-500" />
              {currentWorkspace ? "Active" : "Empty"}
            </span>
            {currentWorkspace && (
              <span
                className={`px-1.5 py-0.5 rounded-md text-[9px] font-bold border uppercase tracking-wider ${roleBadge.color}`}
              >
                {roleBadge.label}
              </span>
            )}
          </div>
        </button>

        {/* Dropdown Menu */}
        {isOpen && (
          <div className="absolute left-0 right-0 top-full mt-2 z-40 bg-neu-card rounded-2xl p-2 shadow-neu-raised border border-neu-border/40 space-y-1.5 animate-neu-enter min-w-55">
            <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-neu-muted">
              Workspaces ({workspaces.length})
            </div>

            {/* List */}
            <div className="max-h-48 overflow-y-auto space-y-1 pr-1">
              {workspaces.map((ws) => {
                const isSelected = ws.id === currentWorkspace?.id;
                const badge = getRoleBadge(ws.userRole);

                return (
                  <button
                    key={ws.id}
                    type="button"
                    onClick={() => {
                      selectWorkspace(ws);
                      setIsOpen(false);
                    }}
                    className={`w-full flex items-center justify-between p-2 rounded-xl text-left text-xs transition-all cursor-pointer ${
                      isSelected
                        ? "bg-neu-accent text-white dark:text-zinc-950 font-bold shadow-neu-button"
                        : "text-neu-text hover:bg-neu-bg"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <Briefcase className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{ws.name}</span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 ml-2">
                      <span
                        className={`text-[9px] px-1.5 py-0.2 rounded border font-semibold ${
                          isSelected
                            ? "bg-white/20 text-white dark:text-zinc-950 border-transparent"
                            : badge.color
                        }`}
                      >
                        {badge.label}
                      </span>
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                    </div>
                  </button>
                );
              })}

              {workspaces.length === 0 && (
                <div className="p-3 text-center text-xs text-neu-muted">
                  No workspaces found
                </div>
              )}
            </div>

            <div className="border-t border-neu-border/30 pt-1.5 space-y-1">
              {/* Create Workspace action */}
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  setCreateModalOpen(true);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-neu-accent hover:bg-neu-bg transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Workspace</span>
              </button>

              {/* View all workspaces */}
              <Link
                href="/workspaces"
                onClick={() => setIsOpen(false)}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-neu-muted hover:text-neu-text hover:bg-neu-bg transition-colors"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>All Workspaces</span>
              </Link>

              {currentWorkspace && (
                <Link
                  href={`/workspaces/${currentWorkspace.id}`}
                  onClick={() => setIsOpen(false)}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-neu-muted hover:text-neu-text hover:bg-neu-bg transition-colors"
                >
                  <SettingsIcon className="w-3.5 h-3.5" />
                  <span>Workspace Settings</span>
                </Link>
              )}
            </div>
          </div>
        )}
      </div>

      <CreateWorkspaceDialog
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
      />
    </>
  );
}
