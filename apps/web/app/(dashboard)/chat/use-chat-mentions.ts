"use client";

import type { ChatMention } from "@repo/types/chat";
import {
  useEffect,
  useId,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react";
import {
  useConversationPeople,
  type ConversationPerson,
} from "./use-conversation-people";

type Lookup = { start: number; end: number; search: string };

function adjustRanges(
  mentions: ChatMention[],
  start: number,
  end: number,
  replacementLength: number,
) {
  const shift = replacementLength - (end - start);
  return mentions.flatMap((mention) => {
    if (mention.start + mention.length <= start) return [mention];
    if (mention.start >= end)
      return [{ ...mention, start: mention.start + shift }];
    return [];
  });
}

function adjustForChange(
  before: string,
  after: string,
  mentions: ChatMention[],
) {
  if (!mentions.length || before === after) return mentions;
  let start = 0;
  while (
    start < before.length &&
    start < after.length &&
    before[start] === after[start]
  )
    start++;
  let beforeEnd = before.length;
  let afterEnd = after.length;
  while (
    beforeEnd > start &&
    afterEnd > start &&
    before[beforeEnd - 1] === after[afterEnd - 1]
  ) {
    beforeEnd--;
    afterEnd--;
  }
  return adjustRanges(mentions, start, beforeEnd, afterEnd - start);
}

export function useChatMentions(
  url: string,
  content: string,
  setContent: (value: string) => void,
  composer: RefObject<HTMLTextAreaElement | null>,
) {
  const id = useId();
  const [draft, setDraft] = useState<ChatMention[]>([]);
  const [lookup, setLookup] = useState<Lookup | null>(null);
  const [selected, setSelected] = useState(0);
  const results = useConversationPeople(url, lookup?.search ?? null);
  const optionCount = results.people.length;

  useEffect(() => {
    if (!optionCount) return;
    const option = document.getElementById(`${id}-${selected}`);
    const list = option?.parentElement;
    if (!option || !list) return;
    const itemBounds = option.getBoundingClientRect();
    const listBounds = list.getBoundingClientRect();
    if (itemBounds.top < listBounds.top) {
      list.scrollTop -= listBounds.top - itemBounds.top;
    } else if (itemBounds.bottom > listBounds.bottom) {
      list.scrollTop += itemBounds.bottom - listBounds.bottom;
    }
  }, [id, selected, optionCount]);

  function find(value: string, start: number, end: number, mentions = draft) {
    const match =
      start === end
        ? /(?:^|[\s(])@([\p{L}\p{N}\p{M} ._'’\-]{0,100})$/u.exec(
            value.slice(0, end),
          )
        : null;
    const search = match?.[1];
    const tokenStart = search !== undefined ? end - search.length - 1 : end;
    const next =
      mentions.length < 30 &&
      search !== undefined &&
      !mentions.some(
        (mention) =>
          mention.start <= tokenStart &&
          tokenStart < mention.start + mention.length,
      )
        ? { start: tokenStart, end, search: search.trimStart() }
        : null;
    if (
      next?.start === lookup?.start &&
      next?.end === lookup?.end &&
      next?.search === lookup?.search
    )
      return;
    setLookup(next);
    setSelected(0);
  }

  function focusAt(position: number) {
    requestAnimationFrame(() => {
      const input = composer.current;
      if (!input) return;
      input.focus();
      input.setSelectionRange(position, position);
    });
  }

  function change(value: string, start: number, end: number) {
    const mentions = adjustForChange(content, value, draft);
    setDraft(mentions);
    setContent(value);
    find(value, start, end, mentions);
  }

  function openPicker() {
    const input = composer.current;
    if (!input) return;
    const start = input.selectionStart;
    const end = input.selectionEnd;
    const prefix =
      start > 0 && !/[\s(]/u.test(content[start - 1] ?? "") ? " @" : "@";
    const value = content.slice(0, start) + prefix + content.slice(end);
    if (value.length > 40000) return;
    const caret = start + prefix.length;
    const mentions = adjustRanges(draft, start, end, prefix.length);
    setContent(value);
    setDraft(mentions);
    find(value, caret, caret, mentions);
    focusAt(caret);
  }

  function choose(person: ConversationPerson) {
    if (!lookup || draft.length >= 30) return;
    const name = "@" + person.name.trim().replace(/\s+/gu, " ");
    const tail = content.slice(lookup.end);
    const suffix = tail && /^\s/u.test(tail) ? "" : " ";
    const replacement = name + suffix;
    const value = content.slice(0, lookup.start) + replacement + tail;
    if (value.length > 40000) return;
    const mentions = adjustRanges(
      draft,
      lookup.start,
      lookup.end,
      replacement.length,
    );
    setDraft([
      ...mentions,
      { userId: person.id, start: lookup.start, length: name.length },
    ]);
    setContent(value);
    setLookup(null);
    focusAt(lookup.start + replacement.length);
  }

  function handleKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (!lookup || event.nativeEvent.isComposing) return false;
    if (event.key === "Escape") {
      event.preventDefault();
      setLookup(null);
      return true;
    }
    const count = results.people.length;
    if (count && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      event.preventDefault();
      setSelected(
        (index) =>
          (index + (event.key === "ArrowDown" ? 1 : -1) + count) % count,
      );
      return true;
    }
    const person = results.people[selected];
    if (
      (person || results.loading) &&
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.ctrlKey &&
      !event.metaKey
    ) {
      event.preventDefault();
      if (person) choose(person);
      return true;
    }
    return false;
  }

  function format(
    from: number,
    to: number,
    markerLength: number,
    wrapped: boolean,
  ) {
    const shift = wrapped ? -markerLength : markerLength;
    setDraft((mentions) =>
      mentions.flatMap((mention) => {
        const end = mention.start + mention.length;
        if (end <= (wrapped ? from - markerLength : from)) return [mention];
        if (mention.start >= (wrapped ? to + markerLength : to))
          return [{ ...mention, start: mention.start + 2 * shift }];
        if (mention.start >= from && end <= to)
          return [{ ...mention, start: mention.start + shift }];
        return [];
      }),
    );
    setLookup(null);
  }

  function reset(mentions: ChatMention[] = []) {
    setDraft(mentions);
    setLookup(null);
  }

  function forSend() {
    const leading = content.length - content.trimStart().length;
    return draft.map(({ start, ...mention }) => ({
      ...mention,
      start: start - leading,
    }));
  }

  return {
    ...results,
    id,
    draft,
    open: lookup !== null,
    selected,
    find,
    change,
    openPicker,
    choose,
    handleKey,
    format,
    reset,
    forSend,
    close: () => setLookup(null),
  };
}
