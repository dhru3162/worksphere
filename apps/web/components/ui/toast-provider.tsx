"use client";

import React from "react";
import { Toast, toast } from "@heroui/react";

// Feature actions share HeroUI toasts through one stable notification API.
export const notify = {
  success: (description: string, title = "Success") =>
    toast.success(title, { description }),
  error: (description: string, title = "Error") =>
    toast.danger(title, { description }),
  info: (description: string, title = "Notice") =>
    toast.info(title, { description }),
  warning: (description: string, title = "Warning") =>
    toast.warning(title, { description }),
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Toast.Provider placement="top end" />
      {children}
    </>
  );
}
