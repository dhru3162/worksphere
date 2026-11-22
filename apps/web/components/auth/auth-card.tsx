import React from 'react';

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
  className = '',
}: AuthCardProps) {
  return (
    <div
      className={`relative w-full rounded-2xl bg-(--neu-card) shadow-(--shadow-neu-raised) p-6 sm:p-8 border border-(--neu-border) transition-all duration-200 ${className}`}
    >
      {/* Header */}
      <div className="mb-6 text-center">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-(--neu-text)">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1.5 text-sm text-(--neu-muted) leading-relaxed max-w-xs mx-auto">
            {subtitle}
          </p>
        )}
      </div>

      {/* Content */}
      <div className="space-y-4">{children}</div>
    </div>
  );
}
