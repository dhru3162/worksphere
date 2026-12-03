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
          className="block text-xs font-medium text-muted"
        >
          {label}
        </label>

        <div
          className={`group relative flex items-center rounded-control bg-background border border-border focus-within:border-ink focus-within:shadow-neu-inset-focus transition-all ${
            error ? "border-danger/70 focus-within:border-danger" : ""
          }`}
        >
          {icon && (
            <div className="absolute left-3 text-muted group-focus-within:text-foreground transition-colors pointer-events-none flex items-center justify-center">
              {icon}
            </div>
          )}

          <input
            id={inputId}
            ref={ref}
            className={`w-full bg-transparent text-foreground placeholder-(--neu-muted)/60 text-sm py-2.5 outline-none focus:outline-none focus:ring-0 ${
              icon ? "pl-9 pr-3.5" : "px-3.5"
            } ${className}`}
            {...props}
          />
        </div>

        {error && (
          <p className="text-xs text-danger pt-0.5 font-medium animate-neu-enter">
            {error}
          </p>
        )}
      </div>
    );
  },
);

AuthInput.displayName = "AuthInput";
