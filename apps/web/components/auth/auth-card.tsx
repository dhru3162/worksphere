import React from "react";

interface AuthCardProps {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
  className?: string;
}

export function AuthCard({
  children,
  title,
  subtitle,
  className = "",
}: AuthCardProps) {
  return (
    <div
      className={`relative w-full rounded-card bg-surface p-6 sm:p-8 border border-border transition-all duration-200 ${className}`}
    >
      {/* Header */}
      <div className="mb-6 text-center">
        <h1 className="font-(family-name:--font-display) text-[42px] font-normal leading-none sm:text-[52px] tracking-tight text-foreground">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1.5 text-sm text-muted leading-relaxed max-w-xs mx-auto">
            {subtitle}
          </p>
        )}
      </div>

      {/* Content */}
      <div className="space-y-4">{children}</div>
    </div>
  );
}
