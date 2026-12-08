"use client";

import { Button, Tooltip } from "@heroui/react";
import {
  ArrowDown,
  ArrowLeft,
  AtSign,
  Bold,
  Check,
  Code,
  Italic,
  Strikethrough,
  CheckCheck,
  Folder,
  Focus,
  FileText,
  Paperclip,
  Hash,
  Lock,
  MessageCircle,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Reply,
  Search,
  Send,
  Trash2,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { Modal } from "worksphere-ui/modal";
import { AlertDialog } from "worksphere-ui/alert-dialog";
import { Dropdown } from "worksphere-ui/dropdown";
import { ScrollArea, ScrollRail } from "worksphere-ui/scroll-area";
import styles from "./chat.module.scss";
import { FormattedMessage, markers, type Format } from "./message-format";
import { ChatAttachment, type Attachment } from "./chat-attachment";
import { ChatMemberPicker } from "./chat-member-picker";
import { ComposerEmojiPicker } from "./composer-emoji-picker";
import { ChatEmptyState } from "./chat-empty-state";
import {
  canEditKind,
  hasManagedMembers,
  type Conversation,
  type ConversationKind as Kind,
  type ConversationUpdate,
  type Person,
} from "./chat-conversation";
import { ConversationPhoto } from "./conversation-photo";
import { ConversationSettings } from "./conversation-settings";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { io, type Socket } from "socket.io-client";
import type {
  ChatPresence,
  ChatReactionChange,
  ChatReactionKind,
  ChatReactionSummary,
  ChatTypingEvent,
} from "@repo/types/chat";
import { useAuth } from "../../../hooks/use-auth";
import { useWorkspace } from "../../../hooks/use-workspace";
import { DropdownField } from "../../../components/ui/dropdown-field";
import { UserAvatar } from "../../../components/ui/user-avatar";
import {
  chatPresenceLabel,
  chatWorkspacePath,
  fetchChatPresence,
} from "../../../lib/chat-presence";
import { useComposerTyping } from "./use-composer-typing";
import { useComposerHeight } from "./use-composer-height";
import { trackChatActivity } from "../../../lib/chat-activity";
import { chatErrorMessage as messageOf } from "../../../lib/chat-error";
import { useChatMentions } from "./use-chat-mentions";
import { useFileDrop } from "./use-file-drop";
import { useWorkspaceChatSearch } from "./use-workspace-chat-search";
import { useMessagePage } from "./use-message-page";
import { useChatDays } from "./use-chat-days";
import { recordSentEmojis } from "./use-recent-emojis";
import { CHAT_REACTION_EVENT, useChatReactions } from "./use-chat-reactions";
import {
  MessageReactionCounts,
  ReactionPicker,
} from "./chat-message-reactions";
import {
  canSearchMessages,
  CHAT_SEARCH_DELAY,
  ChatSearchIndicator,
  createSearchHighlighter,
} from "./chat-search";
import { ChatMessagePanel, type MessagePanel } from "./chat-message-panels";
import {
  applyMessageReactions,
  groupMessageRuns,
  type History,
  type Message,
} from "./chat-message";
import { observeVisibleChatPeople } from "./visible-chat-people";
import {
  apiClient,
  getAccessToken,
  refreshAccessToken,
} from "../../../lib/api-client";

type SelectedUpload = {
  id: string;
  file: File;
  status: "uploading" | "ready" | "failed";
  attachment?: Attachment;
  error?: string;
};
type Page<T> = { items: T[]; nextCursor: string | null };

const inputClass =
  "w-full rounded-control border border-border bg-background px-3 py-2 text-sm text-foreground";
const channelVisibilityChoices = [
  {
    value: "PUBLIC",
    label: "Public",
    description: "Anyone in the workspace can join",
    icon: Hash,
  },
  {
    value: "PRIVATE",
    label: "Private",
    description: "Only invited people can join",
    icon: Lock,
  },
] as const;
const apiBase =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api/v1";
const socketBase =
  process.env.NEXT_PUBLIC_WS_URL || apiBase.replace(/\/api\/v1\/?$/, "");

function request<T>(url: string, method: string, body?: object) {
  return apiClient<T>(url, {
    method,
    body: body ? JSON.stringify(body) : undefined,
  });
}

function title(chat: Conversation, me: string) {
  return (
    chat.project?.name ??
    chat.name ??
    chat.members.find((member) => member.userId !== me)?.user.name ??
    "Direct message"
  );
}

const conversationKinds = {
  DIRECT: { label: "Direct message", icon: UserRound },
  GROUP: { label: "Group chat", icon: Users },
  PUBLIC: { label: "Public channel", icon: Hash },
  PRIVATE: { label: "Private channel", icon: Lock },
  PROJECT: { label: "Project chat", icon: Folder },
} satisfies Record<Kind, { label: string; icon: typeof Hash }>;

const conversationSections = [
  { label: "Channels", kinds: ["PUBLIC", "PRIVATE"] as Kind[] },
  { label: "Projects", kinds: ["PROJECT"] as Kind[] },
  { label: "Groups", kinds: ["GROUP"] as Kind[] },
  { label: "Direct messages", kinds: ["DIRECT"] as Kind[] },
];

const conversationFilters = ["All", "Unread", "Mentions", "Groups"] as const;

function ChatAvatar({
  name,
  userId,
  src,
  size,
  presence,
}: {
  name: string;
  userId?: string;
  src?: string | null;
  size: "sm" | "md";
  presence?: ChatPresence;
}) {
  const label = presence && chatPresenceLabel(presence);
  const description =
    presence?.online === false
      ? "Not connected to WorkSphere"
      : presence?.online === null
        ? "We could not check their connection"
        : presence?.availability === "AUTO" && presence.idle
          ? "Away due to inactivity"
          : "Connected to WorkSphere";
  return (
    <Tooltip delay={200} isDisabled={!label}>
      <Tooltip.Trigger
        data-chat-person={userId}
        role="img"
        aria-label={label ? `${name}, ${label}` : name}
        tabIndex={0}
        className="relative inline-flex shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ink"
      >
        <UserAvatar size={size} name={name} src={src} />
        {label && (
          <span
            aria-hidden="true"
            className={styles.presenceDot}
            data-presence={label}
          />
        )}
      </Tooltip.Trigger>
      <Tooltip.Content
        placement="top"
        offset={8}
        className={styles.presenceTooltip}
      >
        <div className={styles.presenceTooltipBody}>
          <p className={styles.presenceName}>{name}</p>
          <p className={styles.presenceLabel}>
            <span
              aria-hidden="true"
              className={`${styles.presenceDot} ${styles.tooltipDot}`}
              data-presence={label}
            />
            {label}
          </p>
          <p className={styles.presenceDescription}>{description}</p>
          {presence?.text && (
            <p className={styles.presenceNote}>{presence.text}</p>
          )}
        </div>
      </Tooltip.Content>
    </Tooltip>
  );
}

function MessageFooter({
  message,
  showTimestamp,
  reactions,
  receipt,
}: {
  message: Message;
  showTimestamp: boolean;
  reactions: Parameters<typeof MessageReactionCounts>[0];
  receipt: "read" | "sent" | null;
}) {
  const date = new Date(message.createdAt);
  return (
    <>
      {!message.deletedAt && <MessageReactionCounts {...reactions} />}
      {(showTimestamp || (message.editedAt && !message.deletedAt)) && (
        <div className={styles.messageMeta}>
          {message.editedAt && !message.deletedAt && <span>Edited</span>}
          {showTimestamp && (
            <>
              <time dateTime={message.createdAt} title={date.toLocaleString()}>
                {clock.format(date)}
              </time>
              {receipt && !message.deletedAt && (
                <span
                  className={
                    receipt === "read" ? styles.readReceipt : undefined
                  }
                  title={receipt === "read" ? "Read" : "Sent"}
                >
                  <span className="sr-only">
                    {receipt === "read" ? "Read" : "Sent"}
                  </span>
                  {receipt === "read" ? (
                    <CheckCheck aria-hidden="true" className="size-3.5" />
                  ) : (
                    <Check aria-hidden="true" className="size-3.5" />
                  )}
                </span>
              )}
            </>
          )}
        </div>
      )}
    </>
  );
}

function ConversationMark({
  chat,
  photoEndpoint,
  me,
  people,
  presence,
}: {
  chat: Conversation;
  photoEndpoint: string;
  me: string;
  people: ReadonlyMap<string, Person>;
  presence: ReadonlyMap<string, ChatPresence>;
}) {
  if (chat.kind === "DIRECT") {
    const member = chat.members.find(({ userId }) => userId !== me);
    const person = member && people.get(member.userId);
    return (
      <ChatAvatar
        size="md"
        name={title(chat, me)}
        src={person?.avatarUrl}
        userId={member?.userId}
        presence={member && presence.get(member.userId)}
      />
    );
  }
  const Icon = conversationKinds[chat.kind].icon;
  return (
    <ConversationPhoto
      endpoint={photoEndpoint}
      version={chat.photoVersion}
      fallback={<Icon className="size-4" />}
    />
  );
}

const clock = new Intl.DateTimeFormat(undefined, {
  hour: "numeric",
  minute: "2-digit",
});
const dayLabel = new Intl.DateTimeFormat(undefined, {
  weekday: "long",
  month: "short",
  day: "numeric",
});
const dayLabelWithYear = new Intl.DateTimeFormat(undefined, {
  weekday: "long",
  month: "short",
  day: "numeric",
  year: "numeric",
});

const shortDate = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
});

function previewText(message: Conversation["latestMessage"], me: string) {
  if (!message) return "No messages yet";
  if (message.kind === "deleted") return "Message deleted";
  const text = message.kind === "attachment" ? "Attachment" : message.text;
  return message.senderId === me ? `You: ${text}` : text;
}

function replyText(message: Message | undefined) {
  if (!message) return "Earlier message";
  if (message.deletedAt) return "Message deleted";
  return message.content || message.attachments?.[0]?.fileName || "Attachment";
}

export default function ChatPage() {
  const { user } = useAuth();
  const { currentWorkspace } = useWorkspace();
  if (!user || !currentWorkspace) return null;
  return (
    <WorkspaceChat
      key={currentWorkspace.id + ":" + user.id}
      me={user.id}
      workspace={currentWorkspace.id}
      canCreateChannel={["OWNER", "ADMIN"].includes(currentWorkspace.userRole)}
    />
  );
}

function WorkspaceChat({
  workspace,
  me,
  canCreateChannel,
}: {
  workspace: string;
  me: string;
  canCreateChannel: boolean;
}) {
  const base = chatWorkspacePath(workspace);
  const [items, setItems] = useState<Conversation[]>([]);
  const [directory, setDirectory] = useState<{
    users: Person[];
    projects: Person[];
  }>({ users: [], projects: [] });
  const people = useMemo(
    () => new Map(directory.users.map((person) => [person.id, person])),
    [directory.users],
  );
  const [selected, setSelected] = useState("");
  const [showThread, setShowThread] = useState(false);
  const [filter, setFilter] = useState("");
  const workspaceSearch = useWorkspaceChatSearch(base, filter);
  const search = filter.trim();
  const highlight = useMemo(() => createSearchHighlighter(search), [search]);
  const [nextChats, setNextChats] = useState<string | null>(null);
  const [olderChatsBusy, setOlderChatsBusy] = useState(false);
  const loadedOlderChats = useRef(false);
  const [listFilter, setListFilter] =
    useState<(typeof conversationFilters)[number]>("All");
  const searchInput = useRef<HTMLInputElement>(null);
  const presenceRoot = useRef<HTMLElement>(null);
  const [listLoaded, setListLoaded] = useState(false);
  const [listError, setListError] = useState("");
  const [connected, setConnected] = useState(false);
  const [presence, setPresence] = useState(
    () => new Map<string, ChatPresence>(),
  );
  const [typing, setTyping] = useState<ChatTypingEvent[]>([]);
  const socketRef = useRef<Socket | null>(null);
  const watched = useRef<string | null>(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [kind, setKind] = useState<"GROUP" | "PUBLIC" | "PRIVATE">("GROUP");
  const [name, setName] = useState("");
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [opening, setOpening] = useState<string | null>(null);
  const resultList = useRef<HTMLElement>(null);
  const [version, setVersion] = useState(0);
  const updateRevision = useRef(0);
  const conversationUpdates = useRef(
    new Map<string, { revision: number; patch: ConversationUpdate }>(),
  );
  const updateConversation = useCallback(
    (id: string, update: ConversationUpdate) => {
      const previous = conversationUpdates.current.get(id);
      conversationUpdates.current.set(id, {
        revision: ++updateRevision.current,
        patch: { ...previous?.patch, ...update },
      });
      setItems((rows) =>
        rows.map((row) => (row.id === id ? { ...row, ...update } : row)),
      );
    },
    [],
  );
  const active = items.find((item) => item.id === selected);
  const activeId = active?.id ?? null;
  const hasNoConversations = listLoaded && items.length === 0;

  useEffect(() => {
    const wideLayout = window.matchMedia("(min-width: 64rem)");
    const updateWatch = () => {
      const conversationId = showThread || wideLayout.matches ? activeId : null;
      if (watched.current === conversationId) return;
      watched.current = conversationId;
      const socket = socketRef.current;
      if (socket?.connected) socket.emit("chat:watch", conversationId);
    };
    updateWatch();
    wideLayout.addEventListener("change", updateWatch);
    return () => wideLayout.removeEventListener("change", updateWatch);
  }, [activeId, showThread]);

  const emitTyping = useCallback(
    (active: boolean) => {
      const socket = socketRef.current;
      if (!activeId || !socket?.connected) return false;
      socket.emit("chat:typing", { conversationId: activeId, active });
      return true;
    },
    [activeId],
  );

  useEffect(() => {
    let frame = 0;
    const focusSearch = (event: KeyboardEvent) => {
      if (
        !(event.metaKey || event.ctrlKey) ||
        event.key.toLowerCase() !== "k" ||
        event.isComposing ||
        document.querySelector('[aria-modal="true"]')
      )
        return;
      event.preventDefault();
      if (!searchInput.current?.getClientRects().length) setShowThread(false);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => searchInput.current?.focus());
    };
    window.addEventListener("keydown", focusSearch);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", focusSearch);
    };
  }, []);

  function startCreating(type: "GROUP" | "PUBLIC") {
    setError("");
    setKind(type);
    setName("");
    setMemberIds([]);
    setCreating(true);
  }

  const sync = useCallback(
    async (signal?: AbortSignal, ids?: string[], after?: string) => {
      const startedAt = updateRevision.current;
      const query = new URLSearchParams({ recent: "1" });
      if (ids) query.set("ids", ids.join(","));
      if (after) query.set("after", after);
      const page = await apiClient<Page<Conversation>>(
        base + "/conversations?" + query,
        { signal, skipDedup: true },
      );
      if (signal?.aborted) return;
      const updates = page.items.map((chat) => {
        const latest = conversationUpdates.current.get(chat.id);
        if (latest && latest.revision <= startedAt)
          conversationUpdates.current.delete(chat.id);
        return latest && latest.revision > startedAt
          ? { ...chat, ...latest.patch }
          : chat;
      });
      setItems((rows) => {
        const next = new Map(rows.map((row) => [row.id, row]));
        ids?.forEach((id) => next.delete(id));
        updates.forEach((row) => next.set(row.id, row));
        return [...next.values()];
      });
      if (after) loadedOlderChats.current = true;
      if (!ids && (after || !loadedOlderChats.current))
        setNextChats(page.nextCursor);
      setListLoaded(true);
      setListError("");
    },
    [base],
  );

  async function loadOlderChats() {
    if (!nextChats || olderChatsBusy) return;
    setOlderChatsBusy(true);
    try {
      await sync(undefined, undefined, nextChats);
    } catch (error) {
      setError(messageOf(error));
    } finally {
      setOlderChatsBusy(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let pending = false;
    let refreshRecent = false;
    const changedChats = new Set<string>();
    let refreshing = false;
    let refreshed = false;
    let retryConversations = false;
    const reconcile = async (ids?: string[]) => {
      if (ids) ids.forEach((id) => changedChats.add(id));
      else refreshRecent = true;
      if (pending || signal.aborted) return;
      pending = true;
      const batch = refreshRecent ? undefined : [...changedChats].slice(0, 20);
      refreshRecent = false;
      batch?.forEach((id) => changedChats.delete(id));
      try {
        await sync(signal, batch);
        retryConversations = false;
        if (!signal.aborted) {
          if (!batch) setVersion((value) => value + 1);
        }
      } catch (e) {
        if (!signal.aborted) {
          retryConversations = true;
          setListError(
            messageOf(
              e,
              "Your conversations are temporarily unavailable. We’ll try again shortly.",
            ),
          );
        }
      } finally {
        pending = false;
        if ((refreshRecent || changedChats.size) && !signal.aborted)
          void reconcile([]);
      }
    };
    const socket = io(socketBase.replace(/\/$/, "") + "/chat", {
      transports: ["websocket"],
      auth: (done) => done({ workspaceId: workspace, token: getAccessToken() }),
    });
    const stopActivity = trackChatActivity(socket);
    socketRef.current = socket;
    const pulses = new Map<
      string,
      { event: ChatTypingEvent; timer: ReturnType<typeof setTimeout> }
    >();
    const updateTyping = () => {
      const active = new Map<string, ChatTypingEvent>();
      for (const { event } of pulses.values()) {
        if (event.active)
          active.set(event.conversationId + ":" + event.userId, event);
      }
      setTyping((previous) => {
        if (
          previous.length === active.size &&
          previous.every(({ conversationId, userId }) =>
            active.has(conversationId + ":" + userId),
          )
        ) {
          return previous;
        }
        return [...active.values()];
      });
    };
    const clearTyping = () => {
      for (const { timer } of pulses.values()) clearTimeout(timer);
      pulses.clear();
    };
    socket.on("chat:typing", (event: ChatTypingEvent, remaining?: number) => {
      const ttl =
        typeof remaining === "number" && Number.isFinite(remaining)
          ? Math.min(5000, remaining)
          : 5000;
      if (ttl <= 0) return;
      const key = event.conversationId + ":" + event.sourceId;
      const previous = pulses.get(key);
      if (previous && previous.event.sequence >= event.sequence) return;
      if (previous) clearTimeout(previous.timer);
      const timer = setTimeout(() => {
        pulses.delete(key);
        updateTyping();
      }, ttl);
      pulses.set(key, { event, timer });
      updateTyping();
    });
    let loadingPresence = false;
    let queuedPresence = false;
    let presenceTimer: number | undefined;
    let visiblePeople: ReturnType<typeof observeVisibleChatPeople> | undefined;
    const interestedIds = () => visiblePeople?.ids() ?? [];
    const loadPresence = async () => {
      if (signal.aborted || document.visibilityState !== "visible") return;
      const ids = interestedIds();
      if (!ids.length) return;
      if (loadingPresence) {
        queuedPresence = true;
        return;
      }
      loadingPresence = true;
      try {
        const members = await fetchChatPresence(workspace, ids, signal);
        if (!signal.aborted) {
          setPresence((previous) => {
            if (
              previous.size === members.length &&
              members.every((member) => {
                const known = previous.get(member.userId);
                return (
                  known &&
                  known.online === member.online &&
                  known.idle === member.idle &&
                  known.availability === member.availability &&
                  known.text === member.text &&
                  known.expiresAt === member.expiresAt
                );
              })
            )
              return previous;
            return new Map(members.map((member) => [member.userId, member]));
          });
        }
      } catch {
        if (!signal.aborted)
          setPresence((previous) => (previous.size ? new Map() : previous));
      } finally {
        loadingPresence = false;
        if (queuedPresence) {
          queuedPresence = false;
          void loadPresence();
        }
      }
    };
    const schedulePresence = () => {
      if (presenceTimer !== undefined) return;
      presenceTimer = window.setTimeout(() => {
        presenceTimer = undefined;
        void loadPresence();
      }, 100);
    };
    if (presenceRoot.current && typeof IntersectionObserver !== "undefined") {
      visiblePeople = observeVisibleChatPeople(
        presenceRoot.current,
        schedulePresence,
      );
    }
    socket.on("chat:presence", (userId: string) => {
      if (interestedIds().includes(userId)) schedulePresence();
    });
    socket.on("connect", () => {
      refreshed = false;
      setConnected(true);
      socket.emit("chat:watch", watched.current);
      void reconcile();
      void loadPresence();
    });
    socket.on("disconnect", (reason) => {
      setConnected(false);
      clearTyping();
      setTyping([]);
      if (reason === "io server disconnect") socket.connect();
    });
    let retryAt = 0;
    socket.on(
      "connect_error",
      (error: Error & { data?: { code?: string; retryAfter?: number } }) => {
        setConnected(false);
        if (error.data?.code === "RATE_LIMITED") {
          retryAt = Date.now() + (error.data.retryAfter ?? 20) * 1000;
        }
        if (error.data?.code !== "AUTH_REQUIRED") return;
        if (socket.active || refreshing || refreshed) return;
        refreshing = true;
        refreshed = true;
        void refreshAccessToken()
          .then(() => {
            if (!signal.aborted) socket.connect();
          })
          .catch(() => {})
          .finally(() => {
            refreshing = false;
          });
      },
    );
    socket.on(
      "chat:changed",
      ({
        conversationId,
        messageId,
        pinsChanged,
      }: {
        conversationId: string;
        messageId?: string;
        pinsChanged?: boolean;
      }) => {
        if (conversationId) void reconcile([conversationId]);
        if (messageId && watched.current === conversationId) {
          window.dispatchEvent(
            new CustomEvent("worksphere:chat-message-changed", {
              detail: { conversationId, messageId, pinsChanged },
            }),
          );
        }
      },
    );
    socket.on("chat:reaction", (change: ChatReactionChange) => {
      if (change.conversationId === watched.current) {
        window.dispatchEvent(
          new CustomEvent(CHAT_REACTION_EVENT, { detail: change }),
        );
      }
    });
    const interval = window.setInterval(() => {
      if (!socket.active && !refreshing && Date.now() >= retryAt) {
        refreshed = false;
        socket.connect();
      }
      if (!socket.connected || retryConversations) void reconcile();
      if (!directoryLoaded) void loadDirectory();
    }, 20_000);
    const presenceInterval = window.setInterval(
      () => void loadPresence(),
      2_000,
    );
    let loadingDirectory = false;
    let directoryLoaded = false;
    const loadDirectory = async () => {
      if (loadingDirectory || signal.aborted) return;
      loadingDirectory = true;
      try {
        const data = await apiClient<{ users: Person[]; projects: Person[] }>(
          base + "/directory",
          { signal, skipDedup: true },
        );
        if (!signal.aborted) {
          setDirectory(data);
          directoryLoaded = true;
        }
      } catch {
        // Keep the cached directory; reconnect/focus retries this background read.
      } finally {
        loadingDirectory = false;
      }
    };
    const syncFocus = () => {
      if (document.visibilityState !== "visible") return;
      void reconcile();
      void loadPresence();
      if (!directoryLoaded) void loadDirectory();
    };
    document.addEventListener("visibilitychange", syncFocus);
    window.addEventListener("focus", syncFocus);
    window.addEventListener("worksphere:server-online", syncFocus);
    void reconcile();
    void loadDirectory();
    void loadPresence();
    return () => {
      controller.abort();
      socketRef.current = null;
      clearTyping();
      stopActivity();
      socket.removeAllListeners();
      socket.disconnect();
      window.clearInterval(interval);
      window.clearInterval(presenceInterval);
      window.clearTimeout(presenceTimer);
      visiblePeople?.disconnect();
      document.removeEventListener("visibilitychange", syncFocus);
      window.removeEventListener("focus", syncFocus);
      window.removeEventListener("worksphere:server-online", syncFocus);
    };
  }, [base, sync, workspace]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const chat = await request<Conversation>(
        base + "/conversations",
        "POST",
        { kind, name, memberIds },
      );
      setItems((rows) =>
        rows.some((row) => row.id === chat.id) ? rows : [...rows, chat],
      );
      setListFilter("All");
      setSelected(chat.id);
      setShowThread(true);
      setCreating(false);
      setName("");
      setMemberIds([]);
      changeWorkspaceSearch("");
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  async function openSearchResult(result: Person, type: "DIRECT" | "PROJECT") {
    if (opening) return;
    setOpening(result.id);
    setError("");
    try {
      const current = items.find(
        (chat) =>
          chat.kind === type &&
          (type === "PROJECT"
            ? chat.project?.id === result.id
            : chat.members.some((member) => member.userId === result.id)),
      );
      const chat =
        current ??
        (await request<Conversation>(
          base + "/conversations",
          "POST",
          type === "PROJECT"
            ? { kind: type, projectId: result.id }
            : { kind: type, memberIds: [result.id] },
        ));
      if (!current)
        setItems((rows) =>
          rows.some((row) => row.id === chat.id) ? rows : [...rows, chat],
        );
      setSelected(chat.id);
      setShowThread(true);
      setListFilter("All");
      changeWorkspaceSearch("");
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setOpening(null);
    }
  }

  function changeWorkspaceSearch(value: string) {
    if (value.trim().length < 2) workspaceSearch.reset();
    setFilter(value);
  }

  const displayedSearch = workspaceSearch.visibleResult;
  const searchedChats = displayedSearch?.page.items ?? [];
  const allKnownChats = [...items, ...searchedChats];
  const directIds = new Set(
    allKnownChats
      .filter((chat) => chat.kind === "DIRECT")
      .flatMap((chat) => chat.members.map((member) => member.userId)),
  );
  const projectIds = new Set(
    allKnownChats.flatMap((chat) => (chat.project ? [chat.project.id] : [])),
  );
  const peopleMatches = (displayedSearch?.directory.users ?? []).filter(
    (person) => !directIds.has(person.id),
  );
  const projectMatches = (displayedSearch?.directory.projects ?? []).filter(
    (project) => !projectIds.has(project.id),
  );
  const unread = items.filter((chat) => (chat.unreadCount ?? 0) > 0).length;
  const unreadMentions = items.reduce(
    (sum, chat) => sum + (chat.mentionCount ?? 0),
    0,
  );
  const matches = (displayedSearch ? searchedChats : items)
    .filter((chat) => {
      if (displayedSearch || listFilter === "All") return true;
      return listFilter === "Unread"
        ? !!chat.unreadCount
        : listFilter === "Mentions"
          ? !!chat.mentionCount
          : chat.kind === "GROUP";
    })
    .sort(
      (a, b) =>
        (b.latestMessage?.createdAt ?? "").localeCompare(
          a.latestMessage?.createdAt ?? "",
        ) || title(a, me).localeCompare(title(b, me)),
    );

  return (
    <section
      ref={presenceRoot}
      aria-label="Workspace chat"
      className="grid h-full min-h-0 min-w-0 grid-rows-[minmax(0,1fr)] overflow-hidden bg-background lg:grid-cols-[clamp(15rem,24vw,20.125rem)_minmax(0,1fr)]"
    >
      <aside
        className={`${showThread && active ? "hidden lg:flex" : "flex"} min-h-0 min-w-0 flex-col bg-surface lg:border-e lg:border-separator`}
      >
        <div className={styles.listHeader}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className={styles.listTitle}>Messages</h1>
            </div>
            <Dropdown>
              <Dropdown.Trigger
                aria-label="Create a channel or group"
                className={styles.createButton}
              >
                <Plus aria-hidden="true" className="size-4" />
              </Dropdown.Trigger>
              <Dropdown.Popover placement="bottom end">
                <Dropdown.Menu
                  aria-label="Create a conversation"
                  onAction={(key) =>
                    startCreating(key === "channel" ? "PUBLIC" : "GROUP")
                  }
                >
                  {canCreateChannel && (
                    <Dropdown.Item id="channel" textValue="New channel">
                      <Hash className="size-4 text-muted" />
                      <span>New channel</span>
                    </Dropdown.Item>
                  )}
                  <Dropdown.Item id="group" textValue="New group">
                    <Users className="size-4 text-muted" />
                    <span>New group</span>
                  </Dropdown.Item>
                </Dropdown.Menu>
              </Dropdown.Popover>
            </Dropdown>
          </div>
          <label className={styles.searchField}>
            <ChatSearchIndicator searching={workspaceSearch.loading} />
            <input
              ref={searchInput}
              type="search"
              aria-keyshortcuts="Control+K Meta+K"
              aria-label="Search people, projects, and chats"
              placeholder="Search people and chats"
              maxLength={100}
              value={filter}
              onChange={(event) => changeWorkspaceSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing || !workspaceSearch.result)
                  return;
                const first =
                  resultList.current?.querySelector<HTMLButtonElement>(
                    "button:not([disabled])",
                  );
                if (event.key === "ArrowDown" && first) {
                  event.preventDefault();
                  first.focus();
                }
                if (
                  event.key === "Enter" &&
                  first &&
                  peopleMatches.length +
                    projectMatches.length +
                    matches.length ===
                    1
                ) {
                  event.preventDefault();
                  first.click();
                }
              }}
              className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none placeholder:text-subtle"
            />
            <kbd className={styles.shortcut} aria-hidden="true">
              ⌘ / Ctrl K
            </kbd>
          </label>
          <div
            className={styles.filters}
            role="group"
            aria-label="Filter conversations"
          >
            {conversationFilters.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={option === listFilter && !search}
                onClick={() => {
                  setListFilter(option);
                  changeWorkspaceSearch("");
                }}
              >
                {option}
                {option === "Unread" && unread > 0 && (
                  <span
                    className={styles.filterCount}
                    aria-label={`${unread} unread conversations`}
                  >
                    {unread > 99 ? "99+" : unread}
                  </span>
                )}
                {option === "Mentions" && unreadMentions > 0 && (
                  <span
                    className={styles.filterCount}
                    aria-label={`${unreadMentions} unread mentions`}
                  >
                    {unreadMentions > 99 ? "99+" : unreadMentions}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
          <nav
            ref={resultList}
            aria-label="Conversations"
            aria-busy={workspaceSearch.loading}
            inert={workspaceSearch.loading}
            className={`${styles.conversationList} ws-scroll-viewport`}
          >
            {error && !creating && (
              <p role="alert" className="px-2 text-sm text-danger">
                {error}
              </p>
            )}
            {!listLoaded &&
              listError &&
              !workspaceSearch.loading &&
              !workspaceSearch.result && (
                <p role="status" className="px-2 text-sm text-muted">
                  {listError}
                </p>
              )}
            {workspaceSearch.error && (
              <p role="alert" className="px-2 text-sm text-danger">
                {workspaceSearch.error}
              </p>
            )}
            {!matches.length &&
              !peopleMatches.length &&
              !projectMatches.length &&
              !workspaceSearch.loading &&
              !workspaceSearch.error &&
              (!listError || listLoaded || workspaceSearch.result) &&
              !error && (
                <p role="status" className="px-2 text-sm text-muted">
                  {workspaceSearch.result
                    ? "No matching conversations."
                    : listLoaded
                      ? {
                          All: "No conversations yet.",
                          Unread: "You’re all caught up.",
                          Mentions: "No unread mentions.",
                          Groups: "No group chats yet.",
                        }[listFilter]
                      : "Loading conversations…"}
                </p>
              )}
            {(
              [
                { label: "People", results: peopleMatches, type: "DIRECT" },
                { label: "Projects", results: projectMatches, type: "PROJECT" },
              ] as const
            ).map(({ label, results, type }) =>
              results.length ? (
                <div key={label}>
                  <h2 className={styles.sectionLabel}>{label}</h2>
                  <ul className="space-y-0.5">
                    {results.map((result) => (
                      <li key={result.id}>
                        <button
                          type="button"
                          disabled={opening !== null}
                          onClick={() => void openSearchResult(result, type)}
                          className="flex w-full items-center gap-2.5 rounded-control px-2 py-1.5 text-start text-sm hover:bg-raised focus-visible:outline-2 focus-visible:outline-ink disabled:opacity-60"
                        >
                          {type === "DIRECT" ? (
                            <ChatAvatar
                              size="sm"
                              name={result.name}
                              src={result.avatarUrl}
                              userId={result.id}
                              presence={presence.get(result.id)}
                            />
                          ) : (
                            <span
                              aria-hidden="true"
                              className="grid size-8 shrink-0 place-items-center rounded-control bg-soft text-ink"
                            >
                              <Folder className="size-4" />
                            </span>
                          )}
                          <span className="truncate">
                            {highlight(result.name)}
                          </span>
                          {opening === result.id && (
                            <span className="ms-auto text-xs text-muted">
                              Opening…
                            </span>
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null,
            )}
            {conversationSections.map(({ label, kinds }) => {
              const rows = matches.filter((chat) => kinds.includes(chat.kind));
              if (!rows.length) return null;
              return (
                <div key={label}>
                  <h2 className={styles.sectionLabel}>{label}</h2>
                  <ul className="space-y-0.5">
                    {rows.map((chat) => {
                      const date =
                        chat.latestMessage &&
                        new Date(chat.latestMessage.createdAt);
                      return (
                        <li key={chat.id}>
                          <button
                            type="button"
                            aria-current={
                              selected === chat.id ? "true" : undefined
                            }
                            onClick={() => {
                              if (workspaceSearch.result)
                                setItems((rows) =>
                                  rows.some((row) => row.id === chat.id)
                                    ? rows
                                    : [chat, ...rows],
                                );
                              setSelected(chat.id);
                              setShowThread(true);
                            }}
                            className={styles.conversationRow}
                          >
                            <ConversationMark
                              chat={chat}
                              photoEndpoint={
                                base + "/conversations/" + chat.id + "/photo"
                              }
                              me={me}
                              people={people}
                              presence={presence}
                            />
                            <span className={styles.conversationText}>
                              <span className="truncate font-semibold">
                                {highlight(title(chat, me))}
                              </span>
                              <span className="truncate text-xs text-muted">
                                {highlight(previewText(chat.latestMessage, me))}
                              </span>
                            </span>
                            <span className={styles.conversationMeta}>
                              {date && (
                                <time dateTime={chat.latestMessage?.createdAt}>
                                  {date.toDateString() ===
                                  new Date().toDateString()
                                    ? clock.format(date)
                                    : shortDate.format(date)}
                                </time>
                              )}
                              {!!chat.unreadCount && (
                                <span
                                  className={styles.unreadCount}
                                  aria-label={`${chat.unreadCount} unread messages`}
                                >
                                  {chat.unreadCount > 99
                                    ? "99+"
                                    : chat.unreadCount}
                                </span>
                              )}
                              {!!chat.mentionCount && (
                                <span
                                  className={styles.filterCount}
                                  aria-label={`${chat.mentionCount} unread mentions`}
                                >
                                  @
                                  {chat.mentionCount > 99
                                    ? "99+"
                                    : chat.mentionCount}
                                </span>
                              )}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
            {displayedSearch
              ? displayedSearch.page.nextCursor && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="w-full"
                    isPending={workspaceSearch.moreBusy}
                    onPress={() => void workspaceSearch.loadMore()}
                  >
                    More search results
                  </Button>
                )
              : nextChats && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="w-full"
                    isPending={olderChatsBusy}
                    onPress={() => void loadOlderChats()}
                  >
                    Load more conversations
                  </Button>
                )}
          </nav>
          <ScrollRail target={resultList} />
        </div>
      </aside>

      {active ? (
        <div
          className={`${showThread ? "flex" : "hidden lg:flex"} min-h-0 min-w-0`}
        >
          <Thread
            key={active.id}
            chat={active}
            me={me}
            url={base + "/conversations/" + active.id}
            version={version}
            people={people}
            presence={presence}
            typing={typing}
            onTyping={emitTyping}
            onConversationUpdate={(update) =>
              updateConversation(active.id, update)
            }
            onBack={() => setShowThread(false)}
          />
        </div>
      ) : (
        <div className="hidden min-h-0 place-items-center overflow-auto lg:grid">
          <ChatEmptyState
            variant="conversation"
            title={
              hasNoConversations
                ? "Start a conversation"
                : "Select a conversation"
            }
            description={
              hasNoConversations
                ? "Find a teammate or project in the sidebar, or start a group."
                : "Open a direct message, channel, or project chat from the sidebar."
            }
          >
            {hasNoConversations ? (
              <Button
                size="sm"
                variant="secondary"
                onPress={() => startCreating("GROUP")}
              >
                <Plus aria-hidden="true" className="size-4" /> New group
              </Button>
            ) : (
              <Button
                size="sm"
                variant="secondary"
                onPress={() => searchInput.current?.focus()}
              >
                <Search aria-hidden="true" className="size-4" />
                Find a conversation
              </Button>
            )}
          </ChatEmptyState>
        </div>
      )}

      <Modal>
        <Modal.Backdrop isOpen={creating} onOpenChange={setCreating}>
          <Modal.Container scroll="inside">
            <Modal.Dialog className="sm:max-w-md">
              <Modal.CloseTrigger />
              <form onSubmit={create}>
                <Modal.Header className={styles.settingsHeader}>
                  <Modal.Heading className="text-base!">
                    {kind === "GROUP" ? "New group" : "New channel"}
                  </Modal.Heading>
                </Modal.Header>
                <Modal.Body className={styles.settingsBody}>
                  {error && (
                    <p role="alert" className="text-sm text-danger">
                      {error}
                    </p>
                  )}
                  {kind !== "GROUP" && (
                    <DropdownField
                      label="Channel visibility"
                      value={kind}
                      choices={channelVisibilityChoices}
                      disabled={busy}
                      onChange={(visibility) => {
                        setKind(visibility);
                        setMemberIds([]);
                      }}
                    />
                  )}
                  <label className="block space-y-1 text-sm">
                    Name
                    <input
                      className={inputClass}
                      required
                      maxLength={100}
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                    />
                  </label>
                  {hasManagedMembers(kind) && (
                    <ChatMemberPicker
                      key={kind}
                      people={directory.users}
                      selected={memberIds}
                      disabled={busy}
                      toggle={(id) =>
                        setMemberIds((ids) =>
                          ids.includes(id)
                            ? ids.filter((selectedId) => selectedId !== id)
                            : [...ids, id],
                        )
                      }
                    />
                  )}
                </Modal.Body>
                <Modal.Footer>
                  <Button data-ws-close variant="tertiary" size="sm">
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    variant="primary"
                    isPending={busy}
                    isDisabled={
                      !name.trim() || (kind === "GROUP" && !memberIds.length)
                    }
                  >
                    {kind === "GROUP" ? "Create group" : "Create channel"}
                  </Button>
                </Modal.Footer>
              </form>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>
    </section>
  );
}

function Thread({
  chat,
  me,
  url,
  version,
  people,
  presence,
  typing,
  onTyping,
  onConversationUpdate,
  onBack,
}: {
  chat: Conversation;
  me: string;
  url: string;
  version: number;
  people: ReadonlyMap<string, Person>;
  presence: ReadonlyMap<string, ChatPresence>;
  typing: ChatTypingEvent[];
  onTyping: (active: boolean) => boolean;
  onConversationUpdate: (update: ConversationUpdate) => void;
  onBack: () => void;
}) {
  const [history, setHistory] = useState<Message[]>([]);
  const historyById = useMemo(
    () => new Map(history.map((message) => [message.id, message])),
    [history],
  );
  const [senders, setSenders] = useState<Record<string, string>>({});
  const [cursor, setCursor] = useState<string | null>(null);
  const [content, setContent] = useState("");
  const composerTyping = useComposerTyping(onTyping);
  const [preview, setPreview] = useState(false);
  const [files, setFiles] = useState<SelectedUpload[]>([]);
  const uploadDraftId = useRef<string | null>(null);
  const uploadRequests = useRef(new Map<string, AbortController>());
  const picker = useRef<HTMLInputElement>(null);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [editing, setEditing] = useState<Message | null>(null);
  const waitingForFiles =
    !editing && files.some((file) => file.status !== "ready");
  const [busy, setBusy] = useState(false);
  const [olderBusy, setOlderBusy] = useState(false);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const chatDays = useChatDays();
  const [revision, setRevision] = useState(0);
  const viewport = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  useComposerHeight(composer, content, preview);
  const mentions = useChatMentions(url, content, setContent, composer);
  const [showLatest, setShowLatest] = useState(false);
  const [threadSearchOpen, setThreadSearchOpen] = useState(false);
  const [threadSearch, setThreadSearch] = useState("");
  const messageQuery = threadSearch.trim();
  const messageSearch = useMessagePage(
    threadSearchOpen && canSearchMessages(messageQuery)
      ? url + "/messages/search?" + new URLSearchParams({ q: messageQuery })
      : null,
    0,
    {
      cursorParam: "before",
      debounceMs: CHAT_SEARCH_DELAY,
      keepPrevious: true,
    },
  );
  const searchPage = messageSearch.displayPage;
  const showingSearchResults = !!searchPage;
  const searchResolved = !!messageSearch.page;
  const searchMessages = useMemo(
    () => searchPage && [...searchPage.items].reverse(),
    [searchPage],
  );
  const searchSenders = useMemo(
    () => new Map(searchPage?.senders.map(({ id, name }) => [id, name])),
    [searchPage?.senders],
  );
  const highlight = useMemo(
    () => createSearchHighlighter(messageQuery, true),
    [messageQuery],
  );
  const visibleMessages = searchMessages ?? history;
  const loadedMessageIds = useMemo(
    () =>
      new Set(
        [...history, ...(searchMessages ?? [])]
          .filter((message) => !message.deletedAt)
          .map((message) => message.id),
      ),
    [history, searchMessages],
  );
  const patchSearchReactions = messageSearch.patchReactions;
  const applyReactions = useCallback(
    (updates: ReadonlyMap<string, ChatReactionSummary[]>) => {
      setHistory((current) => applyMessageReactions(current, updates));
      patchSearchReactions(updates);
    },
    [patchSearchReactions],
  );
  const reactions = useChatReactions(
    url,
    chat.id,
    loadedMessageIds,
    applyReactions,
  );
  const [openedUnread] = useState(() => ({
    count: chat.unreadCount ?? 0,
    after: chat.members.find((member) => member.userId === me)?.lastReadKey,
  }));
  const threadSearchButton = useRef<HTMLButtonElement>(null);
  const threadSearchInput = useRef<HTMLInputElement>(null);
  const searchScrollTop = useRef(0);
  const [settings, setSettings] = useState<"Details" | "Members" | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [panel, setPanel] = useState<MessagePanel>({ kind: "pins" });
  const [pinPending, setPinPending] = useState<string | null>(null);
  const [pinError, setPinError] = useState("");
  const [deleting, setDeleting] = useState<Message | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const attachmentsDrop = useFileDrop(
    selectFiles,
    busy ||
      editing !== null ||
      settings !== null ||
      panelOpen ||
      deleting !== null,
  );
  const followLatest = useRef(true);
  const olderCursor = useRef<string | null>(null);
  const readId = useRef<string | null>(null);
  const pending = useRef<{
    id: string;
    content: string;
    mentionKey: string;
    replyTo?: string;
  } | null>(null);

  useEffect(() => {
    const requests = uploadRequests.current;
    return () => {
      requests.forEach((request) => request.abort());
      requests.clear();
    };
  }, []);

  const merge = useCallback((page: History, visibleOnly = false) => {
    setSenders((previous) => ({
      ...previous,
      ...Object.fromEntries(page.senders.map(({ id, name }) => [id, name])),
    }));
    setHistory((previous) => {
      const earliest = visibleOnly ? previous[0] : undefined;
      const updates = earliest
        ? page.items.filter(
            (message) =>
              `${message.createdAt}:${message.id}` >=
                `${earliest.createdAt}:${earliest.id}` ||
              previous.some((row) => row.id === message.id),
          )
        : page.items;
      return [
        ...new Map(
          [...previous, ...updates].map((message) => [message.id, message]),
        ).values(),
      ].sort(
        (a, b) =>
          a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
      );
    });
  }, []);

  const newestId = history.at(-1)?.id;
  const markRead = useCallback(
    (messageId: string | undefined) => {
      if (
        !messageId ||
        !followLatest.current ||
        readId.current === messageId ||
        document.visibilityState !== "visible" ||
        !viewport.current?.getClientRects().length
      )
        return;
      readId.current = messageId;
      void apiClient(url + "/read", {
        method: "PATCH",
        body: JSON.stringify({ messageId }),
        reportConnectivity: false,
      }).catch(() => {
        if (readId.current === messageId) readId.current = null;
      });
    },
    [url],
  );
  useLayoutEffect(() => {
    if (
      newestId &&
      followLatest.current &&
      viewport.current &&
      !threadSearchOpen
    ) {
      viewport.current.scrollTop = viewport.current.scrollHeight;
    }
  }, [newestId, threadSearchOpen]);

  useLayoutEffect(() => {
    if (searchResolved && viewport.current) viewport.current.scrollTop = 0;
  }, [messageQuery, searchResolved]);

  useLayoutEffect(() => {
    if (threadSearchOpen && !showingSearchResults && viewport.current) {
      viewport.current.scrollTop = searchScrollTop.current;
    }
  }, [threadSearchOpen, showingSearchResults]);

  useEffect(() => {
    if (!threadSearchOpen) markRead(newestId);
  }, [markRead, newestId, threadSearchOpen]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void (async () => {
      const page = await apiClient<History>(url + "/messages", {
        signal,
        skipDedup: true,
      });
      if (signal.aborted) return;
      merge(page);
      setLoaded(true);
      setHistoryError("");
      if (!olderCursor.current) setCursor(page.nextCursor);
    })().catch((e) => {
      if (!signal.aborted) {
        setHistoryError(
          messageOf(e, "We couldn’t load this conversation. Please try again."),
        );
      }
    });
    return () => controller.abort();
  }, [url, version, revision, merge]);

  const [panelRevision, setPanelRevision] = useState(0);
  const [pinsRevision, setPinsRevision] = useState(0);
  const focusedMessageId =
    panelOpen && panel.kind === "context" ? panel.id : null;
  useEffect(() => {
    const requests = new Map<string, AbortController>();
    const onChange = (event: Event) => {
      const { conversationId, messageId, pinsChanged } =
        (
          event as CustomEvent<{
            conversationId: string;
            messageId: string;
            pinsChanged?: boolean;
          }>
        ).detail ?? {};
      if (
        conversationId !== chat.id ||
        !messageId ||
        !/^[a-f0-9]{24}$/i.test(messageId)
      )
        return;
      if (pinsChanged) setPinsRevision((value) => value + 1);
      if (messageId === focusedMessageId)
        setPanelRevision((value) => value + 1);
      requests.get(messageId)?.abort();
      const controller = new AbortController();
      requests.set(messageId, controller);
      void apiClient<History>(url + "/messages/" + messageId, {
        signal: controller.signal,
        skipDedup: true,
        reportConnectivity: false,
      })
        .then((page) => {
          if (controller.signal.aborted) return;
          merge(page, true);
        })
        .catch(() => {})
        .finally(() => {
          if (requests.get(messageId) === controller)
            requests.delete(messageId);
        });
    };
    window.addEventListener("worksphere:chat-message-changed", onChange);
    return () => {
      window.removeEventListener("worksphere:chat-message-changed", onChange);
      requests.forEach((request) => request.abort());
    };
  }, [url, chat.id, merge, focusedMessageId]);

  async function older() {
    if (!cursor) return;
    setOlderBusy(true);
    followLatest.current = false;
    try {
      const page = await apiClient<History>(url + "/messages?before=" + cursor);
      merge(page);
      olderCursor.current = page.items.at(-1)?.id ?? olderCursor.current;
      setCursor(page.nextCursor);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setOlderBusy(false);
    }
  }

  function applyFormat(format: Format) {
    const input = composer.current;
    if (!input || busy) return;
    const from = input.selectionStart;
    const to = input.selectionEnd;
    const marker = markers[format];
    const size = marker.length;
    const selected = content.slice(from, to);
    const wrapped =
      from >= size &&
      content.slice(from - size, from) === marker &&
      content.slice(to, to + size) === marker;
    const start = wrapped ? from - size : from + size;
    const updated = wrapped
      ? content.slice(0, from - size) + selected + content.slice(to + size)
      : content.slice(0, from) + marker + selected + marker + content.slice(to);
    if (updated.length > 40000) return;
    mentions.format(from, to, size, wrapped);
    setContent(updated);
    requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(start, start + selected.length);
    });
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = content.trim();
    if (busy || waitingForFiles || (!text && (editing || !files.length)))
      return;
    composerTyping.stop();
    const selectedMentions = mentions.forSend();
    mentions.close();
    setBusy(true);
    setError("");
    try {
      let message: Message;
      if (editing) {
        message = await request(url + "/messages/" + editing.id, "PATCH", {
          content: text,
          mentions: selectedMentions,
        });
      } else {
        const reply = replyTo?.id;
        const mentionKey = JSON.stringify(selectedMentions);
        if (
          pending.current?.content !== text ||
          pending.current?.replyTo !== reply ||
          pending.current?.mentionKey !== mentionKey
        ) {
          pending.current = {
            id: crypto.randomUUID(),
            content: text,
            mentionKey,
            replyTo: reply,
          };
        }
        const draft = pending.current;
        if (!draft) return;
        const attachmentIds = files.flatMap((file) =>
          file.attachment ? [file.attachment.id] : [],
        );
        message = await request(url + "/messages", "POST", {
          content: text,
          mentions: selectedMentions,
          clientMessageId: uploadDraftId.current ?? draft.id,
          replyTo: draft.replyTo,
          attachmentIds,
        });
        void recordSentEmojis(me, message.content);
        setFiles([]);
        uploadDraftId.current = null;
        pending.current = null;
      }
      merge({ items: [message], senders: [], nextCursor: null });
      if (!editing) followLatest.current = true;
      setContent("");
      mentions.reset();
      setPreview(false);
      setReplyTo(null);
      setEditing(null);
      setRevision((value) => value + 1);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  function insertEmoji(emoji: string) {
    const input = composer.current;
    if (!input || busy || preview) return;
    const start = input.selectionStart;
    const end = input.selectionEnd;
    const next = content.slice(0, start) + emoji + content.slice(end);
    if (next.length > 40000) {
      setError("Message cannot exceed 40,000 characters.");
      requestAnimationFrame(() => input.focus());
      return;
    }
    const position = start + emoji.length;
    mentions.change(next, position, position);
    mentions.close();
    composerTyping.change(next);
    requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(position, position);
    });
  }

  function selectFiles(selected: File[]) {
    if (busy || editing || !selected.length) return;
    if (
      files.length + selected.length > 4 ||
      selected.some((file) => file.size > 200 * 1024 * 1024 || !file.size)
    ) {
      setError(
        "Choose up to four nonempty files. Each file can be up to 200 MB.",
      );
      return;
    }
    pending.current = null;
    const entries = selected.map((file): SelectedUpload => ({
      id: crypto.randomUUID(),
      file,
      status: "uploading",
    }));
    const draftId = uploadDraftId.current ?? crypto.randomUUID();
    uploadDraftId.current = draftId;
    setFiles((previous) => [...previous, ...entries]);
    setError("");
    for (const entry of entries) void stageFile(entry, draftId);
  }

  async function stageFile(entry: SelectedUpload, draftId: string) {
    if (uploadRequests.current.has(entry.id)) return;
    const controller = new AbortController();
    uploadRequests.current.set(entry.id, controller);
    setFiles((previous) =>
      previous.map((file) =>
        file.id === entry.id
          ? { ...file, status: "uploading", error: undefined }
          : file,
      ),
    );
    const body = new FormData();
    body.append("draftId", draftId);
    body.append("file", entry.file);
    try {
      const attachment = await apiClient<Attachment>(
        url + "/attachments/stage",
        {
          method: "POST",
          body,
          signal: controller.signal,
          reportConnectivity: false,
        },
      );
      if (!controller.signal.aborted) {
        setFiles((previous) =>
          previous.map((file) =>
            file.id === entry.id
              ? { ...file, status: "ready", attachment }
              : file,
          ),
        );
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setFiles((previous) =>
          previous.map((file) =>
            file.id === entry.id
              ? { ...file, status: "failed", error: messageOf(error) }
              : file,
          ),
        );
      }
    } finally {
      uploadRequests.current.delete(entry.id);
    }
  }

  function removeFile(id: string) {
    uploadRequests.current.get(id)?.abort();
    if (files.length === 1) uploadDraftId.current = null;
    pending.current = null;
    setFiles((previous) => previous.filter((file) => file.id !== id));
  }

  async function remove(message: Message) {
    if (deleteBusy) return;
    setDeleteBusy(true);
    setDeleteError("");
    try {
      const result = await request<Message>(
        url + "/messages/" + message.id,
        "DELETE",
      );
      merge({ items: [result], senders: [], nextCursor: null });
      setDeleting(null);
    } catch (e) {
      setDeleteError(messageOf(e));
    } finally {
      setDeleteBusy(false);
    }
  }

  const { members } = chat;
  const peerRead =
    chat.kind === "DIRECT"
      ? chat.members.find((member) => member.userId !== me)?.lastReadKey
      : null;

  const threadName = title(chat, me);
  const threadLabel = conversationKinds[chat.kind].label;
  const peer =
    chat.kind === "DIRECT"
      ? chat.members.find(({ userId }) => userId !== me)
      : undefined;
  const peerPresence = peer && presence.get(peer.userId);
  const typingNames = typing
    .filter(({ conversationId }) => conversationId === chat.id)
    .map(
      ({ userId }) =>
        people.get(userId)?.name ??
        senders[userId] ??
        chat.members.find((member) => member.userId === userId)?.user.name ??
        "Someone",
    );
  const typingLabel =
    typingNames.length === 1
      ? `${typingNames[0]} is typing…`
      : typingNames.length === 2
        ? `${typingNames[0]} and ${typingNames[1]} are typing…`
        : `${typingNames.length} people are typing…`;
  const showsMemberCount = hasManagedMembers(chat.kind);
  const supportsSettings = canEditKind(chat.kind);
  const canEdit = supportsSettings && (chat.canManage ?? chat.ownerId === me);
  const editLabel = chat.kind === "GROUP" ? "Edit group" : "Edit channel";
  const unreadMessages =
    openedUnread.count > 0
      ? history.filter(
          (message) =>
            message.senderId !== me &&
            !message.deletedAt &&
            (!openedUnread.after ||
              `${message.createdAt}:${message.id}` > openedUnread.after),
        )
      : [];
  const firstUnread =
    unreadMessages.length >= openedUnread.count
      ? unreadMessages[0]?.id
      : undefined;
  const messageRuns = useMemo(
    () =>
      groupMessageRuns(
        visibleMessages,
        firstUnread ?? null,
        showingSearchResults,
      ),
    [visibleMessages, firstUnread, showingSearchResults],
  );

  function changeMessageSearch(value: string) {
    if (!canSearchMessages(value.trim())) messageSearch.reset();
    setThreadSearch(value);
  }

  function toggleThreadSearch() {
    if (threadSearchOpen) {
      changeMessageSearch("");
      setThreadSearchOpen(false);
      requestAnimationFrame(() => {
        if (viewport.current && !followLatest.current) {
          viewport.current.scrollTop = searchScrollTop.current;
        }
        threadSearchButton.current?.focus();
      });
    } else {
      searchScrollTop.current = viewport.current?.scrollTop ?? 0;
      setThreadSearchOpen(true);
      requestAnimationFrame(() => threadSearchInput.current?.focus());
    }
  }

  function openPanel(next: MessagePanel) {
    setPinError("");
    setPanel(next);
    setPanelOpen(true);
  }

  async function togglePin(message: Message) {
    if (pinPending || message.deletedAt) return;
    setPinPending(message.id);
    setPinError("");
    try {
      const updated = await request<Message>(
        url + "/messages/" + message.id + "/pin",
        message.pin ? "DELETE" : "PUT",
      );
      setHistory((rows) =>
        rows.map((row) => (row.id === updated.id ? updated : row)),
      );
      setRevision((value) => value + 1);
    } catch (error) {
      setPinError(messageOf(error));
    } finally {
      setPinPending(null);
    }
  }

  return (
    <section
      aria-label={threadName}
      className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col bg-background"
      {...attachmentsDrop.handlers}
    >
      {attachmentsDrop.over && (
        <div className={styles.attachmentDrop} role="status">
          <Paperclip aria-hidden="true" className="size-5" />
          Drop files to attach
        </div>
      )}
      <header className={styles.threadHeader}>
        <div className="flex min-w-0 items-center gap-2.5">
          <Button
            isIconOnly
            size="sm"
            variant="ghost"
            aria-label="Back to conversations"
            onPress={onBack}
            className="lg:hidden"
          >
            <ArrowLeft className="size-4" />
          </Button>
          <ConversationMark
            chat={chat}
            photoEndpoint={url + "/photo"}
            me={me}
            people={people}
            presence={presence}
          />
          <div className="min-w-0">
            <h2 className="truncate text-[15px] font-semibold">{threadName}</h2>
            <p
              className="truncate text-xs text-muted"
              role="status"
              aria-atomic="true"
            >
              {peerPresence ? (
                <>
                  {chatPresenceLabel(peerPresence)}
                  {peerPresence.text && <span> · {peerPresence.text}</span>}
                </>
              ) : (
                <>
                  {threadLabel}
                  {showsMemberCount &&
                    ` · ${members.length} ${members.length === 1 ? "member" : "members"}`}
                </>
              )}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            ref={threadSearchButton}
            isIconOnly
            size="sm"
            variant="ghost"
            className={styles.headerButton}
            aria-label="Search this conversation"
            aria-expanded={threadSearchOpen}
            onPress={toggleThreadSearch}
          >
            <Search aria-hidden="true" className="size-4" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className={styles.headerButton}
            aria-label="Pinned messages"
            aria-haspopup="dialog"
            onPress={() => openPanel({ kind: "pins" })}
          >
            <Pin aria-hidden="true" className="size-4" />
            <span className="hidden xl:inline">Pins</span>
          </Button>
          {supportsSettings && (
            <Button
              size="sm"
              variant="ghost"
              className={styles.headerButton}
              aria-label="Members"
              aria-haspopup="dialog"
              onPress={() => setSettings("Members")}
            >
              <Users aria-hidden="true" className="size-4" />
              <span className="hidden sm:inline">Members</span>
            </Button>
          )}
          {canEdit && (
            <Button
              size="sm"
              variant="secondary"
              className={styles.headerButton}
              aria-label={editLabel}
              aria-haspopup="dialog"
              onPress={() => setSettings("Details")}
            >
              <Pencil aria-hidden="true" className="size-4" />
              <span className="hidden sm:inline">{editLabel}</span>
            </Button>
          )}
        </div>
      </header>
      {threadSearchOpen && (
        <div className={styles.threadSearch}>
          <label className={styles.searchField}>
            <ChatSearchIndicator searching={messageSearch.loading} />
            <input
              ref={threadSearchInput}
              type="search"
              aria-label="Search conversation history"
              placeholder="Search conversation history"
              maxLength={120}
              value={threadSearch}
              onChange={(event) => changeMessageSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape" && !event.nativeEvent.isComposing)
                  toggleThreadSearch();
              }}
              className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none placeholder:text-subtle"
            />
          </label>
          <Button
            variant="ghost"
            size="sm"
            isIconOnly
            aria-label="Close message search"
            onPress={toggleThreadSearch}
          >
            <X aria-hidden="true" className="size-4" />
          </Button>
        </div>
      )}
      {messageSearch.error && (
        <p role="alert" className="px-4 py-2 text-sm text-danger">
          {messageSearch.error}
        </p>
      )}
      {!loaded && historyError && (
        <div
          role="status"
          className="flex items-center gap-3 px-4 py-2 text-sm text-muted"
        >
          <p>{historyError}</p>
          <Button
            size="sm"
            variant="secondary"
            onPress={() => {
              setHistoryError("");
              setRevision((value) => value + 1);
            }}
          >
            Try again
          </Button>
        </div>
      )}
      <div
        className="relative flex min-h-0 flex-1 flex-col"
        inert={messageSearch.loading}
      >
        <div
          ref={viewport}
          onScroll={(event) => {
            if (threadSearchOpen) return;
            const element = event.currentTarget;
            followLatest.current =
              element.scrollHeight - element.scrollTop - element.clientHeight <
              48;
            setShowLatest(!followLatest.current);
            markRead(newestId);
          }}
          className={`${styles.transcript} ws-scroll-viewport`}
          tabIndex={0}
          aria-label={
            showingSearchResults ? "Message search results" : "Message history"
          }
          aria-busy={messageSearch.loading}
        >
          <div className="mx-auto flex min-h-full w-full max-w-5xl flex-col">
            {(searchPage ? searchPage.nextCursor : cursor) && (
              <div className="mb-3 text-center">
                <Button
                  size="sm"
                  variant="secondary"
                  isPending={
                    showingSearchResults ? messageSearch.loadingMore : olderBusy
                  }
                  onPress={() =>
                    void (showingSearchResults
                      ? messageSearch.loadMore()
                      : older())
                  }
                >
                  {showingSearchResults
                    ? "Load older matches"
                    : "Load older messages"}
                </Button>
              </div>
            )}
            {showingSearchResults && !visibleMessages.length && (
              <ChatEmptyState
                variant="search"
                title="No messages found"
                description="Try a different word or a shorter phrase."
              >
                <Button
                  size="sm"
                  variant="secondary"
                  onPress={() => {
                    changeMessageSearch("");
                    threadSearchInput.current?.focus();
                  }}
                >
                  Clear search
                </Button>
              </ChatEmptyState>
            )}
            {!showingSearchResults && !history.length && (
              <div className="m-auto space-y-2 py-6 text-center">
                <span className="mx-auto grid size-11 place-items-center rounded-tile bg-soft text-ink">
                  <MessageCircle aria-hidden="true" className="size-5" />
                </span>
                <p className="text-sm font-medium">
                  {loaded
                    ? "No messages yet"
                    : historyError
                      ? "Message history unavailable"
                      : "Loading messages…"}
                </p>
                {loaded && (
                  <p className="text-sm text-muted">
                    Send the first message to get things started.
                  </p>
                )}
              </div>
            )}
            {messageRuns.map((run, runIndex) => {
              const first = run[0];
              const last = run.at(-1);
              if (!first || !last) return null;
              const own = first.senderId === me;
              const sender = own
                ? "You"
                : (searchSenders.get(first.senderId) ??
                  senders[first.senderId] ??
                  "Workspace member");
              const date = new Date(first.createdAt);
              const day = date.toDateString();
              const label =
                day === chatDays.today
                  ? "Today"
                  : day === chatDays.yesterday
                    ? "Yesterday"
                    : (date.getFullYear() === chatDays.year
                        ? dayLabel
                        : dayLabelWithYear
                      ).format(date);
              const previous = messageRuns[runIndex - 1]?.at(-1);
              const newDay =
                !previous ||
                new Date(previous.createdAt).toDateString() !== day;
              const isFirstUnread =
                !showingSearchResults && firstUnread === first.id;
              return (
                <div key={first.id}>
                  {newDay && (
                    <div className={styles.divider}>
                      <time dateTime={first.createdAt}>{label}</time>
                    </div>
                  )}
                  {isFirstUnread && (
                    <div
                      className={`${styles.divider} ${styles.unreadDivider}`}
                    >
                      Unread messages
                    </div>
                  )}
                  <div
                    className={`${styles.messageRun} ${own ? styles.outgoingRun : ""}`}
                  >
                    {!own && (
                      <div className={styles.messageAvatarRail}>
                        <div className={styles.messageAvatar}>
                          <ChatAvatar
                            size="sm"
                            name={sender}
                            src={people.get(first.senderId)?.avatarUrl}
                            userId={first.senderId}
                            presence={presence.get(first.senderId)}
                          />
                        </div>
                      </div>
                    )}
                    <div className={styles.messageRunBody}>
                      {run.map((message, index) => {
                        const grouped = index > 0;
                        const showTimestamp = index === run.length - 1;
                        const quotedId = message.replyTo;
                        const quoted = quotedId
                          ? historyById.get(quotedId)
                          : undefined;
                        const reactionProps = {
                          reactions: message.reactions ?? [],
                          pending: reactions.pending.has(message.id),
                          onSet: (kind: ChatReactionKind, active: boolean) =>
                            void reactions.set(message.id, kind, active),
                        };
                        return (
                          <article
                            key={message.id}
                            className={`${styles.messageRow} ${own ? styles.outgoing : ""}`}
                            aria-label={
                              own ? "Your message" : `Message from ${sender}`
                            }
                            aria-describedby={
                              showTimestamp
                                ? `chat-${chat.id}-${message.id}-footer`
                                : undefined
                            }
                          >
                            <div className={styles.messageContent}>
                              <div
                                className={`${styles.bubble} ${grouped ? styles.continued : ""}`}
                              >
                                {!own && !grouped && chat.kind !== "DIRECT" && (
                                  <p className="mb-0.5 text-xs font-semibold text-ink">
                                    {sender}
                                  </p>
                                )}
                                {message.pin && !message.deletedAt && (
                                  <p className={styles.pinLabel}>
                                    <Pin
                                      aria-hidden="true"
                                      className="size-3"
                                    />{" "}
                                    Pinned
                                  </p>
                                )}
                                {quotedId && !message.deletedAt && (
                                  <button
                                    type="button"
                                    className={styles.replyQuote}
                                    onClick={() =>
                                      openPanel({
                                        kind: "context",
                                        id: quotedId,
                                        fromPins: false,
                                      })
                                    }
                                  >
                                    <span className="sr-only">
                                      View quoted message
                                    </span>
                                    <Reply
                                      aria-hidden="true"
                                      className="size-3 shrink-0"
                                    />
                                    <span className="truncate">
                                      {quoted?.content && !quoted.deletedAt ? (
                                        <FormattedMessage
                                          text={quoted.content}
                                          mentions={quoted.mentions}
                                          viewerId={me}
                                        />
                                      ) : (
                                        replyText(quoted)
                                      )}
                                    </span>
                                  </button>
                                )}
                                {(message.deletedAt || message.content) && (
                                  <p
                                    className={`${styles.message} whitespace-pre-wrap text-sm leading-6${message.deletedAt ? " italic text-muted" : ""}`}
                                  >
                                    {message.deletedAt ? (
                                      "Message deleted"
                                    ) : (
                                      <FormattedMessage
                                        text={message.content}
                                        mentions={message.mentions}
                                        viewerId={me}
                                        highlight={
                                          showingSearchResults
                                            ? highlight
                                            : undefined
                                        }
                                      />
                                    )}
                                  </p>
                                )}
                                {!message.deletedAt &&
                                  !!message.attachments?.length && (
                                    <ul
                                      aria-label="Attachments"
                                      className="mt-2 flex flex-wrap gap-2"
                                    >
                                      {message.attachments.map((file) => (
                                        <li
                                          key={file.id}
                                          className="min-w-0 max-w-full"
                                        >
                                          <ChatAttachment
                                            file={file}
                                            apiBase={apiBase}
                                            highlight={
                                              showingSearchResults
                                                ? highlight
                                                : undefined
                                            }
                                            endpoint={
                                              url +
                                              "/messages/" +
                                              message.id +
                                              "/attachments/" +
                                              file.id
                                            }
                                          />
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                {showingSearchResults ? (
                                  <div className={styles.messageActions}>
                                    {!message.deletedAt && (
                                      <ReactionPicker {...reactionProps} />
                                    )}
                                    <button
                                      type="button"
                                      aria-label="View message in context"
                                      title="View message in context"
                                      className={styles.messageAction}
                                      onClick={() =>
                                        openPanel({
                                          kind: "context",
                                          id: message.id,
                                          fromPins: false,
                                        })
                                      }
                                    >
                                      <Focus
                                        aria-hidden="true"
                                        className="size-3.5"
                                      />
                                    </button>
                                  </div>
                                ) : (
                                  !message.deletedAt && (
                                    <div className={styles.messageActions}>
                                      <ReactionPicker {...reactionProps} />
                                      <button
                                        type="button"
                                        aria-label={
                                          message.pin
                                            ? "Unpin message"
                                            : "Pin message"
                                        }
                                        title={
                                          message.pin
                                            ? "Unpin message"
                                            : "Pin message"
                                        }
                                        disabled={pinPending !== null}
                                        onClick={() => void togglePin(message)}
                                        className={styles.messageAction}
                                      >
                                        {message.pin ? (
                                          <PinOff className="size-3.5" />
                                        ) : (
                                          <Pin className="size-3.5" />
                                        )}
                                      </button>
                                      <button
                                        type="button"
                                        aria-label="Reply to message"
                                        title="Reply"
                                        onClick={() => {
                                          if (editing) {
                                            setContent("");
                                            mentions.reset();
                                          }
                                          setEditing(null);
                                          setReplyTo(message);
                                          setPreview(false);
                                          requestAnimationFrame(() =>
                                            composer.current?.focus(),
                                          );
                                        }}
                                        className={styles.messageAction}
                                      >
                                        <Reply className="size-3.5" />
                                      </button>
                                      {message.senderId === me && (
                                        <>
                                          <button
                                            type="button"
                                            aria-label="Edit message"
                                            title="Edit"
                                            onClick={() => {
                                              setEditing(message);
                                              setReplyTo(null);
                                              setContent(message.content);
                                              mentions.reset(message.mentions);
                                              setPreview(false);
                                              requestAnimationFrame(() =>
                                                composer.current?.focus(),
                                              );
                                            }}
                                            className={styles.messageAction}
                                          >
                                            <Pencil className="size-3.5" />
                                          </button>
                                          <button
                                            type="button"
                                            aria-label="Delete message"
                                            title="Delete"
                                            onClick={() => {
                                              setDeleteError("");
                                              setDeleting(message);
                                            }}
                                            className={styles.messageAction}
                                          >
                                            <Trash2 className="size-3.5" />
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  )
                                )}
                              </div>
                              {!showTimestamp && (
                                <MessageFooter
                                  message={message}
                                  showTimestamp={false}
                                  reactions={reactionProps}
                                  receipt={null}
                                />
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                    <div
                      id={`chat-${chat.id}-${last.id}-footer`}
                      className={`${styles.messageRunFooter} ${own ? styles.outgoing : ""}`}
                    >
                      <div className={styles.messageContent}>
                        <MessageFooter
                          message={last}
                          showTimestamp
                          reactions={{
                            reactions: last.reactions ?? [],
                            pending: reactions.pending.has(last.id),
                            onSet: (kind, active) =>
                              void reactions.set(last.id, kind, active),
                          }}
                          receipt={
                            own && chat.kind === "DIRECT"
                              ? peerRead &&
                                peerRead >= last.createdAt + ":" + last.id
                                ? "read"
                                : "sent"
                              : null
                          }
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <ScrollRail target={viewport} />
        <div
          className={styles.typingStatus}
          data-with-jump={showLatest && !threadSearchOpen && history.length > 0}
          role="status"
          aria-atomic="true"
        >
          {typingNames.length > 0 && (
            <span className={styles.typing}>
              <span className={styles.typingDots} aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span className="truncate">{typingLabel}</span>
            </span>
          )}
        </div>
        {showLatest && !threadSearchOpen && history.length > 0 && (
          <div className={styles.latest}>
            <Button
              size="sm"
              variant="secondary"
              className={styles.latestButton}
              onPress={() => {
                if (viewport.current)
                  viewport.current.scrollTop = viewport.current.scrollHeight;
              }}
            >
              <ArrowDown className="size-3.5" /> Jump to latest
            </Button>
          </div>
        )}
      </div>
      <footer className={styles.composerFooter}>
        {pinError && !panelOpen && (
          <p role="alert" className="mb-2 text-sm text-danger">
            {pinError}
          </p>
        )}
        <form
          onSubmit={send}
          className="relative mx-auto w-full max-w-5xl space-y-2"
        >
          {mentions.open && !preview && (
            <div className={styles.mentionPicker}>
              <p className={styles.mentionPickerLabel}>Mention someone</p>
              {mentions.loading || mentions.error || !mentions.people.length ? (
                <p className="px-3 py-2 text-sm text-muted" role="status">
                  {mentions.loading
                    ? "Finding people…"
                    : (mentions.error ??
                      "No matching people in this conversation.")}
                </p>
              ) : null}
              <div
                id={mentions.id}
                role="listbox"
                aria-label="People you can mention"
                className={styles.mentionOptions}
              >
                {mentions.people.map((person, index) => (
                  <button
                    key={person.id}
                    id={`${mentions.id}-${index}`}
                    type="button"
                    role="option"
                    aria-selected={index === mentions.selected}
                    tabIndex={-1}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => mentions.choose(person)}
                  >
                    <UserAvatar
                      size="xs"
                      name={person.name}
                      src={people.get(person.id)?.avatarUrl}
                    />
                    <span className="min-w-0 truncate">{person.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <div className={styles.composer}>
            {(replyTo || editing) && (
              <div className="flex items-center justify-between gap-2 border-b border-separator bg-soft px-3 py-1 text-xs text-ink">
                <span className="truncate">
                  {editing
                    ? "Editing message"
                    : "Replying to " + replyText(replyTo ?? undefined)}
                </span>
                <Button
                  isIconOnly
                  variant="ghost"
                  size="sm"
                  aria-label="Cancel edit or reply"
                  onPress={() => {
                    if (editing) {
                      setContent("");
                      mentions.reset();
                    }
                    setPreview(false);
                    setEditing(null);
                    setReplyTo(null);
                  }}
                >
                  <X className="size-3.5" />
                </Button>
              </div>
            )}
            {!editing && !!files.length && (
              <ul
                aria-label="Selected attachments"
                className="flex flex-wrap gap-2 px-3 pt-2"
              >
                {files.map((file) => (
                  <li
                    key={file.id}
                    className="flex max-w-full min-w-0 items-center gap-1.5 rounded-control border border-border bg-surface px-2 py-1 text-xs"
                  >
                    <FileText
                      aria-hidden="true"
                      className="size-3.5 shrink-0 text-ink"
                    />
                    <div className="min-w-0">
                      <span className="block truncate">{file.file.name}</span>
                      <span
                        role="status"
                        className={
                          file.status === "failed"
                            ? "block text-danger"
                            : "block text-muted"
                        }
                      >
                        {file.status === "uploading"
                          ? "Uploading…"
                          : file.status === "ready"
                            ? "Ready to send"
                            : file.error}
                      </span>
                    </div>
                    {file.status === "failed" && (
                      <button
                        type="button"
                        className="shrink-0 text-ink"
                        onClick={() => {
                          if (uploadDraftId.current)
                            void stageFile(file, uploadDraftId.current);
                        }}
                      >
                        Retry
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label={`Remove ${file.file.name}`}
                      disabled={busy}
                      onClick={() => removeFile(file.id)}
                    >
                      <X className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div
              className={styles.formatToolbar}
              role="group"
              aria-label="Text formatting"
            >
              {(
                [
                  ["bold", "Bold", Bold],
                  ["italic", "Italic", Italic],
                  ["strike", "Strikethrough", Strikethrough],
                  ["code", "Monospace", Code],
                ] as const
              ).map(([format, label, Icon]) => (
                <button
                  type="button"
                  key={format}
                  aria-label={label}
                  title={label}
                  disabled={busy || preview}
                  onPointerDown={(event) => {
                    if (event.pointerType === "mouse") event.preventDefault();
                  }}
                  onClick={() => applyFormat(format)}
                  className={`${styles.messageAction} disabled:opacity-50`}
                >
                  <Icon aria-hidden="true" className="size-4" />
                </button>
              ))}
              <button
                type="button"
                aria-label="Mention someone"
                title="Mention someone"
                disabled={busy || preview || mentions.draft.length >= 30}
                onMouseDown={(event) => event.preventDefault()}
                onClick={mentions.openPicker}
                className={`${styles.messageAction} disabled:opacity-50`}
              >
                <AtSign aria-hidden="true" className="size-4" />
              </button>
              <button
                type="button"
                aria-pressed={preview}
                disabled={(!preview && !content.trim()) || busy}
                className="ms-auto rounded-control px-2 py-1 text-xs font-medium text-ink hover:bg-soft focus-visible:outline-2 focus-visible:outline-ink disabled:opacity-50"
                onClick={() => {
                  mentions.close();
                  setPreview(!preview);
                  if (preview)
                    requestAnimationFrame(() => composer.current?.focus());
                }}
              >
                {preview ? "Back to editing" : "Preview"}
              </button>
            </div>
            {preview ? (
              <ScrollArea
                className={styles.composerEditor}
                viewportProps={{ "aria-label": "Message preview" }}
                viewportClassName={`${styles.message} ${styles.composerInput} whitespace-pre-wrap`}
              >
                <FormattedMessage
                  text={content}
                  mentions={mentions.draft}
                  viewerId={me}
                />
              </ScrollArea>
            ) : (
              <div className={styles.composerEditor}>
                <textarea
                  ref={composer}
                  disabled={busy}
                  aria-label="Message"
                  aria-autocomplete="list"
                  aria-controls={mentions.open ? mentions.id : undefined}
                  aria-activedescendant={
                    mentions.open && mentions.people[mentions.selected]
                      ? `${mentions.id}-${mentions.selected}`
                      : undefined
                  }
                  placeholder={`Message ${threadName}`}
                  rows={1}
                  maxLength={40000}
                  value={content}
                  onChange={(event) => {
                    mentions.change(
                      event.target.value,
                      event.target.selectionStart,
                      event.target.selectionEnd,
                    );
                    composerTyping.change(event.target.value);
                  }}
                  onPaste={(event) => {
                    const clipboard = event.clipboardData;
                    const pasted = clipboard.files.length
                      ? Array.from(clipboard.files)
                      : Array.from(clipboard.items).flatMap((item) => {
                          const file =
                            item.kind === "file" ? item.getAsFile() : null;
                          return file ? [file] : [];
                        });
                    if (!pasted.length) return;
                    event.preventDefault();
                    if (editing) {
                      setError(
                        "Finish editing this message before pasting an attachment.",
                      );
                      return;
                    }
                    selectFiles(pasted);
                  }}
                  onSelect={(event) =>
                    mentions.find(
                      event.currentTarget.value,
                      event.currentTarget.selectionStart,
                      event.currentTarget.selectionEnd,
                    )
                  }
                  onBlur={() => {
                    mentions.close();
                    composerTyping.stop();
                  }}
                  className={`${styles.composerInput} ws-scroll-viewport`}
                  onKeyDown={(event) => {
                    if (mentions.handleKey(event)) return;
                    if (
                      (event.metaKey || event.ctrlKey) &&
                      !event.nativeEvent.isComposing
                    ) {
                      const key = event.key.toLowerCase();
                      if (key === "b" || key === "i") {
                        event.preventDefault();
                        applyFormat(key === "b" ? "bold" : "italic");
                        return;
                      }
                    }
                    if (
                      event.key === "Enter" &&
                      !event.shiftKey &&
                      !event.nativeEvent.isComposing
                    ) {
                      event.preventDefault();
                      event.currentTarget.form?.requestSubmit();
                    }
                  }}
                />
                <ScrollRail target={composer} contentVersion={content} />
              </div>
            )}
            <div className={styles.composerActions}>
              <ComposerEmojiPicker
                userId={me}
                disabled={busy || preview}
                onOpen={mentions.close}
                onInsert={insertEmoji}
              />
              {!editing && (
                <>
                  <input
                    ref={picker}
                    type="file"
                    multiple
                    hidden
                    onChange={(event) => {
                      selectFiles(Array.from(event.currentTarget.files ?? []));
                      event.currentTarget.value = "";
                    }}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    isIconOnly
                    aria-label="Attach files"
                    className={styles.headerButton}
                    isDisabled={busy || files.length >= 4}
                    onPress={() => picker.current?.click()}
                  >
                    <Paperclip aria-hidden="true" className="size-4" />
                  </Button>
                </>
              )}
              {!preview && (
                <span className={styles.composerHint}>
                  {editing ? "Enter to save" : "Enter to send"} · Shift + Enter
                  for a new line
                </span>
              )}
              <Button
                type="submit"
                variant="primary"
                size="sm"
                className={styles.sendButton}
                isPending={busy}
                isDisabled={
                  waitingForFiles ||
                  (!content.trim() && (editing !== null || !files.length))
                }
                aria-label={editing ? "Save edit" : "Send message"}
              >
                {editing ? "Save" : "Send"}
                <Send aria-hidden="true" className="size-3.5" />
              </Button>
            </div>
          </div>
        </form>
      </footer>
      <ChatMessagePanel
        open={panelOpen}
        panel={panel}
        onOpenChange={setPanelOpen}
        onPanelChange={setPanel}
        url={url}
        apiBase={apiBase}
        me={me}
        revision={
          version +
          revision +
          (panel.kind === "pins" ? pinsRevision : panelRevision)
        }
        pinPending={pinPending}
        pinError={pinError}
        togglePin={(message) => void togglePin(message)}
      />
      {supportsSettings && (
        <ConversationSettings
          open={settings !== null}
          onOpenChange={(open) => {
            if (!open) setSettings(null);
          }}
          initialSection={settings ?? "Members"}
          canManage={canEdit}
          chat={chat}
          url={url}
          people={people}
          onUpdate={onConversationUpdate}
        />
      )}
      <AlertDialog>
        <AlertDialog.Backdrop
          isOpen={deleting !== null}
          onOpenChange={(open) => {
            if (!open && !deleteBusy) setDeleting(null);
          }}
        >
          <AlertDialog.Container>
            <AlertDialog.Dialog className="sm:max-w-100">
              <AlertDialog.Header className="py-4!">
                <AlertDialog.Heading className="text-base!">
                  Delete this message?
                </AlertDialog.Heading>
              </AlertDialog.Header>
              <AlertDialog.Body>
                <p>
                  Everyone in the conversation will see that the message was
                  deleted.
                </p>
                {deleteError && (
                  <p role="alert" className="mt-2 text-sm text-danger">
                    {deleteError}
                  </p>
                )}
              </AlertDialog.Body>
              <AlertDialog.Footer>
                <Button
                  data-ws-close
                  variant="tertiary"
                  size="sm"
                  isDisabled={deleteBusy}
                >
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  isPending={deleteBusy}
                  onPress={() => {
                    if (deleting) void remove(deleting);
                  }}
                >
                  Delete message
                </Button>
              </AlertDialog.Footer>
            </AlertDialog.Dialog>
          </AlertDialog.Container>
        </AlertDialog.Backdrop>
      </AlertDialog>
    </section>
  );
}
