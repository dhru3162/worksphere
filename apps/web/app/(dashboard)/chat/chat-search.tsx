import { LoaderCircle, Search } from "lucide-react";
import { Fragment } from "react";
import { renderEmojiFlags } from "@repo/emoji-flags";
import styles from "./chat.module.scss";

export const CHAT_SEARCH_DELAY = 250;

export function canSearchMessages(query: string) {
  return query.length >= 2 && /[\p{L}\p{N}]/u.test(query);
}

export function ChatSearchIndicator({ searching }: { searching: boolean }) {
  return (
    <>
      {searching ? (
        <LoaderCircle aria-hidden="true" className={styles.searchSpinner} />
      ) : (
        <Search aria-hidden="true" className="size-4 shrink-0 text-subtle" />
      )}
      <span className="sr-only" role="status">
        {searching ? "Searching" : ""}
      </span>
    </>
  );
}

export function createSearchHighlighter(query: string, matchWords = false) {
  if (query.length < 2) return renderEmojiFlags;
  const terms = matchWords
    ? [...new Set([query, ...(query.match(/[\p{L}\p{N}\p{M}]+/gu) ?? [])])]
    : [query];
  const pattern = new RegExp(
    terms.map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"),
    "giu",
  );

  return (text: string) => {
    const matches = [...text.matchAll(pattern)];
    if (!matches.length) return renderEmojiFlags(text);
    let end = 0;
    const nodes = matches.map(({ 0: match, index }) => {
      const before = text.slice(end, index);
      end = index + match.length;
      return (
        <Fragment key={index}>
          {renderEmojiFlags(before)}
          <mark className={styles.searchMatch}>{renderEmojiFlags(match)}</mark>
        </Fragment>
      );
    });
    return (
      <>
        {nodes}
        {renderEmojiFlags(text.slice(end))}
      </>
    );
  };
}
