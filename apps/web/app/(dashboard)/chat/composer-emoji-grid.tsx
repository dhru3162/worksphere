"use client";

import { Tooltip } from "@heroui/react";
import { Clock3, Search } from "lucide-react";
import { EmojiFlag } from "@repo/emoji-flags";
import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
} from "react";
import {
  buildEmojiLayout,
  emojiRowAtOffset,
  type EmojiSection,
} from "./composer-emoji-layout";
import styles from "./composer-emoji-picker.module.scss";

const tooltipStyle = { zIndex: 100002 };

export function EmojiPickerButton({
  label,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <Tooltip delay={250}>
      <Tooltip.Trigger<"button">
        {...props}
        aria-label={label}
        render={(triggerProps) => <button {...triggerProps} type="button" />}
      >
        {children}
      </Tooltip.Trigger>
      <Tooltip.Content
        placement="top"
        className={styles.tooltip}
        style={tooltipStyle}
      >
        {label}
      </Tooltip.Content>
    </Tooltip>
  );
}

const overscan = 3;
export type EmojiScrollRequest = { section: number; revision: number };

export function ComposerEmojiGrid({
  sections,
  scrollRequest,
  onSectionChange,
  onInsert,
}: {
  sections: EmojiSection[];
  scrollRequest: EmojiScrollRequest;
  onSectionChange?: (section: number) => void;
  onInsert: (emoji: string) => void;
}) {
  const grid = useRef<HTMLDivElement>(null);
  const lastRequest = useRef<EmojiScrollRequest | null>(null);
  const activeSection = useRef<number | null>(null);
  const [metrics, setMetrics] = useState({
    rowHeight: 36,
    headingHeight: 28,
    height: 208,
    ready: false,
  });
  const [firstRow, setFirstRow] = useState(0);
  const layout = useMemo(
    () =>
      buildEmojiLayout(
        sections,
        metrics.rowHeight,
        metrics.headingHeight,
        metrics.height,
      ),
    [sections, metrics],
  );
  const previousLayout = useRef<typeof layout | null>(null);

  useLayoutEffect(() => {
    const element = grid.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      if (!element.clientHeight) return;
      const rem =
        parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const next = {
        rowHeight: rem * 2.25,
        headingHeight: rem * 1.75,
        height: element.clientHeight,
        ready: true,
      };
      setMetrics((previous) =>
        previous.ready &&
        previous.rowHeight === next.rowHeight &&
        previous.headingHeight === next.headingHeight &&
        previous.height === next.height
          ? previous
          : next,
      );
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const element = grid.current;
    if (!element || !metrics.ready) return;
    const previous = previousLayout.current;
    previousLayout.current = layout;
    if (lastRequest.current === scrollRequest) {
      // Preserve the visible category when stored recents or viewport dimensions change.
      const before = previous?.sections.find(
        (section) => section.id === activeSection.current,
      );
      const after = layout.sections.find(
        (section) => section.id === activeSection.current,
      );
      if (before && after && before.top !== after.top)
        element.scrollTop += after.top - before.top;
      return;
    }
    const target = layout.sections.find(
      (section) => section.id === scrollRequest.section,
    );
    if (!target) return;
    const animate =
      lastRequest.current !== null &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    lastRequest.current = scrollRequest;
    activeSection.current = target.id;
    element.scrollTo({
      top: target.top,
      behavior: animate ? "smooth" : "instant",
    });
  }, [scrollRequest, layout, metrics.ready]);

  const start = Math.min(firstRow, Math.max(0, layout.rows.length - 1));
  const top = layout.rows[start]?.top ?? 0;
  const end = Math.min(
    layout.rows.length,
    emojiRowAtOffset(
      layout.rows,
      top + metrics.height + metrics.rowHeight * overscan * 2,
    ) + 1,
  );
  const bottom = layout.rows[end]?.top ?? layout.height;

  function updateWindow(scrollTop: number) {
    const next = Math.max(
      0,
      emojiRowAtOffset(layout.rows, scrollTop) - overscan,
    );
    setFirstRow((previous) => (previous === next ? previous : next));
  }

  return (
    <div
      ref={grid}
      className={styles.emojis}
      role="group"
      aria-label="Emojis"
      onScroll={(event) => {
        const scrollTop = event.currentTarget.scrollTop;
        updateWindow(scrollTop);
        let current = layout.sections[0];
        for (const section of layout.sections) {
          if (section.top > scrollTop + metrics.headingHeight) break;
          current = section;
        }
        if (current && current.id !== activeSection.current) {
          activeSection.current = current.id;
          onSectionChange?.(current.id);
        }
      }}
      onKeyDown={(event) => {
        if (!(event.target instanceof HTMLButtonElement)) return;
        const index = Number(event.target.dataset.emojiIndex);
        const rowIndex = layout.entryRows[index];
        const row = rowIndex === undefined ? undefined : layout.rows[rowIndex];
        if (!Number.isInteger(index) || row?.kind !== "emojis") return;
        let next = index;
        switch (event.key) {
          case "ArrowLeft":
            next--;
            break;
          case "ArrowRight":
            next++;
            break;
          case "Home":
            next = 0;
            break;
          case "End":
            next = layout.entryRows.length - 1;
            break;
          case "ArrowUp":
          case "ArrowDown": {
            const position = layout.emojiRows.indexOf(rowIndex!);
            const neighbor =
              layout.emojiRows[position + (event.key === "ArrowUp" ? -1 : 1)];
            const target =
              neighbor === undefined ? undefined : layout.rows[neighbor];
            if (target?.kind === "emojis")
              next =
                target.startIndex +
                Math.min(index - row.startIndex, target.entries.length - 1);
            break;
          }
          default:
            return;
        }
        event.preventDefault();
        next = Math.max(0, Math.min(layout.entryRows.length - 1, next));
        const targetRow = layout.entryRows[next];
        const target =
          targetRow === undefined ? undefined : layout.rows[targetRow];
        if (!target) return;
        const element = event.currentTarget;
        if (target.top < element.scrollTop) element.scrollTop = target.top;
        else if (
          target.top + target.height >
          element.scrollTop + element.clientHeight
        )
          element.scrollTop = target.top + target.height - element.clientHeight;
        updateWindow(element.scrollTop);
        requestAnimationFrame(() =>
          element
            .querySelector<HTMLButtonElement>(
              '[data-emoji-index="' + next + '"]',
            )
            ?.focus(),
        );
      }}
    >
      {top > 0 && (
        <div
          aria-hidden="true"
          className={styles.spacer}
          style={{ height: top }}
        />
      )}
      {layout.rows.slice(start, end).map((row) => {
        if (row.kind === "heading") {
          return (
            <h4
              key={row.key}
              className={styles.sectionHeading}
              style={{ height: row.height }}
            >
              {row.label}
            </h4>
          );
        }
        if (row.kind === "padding") {
          return (
            <div
              key={row.key}
              aria-hidden="true"
              className={styles.spacer}
              style={{ height: row.height }}
            />
          );
        }
        if (row.kind === "empty") {
          const Icon = row.sectionId === -2 ? Clock3 : Search;
          return (
            <div
              key={row.key}
              className={styles.emptyState}
              role="status"
              style={{ height: row.height }}
            >
              <span className={styles.emptyIcon}>
                <Icon aria-hidden="true" />
              </span>
              <p className={styles.emptyTitle}>{row.title}</p>
              <p className={styles.emptyDescription}>{row.description}</p>
            </div>
          );
        }
        return (
          <div
            key={row.key}
            className={styles.emojiRow}
            style={{ height: row.height }}
          >
            {row.entries.map((emoji, offset) => (
              <EmojiPickerButton
                key={emoji.hexcode}
                label={emoji.label}
                data-emoji-index={row.startIndex + offset}
                onClick={() => onInsert(emoji.unicode)}
              >
                <span aria-hidden="true">
                  <EmojiFlag unicode={emoji.unicode} />
                </span>
              </EmojiPickerButton>
            ))}
          </div>
        );
      })}
      {bottom < layout.height && (
        <div
          aria-hidden="true"
          className={styles.spacer}
          style={{ height: layout.height - bottom }}
        />
      )}
    </div>
  );
}
