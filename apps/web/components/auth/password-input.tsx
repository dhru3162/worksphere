'use client';

import React, { useState, forwardRef } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { AuthInputProps } from './auth-input';

export const PasswordInput = forwardRef<HTMLInputElement, AuthInputProps>(
  ({ label = 'Password', error, id, className = '', ...props }, ref) => {
    const [showPassword, setShowPassword] = useState(false);
    const inputId = id || label.toLowerCase().replace(/\s+/g, '-');

    return (
      <div className="w-full space-y-1.5 text-left">
        <label
          htmlFor={inputId}
          className="block text-xs font-medium text-(--neu-muted)"
        >
          {label}
        </label>

        <div
          className={`group relative flex items-center rounded-xl bg-white dark:bg-[#18181b] border border-(--neu-border) focus-within:border-zinc-900 dark:focus-within:border-white/35 focus-within:shadow-(--shadow-neu-inset-focus) transition-all ${
            error ? 'border-rose-500/70 focus-within:border-rose-500' : ''
          }`}
        >
          <div className="absolute left-3 text-(--neu-muted) group-focus-within:text-(--neu-text) transition-colors pointer-events-none flex items-center justify-center">
            <Lock className="w-4 h-4" />
          </div>

          <input
            id={inputId}
            ref={ref}
            type={showPassword ? 'text' : 'password'}
            className={`w-full bg-transparent text-(--neu-text) placeholder-(--neu-muted)/60 text-sm py-2.5 pl-9 pr-10 outline-none focus:outline-none focus:ring-0 ${className}`}
            {...props}
          />

          <button
            type="button"
            tabIndex={-1}
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-2.5 p-1 text-(--neu-muted) hover:text-(--neu-text) transition-colors rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-zinc-950 dark:focus-visible:ring-white"
          >
            {showPassword ? (
              <EyeOff className="w-4 h-4" />
            ) : (
              <Eye className="w-4 h-4" />
            )}
          </button>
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

PasswordInput.displayName = 'PasswordInput';
