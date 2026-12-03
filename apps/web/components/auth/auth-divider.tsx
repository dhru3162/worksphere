import React from "react";

export function AuthDivider({ text }: { text?: string }) {
  return (
    <div className="relative my-4 flex items-center justify-center">
      <div className="w-full h-px bg-neu-border/50" />
      {text && (
        <span className="absolute bg-surface px-3 text-xs uppercase tracking-wider text-muted font-medium">
          {text}
        </span>
      )}
    </div>
  );
}
