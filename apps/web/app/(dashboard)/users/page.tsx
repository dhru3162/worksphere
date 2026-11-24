'use client';

import React, { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { usersApi } from '../../../lib/api/users';
import type { UserSearchItem, UserSearchPagination } from '../../../types/user';
import { UserAvatar } from '../../../components/ui/user-avatar';
import {
  Search,
  Users,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  AlertCircle,
  ArrowRight,
  User as UserIcon,
} from 'lucide-react';

export default function UserSearchPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [page, setPage] = useState(1);
  const limit = 12;

  const [users, setUsers] = useState<UserSearchItem[]>([]);
  const [pagination, setPagination] = useState<UserSearchPagination | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [, startTransition] = useTransition();

  // Debounce search term by 300ms
  useEffect(() => {
    const handler = setTimeout(() => {
      startTransition(() => {
        setDebouncedQuery(searchTerm.trim());
        setPage(1); // reset to page 1 on new query
      });
    }, 300);

    return () => clearTimeout(handler);
  }, [searchTerm]);

  // Execute search when debouncedQuery or page changes
  useEffect(() => {
    if (debouncedQuery.length < 2) {
      setUsers([]);
      setPagination(null);
      setErrorMessage('');
      setIsLoading(false);
      return;
    }

    let isSubscribed = true;
    setIsLoading(true);
    setErrorMessage('');

    usersApi
      .searchUsers({
        q: debouncedQuery,
        page,
        limit,
      })
      .then((res) => {
        if (isSubscribed) {
          setUsers(res.items);
          setPagination(res.pagination);
        }
      })
      .catch((err: unknown) => {
        if (isSubscribed) {
          const msg = err instanceof Error ? err.message : 'Search failed';
          setErrorMessage(msg);
          setUsers([]);
          setPagination(null);
        }
      })
      .finally(() => {
        if (isSubscribed) {
          setIsLoading(false);
        }
      });

    return () => {
      isSubscribed = false;
    };
  }, [debouncedQuery, page]);

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-neu-enter">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-neu-text flex items-center gap-2.5">
            <Users className="w-7 h-7 text-neu-accent" />
            <span>Team & Collaborator Directory</span>
          </h1>
          <p className="text-xs sm:text-sm text-neu-muted mt-1 max-w-xl">
            Find and explore profiles of teammates across your shared workspaces.
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-neu-card shadow-neu-raised-sm border border-neu-border/30 text-[11px] text-neu-muted font-medium self-start sm:self-auto">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
          <span>Restricted to shared workspaces</span>
        </div>
      </div>

      {/* Search Input Bar */}
      <div className="p-4 sm:p-5 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/30">
        <div className="relative flex items-center rounded-2xl bg-white dark:bg-[#18181b] border border-neu-border focus-within:border-zinc-900 dark:focus-within:border-white/35 focus-within:shadow-neu-inset-focus transition-all">
          <div className="absolute left-4 text-neu-muted pointer-events-none">
            <Search className="w-4 h-4" />
          </div>

          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by name (at least 2 characters)..."
            className="w-full bg-transparent text-neu-text placeholder-neu-muted/60 text-sm py-3.5 pl-11 pr-4 outline-none focus:outline-none"
          />

          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="mr-3 py-1 px-2 rounded-lg text-xs font-semibold text-neu-muted hover:text-neu-text transition-colors cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Results View */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="p-6 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/30 animate-pulse space-y-4"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-neu-bg shadow-neu-inset shrink-0" />
                <div className="space-y-2 flex-1">
                  <div className="h-4 bg-neu-border/60 rounded-md w-3/4" />
                  <div className="h-3 bg-neu-border/40 rounded-md w-1/2" />
                </div>
              </div>
              <div className="h-3 bg-neu-border/30 rounded-md w-full" />
            </div>
          ))}
        </div>
      ) : errorMessage ? (
        <div className="p-8 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/30 text-center space-y-3 py-14">
          <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
          <h3 className="text-base font-bold text-neu-text">Search Error</h3>
          <p className="text-xs text-neu-muted max-w-sm mx-auto">{errorMessage}</p>
        </div>
      ) : debouncedQuery.length < 2 ? (
        <div className="p-12 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/30 text-center space-y-3 py-16">
          <div className="w-14 h-14 mx-auto rounded-3xl bg-neu-card shadow-neu-inset flex items-center justify-center text-neu-muted">
            <Search className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-neu-text">Search for Colleagues</h3>
          <p className="text-xs text-neu-muted max-w-sm mx-auto leading-relaxed">
            Type at least 2 characters above to discover users sharing active workspace memberships with you.
          </p>
        </div>
      ) : users.length === 0 ? (
        <div className="p-12 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/30 text-center space-y-3 py-16">
          <div className="w-14 h-14 mx-auto rounded-3xl bg-neu-card shadow-neu-inset flex items-center justify-center text-neu-muted">
            <UserIcon className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-neu-text">No Matching Teammates</h3>
          <p className="text-xs text-neu-muted max-w-sm mx-auto leading-relaxed">
            No colleagues matching &quot;{debouncedQuery}&quot; were found in your shared workspaces.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* User Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {users.map((user) => (
              <Link
                key={user.id}
                href={`/users/${user.id}`}
                className="group p-6 rounded-3xl bg-neu-card shadow-neu-raised hover:shadow-neu-raised-lg border border-neu-border/30 hover:border-neu-border/60 transition-all flex flex-col justify-between space-y-4"
              >
                <div className="flex items-start gap-4">
                  <UserAvatar
                    src={user.avatarUrl}
                    userId={user.id}
                    name={user.name}
                    size="lg"
                    shape="rounded"
                  />

                  <div className="space-y-1 min-w-0 flex-1">
                    <h3 className="text-sm font-bold text-neu-text group-hover:text-neu-accent transition-colors truncate">
                      {user.name}
                    </h3>
                    <p className="text-xs text-neu-muted line-clamp-2 leading-relaxed">
                      {user.bio || (
                        <span className="italic text-neu-muted/70">
                          No bio provided
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t border-neu-border/30 flex items-center justify-between text-[11px] font-semibold text-neu-muted group-hover:text-neu-text transition-colors">
                  <span>View Public Profile</span>
                  <ArrowRight className="w-3.5 h-3.5 transform group-hover:translate-x-0.5 transition-transform" />
                </div>
              </Link>
            ))}
          </div>

          {/* Pagination Controls */}
          {pagination && pagination.totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-2xl bg-neu-card shadow-neu-raised-sm border border-neu-border/30 text-xs">
              <span className="text-neu-muted">
                Showing page <strong className="text-neu-text">{pagination.page}</strong> of{' '}
                <strong className="text-neu-text">{pagination.totalPages}</strong> (
                {pagination.total} total results)
              </span>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
                  disabled={!pagination.hasPreviousPage}
                  className="py-1.5 px-3 rounded-xl bg-neu-card shadow-neu-raised-sm hover:shadow-neu-raised active:shadow-neu-button-pressed border border-neu-border/30 text-neu-text font-semibold flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-all"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>

                <button
                  onClick={() => setPage((prev) => prev + 1)}
                  disabled={!pagination.hasNextPage}
                  className="py-1.5 px-3 rounded-xl bg-neu-card shadow-neu-raised-sm hover:shadow-neu-raised active:shadow-neu-button-pressed border border-neu-border/30 text-neu-text font-semibold flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-all"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
