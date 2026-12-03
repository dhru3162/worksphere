import React from "react";
import Link from "next/link";
import { Layers } from "lucide-react";

export function AuthBranding({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const iconSizes = {
    sm: "w-7 h-7",
    md: "w-9 h-9",
    lg: "w-11 h-11",
  };

  const textSizes = {
    sm: "text-base",
    md: "text-lg",
    lg: "text-xl",
  };

  return (
    <Link
      href="/"
      className="inline-flex items-center gap-2.5 group focus:outline-none focus-visible:ring-2 focus-visible:ring-focus rounded-lg p-0.5"
    >
      <div
        className={`${iconSizes[size]} rounded-control bg-surface border border-border flex items-center justify-center group-hover:shadow-neu-raised transition-all duration-200 text-foreground`}
      >
        <Layers className="w-4 h-4 transition-transform duration-200 group-hover:scale-105" />
      </div>
      <span
        className={`${textSizes[size]} font-semibold tracking-tight text-foreground`}
      >
        WorkSphere
      </span>
    </Link>
  );
}
