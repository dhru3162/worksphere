"use client";

import type { ChatReactionSummary } from "@repo/types/chat";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiClient } from "../../../lib/api-client";
import { chatErrorMessage } from "../../../lib/chat-error";
import { applyMessageReactions, type History } from "./chat-message";

const messageOf = (error: unknown) =>
  chatErrorMessage(error, "We couldn’t load these messages. Please try again.");

export function useMessagePage(
  endpoint: string | null,
  revision: number,
  {
    cursorParam = "after",
    debounceMs = 0,
    keepPrevious = false,
  }: { cursorParam?: string; debounceMs?: number; keepPrevious?: boolean } = {},
) {
  const key = useMemo(
    () => ({ endpoint, revision, debounceMs }),
    [endpoint, revision, debounceMs],
  );
  const [snapshot, setSnapshot] = useState<{
    key: typeof key;
    page: History;
  }>();
  const [firstError, setFirstError] = useState<{
    key: typeof key;
    error: string;
  }>();
  const [moreError, setMoreError] = useState("");
  const [moreKey, setMoreKey] = useState<typeof key>();
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    const { endpoint, debounceMs } = key;
    if (!endpoint) return;
    const controller = new AbortController();
    request.current = controller;
    const timer = window.setTimeout(() => {
      void apiClient<History>(endpoint, {
        signal: controller.signal,
        skipDedup: true,
        reportConnectivity: false,
      }).then(
        (page) => {
          if (controller.signal.aborted) return;
          setSnapshot({ key, page });
          setFirstError(undefined);
          setMoreError("");
        },
        (error: unknown) => {
          if (!controller.signal.aborted)
            setFirstError({ key, error: messageOf(error) });
        },
      );
    }, debounceMs);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [key]);

  const page =
    snapshot?.key.endpoint === endpoint &&
    (!keepPrevious || snapshot?.key === key)
      ? snapshot?.page
      : undefined;
  const error = firstError?.key === key ? firstError.error : undefined;
  const loading = !!endpoint && !page && !error;
  const loadingMore = moreKey === key;

  const patchReactions = useCallback(
    (updates: ReadonlyMap<string, ChatReactionSummary[]>) => {
      setSnapshot((current) => {
        if (!current) return current;
        const items = applyMessageReactions(current.page.items, updates);
        return items === current.page.items
          ? current
          : { ...current, page: { ...current.page, items } };
      });
    },
    [],
  );

  function reset() {
    request.current?.abort();
    setSnapshot(undefined);
    setFirstError(undefined);
    setMoreError("");
    setMoreKey(undefined);
  }

  async function loadMore() {
    const controller = request.current;
    if (
      !endpoint ||
      !page?.nextCursor ||
      loadingMore ||
      !controller ||
      controller.signal.aborted
    )
      return;
    setMoreKey(key);
    setMoreError("");
    try {
      const separator = endpoint.includes("?") ? "&" : "?";
      const next = await apiClient<History>(
        endpoint +
          separator +
          new URLSearchParams({ [cursorParam]: page.nextCursor }),
        {
          signal: controller.signal,
          skipDedup: true,
          reportConnectivity: false,
        },
      );
      if (controller.signal.aborted) return;
      setSnapshot((current) => {
        const loaded = current?.key.endpoint === endpoint ? current.page : page;
        return {
          key,
          page: {
            items: [
              ...new Map(
                [...loaded.items, ...next.items].map((message) => [
                  message.id,
                  message,
                ]),
              ).values(),
            ],
            senders: [
              ...new Map(
                [...loaded.senders, ...next.senders].map((person) => [
                  person.id,
                  person,
                ]),
              ).values(),
            ],
            nextCursor: next.nextCursor,
          },
        };
      });
    } catch (error) {
      if (!controller.signal.aborted) setMoreError(messageOf(error));
    } finally {
      setMoreKey((current) => (current === key ? undefined : current));
    }
  }

  return {
    page,
    displayPage:
      page ??
      (keepPrevious && loading && snapshot?.page.items.length
        ? snapshot.page
        : undefined),
    error: error ?? (page ? moreError : ""),
    loading,
    loadingMore,
    loadMore,
    reset,
    patchReactions,
  };
}
