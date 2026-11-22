'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../hooks/use-auth';
import { AuthBranding } from '../../components/auth/auth-branding';
import { ThemeToggle } from '../../components/theme/theme-toggle';
import { LogOut, ShieldAlert, User as UserIcon } from 'lucide-react';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isAuthenticated, isLoading, logout, logoutAll } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/login');
    }
  }, [isLoading, isAuthenticated, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-neu-bg flex items-center justify-center">
        <div className="p-8 rounded-3xl bg-neu-card shadow-neu-raised flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-3 border-neu-accent border-t-transparent rounded-full animate-spin" />
          <p className="text-xs text-neu-muted font-medium">
            Verifying WorkSphere session...
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className="min-h-screen bg-neu-bg text-neu-text flex flex-col transition-colors duration-300">
      {/* Top Navbar */}
      <header className="w-full border-b border-neu-border/30 bg-neu-card/80 backdrop-blur-md sticky top-0 z-50 shadow-neu-raised-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <AuthBranding size="sm" />

          <div className="flex items-center gap-3">
            <ThemeToggle />

            <div className="hidden sm:flex items-center gap-2 pl-3 border-l border-neu-border/50">
              <div className="w-8 h-8 rounded-full bg-neu-card shadow-neu-inset flex items-center justify-center text-neu-accent">
                <UserIcon className="w-4 h-4" />
              </div>
              <span className="text-xs font-semibold text-neu-text max-w-xs truncate">
                {user?.name || user?.email}
              </span>
            </div>

            <button
              onClick={() => logout()}
              title="Logout this session"
              className="p-2 rounded-xl bg-neu-card shadow-neu-raised-sm active:shadow-neu-button-pressed text-neu-muted hover:text-rose-500 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-neu-enter">
        {children}
      </main>
    </div>
  );
}
