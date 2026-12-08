"use client";

import type { ChatReactionKind, ChatReactionSummary } from "@repo/types/chat";
import { SmilePlus } from "lucide-react";
import { useId, useState } from "react";
import { Popover } from "worksphere-ui/popover";
import styles from "./chat.module.scss";

const reactionsByKind: Record<
  ChatReactionKind,
  { emoji: string; label: string }
> = {
  like: { emoji: "👍", label: "Thumbs up" },
  love: { emoji: "❤️", label: "Heart" },
  laugh: { emoji: "😂", label: "Laugh" },
  celebrate: { emoji: "🎉", label: "Celebrate" },
  surprised: { emoji: "😮", label: "Surprised" },
  sad: { emoji: "😢", label: "Sad" },
  fire: { emoji: "🔥", label: "Fire" },
  eyes: { emoji: "👀", label: "Eyes" },
};
const reactionKinds = Object.keys(reactionsByKind) as ChatReactionKind[];

type ReactionProps = {
  reactions: ChatReactionSummary[];
  pending: boolean;
  onSet: (kind: ChatReactionKind, active: boolean) => void;
};

export function ReactionPicker({ reactions, pending, onSet }: ReactionProps) {
  const triggerId = useId();
  const [open, setOpen] = useState(false);
  return (
    <Popover isOpen={open} onOpenChange={setOpen}>
      <Popover.Trigger
        id={triggerId}
        aria-label="Add reaction"
        aria-disabled={pending}
        title="Add reaction"
        className={styles.messageAction}
        onClick={(event) => {
          if (pending) event.preventDefault();
        }}
      >
        <SmilePlus aria-hidden="true" className="size-3.5" />
      </Popover.Trigger>
      <Popover.Content placement="top center" offset={6}>
        <Popover.Dialog
          aria-label="Choose an emoji"
          className={styles.reactionPicker}
        >
          {reactionKinds.map((kind) => {
            const { emoji, label } = reactionsByKind[kind];
            const selected = reactions.some(
              (reaction) => reaction.kind === kind && reaction.reacted,
            );
            return (
              <button
                key={kind}
                type="button"
                aria-label={label}
                aria-pressed={selected}
                title={label}
                onClick={() => {
                  setOpen(false);
                  document
                    .getElementById(triggerId)
                    ?.focus({ preventScroll: true });
                  onSet(kind, !selected);
                }}
              >
                <span aria-hidden="true">{emoji}</span>
              </button>
            );
          })}
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}

export function MessageReactionCounts({
  reactions,
  pending,
  onSet,
}: ReactionProps) {
  if (!reactions.length) return null;
  return (
    <div
      className={styles.messageReactions}
      role="group"
      aria-label="Message reactions"
    >
      {reactionKinds.map((kind) => {
        const reaction = reactions.find((item) => item.kind === kind);
        if (!reaction) return null;
        const { emoji, label } = reactionsByKind[kind];
        return (
          <button
            key={kind}
            type="button"
            aria-label={`${label}, ${reaction.count} ${reaction.count === 1 ? "reaction" : "reactions"}`}
            aria-pressed={reaction.reacted}
            aria-disabled={pending}
            title={
              reaction.reacted
                ? `Remove ${label.toLowerCase()} reaction`
                : `React with ${label.toLowerCase()}`
            }
            className={styles.reactionChip}
            onClick={() => {
              if (!pending) onSet(kind, !reaction.reacted);
            }}
          >
            <span aria-hidden="true">{emoji}</span>
            <span aria-hidden="true">{reaction.count}</span>
          </button>
        );
      })}
    </div>
  );
}
