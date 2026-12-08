import type { ChatMention, ChatReactionSummary } from "@repo/types/chat";
import type { Attachment } from "./chat-attachment";

export type Message = {
  id: string;
  senderId: string;
  content: string;
  mentions?: ChatMention[];
  createdAt: string;
  editedAt: string | null;
  deletedAt: string | null;
  replyTo: string | null;
  attachments?: Attachment[];
  pin?: { at: string; userId: string } | null;
  reactions?: ChatReactionSummary[];
};

export type History = {
  items: Message[];
  nextCursor: string | null;
  senders: { id: string; name: string }[];
};

export function canGroupMessages(
  previous: Message | undefined,
  next: Message | undefined,
) {
  if (!previous || !next || previous.senderId !== next.senderId) return false;
  const before = new Date(previous.createdAt);
  const after = new Date(next.createdAt);
  const elapsed = after.getTime() - before.getTime();
  return (
    elapsed >= 0 &&
    elapsed < 5 * 60_000 &&
    before.toDateString() === after.toDateString()
  );
}

export function groupMessageRuns(
  messages: readonly Message[],
  firstUnread: string | null,
  separate = false,
): Message[][] {
  const runs: Message[][] = [];
  for (const message of messages) {
    const run = runs.at(-1);
    if (
      !separate &&
      message.id !== firstUnread &&
      run &&
      canGroupMessages(run.at(-1), message)
    ) {
      run.push(message);
    } else {
      runs.push([message]);
    }
  }
  return runs;
}

export function applyMessageReactions(
  messages: Message[],
  updates: ReadonlyMap<string, ChatReactionSummary[]>,
) {
  if (
    !messages.some((message) => updates.has(message.id) && !message.deletedAt)
  )
    return messages;
  return messages.map((message) => {
    const reactions = updates.get(message.id);
    return reactions && !message.deletedAt
      ? { ...message, reactions }
      : message;
  });
}
