import React from 'react';
import { AuthBranding } from './auth-branding';
import { ThemeToggle } from '../theme/theme-toggle';

interface AuthLayoutProps {
  children: React.ReactNode;
}

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="relative min-h-screen flex flex-col justify-between bg-(--neu-bg) text-(--neu-text) transition-colors duration-200 overflow-x-hidden">
      {/* Header */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between">
        <AuthBranding size="md" />
        <div className="flex items-center gap-3">
          <ThemeToggle />
        </div>
      </header>

      {/* Main Form Centerpiece */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8 sm:px-6 lg:px-8">
        <div className="w-full max-w-md animate-neu-enter">{children}</div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full max-w-6xl mx-auto px-6 py-5 text-center text-xs text-(--neu-muted)">
        <p>
          &copy; {new Date().getFullYear()} WorkSphere Platform. Enterprise
          Modular Monolith. All rights reserved.
        </p>
      </footer>
    </div>
  );
}
