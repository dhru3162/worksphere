import React from "react";
import { cn } from "../../lib/cn";

/** Consistent page title block: optional eyebrow, title, description, actions. */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div className="min-w-0">
        {eyebrow && (
          <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-ink">
            {eyebrow}
          </p>
        )}
        <h1 className="font-(family-name:--font-display) text-[42px] font-normal leading-none tracking-[-0.01em] text-foreground sm:text-[52px]">
          {title}
        </h1>
        {description && (
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      )}
    </div>
  );
}
