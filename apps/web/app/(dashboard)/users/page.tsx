"use client";

import React, { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { usersApi } from "../../../lib/api/users";
import type { UserSearchItem, UserSearchPagination } from "../../../types/user";
import { UserAvatar } from "../../../components/ui/user-avatar";
import { PageHeader } from "../../../components/ui/page-header";
import {
  Alert,
  Button,
  Card,
  Chip,
  SearchField,
  Skeleton,
} from "@heroui/react";
import {
  Search,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  ArrowRight,
  User as UserIcon,
} from "lucide-react";

export default function UserSearchPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [page, setPage] = useState(1);
  const limit = 12;

  const [users, setUsers] = useState<UserSearchItem[]>([]);
  const [pagination, setPagination] = useState<UserSearchPagination | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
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
      setErrorMessage("");
      setIsLoading(false);
      return;
    }

    let isSubscribed = true;
    setIsLoading(true);
    setErrorMessage("");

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
          const msg = err instanceof Error ? err.message : "Search failed";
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
    <div className="space-y-6 animate-neu-enter">
      <PageHeader
        title="Team directory"
        description="Find and explore profiles of teammates across your shared workspaces."
        actions={
          <Chip size="sm" variant="soft" color="success">
            <ShieldCheck className="size-3.5" />
            <Chip.Label>Restricted to shared workspaces</Chip.Label>
          </Chip>
        }
      />

      <Card className="p-4 sm:p-5">
        <SearchField
          fullWidth
          aria-label="Search teammates"
          value={searchTerm}
          onChange={setSearchTerm}
        >
          <SearchField.Group>
            <SearchField.SearchIcon />
            <SearchField.Input placeholder="Search by name (at least 2 characters)..." />
            <SearchField.ClearButton />
          </SearchField.Group>
        </SearchField>
      </Card>

      {isLoading ? (
        <div
          className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3"
          aria-busy="true"
        >
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-card" />
          ))}
        </div>
      ) : errorMessage ? (
        <Alert status="danger">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Search failed</Alert.Title>
            <Alert.Description>{errorMessage}</Alert.Description>
          </Alert.Content>
        </Alert>
      ) : debouncedQuery.length < 2 ? (
        <Card className="items-center gap-3 px-6 py-14 text-center">
          <div className="flex size-12 items-center justify-center rounded-control bg-default text-muted">
            <Search className="size-5" />
          </div>
          <h3 className="text-base font-bold tracking-tight">
            Search for colleagues
          </h3>
          <p className="max-w-sm text-sm leading-relaxed text-muted">
            Type at least 2 characters above to discover users sharing active
            workspace memberships with you.
          </p>
        </Card>
      ) : users.length === 0 ? (
        <Card className="items-center gap-3 px-6 py-14 text-center">
          <div className="flex size-12 items-center justify-center rounded-control bg-default text-muted">
            <UserIcon className="size-5" />
          </div>
          <h3 className="text-base font-bold tracking-tight">
            No matching teammates
          </h3>
          <p className="max-w-sm text-sm leading-relaxed text-muted">
            No colleagues matching &quot;{debouncedQuery}&quot; were found in
            your shared workspaces.
          </p>
        </Card>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {users.map((user) => (
              <Link
                key={user.id}
                href={`/users/${user.id}`}
                className="group flex flex-col justify-between gap-4 rounded-card bg-surface p-5 shadow-surface outline-none transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-focus"
              >
                <div className="flex items-start gap-4">
                  <UserAvatar
                    src={user.avatarUrl}
                    userId={user.id}
                    name={user.name}
                    size="lg"
                    shape="rounded"
                  />

                  <div className="min-w-0 flex-1 space-y-1">
                    <h3 className="truncate text-sm font-bold transition-colors group-hover:text-ink">
                      {user.name}
                    </h3>
                    <p className="line-clamp-2 text-xs leading-relaxed text-muted">
                      {user.bio || (
                        <span className="italic">No bio provided</span>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-separator pt-3 text-xs font-semibold text-muted transition-colors group-hover:text-foreground">
                  <span>View public profile</span>
                  <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            ))}
          </div>

          {pagination && pagination.totalPages > 1 && (
            <Card className="flex-col items-center justify-between gap-3 p-4 text-sm sm:flex-row">
              <span className="text-muted">
                Page{" "}
                <strong className="text-foreground">{pagination.page}</strong>{" "}
                of{" "}
                <strong className="text-foreground">
                  {pagination.totalPages}
                </strong>{" "}
                ({pagination.total} total results)
              </span>

              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onPress={() => setPage((prev) => Math.max(prev - 1, 1))}
                  isDisabled={!pagination.hasPreviousPage}
                >
                  <ChevronLeft className="size-3.5" />
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onPress={() => setPage((prev) => prev + 1)}
                  isDisabled={!pagination.hasNextPage}
                >
                  Next
                  <ChevronRight className="size-3.5" />
                </Button>
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
