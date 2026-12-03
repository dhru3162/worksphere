import React from "react";
import Link from "next/link";
import { Card, buttonVariants } from "@heroui/react";
import { ShieldAlert, ArrowLeft } from "lucide-react";

interface AccessDeniedProps {
  title?: string;
  message?: string;
  requiredRoleOrPermission?: string;
}

export function AccessDenied({
  title = "Access Denied",
  message = "You do not have the required permissions to view or edit this resource.",
  requiredRoleOrPermission,
}: AccessDeniedProps) {
  return (
    <Card className="mx-auto my-12 w-full max-w-lg items-center gap-5 p-8 text-center animate-neu-enter">
      <div className="flex size-14 items-center justify-center rounded-control bg-danger-soft text-danger">
        <ShieldAlert className="size-7" />
      </div>

      <div className="space-y-2">
        <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
        <p className="text-sm leading-relaxed text-muted">{message}</p>
      </div>

      {requiredRoleOrPermission && (
        <div className="rounded-control bg-default px-3 py-2 font-mono text-xs text-muted">
          Required:{" "}
          <span className="font-semibold text-danger">
            {requiredRoleOrPermission}
          </span>
        </div>
      )}

      <Link
        href="/dashboard"
        className={buttonVariants({ variant: "secondary" })}
      >
        <ArrowLeft className="size-4" />
        Return to dashboard
      </Link>
    </Card>
  );
}
