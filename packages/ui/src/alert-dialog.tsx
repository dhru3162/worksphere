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
  type ContainerProps,
} from "./overlay-core";
export type {
  OverlayProps as AlertDialogProps,
  BackdropProps as AlertDialogBackdropProps,
} from "./overlay-core";
function Backdrop(props: BackdropProps) {
  return (
    <SurfaceProvider kind="alert">
      <NativeBackdrop {...props} />
    </SurfaceProvider>
  );
}
function Container({ children, ...props }: ContainerProps) {
  return (
    <ModalContainer {...props}>
      <SurfaceProvider kind="alert">{children}</SurfaceProvider>
    </ModalContainer>
  );
}
export const AlertDialog = Object.assign(
  (props: import("./overlay-core").OverlayProps) => <OverlayRoot {...props} />,
  {
    Root: OverlayRoot,
    Trigger: OverlayTrigger,
    Backdrop,
    Container,
    Dialog: OverlayDialog,
    Header: OverlayHeader,
    Body: OverlayBody,
    Footer: OverlayFooter,
    Heading: OverlayHeading,
    Icon: OverlayIcon,
    CloseTrigger: OverlayClose,
  },
);
