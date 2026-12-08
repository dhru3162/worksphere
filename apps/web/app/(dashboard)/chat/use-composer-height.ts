"use client";

import { useLayoutEffect, type RefObject } from "react";

function resizeComposer(input: HTMLTextAreaElement) {
  const previousScroll = input.scrollTop;
  const visibleHeight = window.visualViewport?.height ?? window.innerHeight;
  input.style.setProperty(
    "--composer-viewport-cap",
    `${visibleHeight * 0.24}px`,
  );
  input.style.height = "auto";
  input.style.height = `${input.scrollHeight}px`;
  input.scrollTop = previousScroll;
}

/** Measure only this editor; CSS sets the line and viewport height limits. */
export function useComposerHeight(
  target: RefObject<HTMLTextAreaElement | null>,
  value: string,
  preview: boolean,
) {
  useLayoutEffect(() => {
    const input = target.current;
    if (!input || preview) return;
    resizeComposer(input);
  }, [target, value, preview]);

  useLayoutEffect(() => {
    const input = target.current;
    if (!input || preview) return;
    const resize = () => resizeComposer(input);
    let width = input.clientWidth;
    const observer = new ResizeObserver(() => {
      if (input.clientWidth === width) return;
      width = input.clientWidth;
      resize();
    });
    observer.observe(input);
    // The available height can change without the editor width changing (keyboard).
    window.addEventListener("resize", resize);
    window.visualViewport?.addEventListener("resize", resize);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", resize);
      window.visualViewport?.removeEventListener("resize", resize);
    };
  }, [target, preview]);
}
