"use client";
import {
  OverlayRoot,
  NativeBackdrop,
  SurfaceProvider,
  ModalContainer,
  OverlayDialog,
  OverlayHeader,
  OverlayBody,
  OverlayFooter,
  OverlayHeading,
  OverlayIcon,
  OverlayClose,
  OverlayTrigger,
  type BackdropProps,
} from "./overlay-core";
export type {
  OverlayProps as ModalProps,
  BackdropProps as ModalBackdropProps,
  ContainerProps as ModalContainerProps,
  DialogProps as ModalDialogProps,
} from "./overlay-core";
function Backdrop(props: BackdropProps) {
  return (
    <SurfaceProvider kind="modal">
      <NativeBackdrop {...props} />
    </SurfaceProvider>
  );
}
function Root(props: import("./overlay-core").OverlayProps) {
  return <OverlayRoot {...props} />;
}
export const Modal = Object.assign(Root, {
  Root,
  Trigger: OverlayTrigger,
  Backdrop,
  Container: ModalContainer,
  Dialog: OverlayDialog,
  Header: OverlayHeader,
  Body: OverlayBody,
  Footer: OverlayFooter,
  Heading: OverlayHeading,
  Icon: OverlayIcon,
  CloseTrigger: OverlayClose,
});
