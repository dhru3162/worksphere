import { Fragment, type ReactNode } from "react";
import type { ChatMention } from "@repo/types/chat";
import { renderEmojiFlags } from "@repo/emoji-flags";
import styles from "./chat.module.scss";

export const markers = {
  bold: "**",
  italic: "_",
  strike: "~~",
  code: "`",
} as const;

export type Format = keyof typeof markers;

export function FormattedMessage({
  text,
  mentions = [],
  viewerId,
  highlight,
}: {
  text: string;
  mentions?: ChatMention[];
  viewerId?: string;
  highlight?: (text: string) => ReactNode;
}) {
  const ordered = [...mentions].sort((a, b) => a.start - b.start);
  // Mention labels are plain text, even when a name contains formatting characters.
  let markup = text;
  for (const mention of ordered) {
    markup =
      markup.slice(0, mention.start) +
      "a".repeat(mention.length) +
      markup.slice(mention.start + mention.length);
  }
  let mentionIndex = 0;
  function renderText(from: number, to: number) {
    const slice = text.slice(from, to);
    return highlight && slice ? (
      <Fragment key={`text-${from}`}>{highlight(slice)}</Fragment>
    ) : (
      <Fragment key={`text-${from}`}>{renderEmojiFlags(slice)}</Fragment>
    );
  }

  function renderRange(from: number, to: number) {
    const nodes = [];
    let offset = from;
    while (mentionIndex < ordered.length) {
      const mention = ordered[mentionIndex]!;
      const end = mention.start + mention.length;
      if (end > to) break;
      mentionIndex++;
      if (mention.start < offset) continue;
      nodes.push(renderText(offset, mention.start));
      nodes.push(
        <span
          key={mention.start}
          className={styles.mention}
          data-self={mention.userId === viewerId || undefined}
        >
          {renderText(mention.start, end)}
        </span>,
      );
      offset = end;
    }
    nodes.push(renderText(offset, to));
    return nodes;
  }
  const spans =
    /(`([^`\n]+)`)|(\*\*([^*]+)\*\*)|((?<![\p{L}\p{N}_])_([^_]+)_(?![\p{L}\p{N}_]))|(~~([^~]+)~~)/gu;
  let start = 0;
  const nodes = [...markup.matchAll(spans)].map((match) => {
    const leading = renderRange(start, match.index);
    start = match.index + match[0].length;
    const markerLength =
      match[2] !== undefined || match[6] !== undefined ? 1 : 2;
    const body = renderRange(match.index + markerLength, start - markerLength);
    return (
      <Fragment key={match.index}>
        {leading}
        {match[2] !== undefined ? (
          <code className="rounded bg-overlay px-1 font-mono text-[0.9em]">
            {body}
          </code>
        ) : match[4] !== undefined ? (
          <strong>{body}</strong>
        ) : match[6] !== undefined ? (
          <em>{body}</em>
        ) : (
          <s>{body}</s>
        )}
      </Fragment>
    );
  });
  return (
    <>
      {nodes}
      {renderRange(start, text.length)}
    </>
  );
}
