import React from 'react';
import Link from 'next/link';
import { ShieldAlert, ArrowLeft } from 'lucide-react';

interface AccessDeniedProps {
  title?: string;
  message?: string;
  requiredRoleOrPermission?: string;
}

export function AccessDenied({
  title = 'Access Denied',
  message = 'You do not have the required permissions to view or edit this resource.',
  requiredRoleOrPermission,
}: AccessDeniedProps) {
  return (
    <div className="w-full max-w-lg mx-auto my-12 p-8 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/30 text-center space-y-5 animate-neu-enter">
      <div className="w-16 h-16 mx-auto rounded-3xl bg-neu-card shadow-neu-inset flex items-center justify-center text-rose-500">
        <ShieldAlert className="w-8 h-8" />
      </div>

      <div className="space-y-2">
        <h2 className="text-2xl font-bold tracking-tight text-neu-text">
          {title}
        </h2>
        <p className="text-sm text-neu-muted leading-relaxed">{message}</p>
      </div>

      {requiredRoleOrPermission && (
        <div className="p-3 rounded-2xl bg-neu-bg shadow-neu-inset text-xs font-mono text-neu-muted">
          Required: <span className="font-semibold text-rose-500">{requiredRoleOrPermission}</span>
        </div>
      )}

      <div className="pt-2">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 py-2.5 px-5 rounded-xl text-xs font-semibold text-neu-text bg-neu-card shadow-neu-raised-sm hover:shadow-neu-raised active:shadow-neu-button-pressed transition-all"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Return to Dashboard
        </Link>
      </div>
    </div>
  );
}
