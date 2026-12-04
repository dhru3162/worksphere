"use client";
import {
  FloatingRoot,
  FloatingTrigger,
  FloatingContent,
  FloatingDialog,
  FloatingHeading,
  FloatingArrow,
  PopoverHeader,
  PopoverBody,
  PopoverFooter,
} from "./floating-core";
import type { OverlayProps } from "./overlay-core";
export type { OverlayProps as PopoverProps } from "./overlay-core";
export type { FloatingContentProps as PopoverContentProps } from "./floating-core";
function Root(props: OverlayProps) {
  return <FloatingRoot {...props} />;
}
export const Popover = Object.assign(Root, {
  Root,
  Trigger: FloatingTrigger,
  Content: FloatingContent,
  Dialog: FloatingDialog,
  Heading: FloatingHeading,
  Header: PopoverHeader,
  Body: PopoverBody,
  Footer: PopoverFooter,
  Arrow: FloatingArrow,
});
