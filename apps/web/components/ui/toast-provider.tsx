'use client';

import React from 'react';
import { Toaster, sileo } from 'sileo';

export const notify = {
  success: (description: string, title: string = 'Success') => {
    try {
      sileo.success({ title, description });
    } catch {
      console.log(`[Success] ${title}: ${description}`);
    }
  },
  error: (description: string, title: string = 'Error') => {
    try {
      sileo.error({ title, description });
    } catch {
      console.error(`[Error] ${title}: ${description}`);
    }
  },
  info: (description: string, title: string = 'Notice') => {
    try {
      sileo.info({ title, description });
    } catch {
      console.info(`[Info] ${title}: ${description}`);
    }
  },
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Toaster position="top-right" />
      {children}
    </>
  );
}
