import type { ComponentPropsWithRef } from "react";

export interface InputProps extends ComponentPropsWithRef<"input"> {
  variant?: "default" | "unstyled";
}

export function Input({
  className = "",
  variant = "default",
  ...props
}: InputProps) {
  const styles =
    variant === "unstyled"
      ? ""
      : "w-full rounded-xl border border-border bg-inset px-3 py-2.5 text-sm text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive";
  return <input className={`${styles} ${className}`.trim()} {...props} />;
}
