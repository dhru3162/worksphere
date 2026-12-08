"use client";

import { useEffect, useState } from "react";
import { apiClient } from "../../../lib/api-client";
import type { Person } from "./chat-conversation";

export type ConversationPerson = Person & { inRoster?: boolean };

export function useConversationPeople(
  url: string,
  query: string | null,
  revision = 0,
) {
  const [result, setResult] = useState<{
    url: string;
    query: string;
    revision: number;
    people: ConversationPerson[];
    error?: string;
  }>();

  useEffect(() => {
    if (query === null) return;
    const controller = new AbortController();
    const timer = window.setTimeout(
      () => {
        const endpoint =
          url + "/people?" + new URLSearchParams({ search: query });
        void apiClient<ConversationPerson[]>(endpoint, {
          signal: controller.signal,
          skipDedup: true,
          reportConnectivity: false,
        }).then(
          (people) => {
            if (!controller.signal.aborted)
              setResult({ url, query, revision, people });
          },
          () => {
            if (!controller.signal.aborted) {
              setResult({
                url,
                query,
                revision,
                people: [],
                error: "Couldn’t look up people.",
              });
            }
          },
        );
      },
      query ? 175 : 0,
    );
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [url, query, revision]);

  const current =
    result?.url === url &&
    result.query === query &&
    result.revision === revision
      ? result
      : undefined;
  return {
    people: current?.people ?? [],
    error: current?.error,
    loading: query !== null && !current,
  };
}
