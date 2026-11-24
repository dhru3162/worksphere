"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { Button } from "@repo/ui/button";

const PHRASES = ["In one place.", "In sync.", "Moving ahead."] as const;

export function RotatingHeadline() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [paused, setPaused] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(true);
  const [inView, setInView] = useState(true);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => setReducedMotion(query.matches);
    const syncVisibility = () => setVisible(!document.hidden);
    syncMotion();
    syncVisibility();
    query.addEventListener("change", syncMotion);
    document.addEventListener("visibilitychange", syncVisibility);

    const observer =
      typeof IntersectionObserver === "undefined"
        ? undefined
        : new IntersectionObserver(([entry]) =>
            setInView(entry?.isIntersecting ?? true),
          );
    if (containerRef.current) observer?.observe(containerRef.current);

    return () => {
      query.removeEventListener("change", syncMotion);
      document.removeEventListener("visibilitychange", syncVisibility);
      observer?.disconnect();
    };
  }, []);

  useEffect(() => {
    if (
      reducedMotion ||
      paused ||
      interacting ||
      focused ||
      !visible ||
      !inView
    )
      return;
    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % PHRASES.length);
    }, 3500);
    return () => window.clearInterval(timer);
  }, [reducedMotion, paused, interacting, focused, visible, inView]);

  const currentIndex = reducedMotion ? 0 : activeIndex;
  const previousIndex = (currentIndex + PHRASES.length - 1) % PHRASES.length;

  return (
    <div
      className="headline-composition"
      ref={containerRef}
      onPointerEnter={() => setInteracting(true)}
      onPointerLeave={() => setInteracting(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setFocused(false);
      }}
    >
      <h1 className="hero-headline">
        <span className="sr-only">
          Your work. In one place, in sync, and moving ahead.
        </span>
        <span className="headline-static" aria-hidden="true">
          Your work.
        </span>
        <span className="headline-phrases" aria-hidden="true">
          {PHRASES.map((phrase, index) => (
            <span
              key={phrase}
              className={`headline-phrase${index === currentIndex ? " is-active" : index === previousIndex ? " is-previous" : ""}`}
            >
              {phrase}
            </span>
          ))}
        </span>
      </h1>
    </div>
  );
}
