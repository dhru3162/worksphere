"use client";

import {
  Clock3,
  Flag,
  Hand,
  Hash,
  Leaf,
  Lightbulb,
  LoaderCircle,
  Plane,
  Search,
  Smile,
  Trophy,
  Utensils,
  X,
} from "lucide-react";
import { useId, useMemo, useState } from "react";
import { Popover } from "worksphere-ui/popover";
import {
  findComposerEmojis,
  groupComposerEmojis,
  loadComposerEmojis,
  type ComposerEmoji,
  type ComposerEmojiVariant,
} from "./composer-emoji-data";
import styles from "./composer-emoji-picker.module.scss";
import { ComposerEmojiGrid, EmojiPickerButton } from "./composer-emoji-grid";
import { useRecentEmojis } from "./use-recent-emojis";
import type { EmojiSection } from "./composer-emoji-layout";

const categories = [
  { group: -2, name: "Recently sent", Icon: Clock3 },
  { group: 0, name: "Smileys and emotion", Icon: Smile },
  { group: 1, name: "People and body", Icon: Hand },
  { group: 3, name: "Animals and nature", Icon: Leaf },
  { group: 4, name: "Food and drink", Icon: Utensils },
  { group: 5, name: "Travel and places", Icon: Plane },
  { group: 6, name: "Activities", Icon: Trophy },
  { group: 7, name: "Objects", Icon: Lightbulb },
  { group: 8, name: "Symbols", Icon: Hash },
  { group: 9, name: "Flags", Icon: Flag },
];
const tones = [
  { value: "", label: "Default skin tone", emoji: "\u{1F44B}" },
  { value: "\u{1F3FB}", label: "Light skin tone", emoji: "\u{1F44B}\u{1F3FB}" },
  {
    value: "\u{1F3FC}",
    label: "Medium-light skin tone",
    emoji: "\u{1F44B}\u{1F3FC}",
  },
  {
    value: "\u{1F3FD}",
    label: "Medium skin tone",
    emoji: "\u{1F44B}\u{1F3FD}",
  },
  {
    value: "\u{1F3FE}",
    label: "Medium-dark skin tone",
    emoji: "\u{1F44B}\u{1F3FE}",
  },
  { value: "\u{1F3FF}", label: "Dark skin tone", emoji: "\u{1F44B}\u{1F3FF}" },
];

export function ComposerEmojiPicker({
  userId,
  disabled,
  onOpen,
  onInsert,
}: {
  userId: string;
  disabled: boolean;
  onOpen: () => void;
  onInsert: (emoji: string) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState(0);
  const [scrollRequest, setScrollRequest] = useState({
    section: 0,
    revision: 0,
  });
  const [tone, setTone] = useState("");
  const [emojis, setEmojis] = useState<ComposerEmoji[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const recent = useRecentEmojis(userId, open && !disabled);
  const variants = useMemo(() => {
    const index = new Map<string, ComposerEmojiVariant>();
    for (const emoji of emojis ?? []) {
      for (const variant of [emoji, ...emoji.skins]) {
        index.set(variant.unicode.replace(/\uFE0F/g, ""), variant);
      }
    }
    return index;
  }, [emojis]);
  const recentEntries = useMemo(
    () =>
      recent.emojis.map(
        (unicode): ComposerEmojiVariant =>
          variants.get(unicode.replace(/\uFE0F/g, "")) ?? {
            unicode,
            label: `Recently sent ${unicode}`,
            hexcode: Array.from(unicode, (part) =>
              part.codePointAt(0)!.toString(16),
            ).join("-"),
            search: "recently sent",
            compactSearch: "recentlysent",
          },
      ),
    [recent.emojis, variants],
  );
  const sections = useMemo<EmojiSection[]>(() => {
    if (query.trim())
      return [
        {
          id: -3,
          label: "Search results",
          entries: findComposerEmojis(emojis ?? [], query, -1, tone),
        },
      ];
    const grouped = groupComposerEmojis(emojis ?? [], tone);
    return categories.map((category) => ({
      id: category.group,
      label: category.name,
      entries:
        category.group === -2
          ? recentEntries
          : (grouped.get(category.group) ?? []),
      emptyText:
        category.group === -2
          ? recent.loaded
            ? "Emojis you send will appear here."
            : "Loading recent emojis…"
          : undefined,
    }));
  }, [emojis, query, tone, recentEntries, recent.loaded]);

  function jumpToCategory(category: number) {
    setQuery("");
    setGroup(category);
    setScrollRequest((previous) => ({
      section: category,
      revision: previous.revision + 1,
    }));
  }

  function selectTone(value: string) {
    setTone(value);
    setScrollRequest((previous) => ({
      section: group,
      revision: previous.revision + 1,
    }));
  }

  async function load() {
    setLoadError(false);
    try {
      setEmojis(await loadComposerEmojis());
    } catch {
      setLoadError(true);
    }
  }

  return (
    <Popover
      isOpen={open && !disabled}
      onOpenChange={(value) => {
        setOpen(value);
        if (value) {
          setQuery("");
          setScrollRequest((previous) => ({
            section: group,
            revision: previous.revision + 1,
          }));
          onOpen();
          if (!emojis) void load();
        }
      }}
    >
      <Popover.Trigger
        id={id}
        className={styles.trigger}
        aria-label="Insert emoji"
        disabled={disabled}
      >
        <Smile aria-hidden="true" className="size-4" />
      </Popover.Trigger>
      <Popover.Content
        placement="top start"
        offset={8}
        className={styles.panel}
      >
        <Popover.Dialog aria-label="Emoji picker" className={styles.picker}>
          <div className={styles.header}>
            <Popover.Heading>Emoji</Popover.Heading>
            <EmojiPickerButton
              label="Close emoji picker"
              onClick={() => {
                setOpen(false);
                document.getElementById(id)?.focus();
              }}
            >
              <X aria-hidden="true" className="size-4" />
            </EmojiPickerButton>
          </div>
          <label className={styles.search}>
            <Search aria-hidden="true" className="size-4" />
            <input
              aria-label="Search emojis"
              placeholder="Search emojis"
              maxLength={100}
              value={query}
              onChange={(event) => {
                const value = event.target.value;
                setQuery(value);
                if (!value.trim())
                  setScrollRequest((previous) => ({
                    section: group,
                    revision: previous.revision + 1,
                  }));
              }}
            />
          </label>
          <div
            className={styles.categories}
            role="group"
            aria-label="Emoji categories"
          >
            {categories.map(({ group: category, name, Icon }) => (
              <EmojiPickerButton
                key={category}
                label={name}
                aria-pressed={!query.trim() && group === category}
                onClick={() => jumpToCategory(category)}
              >
                <Icon aria-hidden="true" className="size-4" />
              </EmojiPickerButton>
            ))}
          </div>
          {!emojis && (
            <div className={styles.feedback} aria-busy={!loadError}>
              {!loadError ? (
                <p role="status">
                  <LoaderCircle
                    aria-hidden="true"
                    className={styles.loadingIcon}
                  />{" "}
                  Loading emojis
                </p>
              ) : (
                <>
                  <p role="alert">Could not load emojis.</p>
                  <button type="button" onClick={() => void load()}>
                    Try again
                  </button>
                </>
              )}
            </div>
          )}
          {emojis && (
            <ComposerEmojiGrid
              key={query + ":" + tone}
              sections={sections}
              scrollRequest={scrollRequest}
              onSectionChange={query.trim() ? undefined : setGroup}
              onInsert={(emoji) => {
                setOpen(false);
                onInsert(emoji);
              }}
            />
          )}
          <div className={styles.tones} role="group" aria-label="Skin tone">
            {tones.map(({ value, label, emoji }) => (
              <EmojiPickerButton
                key={value}
                label={label}
                aria-pressed={tone === value}
                onClick={() => {
                  selectTone(value);
                }}
              >
                <span aria-hidden="true">{emoji}</span>
              </EmojiPickerButton>
            ))}
            <EmojiPickerButton
              aria-pressed={tone === "all"}
              label="Show every skin tone and combination"
              onClick={() => {
                selectTone("all");
              }}
            >
              All tones
            </EmojiPickerButton>
          </div>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
