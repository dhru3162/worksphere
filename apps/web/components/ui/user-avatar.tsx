"use client";

import React, { useState, useEffect } from "react";

export interface UserAvatarProps {
  src?: string | null;
  userId?: string | null;
  name?: string | null;
  email?: string | null;
  size?: "xs" | "sm" | "md" | "lg" | "xl" | "2xl";
  shape?: "circle" | "rounded";
  className?: string;
  isCurrentUser?: boolean;
  children?: React.ReactNode;
}

const sizeClasses = {
  xs: "w-6 h-6 text-[10px]",
  sm: "w-8 h-8 text-xs",
  md: "w-10 h-10 text-sm",
  lg: "w-14 h-14 text-lg",
  xl: "w-20 h-20 text-2xl",
  "2xl": "w-24 h-24 text-3xl",
};

const shapeClasses = {
  circle: "rounded-full",
  rounded: "rounded-2xl",
};

function resolveAvatarSrc(
  src?: string | null,
  userId?: string | null,
): string | null {
  if (src) {
    return src;
  }
  if (userId) {
    return `/api/avatars/${userId}`;
  }
  return null;
}

export function UserAvatar({
  src,
  userId,
  name,
  email,
  size = "md",
  shape = "circle",
  className = "",
  children,
}: UserAvatarProps) {
  const [hasError, setHasError] = useState(false);
  const displaySrc = resolveAvatarSrc(src, userId);

  // Reset error state if the src or userId changes
  useEffect(() => {
    setHasError(false);
  }, [displaySrc]);

  const initials = (name || email || "U").trim().charAt(0).toUpperCase();

  const containerClasses = `relative bg-neu-card shadow-neu-inset border border-neu-border/40 overflow-hidden flex items-center justify-center shrink-0 select-none ${sizeClasses[size]} ${shapeClasses[shape]} ${className}`;

  if (displaySrc && !hasError) {
    return (
      <div className={containerClasses}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={displaySrc}
          alt={name ? `${name}'s profile avatar` : "User profile avatar"}
          className="w-full h-full object-cover"
          onError={() => setHasError(true)}
          loading="lazy"
        />
        {children}
      </div>
    );
  }

  return (
    <div
      className={`${containerClasses} text-neu-accent font-black tracking-wider`}
      role="img"
      aria-label={name ? `${name}'s avatar initials` : "User avatar initials"}
    >
      <span>{initials}</span>
      {children}
    </div>
  );
}
