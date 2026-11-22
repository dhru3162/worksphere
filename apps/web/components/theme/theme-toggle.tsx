"use client";

import React, { useEffect, useState } from "react";
import { useTheme } from "./theme-provider";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle({ className = "" }: { className?: string }) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${resolvedTheme === "dark" ? "light" : "dark"} mode`}
      className={`relative inline-flex items-center justify-center w-9 h-9 rounded-xl bg-(--neu-card) border border-(--neu-border) text-(--neu-muted) hover:text-(--neu-text) shadow-neu-raised-sm hover:shadow-neu-raised active:scale-95 transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-zinc-950 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-white dark:focus-visible:ring-offset-[#111113] cursor-pointer ${className}`}
    >
      {mounted ? (
        resolvedTheme === "dark" ? (
          <Sun className="w-4 h-4 text-zinc-100 transition-transform duration-200 hover:rotate-45" />
        ) : (
          <Moon className="w-4 h-4 text-zinc-800 transition-transform duration-200 hover:-rotate-12" />
        )
      ) : (
        <span className="w-4 h-4 block" />
      )}
    </button>
  );
}
