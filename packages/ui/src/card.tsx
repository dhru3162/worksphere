import type { ComponentPropsWithRef, ReactNode } from "react";

export interface CardProps extends Omit<ComponentPropsWithRef<"div">, "title"> {
  title?: string;
  children?: ReactNode;
  /** Optional link presentation, compatible with the docs starter. */
  href?: string;
}

export function Card({
  className = "",
  title,
  children,
  href,
  ...props
}: CardProps) {
  const styles = `rounded-2xl border border-border bg-surface p-5 text-foreground ${className}`;
  const content = (
    <>
      {title && <h2 className="mb-2 font-semibold">{title}</h2>}
      {children}
    </>
  );
  if (href) {
    return (
      <a
        className={styles}
        href={href}
        rel="noopener noreferrer"
        target="_blank"
      >
        {content}
      </a>
    );
  }
  return (
    <div className={styles} {...props}>
      {content}
    </div>
  );
}
