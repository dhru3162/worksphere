"use client";

import type {
  ChatReactionChange,
  ChatReactionKind,
  ChatReactionSummary,
  ChatReactionUpdate,
} from "@repo/types/chat";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { notify } from "../../../components/ui/toast-provider";
import { apiClient } from "../../../lib/api-client";
import { chatErrorMessage } from "../../../lib/chat-error";

export const CHAT_REACTION_EVENT = "worksphere:chat-reaction";

export function useChatReactions(
  url: string,
  conversationId: string,
  loadedIds: ReadonlySet<string>,
  apply: (updates: ReadonlyMap<string, ChatReactionSummary[]>) => void,
) {
  const writes = useRef(new Map<string, AbortController>());
  const writeVersions = useRef(new Map<string, number>());
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const isLoaded = useEffectEvent((id: string) => loadedIds.has(id));

  useEffect(() => {
    const activeWrites = writes.current;
    const versions = writeVersions.current;
    const queued = new Set<string>();
    const controller = new AbortController();
    let timer = 0;
    let reading = false;
    const schedule = () => {
      if (!timer && !reading && queued.size && !controller.signal.aborted)
        timer = window.setTimeout(() => void flush(), 300);
    };
    async function flush() {
      timer = 0;
      const ids = [...queued]
        .filter((id) => !activeWrites.has(id))
        .slice(0, 20);
      if (!ids.length) {
        schedule();
        return;
      }
      const requestVersions = new Map(ids.map((id) => [id, versions.get(id)]));
      ids.forEach((id) => queued.delete(id));
      reading = true;
      try {
        const updates = await apiClient<ChatReactionUpdate[]>(
          url + "/reactions?" + new URLSearchParams({ ids: ids.join(",") }),
          {
            signal: controller.signal,
            skipDedup: true,
            reportConnectivity: false,
          },
        );
        if (controller.signal.aborted) return;
        const current = updates.filter(
          ({ messageId }) =>
            requestVersions.has(messageId) &&
            requestVersions.get(messageId) === versions.get(messageId),
        );
        if (current.length)
          apply(
            new Map(
              current.map(({ messageId, reactions }) => [messageId, reactions]),
            ),
          );
      } catch {
        // A later update or history refresh reads the current counts.
      } finally {
        reading = false;
        schedule();
      }
    }
    const changed = (event: Event) => {
      const change = (event as CustomEvent<ChatReactionChange>).detail;
      if (
        change?.conversationId !== conversationId ||
        !/^[a-f0-9]{24}$/.test(change.messageId) ||
        !isLoaded(change.messageId)
      )
        return;
      queued.add(change.messageId);
      schedule();
    };
    window.addEventListener(CHAT_REACTION_EVENT, changed);
    return () => {
      window.removeEventListener(CHAT_REACTION_EVENT, changed);
      window.clearTimeout(timer);
      controller.abort();
      activeWrites.forEach((request) => request.abort());
      activeWrites.clear();
    };
  }, [apply, conversationId, url]);

  async function set(
    messageId: string,
    kind: ChatReactionKind,
    active: boolean,
  ) {
    if (writes.current.has(messageId)) return;
    const controller = new AbortController();
    writes.current.set(messageId, controller);
    writeVersions.current.set(
      messageId,
      (writeVersions.current.get(messageId) ?? 0) + 1,
    );
    setPending(new Set(writes.current.keys()));
    try {
      const update = await apiClient<ChatReactionUpdate>(
        url + "/messages/" + messageId + "/reactions",
        {
          method: "PUT",
          body: JSON.stringify({ kind, active }),
          signal: controller.signal,
          reportConnectivity: false,
        },
      );
      if (!controller.signal.aborted)
        apply(new Map([[update.messageId, update.reactions]]));
    } catch (error) {
      if (!controller.signal.aborted)
        notify.error(
          chatErrorMessage(error, "Try adding your reaction again."),
          "Reaction not saved",
        );
    } finally {
      if (writes.current.get(messageId) === controller) {
        writes.current.delete(messageId);
        setPending(new Set(writes.current.keys()));
      }
    }
  }

  return { pending, set };
}
