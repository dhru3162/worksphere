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
      className="inline-flex items-center gap-2.5 group focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-950 dark:focus-visible:ring-white rounded-lg p-0.5"
    >
      <div
        className={`${iconSizes[size]} rounded-xl bg-(--neu-card) border border-(--neu-border) flex items-center justify-center shadow-neu-raised-sm group-hover:shadow-neu-raised transition-all duration-200 text-(--neu-text)`}
      >
        <Layers className="w-4 h-4 transition-transform duration-200 group-hover:scale-105" />
      </div>
      <span
        className={`${textSizes[size]} font-semibold tracking-tight text-(--neu-text)`}
      >
        WorkSphere
      </span>
    </Link>
  );
}
