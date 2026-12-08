export type ChatAvailability = "AUTO" | "AWAY" | "BUSY" | "FOCUS";

export interface ChatStatus {
  availability: ChatAvailability;
  text: string | null;
  expiresAt: string | null;
}

export interface ChatPresence extends ChatStatus {
  userId: string;
  online: boolean | null;
  idle?: boolean | null;
}

export interface ChatActivityInput {
  idleForMs: number;
}

export interface ChatActivityConfig {
  idleTimeoutMs: number;
}

export interface ChatTypingInput {
  conversationId: string;
  active: boolean;
}

export interface ChatTypingEvent extends ChatTypingInput {
  userId: string;
  sourceId: string;
  sequence: number;
}

/** UTF-16 offsets in the trimmed message body. */
export interface ChatMention {
  userId: string;
  start: number;
  length: number;
}

export type ChatReactionKind =
  | "like"
  | "love"
  | "laugh"
  | "celebrate"
  | "surprised"
  | "sad"
  | "fire"
  | "eyes";

export interface ChatReactionSummary {
  kind: ChatReactionKind;
  count: number;
  reacted: boolean;
}

export interface ChatReactionUpdate {
  messageId: string;
  reactions: ChatReactionSummary[];
}

export interface ChatReactionChange {
  conversationId: string;
  messageId: string;
}
