"use client";

import Link from "next/link";
import Image from "next/image";
import styles from "./error-illustration.module.scss";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col justify-center gap-3 px-6 py-3">
      <div
        className={`relative mb-1 w-[min(100%,260px)] ${styles.illustration}`}
        aria-hidden="true"
      >
        <Image
          src="/images/recovery-explorer.png"
          alt=""
          width={1536}
          height={1024}
          priority
          className="h-auto w-full"
        />
      </div>
      <p className="text-sm text-muted">Let&apos;s get you back on track</p>
      <h1 className="text-2xl font-semibold tracking-tight">
        We hit a small bump
      </h1>
      <p className="text-sm leading-6 text-muted">
        Something didn&apos;t go as expected while loading this page. You can
        try again or return to your dashboard to continue working.
      </p>
      {error.digest ? (
        <p className="text-xs text-subtle">Reference: {error.digest}</p>
      ) : null}
      <div className="flex flex-wrap gap-3 pt-2">
        <button
          type="button"
          onClick={reset}
          className="rounded-control bg-accent px-4 py-2 text-sm font-medium text-accent-foreground"
        >
          Try again
        </button>
        <Link
          href="/dashboard"
          className="rounded-control border border-border px-4 py-2 text-sm font-medium text-foreground"
        >
          Go to dashboard
        </Link>
      </div>
    </main>
  );
}
