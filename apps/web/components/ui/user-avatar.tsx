"use client";

import React from "react";
import { Avatar } from "@heroui/react";
import { cn } from "../../lib/cn";

export interface UserAvatarProps {
  src?: string | null;
  /** Kept for call-site compatibility; avatars load only from `src`. */
  userId?: string | null;
  name?: string | null;
  email?: string | null;
  size?: "xs" | "sm" | "md" | "lg" | "xl" | "2xl";
  shape?: "circle" | "rounded";
  className?: string;
  isCurrentUser?: boolean;
  children?: React.ReactNode;
}

const SIZE_CLASS: Record<NonNullable<UserAvatarProps["size"]>, string> = {
  xs: "size-6 text-[10px]",
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-14 text-lg",
  xl: "size-22 text-[40px]",
  "2xl": "size-24 text-3xl",
};

/** HeroUI Avatar with an image from `src` and an initial as fallback. */
export function UserAvatar({
  src,
  name,
  email,
  size = "md",
  shape = "circle",
  className,
  children,
}: UserAvatarProps) {
  const label = name || email || "User";
  const initial =
    label
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("") || "U";

  return (
    <Avatar
      className={cn(
        "shrink-0 select-none",
        SIZE_CLASS[size],
        shape === "rounded" ? "rounded-card" : "rounded-full",
        className,
      )}
    >
      {src ? <Avatar.Image alt={`${label} avatar`} src={src} /> : null}
      <Avatar.Fallback className="bg-overlay font-(family-name:--font-display) font-normal text-foreground">
        {initial}
      </Avatar.Fallback>
      {children}
    </Avatar>
  );
}
