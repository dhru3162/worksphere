"use client";

import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { ScrollArea } from "./scroll-area";

export interface OverlayProps {
  children: ReactNode;
  isOpen?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}
export interface OverlayState {
  open: boolean;
  setOpen: (open: boolean) => void;
  trigger: RefObject<HTMLElement | null>;
  headingId: string;
  panelId: string;
  triggerId: string;
}
const OverlayContext = createContext<OverlayState | null>(null);
export function OverlayProvider({
  state,
  children,
}: {
  state: OverlayState;
  children: ReactNode;
}) {
  return (
    <OverlayContext.Provider value={state}>{children}</OverlayContext.Provider>
  );
}
export function useOverlay() {
  const state = useContext(OverlayContext);
  if (!state)
    throw new Error("Overlay parts must be inside their root component.");
  return state;
}
export function OverlayRoot({
  children,
  isOpen,
  defaultOpen = false,
  onOpenChange,
}: OverlayProps) {
  const [localOpen, setLocalOpen] = useState(defaultOpen);
  const trigger = useRef<HTMLElement | null>(null);
  const id = useId();
  const open = isOpen ?? localOpen;
  const state: OverlayState = {
    open,
    trigger,
    headingId: `${id}-heading`,
    panelId: `${id}-panel`,
    triggerId: `${id}-trigger`,
    setOpen(next) {
      if (isOpen === undefined) setLocalOpen(next);
      onOpenChange?.(next);
    },
  };
  return (
    <OverlayContext.Provider value={state}>{children}</OverlayContext.Provider>
  );
}
export interface TriggerProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children?: ReactNode;
}
export function OverlayTrigger({
  children,
  onClick,
  onKeyDown,
  className = "",
  ...props
}: TriggerProps) {
  const state = useOverlay();
  return (
    <button
      ref={(element) => {
        state.trigger.current = element;
      }}
      type="button"
      aria-haspopup="dialog"
      aria-expanded={state.open}
      aria-controls={state.open ? state.panelId : undefined}
      {...props}
      className={`ws-trigger ${className}`}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) {
          state.trigger.current = event.currentTarget;
          state.setOpen(!state.open);
        }
      }}
      onKeyDown={onKeyDown}
    >
      {children}
    </button>
  );
}
export function usePresence(
  open: boolean,
  exitDuration: number,
  cssVariable?: string,
) {
  const [presence, setPresence] = useState({
    open,
    present: open,
    entering: open,
  });
  // Derive entry before committing DOM, so the mask never paints at full opacity first.
  if (presence.open !== open) {
    setPresence({ open, present: true, entering: open });
  }
  useEffect(() => {
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const cssTime = cssVariable
      ? getComputedStyle(document.documentElement)
          .getPropertyValue(cssVariable)
          .trim()
      : "";
    const parsed = Number.parseFloat(cssTime);
    const duration = Number.isFinite(parsed)
      ? parsed * (cssTime.endsWith("ms") ? 1 : 1000) + 20
      : exitDuration;
    const timer = setTimeout(
      () => {
        setPresence((current) =>
          current.open !== open
            ? current
            : {
                open,
                present: open,
                entering: false,
              },
        );
      },
      reduce ? 0 : open ? 320 : duration,
    );
    return () => clearTimeout(timer);
  }, [open, exitDuration, cssVariable]);
  return {
    present: open || presence.present,
    entering: open && presence.entering,
    exiting: !open && presence.present,
  };
}
let locks = 0;
let restoreScroll: (() => void) | undefined;
function lockScroll() {
  if (locks++ === 0) {
    const root = document.documentElement;
    const previousLock = root.getAttribute("data-ws-scroll-locked");
    const saved = [root, document.body].map((element) => ({
      element,
      overflow: element.style.getPropertyValue("overflow"),
      priority: element.style.getPropertyPriority("overflow"),
    }));
    root.setAttribute("data-ws-scroll-locked", "");
    saved.forEach(({ element }) =>
      element.style.setProperty("overflow", "hidden", "important"),
    );
    restoreScroll = () => {
      saved.forEach(({ element, overflow, priority }) => {
        if (overflow) element.style.setProperty("overflow", overflow, priority);
        else element.style.removeProperty("overflow");
      });
      if (previousLock === null) root.removeAttribute("data-ws-scroll-locked");
      else root.setAttribute("data-ws-scroll-locked", previousLock);
    };
  }
  return () => {
    if (--locks === 0) {
      restoreScroll?.();
      restoreScroll = undefined;
    }
  };
}
export interface BackdropProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "children"
> {
  children: ReactNode;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  isDismissable?: boolean;
  isKeyboardDismissDisabled?: boolean;
}
export interface SurfaceConfig {
  kind: "modal" | "alert" | "drawer";
  placement?: "left" | "right" | "top" | "bottom" | "center";
  size?: "xs" | "sm" | "md" | "lg" | "cover" | "full";
  scroll?: "inside" | "outside";
}
const SurfaceContext = createContext<SurfaceConfig>({ kind: "modal" });
export function SurfaceProvider({
  children,
  ...config
}: SurfaceConfig & { children: ReactNode }) {
  return (
    <SurfaceContext.Provider value={config}>{children}</SurfaceContext.Provider>
  );
}
export function useSurface() {
  return useContext(SurfaceContext);
}
export function NativeBackdrop({
  children,
  isOpen,
  onOpenChange,
  isDismissable,
  isKeyboardDismissDisabled = false,
  className = "",
  onClick,
  onPointerDown,
  ...props
}: BackdropProps) {
  const parent = useOverlay();
  const surface = useSurface();
  const open = isOpen ?? parent.open;
  const close = onOpenChange ?? parent.setOpen;
  const state = { ...parent, open, setOpen: close };
  const { present, entering, exiting } = usePresence(
    open,
    surface.kind === "drawer" ? 260 : 200,
    surface.kind === "drawer" ? "--ws-drawer-exit" : "--ws-overlay-exit",
  );
  const dialog = useRef<HTMLDialogElement>(null);
  const pointerStartedOutside = useRef(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const dismissable = isDismissable ?? surface.kind !== "alert";
  useLayoutEffect(() => {
    if (!present || !mounted || !dialog.current) return;
    const host = dialog.current;
    const previous = document.activeElement;
    if (!host.open) host.showModal();
    const unlock = lockScroll();
    return () => {
      host.close();
      unlock();
      const target = parent.trigger.current ?? previous;
      if (
        target instanceof HTMLElement &&
        target.isConnected &&
        !target.closest("[inert]")
      )
        target.focus({ preventScroll: true });
    };
  }, [present, mounted, parent.trigger]);
  if (!present || !mounted) return null;
  return createPortal(
    <OverlayContext.Provider value={state}>
      <dialog
        ref={dialog}
        className="ws-dialog-host"
        role={surface.kind === "alert" ? "alertdialog" : "dialog"}
        onCancel={(event) => {
          event.preventDefault();
          if (!isKeyboardDismissDisabled && !exiting) close(false);
        }}
      >
        <div
          {...props}
          className={`ws-overlay-backdrop ${surface.kind === "drawer" ? "ws-drawer-backdrop" : ""} ${className}`}
          data-entering={entering || undefined}
          data-exiting={exiting || undefined}
          onPointerDown={(event) => {
            pointerStartedOutside.current =
              event.target === event.currentTarget;
            onPointerDown?.(event);
          }}
          onClick={(event) => {
            onClick?.(event);
            if (
              event.target === event.currentTarget &&
              pointerStartedOutside.current &&
              dismissable &&
              !event.defaultPrevented &&
              !exiting
            )
              close(false);
          }}
        >
          {children}
        </div>
      </dialog>
    </OverlayContext.Provider>,
    document.body,
  );
}
export interface ContainerProps extends HTMLAttributes<HTMLDivElement> {
  placement?: "auto" | "center" | "top" | "bottom";
  size?: "xs" | "sm" | "md" | "lg" | "cover" | "full";
  scroll?: "inside" | "outside";
}
export function ModalContainer({
  children,
  className = "",
  placement = "center",
  size = "md",
  scroll = "inside",
  ...props
}: ContainerProps) {
  const { open } = useOverlay();
  return (
    <div
      {...props}
      className={`ws-modal-motion ${className}`}
      data-placement={placement}
      data-size={size}
      data-scroll={scroll}
      data-entering={open || undefined}
      data-exiting={!open || undefined}
    >
      <SurfaceProvider kind="modal" size={size} scroll={scroll}>
        {children}
      </SurfaceProvider>
    </div>
  );
}
export interface DialogProps extends HTMLAttributes<HTMLDivElement> {
  children?: ReactNode;
}
export function OverlayDialog({
  children,
  className = "",
  onClickCapture,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  "aria-describedby": describedBy,
  ...props
}: DialogProps) {
  const state = useOverlay();
  const surface = useSurface();
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const host = panel.current?.closest("dialog");
    if (!host) return;
    host.setAttribute(
      "role",
      surface.kind === "alert" ? "alertdialog" : "dialog",
    );
    if (label) {
      host.setAttribute("aria-label", label);
      host.removeAttribute("aria-labelledby");
    } else {
      host.setAttribute("aria-labelledby", labelledBy ?? state.headingId);
      host.removeAttribute("aria-label");
    }
    if (describedBy) host.setAttribute("aria-describedby", describedBy);
    else host.removeAttribute("aria-describedby");
  }, [label, labelledBy, describedBy, state.headingId, surface.kind]);
  return (
    <div
      ref={panel}
      id={state.panelId}
      tabIndex={-1}
      {...props}
      className={`${surface.kind === "drawer" ? "ws-drawer-dialog" : "ws-dialog"} ${className}`}
      data-placement={surface.placement}
      data-size={surface.size}
      onClickCapture={(event) => {
        onClickCapture?.(event);
        if (
          !event.defaultPrevented &&
          event.target instanceof Element &&
          event.target.closest(
            '[data-ws-close]:not(:disabled):not([aria-disabled="true"])',
          )
        )
          state.setOpen(false);
      }}
    >
      {children}
    </div>
  );
}
export function OverlayHeader({
  className = "",
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return <div {...props} className={`ws-overlay-header ${className}`} />;
}
export function OverlayBody({
  className = "",
  children,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  const surface = useSurface();
  if (surface.scroll === "outside") {
    return (
      <div {...props} className={`ws-overlay-body ${className}`}>
        {children}
      </div>
    );
  }
  return (
    <ScrollArea
      className="ws-overlay-scroll-area"
      viewportClassName={`ws-overlay-body ${className}`}
      viewportProps={props}
    >
      {children}
    </ScrollArea>
  );
}
export function OverlayFooter({
  className = "",
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return <div {...props} className={`ws-overlay-footer ${className}`} />;
}
export function OverlayHeading({
  className = "",
  id,
  ...props
}: HTMLAttributes<HTMLHeadingElement>) {
  const { headingId } = useOverlay();
  return (
    <h2
      {...props}
      id={id ?? headingId}
      className={`ws-overlay-heading ${className}`}
    />
  );
}
export interface IconProps extends HTMLAttributes<HTMLDivElement> {
  status?: "danger" | "warning" | "success" | "accent" | "default";
}
export function OverlayIcon({
  status = "accent",
  className = "",
  children,
  ...props
}: IconProps) {
  return (
    <div
      {...props}
      aria-hidden="true"
      data-status={status}
      className={`ws-overlay-icon ${className}`}
    >
      {children ?? (
        <svg
          viewBox="0 0 24 24"
          width="20"
          height="20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <path d="M12 8v5m0 3h.01" />
          <circle cx="12" cy="12" r="9" />
        </svg>
      )}
    </div>
  );
}
export function OverlayClose({
  className = "",
  children,
  onClick,
  ...props
}: TriggerProps) {
  const state = useOverlay();
  return (
    <button
      type="button"
      aria-label="Close dialog"
      {...props}
      className={`ws-overlay-close ${className}`}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) state.setOpen(false);
      }}
    >
      {children ?? (
        <svg
          viewBox="0 0 24 24"
          width="16"
          height="16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden="true"
        >
          <path d="m6 6 12 12M18 6 6 18" />
        </svg>
      )}
    </button>
  );
}
