"use client";

import React, { useEffect, useRef, useState } from "react";
import { cn } from "../../lib/cn";

/**
 * Motion primitives. Pure CSS (tw-animate-css utilities that ship with
 * @heroui/styles) so they stay light and respect `prefers-reduced-motion`
 * through the global rule in globals.css.
 */

const ENTER =
  "animate-in fade-in slide-in-from-bottom-3 duration-700 ease-[cubic-bezier(.2,.7,.2,1)] fill-mode-backwards";

/** Fades + lifts its content in. `delay` is in milliseconds. */
export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <div
      className={cn(ENTER, className)}
      style={{ animationDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

/** Reveals each direct child in sequence. */
export function Stagger({
  children,
  step = 60,
  start = 0,
  className,
  childClassName,
}: {
  children: React.ReactNode;
  step?: number;
  start?: number;
  className?: string;
  childClassName?: string;
}) {
  return (
    <div className={className}>
      {React.Children.toArray(children).map((child, index) => (
        <Reveal
          key={index}
          delay={start + index * step}
          className={childClassName}
        >
          {child}
        </Reveal>
      ))}
    </div>
  );
}

/** Counts up to `value` once when it first appears (and when it changes). */
export function AnimatedNumber({
  value,
  duration = 700,
  className,
}: {
  value: number;
  duration?: number;
  className?: string;
}) {
  const [display, setDisplay] = useState(0);
  const previous = useRef(0);

  useEffect(() => {
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const from = previous.current;
    previous.current = value;

    if (reduce || from === value) {
      setDisplay(value);
      return;
    }

    let frame = 0;
    const startedAt = performance.now();
    const tick = (now: number) => {
      const progress = Math.min((now - startedAt) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // easeOutCubic
      setDisplay(Math.round(from + (value - from) * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);

  return <span className={cn("tabular-nums", className)}>{display}</span>;
}
