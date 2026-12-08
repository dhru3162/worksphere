export type ConversationKind =
  "DIRECT" | "GROUP" | "PUBLIC" | "PRIVATE" | "PROJECT";
export type Person = { id: string; name: string; avatarUrl?: string | null };

export type Conversation = {
  id: string;
  name: string | null;
  kind: ConversationKind;
  ownerId: string;
  canManage?: boolean;
  photoVersion?: string | null;
  unreadCount?: number;
  mentionCount?: number;
  latestMessage?: {
    senderId: string;
    createdAt: string;
    text: string;
    kind: "text" | "attachment" | "deleted";
  } | null;
  project: Person | null;
  members: {
    userId: string;
    lastReadKey: string | null;
    user: { name: string };
  }[];
};

export type ConversationUpdate = Partial<
  Pick<Conversation, "name" | "photoVersion" | "members">
>;

export const canEditKind = (kind: ConversationKind) =>
  kind === "GROUP" || kind === "PUBLIC" || kind === "PRIVATE";

export const hasManagedMembers = (kind: ConversationKind) =>
  kind === "GROUP" || kind === "PRIVATE";
