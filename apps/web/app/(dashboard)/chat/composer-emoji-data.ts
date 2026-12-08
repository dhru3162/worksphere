export type ComposerEmojiVariant = {
  unicode: string;
  label: string;
  hexcode: string;
  search: string;
  compactSearch: string;
};

export type ComposerEmoji = ComposerEmojiVariant & {
  group: number;
  skins: ComposerEmojiVariant[];
};

function indexVariant(
  variant: { unicode: string; label: string; hexcode: string },
  keywords: string,
): ComposerEmojiVariant {
  const search = keywords + " " + variant.label.toLowerCase();
  return {
    unicode: variant.unicode,
    label: variant.label,
    hexcode: variant.hexcode,
    search,
    compactSearch: search.replace(/[^\p{L}\p{N}]/gu, ""),
  };
}

let dataset: Promise<ComposerEmoji[]> | undefined;

export function loadComposerEmojis() {
  dataset ??= import("emojibase-data/en/compact.json")
    .then(({ default: emojis }) =>
      emojis
        .filter((emoji) => emoji.group !== undefined && emoji.group !== 2)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        .map((emoji) => {
          const keywords = [
            emoji.label,
            emoji.emoticon ?? "",
            ...(emoji.tags ?? []),
          ]
            .join(" ")
            .toLowerCase();
          return {
            ...indexVariant(emoji, keywords),
            group: emoji.group ?? -1,
            skins: (emoji.skins ?? []).map((skin) =>
              indexVariant(skin, keywords),
            ),
          };
        }),
    )
    .catch((error: unknown) => {
      dataset = undefined;
      throw error;
    });
  return dataset;
}

export function findComposerEmojis(
  emojis: ComposerEmoji[],
  query: string,
  group: number,
  tone: string,
) {
  const terms = query.toLowerCase().replace(/[:_]/g, " ").trim().split(/\s+/);
  const search = terms.some(Boolean);
  return emojis
    .filter((emoji) => search || group === -1 || emoji.group === group)
    .flatMap((emoji) => {
      const shown = shownVariants(emoji, tone, search);
      return shown.filter((variant) =>
        terms.every(
          (term) =>
            variant.search.includes(term) ||
            variant.compactSearch.includes(term) ||
            variant.unicode.includes(term),
        ),
      );
    });
}

function shownVariants(emoji: ComposerEmoji, tone: string, expand = false) {
  if (tone === "all" || expand) return [emoji, ...emoji.skins];
  if (!tone) return [emoji];
  return [
    emoji.skins.find((variant) => variant.unicode.includes(tone)) ?? emoji,
  ];
}

export function groupComposerEmojis(emojis: ComposerEmoji[], tone: string) {
  const groups = new Map<number, ComposerEmojiVariant[]>();
  for (const emoji of emojis) {
    let entries = groups.get(emoji.group);
    if (!entries) {
      entries = [];
      groups.set(emoji.group, entries);
    }
    entries.push(...shownVariants(emoji, tone));
  }
  return groups;
}
