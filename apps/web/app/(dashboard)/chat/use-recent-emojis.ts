"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";

const limit = 48;
const storeName = "recent-emojis";
const empty = { emojis: [] as readonly string[], loaded: false };
const emojiPattern =
  /(?:\p{Extended_Pictographic}|\p{Regional_Indicator}{2}|[0-9#*]\uFE0F?\u20E3)/u;
let segmenter: Intl.Segmenter | undefined;
let connection: Promise<IDBDatabase> | undefined;
type Snapshot = typeof empty;
type Store = { snapshot: Snapshot; listeners: Set<() => void> };
const stores = new Map<string, Store>();
const reads = new Map<string, Promise<void>>();

function userStore(userId: string) {
  let store = stores.get(userId);
  if (!store) {
    store = { snapshot: empty, listeners: new Set() };
    stores.set(userId, store);
  }
  return store;
}

function publish(userId: string, emojis: readonly string[]) {
  const store = userStore(userId);
  if (
    store.snapshot.loaded &&
    emojis.length === store.snapshot.emojis.length &&
    emojis.every((emoji, index) => emoji === store.snapshot.emojis[index])
  )
    return;
  store.snapshot = { emojis, loaded: true };
  store.listeners.forEach((listener) => listener());
}

function database() {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    let failed = false;
    const request = indexedDB.open("worksphere-chat-emoji", 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(storeName))
        request.result.createObjectStore(storeName, { keyPath: "userId" });
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => {
      failed = true;
      reject(new Error("Emoji preferences are temporarily unavailable"));
    };
    request.onsuccess = () => {
      const db = request.result;
      if (failed) {
        db.close();
        return;
      }
      db.onversionchange = () => {
        db.close();
        connection = undefined;
      };
      resolve(db);
    };
  }).catch((error: unknown) => {
    connection = undefined;
    throw error;
  });
  return connection;
}

function savedEmojis(value: unknown): string[] {
  if (
    !value ||
    typeof value !== "object" ||
    !("emojis" in value) ||
    !Array.isArray(value.emojis)
  )
    return [];
  return merge(
    [],
    value.emojis.slice(0, limit).filter((emoji): emoji is string => {
      if (
        typeof emoji !== "string" ||
        emoji.length > 64 ||
        !emojiPattern.test(emoji)
      )
        return false;
      segmenter ??= new Intl.Segmenter(undefined, {
        granularity: "grapheme",
      });
      return (
        segmenter.segment(emoji)[Symbol.iterator]().next().value?.segment ===
        emoji
      );
    }),
  );
}

function merge(used: readonly string[], previous: readonly string[]) {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const emoji of [...used, ...previous]) {
    const key = emoji.replace(/\uFE0F/g, "");
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(emoji);
    if (result.length === limit) break;
  }
  return result;
}

function transact(db: IDBDatabase, userId: string, used?: readonly string[]) {
  return new Promise<string[]>((resolve, reject) => {
    const transaction = db.transaction(
      storeName,
      used ? "readwrite" : "readonly",
    );
    const store = transaction.objectStore(storeName);
    const request = store.get(userId);
    let result: string[] = [];
    request.onsuccess = () => {
      result = savedEmojis(request.result as unknown);
      if (used) {
        result = merge(used, result);
        store.put({ userId, emojis: result });
      }
    };
    transaction.oncomplete = () => resolve(result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

async function load(userId: string) {
  const pending = reads.get(userId);
  if (pending) return pending;
  const reading = (async () => {
    try {
      publish(userId, await transact(await database(), userId));
    } catch {
      publish(userId, userStore(userId).snapshot.emojis);
    } finally {
      reads.delete(userId);
    }
  })();
  reads.set(userId, reading);
  return reading;
}

export async function recordSentEmojis(userId: string, content: string) {
  if (
    !userId ||
    !emojiPattern.test(content) ||
    typeof Intl.Segmenter !== "function"
  )
    return;
  segmenter ??= new Intl.Segmenter(undefined, { granularity: "grapheme" });
  const unique = new Map<string, string>();
  for (const { segment } of segmenter.segment(content)) {
    if (segment.length > 64 || !emojiPattern.test(segment)) continue;
    const key = segment.replace(/\uFE0F/g, "");
    unique.delete(key);
    unique.set(key, segment);
  }
  const used = [...unique.values()].reverse().slice(0, limit);
  try {
    // Read and merge inside one write transaction to preserve concurrent tab sends.
    publish(userId, await transact(await database(), userId, used));
  } catch {
    // Keep the picker usable when browser storage is unavailable.
    publish(userId, merge(used, userStore(userId).snapshot.emojis));
  }
}

export function useRecentEmojis(userId: string, enabled: boolean) {
  const subscribe = useCallback(
    (listener: () => void) => {
      const store = userStore(userId);
      store.listeners.add(listener);
      return () => {
        store.listeners.delete(listener);
      };
    },
    [userId],
  );
  const getSnapshot = useCallback(() => userStore(userId).snapshot, [userId]);
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, () => empty);
  useEffect(() => {
    if (!enabled || !userId) return;
    const refresh = () => {
      void load(userId);
    };
    const visible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    refresh();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", visible);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [userId, enabled]);
  return snapshot;
}
