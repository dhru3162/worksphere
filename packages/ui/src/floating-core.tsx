"use client";
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import {
  OverlayRoot,
  OverlayProvider,
  useOverlay,
  usePresence,
  type OverlayProps,
} from "./overlay-core";

const KindContext = createContext<"menu" | "dialog">("dialog");
export const MENU_ITEM_SELECTOR =
  ':is([role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]):not([aria-disabled="true"])';
export function FloatingRoot({
  kind = "dialog",
  ...props
}: OverlayProps & { kind?: "menu" | "dialog" }) {
  return (
    <KindContext.Provider value={kind}>
      <OverlayRoot {...props} />
    </KindContext.Provider>
  );
}
export interface FloatingTriggerProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children?: ReactNode;
}
export function FloatingTrigger({
  children,
  onClick,
  onKeyDown,
  className = "",
  ...props
}: FloatingTriggerProps) {
  const state = useOverlay();
  const kind = useContext(KindContext);
  return (
    <button
      ref={(element) => {
        state.trigger.current = element;
      }}
      type="button"
      id={state.triggerId}
      {...props}
      aria-haspopup={kind}
      aria-expanded={state.open}
      aria-controls={state.open ? state.panelId : undefined}
      className={`ws-floating-trigger ${className}`}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) {
          state.trigger.current = event.currentTarget;
          state.setOpen(!state.open);
        }
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (
          !event.defaultPrevented &&
          ["ArrowDown", "ArrowUp"].includes(event.key) &&
          kind === "menu"
        ) {
          event.preventDefault();
          state.trigger.current = event.currentTarget;
          state.trigger.current.dataset.wsInitialFocus =
            event.key === "ArrowUp" ? "last" : "first";
          state.setOpen(true);
        }
      }}
    >
      {children}
    </button>
  );
}
const PanelContext = createContext<RefObject<HTMLDivElement | null> | null>(
  null,
);
export interface FloatingContentProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  placement?: string;
  offset?: number;
  matchTriggerWidth?: boolean;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}
export function FloatingContent({
  children,
  placement = "bottom start",
  offset = 8,
  matchTriggerWidth = false,
  isOpen,
  onOpenChange,
  className = "",
  style,
  ...props
}: FloatingContentProps) {
  const parent = useOverlay();
  const kind = useContext(KindContext);
  const open = isOpen ?? parent.open;
  const setOpen = onOpenChange ?? parent.setOpen;
  const state = { ...parent, open, setOpen };
  const { present, entering, exiting } = usePresence(
    open,
    160,
    "--ws-floating-exit",
  );
  const panel = useRef<HTMLDivElement | null>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const [position, setPosition] = useState({
    top: 0,
    left: 0,
    side: "bottom",
    origin: "top left",
    width: undefined as number | undefined,
  });
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    if (!present || !mounted) {
      setReady(false);
      return;
    }
    const trigger = parent.trigger.current;
    const element = panel.current;
    if (!trigger || !element) return;
    let frame = 0;
    const viewport = window.visualViewport;
    const viewportEvents =
      viewport &&
      typeof viewport.addEventListener === "function" &&
      typeof viewport.removeEventListener === "function"
        ? viewport
        : null;
    const update = () => {
      if (!trigger.isConnected) {
        setOpen(false);
        return;
      }
      const anchor = trigger.getBoundingClientRect();
      const viewport = window.visualViewport;
      const width = viewport?.width ?? window.innerWidth;
      const menuWidth = matchTriggerWidth
        ? Math.min(anchor.width, Math.max(0, width - 24))
        : undefined;
      const bounds = element.getBoundingClientRect();
      const panelWidth = menuWidth ?? bounds.width;
      const height = viewport?.height ?? window.innerHeight;
      const ox = viewport?.offsetLeft ?? 0;
      const oy = viewport?.offsetTop ?? 0;
      const margin = 12;
      let [side = "bottom", align = "center"] = placement.split(" ");
      if (
        side === "bottom" &&
        anchor.bottom + offset + bounds.height > oy + height - margin &&
        anchor.top - oy > oy + height - anchor.bottom
      )
        side = "top";
      else if (
        side === "top" &&
        anchor.top - offset - bounds.height < oy + margin &&
        anchor.bottom + bounds.height < oy + height
      )
        side = "bottom";
      else if (
        side === "right" &&
        anchor.right + offset + panelWidth > ox + width - margin
      )
        side = "left";
      else if (
        side === "left" &&
        anchor.left - offset - panelWidth < ox + margin
      )
        side = "right";
      const vertical = side === "top" || side === "bottom";
      const rtl = getComputedStyle(trigger).direction === "rtl";
      if (vertical && rtl)
        align = align === "start" ? "end" : align === "end" ? "start" : align;
      let top = vertical
        ? side === "bottom"
          ? anchor.bottom + offset
          : anchor.top - bounds.height - offset
        : anchor.top +
          (align === "start"
            ? 0
            : align === "end"
              ? anchor.height - bounds.height
              : (anchor.height - bounds.height) / 2);
      let left = vertical
        ? anchor.left +
          (align === "start"
            ? 0
            : align === "end"
              ? anchor.width - panelWidth
              : (anchor.width - panelWidth) / 2)
        : side === "right"
          ? anchor.right + offset
          : anchor.left - panelWidth - offset;
      top = Math.max(
        oy + margin,
        Math.min(top, oy + height - bounds.height - margin),
      );
      left = Math.max(
        ox + margin,
        Math.min(left, ox + width - panelWidth - margin),
      );
      setPosition({
        top,
        left,
        side,
        width: menuWidth,
        origin: vertical
          ? `${align === "start" ? "left" : align === "end" ? "right" : "center"} ${side === "bottom" ? "top" : "bottom"}`
          : `${side === "right" ? "left" : "right"} center`,
      });
      setReady(true);
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(trigger);
    observer.observe(element);
    window.addEventListener("resize", schedule);
    document.addEventListener("scroll", schedule, true);
    viewportEvents?.addEventListener("resize", schedule);
    viewportEvents?.addEventListener("scroll", schedule);
    update();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      document.removeEventListener("scroll", schedule, true);
      viewportEvents?.removeEventListener("resize", schedule);
      viewportEvents?.removeEventListener("scroll", schedule);
    };
  }, [
    present,
    mounted,
    placement,
    offset,
    matchTriggerWidth,
    parent.trigger,
    setOpen,
  ]);
  useEffect(() => {
    if (!open || !ready) return;
    const element = panel.current;
    if (!element) return;
    const first = () => {
      if (element.contains(document.activeElement)) return;
      const selector =
        kind === "menu"
          ? MENU_ITEM_SELECTOR
          : '[autofocus],input,button,[href],[tabindex="0"]';
      const choices = element.querySelectorAll<HTMLElement>(selector);
      const initialFocus = parent.trigger.current?.dataset.wsInitialFocus;
      const selected = [...choices].find(
        (item) => item.getAttribute("aria-checked") === "true",
      );
      const target =
        initialFocus === "last"
          ? choices[choices.length - 1]
          : !initialFocus && selected
            ? selected
            : choices[0];
      (target ?? element).focus({
        preventScroll: true,
      });
      if (parent.trigger.current)
        delete parent.trigger.current.dataset.wsInitialFocus;
    };
    first();
    const outside = (event: PointerEvent) => {
      if (
        !element.contains(event.target as Node) &&
        !parent.trigger.current?.contains(event.target as Node)
      )
        setOpen(false);
    };
    const focusOutside = (event: FocusEvent) => {
      if (
        !element.contains(event.target as Node) &&
        !parent.trigger.current?.contains(event.target as Node)
      )
        setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        parent.trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", focusOutside);
    element.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", focusOutside);
      element.removeEventListener("keydown", escape);
    };
  }, [open, ready, kind, setOpen, parent.trigger]);
  if (!present || !mounted) return null;
  const portal = parent.trigger.current?.closest("dialog") ?? document.body;
  return createPortal(
    <OverlayProvider state={state}>
      <PanelContext.Provider value={panel}>
        <div
          ref={panel}
          {...props}
          id={parent.panelId}
          tabIndex={-1}
          className={`ws-floating ${kind === "menu" ? "ws-dropdown" : "ws-popover"} ${className}`}
          data-ws-overlay="true"
          data-placement={position.side}
          data-entering={entering || undefined}
          data-exiting={exiting || undefined}
          style={{
            ...style,
            position: "fixed",
            top: position.top,
            left: position.left,
            ...(matchTriggerWidth && { minWidth: 0, width: position.width }),
            visibility: ready ? "visible" : "hidden",
            transformOrigin: position.origin,
          }}
        >
          {children}
        </div>
      </PanelContext.Provider>
    </OverlayProvider>,
    portal,
  );
}
export function FloatingDialog({
  children,
  className = "",
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  const state = useOverlay();
  return (
    <div
      role="dialog"
      aria-labelledby={props["aria-label"] ? undefined : state.headingId}
      {...props}
      className={`ws-popover-dialog ${className}`}
    >
      {children}
    </div>
  );
}
export function FloatingHeading({
  id,
  className = "",
  ...props
}: HTMLAttributes<HTMLHeadingElement>) {
  const state = useOverlay();
  return (
    <h3
      {...props}
      id={id ?? state.headingId}
      className={`ws-popover-heading ${className}`}
    />
  );
}
export function PopoverHeader({
  className = "",
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return <div {...props} className={`ws-popover-header ${className}`} />;
}
export function PopoverBody({
  className = "",
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return <div {...props} className={`ws-popover-body ${className}`} />;
}
export function PopoverFooter({
  className = "",
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return <div {...props} className={`ws-popover-footer ${className}`} />;
}
export function FloatingArrow() {
  return <span aria-hidden="true" className="ws-floating-arrow" />;
}
