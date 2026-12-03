"use client";

import React, { useEffect, useState } from "react";
import { Button, Tooltip } from "@heroui/react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "./theme-provider";

/** Light/dark switch. The icon rotates and fades in on every change. */
export function ThemeToggle({
  className = "",
  variant = "icon",
}: {
  className?: string;
  variant?: "icon" | "row";
}) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const dark = resolvedTheme === "dark";
  const label = `Switch to ${dark ? "light" : "dark"} mode`;

  if (variant === "row") {
    return (
      <Button
        variant="secondary"
        onPress={toggleTheme}
        aria-label={label}
        className={`w-full justify-start gap-2.5 text-muted ${className}`}
      >
        {mounted && dark ? (
          <Moon className="size-4" />
        ) : (
          <Sun className="size-4" />
        )}
        <span>
          {mounted ? (dark ? "Dark mode" : "Light mode") : "Color theme"}
        </span>
      </Button>
    );
  }

  return (
    <Tooltip delay={300}>
      <Button
        isIconOnly
        variant="secondary"
        size="sm"
        onPress={toggleTheme}
        aria-label={label}
        className={className}
      >
        {mounted ? (
          <span
            key={resolvedTheme}
            className="animate-in fade-in spin-in-90 zoom-in-50 duration-300"
          >
            {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </span>
        ) : (
          <span className="block size-4" />
        )}
      </Button>
      <Tooltip.Content>{label}</Tooltip.Content>
    </Tooltip>
  );
}
