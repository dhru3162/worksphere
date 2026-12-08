"use client";

import {
  useEffect,
  useRef,
  type HTMLAttributes,
  type ReactNode,
  type RefObject,
} from "react";

export interface ScrollRailProps {
  /** Omit for the document rail; otherwise scroll this element. */
  target?: RefObject<HTMLElement | null>;
  className?: string;
  /** Refresh for value-only changes, such as a controlled textarea at its height cap. */
  contentVersion?: string | number;
}

/** The same vertical rail supports the document and any bounded scroll viewport. */
export function ScrollRail({
  target,
  className = "",
  contentVersion,
}: ScrollRailProps) {
  const railRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const refreshRef = useRef<(() => void) | null>(null);
  const page = !target;
  useEffect(() => {
    const rail = railRef.current;
    const thumb = thumbRef.current;
    const root = document.documentElement;
    const viewport = page ? root : target?.current;
    if (!rail || !thumb || !viewport) return;
    const pointer = window.matchMedia("(pointer: fine)");
    const forced = window.matchMedia("(forced-colors: active)");
    let frame = 0;
    let idle = 0;
    let range = 0;
    let travel = 0;
    let thumbHeight = 0;
    let drag: { id: number; y: number; scroll: number } | null = null;
    const getScroll = () => (page ? window.scrollY : viewport.scrollTop);
    const scrollTo = (top: number) => {
      const next = Math.max(0, Math.min(range, top));
      if (page) window.scrollTo({ top: next, behavior: "instant" });
      else viewport.scrollTo({ top: next, behavior: "instant" });
    };
    const activate = () => {
      rail.dataset.active = "true";
      window.clearTimeout(idle);
      idle = window.setTimeout(() => {
        if (!drag) delete rail.dataset.active;
      }, 900);
    };
    const update = () => {
      frame = 0;
      const enabled = pointer.matches && !forced.matches;
      const height = page ? root.clientHeight : viewport.clientHeight;
      const content = viewport.scrollHeight;
      const track = rail.clientHeight;
      range = Math.max(0, content - height);
      thumbHeight = content
        ? Math.min(track, Math.max(32, (height / content) * track))
        : track;
      travel = Math.max(0, track - thumbHeight);
      const locked =
        page &&
        (root.hasAttribute("data-ws-scroll-locked") ||
          [root, document.body].some((element) =>
            ["hidden", "clip"].includes(getComputedStyle(element).overflowY),
          ));
      // Keep the track measurable even when its thumb is unnecessary.
      rail.dataset.visible = String(
        enabled && !locked && range > 1 && height > 0,
      );
      viewport.classList.toggle("ws-native-scrollbar-hidden", enabled);
      thumb.style.height = `${thumbHeight}px`;
      thumb.style.transform = `translate3d(0, ${range ? Math.min(1, Math.max(0, getScroll() / range)) * travel : 0}px, 0)`;
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    refreshRef.current = schedule;
    const onScroll = () => {
      schedule();
      activate();
    };
    const scale = () =>
      rail.clientHeight
        ? rail.getBoundingClientRect().height / rail.clientHeight
        : 1;
    const onDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      event.preventDefault();
      thumb.setPointerCapture(event.pointerId);
      drag = { id: event.pointerId, y: event.clientY, scroll: getScroll() };
      rail.dataset.dragging = "true";
      activate();
    };
    const onMove = (event: PointerEvent) => {
      if (!drag || drag.id !== event.pointerId || !travel) return;
      scrollTo(
        drag.scroll +
          ((event.clientY - drag.y) / Math.max(0.01, scale()) / travel) * range,
      );
    };
    const onEnd = (event: PointerEvent) => {
      if (!drag || drag.id !== event.pointerId) return;
      drag = null;
      if (thumb.hasPointerCapture(event.pointerId))
        thumb.releasePointerCapture(event.pointerId);
      delete rail.dataset.dragging;
      activate();
    };
    const onTrack = (event: PointerEvent) => {
      if (event.target !== rail || event.button !== 0 || !travel) return;
      event.preventDefault();
      const offset =
        (event.clientY - rail.getBoundingClientRect().top) /
        Math.max(0.01, scale());
      scrollTo(((offset - thumbHeight / 2) / travel) * range);
      activate();
    };
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || !range) return;
      event.preventDefault();
      const unit =
        event.deltaMode === 1
          ? 16
          : event.deltaMode === 2
            ? viewport.clientHeight
            : 1;
      scrollTo(getScroll() + event.deltaY * unit);
    };
    const resize = new ResizeObserver(schedule);
    const observe = () => {
      resize.disconnect();
      resize.observe(viewport);
      resize.observe(rail);
      if (page) resize.observe(document.body);
      else
        Array.from(viewport.children).forEach((child) => resize.observe(child));
      schedule();
    };
    const contentChanges = new MutationObserver(observe);
    contentChanges.observe(page ? document.body : viewport, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    const locks = new MutationObserver(schedule);
    if (page) {
      locks.observe(root, {
        attributes: true,
        attributeFilter: ["style", "class", "data-ws-scroll-locked"],
      });
      locks.observe(document.body, {
        attributes: true,
        attributeFilter: ["style", "class"],
      });
    }
    const scroller: Window | HTMLElement = page ? window : viewport;
    scroller.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", schedule);
    pointer.addEventListener("change", schedule);
    forced.addEventListener("change", schedule);
    thumb.addEventListener("pointerdown", onDown);
    thumb.addEventListener("pointermove", onMove);
    thumb.addEventListener("pointerup", onEnd);
    thumb.addEventListener("pointercancel", onEnd);
    thumb.addEventListener("lostpointercapture", onEnd);
    rail.addEventListener("pointerdown", onTrack);
    rail.addEventListener("wheel", onWheel, { passive: false });
    observe();
    update();
    return () => {
      refreshRef.current = null;
      window.cancelAnimationFrame(frame);
      window.clearTimeout(idle);
      resize.disconnect();
      contentChanges.disconnect();
      locks.disconnect();
      viewport.classList.remove("ws-native-scrollbar-hidden");
      scroller.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", schedule);
      pointer.removeEventListener("change", schedule);
      forced.removeEventListener("change", schedule);
      thumb.removeEventListener("pointerdown", onDown);
      thumb.removeEventListener("pointermove", onMove);
      thumb.removeEventListener("pointerup", onEnd);
      thumb.removeEventListener("pointercancel", onEnd);
      thumb.removeEventListener("lostpointercapture", onEnd);
      rail.removeEventListener("pointerdown", onTrack);
      rail.removeEventListener("wheel", onWheel);
    };
  }, [page, target]);
  useEffect(() => {
    refreshRef.current?.();
  }, [contentVersion]);
  return (
    <div
      ref={railRef}
      className={`ws-scroll-rail ${className}`}
      data-page={page || undefined}
      data-visible="false"
      aria-hidden="true"
    >
      <div ref={thumbRef} className="ws-scroll-thumb" />
    </div>
  );
}

export interface ScrollAreaProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  viewportClassName?: string;
  viewportProps?: HTMLAttributes<HTMLDivElement>;
}
export function ScrollArea({
  children,
  className = "",
  viewportClassName = "",
  viewportProps,
  ...props
}: ScrollAreaProps) {
  const viewport = useRef<HTMLDivElement>(null);
  return (
    <div {...props} className={`ws-scroll-area ${className}`}>
      <div
        tabIndex={0}
        {...viewportProps}
        ref={viewport}
        className={`ws-scroll-viewport ${viewportClassName}`}
      >
        {children}
      </div>
      <ScrollRail target={viewport} />
    </div>
  );
}
export function PageScrollbar() {
  return <ScrollRail />;
}
