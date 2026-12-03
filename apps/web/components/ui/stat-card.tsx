import React from "react";
import Link from "next/link";
import { Card } from "@heroui/react";
import type { LucideIcon } from "lucide-react";
import { cn } from "../../lib/cn";
import { AnimatedNumber } from "./motion";

/** Compact KPI card. Pass `href` to make the whole card a link. */
export function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  href,
}: {
  icon: LucideIcon;
  label: string;
  value: React.ReactNode;
  hint?: string;
  href?: string;
}) {
  const body = (
    <Card
      className={cn(
        "h-full gap-4 p-4 transition-all duration-200",
        href && "group-hover:-translate-y-0.5 group-hover:bg-surface-hover",
      )}
    >
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10.5px] font-medium uppercase tracking-[0.1em] text-subtle">
          {label}
        </span>
        <span className="flex size-8 items-center justify-center rounded-control bg-default text-muted">
          <Icon className="size-4" />
        </span>
      </div>
      <div>
        <p className="text-3xl font-semibold tracking-tight text-foreground">
          {typeof value === "number" ? <AnimatedNumber value={value} /> : value}
        </p>
        {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
      </div>
    </Card>
  );

  return href ? (
    <Link
      href={href}
      className="group block rounded-(--radius) outline-none focus-visible:ring-2 focus-visible:ring-focus"
    >
      {body}
    </Link>
  ) : (
    body
  );
}
