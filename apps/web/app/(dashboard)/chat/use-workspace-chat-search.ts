"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { apiClient } from "../../../lib/api-client";
import { chatErrorMessage } from "../../../lib/chat-error";
import type { Conversation, Person } from "./chat-conversation";
import { CHAT_SEARCH_DELAY } from "./chat-search";

type Page = { items: Conversation[]; nextCursor: string | null };
type Directory = { users: Person[]; projects: Person[] };

export function useWorkspaceChatSearch(base: string, query: string) {
  const search = query.trim();
  const key = useMemo(() => ({ base, search }), [base, search]);
  const [snapshot, setSnapshot] = useState<{
    key: typeof key;
    page: Page;
    directory: Directory;
  }>();
  const [failure, setFailure] = useState<{
    key: typeof key;
    error: string;
  }>();
  const [moreKey, setMoreKey] = useState<typeof key>();
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    if (key.search.length < 2) return;
    const controller = new AbortController();
    request.current = controller;
    const timer = window.setTimeout(() => {
      const options = {
        signal: controller.signal,
        skipDedup: true,
        reportConnectivity: false,
      };
      const query = new URLSearchParams({ search: key.search });
      void Promise.all([
        apiClient<Page>(
          key.base + "/conversations?" + query + "&recent=1",
          options,
        ),
        apiClient<Directory>(key.base + "/directory?" + query, options),
      ]).then(
        ([page, directory]) => {
          if (!controller.signal.aborted) setSnapshot({ key, page, directory });
        },
        (error: unknown) => {
          if (!controller.signal.aborted)
            setFailure({
              key,
              error: chatErrorMessage(
                error,
                "Search is temporarily unavailable. Please try again.",
              ),
            });
        },
      );
    }, CHAT_SEARCH_DELAY);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [key]);

  const result = snapshot?.key === key ? snapshot : undefined;
  const error = failure?.key === key ? failure.error : undefined;
  const loading = search.length >= 2 && !result && !error;
  const previousHasResults =
    snapshot?.page.items.length ||
    snapshot?.directory.users.length ||
    snapshot?.directory.projects.length;
  const visibleResult =
    result ??
    (loading && snapshot?.key.base === base && previousHasResults
      ? snapshot
      : undefined);
  const moreBusy = moreKey === key;

  function reset() {
    request.current?.abort();
    setSnapshot(undefined);
    setFailure(undefined);
    setMoreKey(undefined);
  }

  async function loadMore() {
    const controller = request.current;
    const after = result?.page.nextCursor;
    if (
      !result ||
      !after ||
      !controller ||
      controller.signal.aborted ||
      moreBusy
    )
      return;
    setMoreKey(key);
    try {
      const page = await apiClient<Page>(
        base +
          "/conversations?" +
          new URLSearchParams({ search, recent: "1", after }),
        {
          signal: controller.signal,
          skipDedup: true,
          reportConnectivity: false,
        },
      );
      if (controller.signal.aborted) return;
      setSnapshot({
        key,
        directory: result.directory,
        page: {
          items: [
            ...new Map(
              [...result.page.items, ...page.items].map((chat) => [
                chat.id,
                chat,
              ]),
            ).values(),
          ],
          nextCursor: page.nextCursor,
        },
      });
      setFailure(undefined);
    } catch (error) {
      if (!controller.signal.aborted)
        setFailure({
          key,
          error: chatErrorMessage(
            error,
            "We couldn’t load more results. Please try again.",
          ),
        });
    } finally {
      setMoreKey((current) => (current === key ? undefined : current));
    }
  }

  return { result, visibleResult, error, loading, moreBusy, loadMore, reset };
}
