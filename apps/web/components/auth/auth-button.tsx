import React from 'react';
import { Loader2 } from 'lucide-react';

interface AuthButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  isLoading?: boolean;
  children: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'danger';
}

export function AuthButton({
  isLoading = false,
  children,
  variant = 'primary',
  className = '',
  disabled,
  ...props
}: AuthButtonProps) {
  const variantStyles = {
    primary:
      'bg-(--neu-accent) hover:bg-(--neu-accent-hover) text-white dark:text-zinc-950 shadow-(--shadow-neu-button) active:shadow-(--shadow-neu-button-pressed)',
    secondary:
      'bg-(--neu-card) text-(--neu-text) hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-(--neu-border) shadow-(--shadow-neu-button)',
    danger:
      'bg-rose-600 hover:bg-rose-700 text-white shadow-(--shadow-neu-button)',
  };

  return (
    <button
      disabled={isLoading || disabled}
      className={`relative w-full py-2.5 px-4 rounded-xl font-medium text-sm transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed select-none active:scale-[0.99] outline-none focus-visible:ring-2 focus-visible:ring-zinc-950 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-white dark:focus-visible:ring-offset-[#111113] ${variantStyles[variant]} ${className}`}
      {...props}
    >
      {isLoading && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
      {children}
    </button>
  );
}
