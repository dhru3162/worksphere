import React from 'react';

export function AuthDivider({ text }: { text?: string }) {
  return (
    <div className="relative my-4 flex items-center justify-center">
      <div className="w-full h-px bg-neu-border/50 shadow-neu-inset" />
      {text && (
        <span className="absolute bg-neu-card px-3 text-xs uppercase tracking-wider text-neu-muted font-medium">
          {text}
        </span>
      )}
    </div>
  );
}
