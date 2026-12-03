import React from "react";
import { Loader2 } from "lucide-react";

interface AuthButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  isLoading?: boolean;
  children: React.ReactNode;
  variant?: "primary" | "secondary" | "danger";
}

export function AuthButton({
  isLoading = false,
  children,
  variant = "primary",
  className = "",
  disabled,
  ...props
}: AuthButtonProps) {
  const variantStyles = {
    primary:
      "bg-accent hover:opacity-90 text-accent-foreground active:shadow-(--shadow-neu-button-pressed)",
    secondary:
      "bg-surface text-foreground hover:bg-default border border-border",
    danger: "bg-danger hover:opacity-90 text-(--on)",
  };

  return (
    <button
      disabled={isLoading || disabled}
      className={`relative w-full py-2.5 px-4 rounded-control font-medium text-sm transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed select-none active:scale-[0.99] outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-background ${variantStyles[variant]} ${className}`}
      {...props}
    >
      {isLoading && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
      {children}
    </button>
  );
}
