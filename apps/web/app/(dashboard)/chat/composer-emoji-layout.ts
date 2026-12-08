import type { ComposerEmojiVariant } from "./composer-emoji-data";

export type EmojiSection = {
  id: number;
  label: string;
  entries: ComposerEmojiVariant[];
  emptyText?: string;
};

type RowBase = { key: string; sectionId: number; top: number; height: number };
export type EmojiLayoutRow = RowBase &
  (
    | { kind: "heading"; label: string }
    | { kind: "emojis"; entries: ComposerEmojiVariant[]; startIndex: number }
    | { kind: "empty"; title: string; description: string }
    | { kind: "padding" }
  );

export function buildEmojiLayout(
  sections: EmojiSection[],
  rowHeight: number,
  headingHeight: number,
  viewportHeight: number,
) {
  const rows: EmojiLayoutRow[] = [];
  const starts: { id: number; top: number }[] = [];
  const entryRows: number[] = [];
  const emojiRows: number[] = [];
  let top = 0;
  for (const section of sections) {
    starts.push({ id: section.id, top });
    rows.push({
      key: section.id + ":heading",
      sectionId: section.id,
      kind: "heading",
      label: section.label,
      top,
      height: headingHeight,
    });
    top += headingHeight;
    if (!section.entries.length) {
      const height = Math.max(0, viewportHeight - headingHeight);
      rows.push({
        key: section.id + ":empty",
        sectionId: section.id,
        kind: "empty",
        top,
        height,
        title: section.id === -2 ? "Your recent emojis" : "No emojis found",
        description: section.emptyText ?? "Try a different word or phrase.",
      });
      top += height;
    } else {
      for (let index = 0; index < section.entries.length; index += 8) {
        const entries = section.entries.slice(index, index + 8);
        const rowIndex = rows.length;
        rows.push({
          key: section.id + ":" + index,
          sectionId: section.id,
          kind: "emojis",
          top,
          height: rowHeight,
          entries,
          startIndex: entryRows.length,
        });
        emojiRows.push(rowIndex);
        entries.forEach(() => entryRows.push(rowIndex));
        top += rowHeight;
      }
    }
  }
  // The final category must still be able to reach the top when clicked.
  const last = starts.at(-1);
  const remaining = last ? viewportHeight - (top - last.top) : 0;
  if (last && remaining > 0) {
    rows.push({
      key: last.id + ":padding",
      sectionId: last.id,
      kind: "padding",
      top,
      height: remaining,
    });
    top += remaining;
  }
  return { rows, sections: starts, entryRows, emojiRows, height: top };
}

export function emojiRowAtOffset(rows: EmojiLayoutRow[], offset: number) {
  let low = 0,
    high = rows.length - 1;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    const row = rows[middle];
    if (row && row.top + row.height <= offset) low = middle + 1;
    else high = middle;
  }
  return low;
}
