"use client";
import type { HTMLAttributes } from "react";
import {
  OverlayRoot,
  NativeBackdrop,
  SurfaceProvider,
  useOverlay,
  OverlayDialog,
  OverlayHeader,
  OverlayBody,
  OverlayFooter,
  OverlayHeading,
  OverlayClose,
  OverlayTrigger,
  type BackdropProps,
  type OverlayProps,
} from "./overlay-core";
export type {
  OverlayProps as DrawerProps,
  BackdropProps as DrawerBackdropProps,
} from "./overlay-core";
export interface DrawerContentProps extends HTMLAttributes<HTMLDivElement> {
  placement?: "left" | "right" | "top" | "bottom";
}
function Backdrop(props: BackdropProps) {
  return (
    <SurfaceProvider kind="drawer">
      <NativeBackdrop {...props} />
    </SurfaceProvider>
  );
}
function Content({
  children,
  placement = "right",
  className = "",
  ...props
}: DrawerContentProps) {
  const { open } = useOverlay();
  return (
    <div
      {...props}
      className={`ws-drawer-motion ${className}`}
      data-placement={placement}
      data-entering={open || undefined}
      data-exiting={!open || undefined}
    >
      <SurfaceProvider kind="drawer" placement={placement}>
        {children}
      </SurfaceProvider>
    </div>
  );
}
function Handle({ className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...props}
      aria-hidden="true"
      className={`ws-drawer-handle ${className}`}
    />
  );
}
export const Drawer = Object.assign(
  (props: OverlayProps) => <OverlayRoot {...props} />,
  {
    Root: OverlayRoot,
    Trigger: OverlayTrigger,
    Backdrop,
    Content,
    Dialog: OverlayDialog,
    Header: OverlayHeader,
    Body: OverlayBody,
    Footer: OverlayFooter,
    Heading: OverlayHeading,
    CloseTrigger: OverlayClose,
    Handle,
  },
);
