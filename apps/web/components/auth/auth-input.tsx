import React, { forwardRef } from "react";

export interface AuthInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  icon?: React.ReactNode;
}

export const AuthInput = forwardRef<HTMLInputElement, AuthInputProps>(
  ({ label, error, icon, id, className = "", ...props }, ref) => {
    const inputId = id || label.toLowerCase().replace(/\s+/g, "-");

    return (
      <div className="w-full space-y-1.5 text-left">
        <label
          htmlFor={inputId}
          className="block text-xs font-medium text-(--neu-muted)"
        >
          {label}
        </label>

        <div
          className={`group relative flex items-center rounded-xl bg-white dark:bg-[#18181b] border border-(--neu-border) focus-within:border-zinc-900 dark:focus-within:border-white/35 focus-within:shadow-neu-inset-focus transition-all ${
            error ? "border-rose-500/70 focus-within:border-rose-500" : ""
          }`}
        >
          {icon && (
            <div className="absolute left-3 text-(--neu-muted) group-focus-within:text-(--neu-text) transition-colors pointer-events-none flex items-center justify-center">
              {icon}
            </div>
          )}

          <input
            id={inputId}
            ref={ref}
            className={`w-full bg-transparent text-(--neu-text) placeholder-(--neu-muted)/60 text-sm py-2.5 outline-none focus:outline-none focus:ring-0 ${
              icon ? "pl-9 pr-3.5" : "px-3.5"
            } ${className}`}
            {...props}
          />
        </div>

        {error && (
          <p className="text-xs text-rose-500 pt-0.5 font-medium animate-neu-enter">
            {error}
          </p>
        )}
      </div>
    );
  },
);

AuthInput.displayName = "AuthInput";
