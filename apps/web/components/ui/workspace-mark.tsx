import React from "react";
import { cn } from "../../lib/cn";

const DIMENSIONS = {
  sm: "size-6 rounded-tile text-[10px]",
  md: "size-8 rounded-control text-xs",
  lg: "size-12 rounded-card text-base",
} as const;

/** Initials tile that identifies a workspace at a glance. */
export function WorkspaceMark({
  name,
  size = "md",
  className,
}: {
  name: string;
  size?: keyof typeof DIMENSIONS;
  className?: string;
}) {
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "W";

  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center bg-soft font-semibold text-ink",
        DIMENSIONS[size],
        className,
      )}
    >
      {initials}
    </span>
  );
}
