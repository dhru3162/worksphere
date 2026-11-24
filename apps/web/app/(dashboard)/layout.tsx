'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '../../hooks/use-auth';
import { AuthBranding } from '../../components/auth/auth-branding';
import { ThemeToggle } from '../../components/theme/theme-toggle';
import { UserAvatar } from '../../components/ui/user-avatar';
import { WorkspaceSwitcher } from '../../components/workspaces/workspace-switcher';
import {
  LogOut,
  LayoutDashboard,
  Users,
  Settings,
  Menu,
  X,
  Briefcase,
  ChevronRight,
  Shield,
} from 'lucide-react';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isAuthenticated, isLoading, isServerReachable, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && !isAuthenticated && isServerReachable) {
      router.push('/login');
    }
  }, [isLoading, isAuthenticated, isServerReachable, router]);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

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

  const navItems = [
    { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { label: 'Workspaces', href: '/workspaces', icon: Briefcase },
    { label: 'Team', href: '/users', icon: Users },
    { label: 'Settings', href: '/settings', icon: Settings },
  ];

  // Helper to determine active page title
  const getPageTitle = () => {
    if (pathname === '/dashboard') return 'Dashboard';
    if (pathname.startsWith('/workspaces')) return 'Workspaces';
    if (pathname.startsWith('/users')) return 'Team Directory';
    if (pathname.startsWith('/settings')) return 'Settings';
    return 'Workspace';
  };

  return (
    <div className="min-h-screen bg-neu-bg text-neu-text flex transition-colors duration-300">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col justify-between w-64 bg-neu-card/90 backdrop-blur-md border-r border-neu-border/30 h-screen sticky top-0 p-5 shadow-neu-raised-sm shrink-0 z-30">
        <div className="space-y-6">
          {/* Logo Branding */}
          <div className="px-2 pt-1">
            <AuthBranding size="sm" />
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1.5" aria-label="Sidebar Navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === '/dashboard'
                  ? pathname === '/dashboard'
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-neu-accent text-white dark:text-zinc-950 shadow-neu-button font-bold'
                      : 'text-neu-muted hover:text-neu-text hover:bg-neu-bg/80 active:shadow-neu-inset'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Workspace Switcher */}
          <WorkspaceSwitcher />
        </div>

        {/* Bottom User Profile Section */}
        <div className="pt-4 border-t border-neu-border/30 space-y-3">
          <Link
            href="/settings/profile"
            className="flex items-center gap-3 p-2 rounded-2xl hover:bg-neu-bg transition-colors group cursor-pointer"
            title="View Profile Settings"
          >
            <UserAvatar
              src={user?.avatarUrl}
              userId={user?.id}
              name={user?.name}
              email={user?.email}
              size="md"
              shape="rounded"
              isCurrentUser={true}
              className="group-hover:shadow-neu-raised-sm transition-all"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-neu-text truncate group-hover:text-neu-accent transition-colors">
                {user?.name || 'User'}
              </p>
              <p className="text-[10px] text-neu-muted truncate">{user?.email}</p>
            </div>
          </Link>

          <div className="flex items-center justify-between px-1">
            <ThemeToggle />

            <button
              onClick={() => logout()}
              title="Logout this session"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-neu-muted hover:text-rose-500 bg-neu-card shadow-neu-raised-sm hover:shadow-neu-raised active:shadow-neu-button-pressed border border-neu-border/30 transition-all cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 md:hidden flex animate-neu-enter"
        >
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />

          {/* Drawer */}
          <div className="relative w-72 max-w-[80vw] bg-neu-card p-5 h-full flex flex-col justify-between shadow-2xl z-10">
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-2 border-b border-neu-border/30">
                <AuthBranding size="sm" />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 rounded-xl bg-neu-card shadow-neu-raised-sm active:shadow-neu-button-pressed text-neu-muted hover:text-neu-text"
                  aria-label="Close menu"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <nav className="space-y-1.5">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    item.href === '/dashboard'
                      ? pathname === '/dashboard'
                      : pathname.startsWith(item.href);

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-semibold transition-all ${
                        isActive
                          ? 'bg-neu-accent text-white dark:text-zinc-950 shadow-neu-button font-bold'
                          : 'text-neu-muted hover:text-neu-text'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>

              <div className="pt-2">
                <WorkspaceSwitcher />
              </div>
            </div>

            <div className="pt-4 border-t border-neu-border/30 space-y-3">
              <div className="flex items-center gap-3 p-2">
                <UserAvatar
                  src={user?.avatarUrl}
                  userId={user?.id}
                  name={user?.name}
                  email={user?.email}
                  size="md"
                  shape="rounded"
                  isCurrentUser={true}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-neu-text truncate">
                    {user?.name || 'User'}
                  </p>
                  <p className="text-[10px] text-neu-muted truncate">
                    {user?.email}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between px-1">
                <ThemeToggle />
                <button
                  onClick={() => logout()}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-500 bg-neu-card shadow-neu-raised-sm"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Logout</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {/* Top Header */}
        <header className="sticky top-0 z-20 w-full h-16 border-b border-neu-border/30 bg-neu-card/80 backdrop-blur-md shadow-neu-raised-sm flex items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            {/* Mobile Hamburger Toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="p-2 rounded-xl bg-neu-card shadow-neu-raised-sm active:shadow-neu-button-pressed md:hidden text-neu-muted hover:text-neu-text transition-colors"
              aria-label="Open sidebar menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Breadcrumb / Title */}
            <div className="flex items-center gap-2 text-xs font-semibold">
              <span className="text-neu-muted hidden sm:inline">WorkSphere</span>
              <ChevronRight className="w-3.5 h-3.5 text-neu-muted/60 hidden sm:inline" />
              <span className="text-neu-text font-bold">{getPageTitle()}</span>
            </div>
          </div>

          {/* Header Right Actions */}
          <div className="flex items-center gap-3">
            <div className="hidden sm:block">
              <ThemeToggle />
            </div>

            {/* User Quick Pill */}
            <Link
              href="/settings/profile"
              title="Account Settings"
              className="flex items-center gap-2.5 py-1.5 px-2.5 rounded-2xl bg-neu-card shadow-neu-raised-sm hover:shadow-neu-raised active:shadow-neu-button-pressed border border-neu-border/30 transition-all group"
            >
              <UserAvatar
                src={user?.avatarUrl}
                userId={user?.id}
                name={user?.name}
                email={user?.email}
                size="sm"
                shape="circle"
                isCurrentUser={true}
              />
              <span className="text-xs font-semibold text-neu-text group-hover:text-neu-accent max-w-28 truncate transition-colors hidden sm:inline">
                {user?.name || user?.email}
              </span>
            </Link>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
