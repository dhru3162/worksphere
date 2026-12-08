"use client";

import { Button } from "@heroui/react";
import { Camera, UserPlus } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Modal } from "worksphere-ui/modal";
import { UserAvatar } from "../../../components/ui/user-avatar";
import { useAuth } from "../../../hooks/use-auth";
import { apiClient } from "../../../lib/api-client";
import { chatErrorMessage } from "../../../lib/chat-error";
import { MemberSearch } from "./chat-member-picker";
import {
  type Conversation,
  type ConversationUpdate,
  type Person,
} from "./chat-conversation";
import { ConversationPhoto } from "./conversation-photo";
import { useConversationPeople } from "./use-conversation-people";
import { useFileDrop } from "./use-file-drop";
import styles from "./chat.module.scss";

type SettingsProps = {
  chat: Conversation;
  url: string;
  people: ReadonlyMap<string, Person>;
  onUpdate: (update: ConversationUpdate) => void;
  initialSection: "Details" | "Members";
  canManage: boolean;
};

type RosterPage = { items: Conversation["members"]; nextCursor: string | null };

export function ConversationSettings({
  open,
  onOpenChange,
  ...settings
}: SettingsProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Modal isOpen={open} onOpenChange={onOpenChange}>
      <Modal.Backdrop>
        <Modal.Container scroll="inside">
          <Modal.Dialog>
            <Modal.CloseTrigger />
            <SettingsContent {...settings} />
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}

function SettingsContent({
  chat,
  url,
  people,
  onUpdate,
  initialSection,
  canManage,
}: SettingsProps) {
  const { user } = useAuth();
  const publicChannel = chat.kind === "PUBLIC";
  const channel = chat.kind !== "GROUP";
  const label = channel ? "Channel" : "Group";
  const [section, setSection] = useState(initialSection);
  const [name, setName] = useState(chat.name ?? "");
  const [query, setQuery] = useState("");
  const [memberLimit, setMemberLimit] = useState(20);
  const [pendingRemoval, setPendingRemoval] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [roster, setRoster] = useState<RosterPage>();
  const [rosterError, setRosterError] = useState(false);
  const [rosterRevision, setRosterRevision] = useState(0);
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean }>();
  const photoInput = useRef<HTMLInputElement>(null);
  const photoUrl = url + "/photo";
  const photoDrop = useFileDrop((files) => {
    const [file] = files;
    if (files.length !== 1 || !file) {
      setFeedback({ text: "Drop one photo at a time.", error: true });
      return;
    }
    upload(file);
  }, busy !== null);
  const candidates = useConversationPeople(
    url,
    publicChannel && section === "Members" && (canManage || query.trim())
      ? query.trim().slice(0, 100)
      : null,
    rosterRevision,
  );

  useEffect(() => {
    if (!publicChannel || section !== "Members") return;
    const controller = new AbortController();
    void apiClient<RosterPage>(url + "/members", {
      signal: controller.signal,
      skipDedup: true,
    }).then(
      (page) => {
        if (!controller.signal.aborted) {
          setRoster(page);
          setRosterError(false);
        }
      },
      () => {
        if (!controller.signal.aborted) setRosterError(true);
      },
    );
    return () => controller.abort();
  }, [publicChannel, section, url, rosterRevision]);

  async function moreMembers() {
    if (!roster?.nextCursor || busy) return;
    setBusy("roster");
    try {
      const page = await apiClient<RosterPage>(
        url + "/members?" + new URLSearchParams({ after: roster.nextCursor }),
      );
      const items = new Map(
        [...roster.items, ...page.items].map((item) => [item.userId, item]),
      );
      setRoster({ items: [...items.values()], nextCursor: page.nextCursor });
    } catch {
      setFeedback({ error: true, text: "Couldn’t load more members." });
    } finally {
      setBusy(null);
    }
  }

  async function run(
    action: string,
    success: string,
    request: () => Promise<ConversationUpdate>,
  ) {
    if (busy) return;
    setBusy(action);
    setFeedback(undefined);
    try {
      const update = await request();
      if (Object.keys(update).length) onUpdate(update);
      setFeedback({ text: success });
    } catch (error) {
      setFeedback({
        text: chatErrorMessage(
          error,
          "We couldn’t save your changes. Please try again.",
        ),
        error: true,
      });
    } finally {
      setBusy(null);
    }
  }

  function rename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextName = name.trim();
    if (!nextName || nextName === chat.name) return;
    void run("name", "Name saved.", () =>
      apiClient(url, {
        method: "PATCH",
        body: JSON.stringify({ name: nextName }),
      }),
    );
  }

  function upload(file: File) {
    if (file.size > 5 * 1024 * 1024) {
      setFeedback({ text: "Choose a photo up to 5 MB.", error: true });
      return;
    }
    const body = new FormData();
    body.append("photo", file);
    void run("photo", "Photo updated.", () =>
      apiClient(photoUrl, {
        method: "POST",
        body,
      }),
    );
  }

  function changeMember(person: Person, add: boolean) {
    void run(
      person.id,
      add ? `${person.name} added.` : `${person.name} removed.`,
      async () => {
        const next = await apiClient<Pick<Conversation, "members">>(
          url + "/members" + (add ? "" : "/" + encodeURIComponent(person.id)),
          {
            method: add ? "POST" : "DELETE",
            body: add ? JSON.stringify({ userId: person.id }) : undefined,
          },
        );
        setPendingRemoval(null);
        if (publicChannel) {
          setRosterRevision((revision) => revision + 1);
          return {};
        }
        return { members: next.members };
      },
    );
  }

  const search = query.trim().toLocaleLowerCase();
  const matches = (name: string) => name.toLocaleLowerCase().includes(search);
  const rosterMembers = publicChannel
    ? [
        ...new Map(
          [
            ...(roster?.items ?? []),
            ...candidates.people
              .filter((person) => person.inRoster)
              .map(({ id, name }) => ({
                userId: id,
                lastReadKey: null,
                user: { name },
              })),
          ].map((member) => [member.userId, member]),
        ).values(),
      ]
    : chat.members;
  const memberIds = new Set(rosterMembers.map(({ userId }) => userId));
  const members =
    section === "Members"
      ? rosterMembers
          .filter(({ user }) => matches(user.name))
          .sort(
            (a, b) =>
              Number(b.userId === chat.ownerId) -
                Number(a.userId === chat.ownerId) ||
              a.user.name.localeCompare(b.user.name),
          )
      : [];
  const available =
    section === "Members" && canManage
      ? publicChannel
        ? candidates.people.filter(
            (person) => !person.inRoster && !memberIds.has(person.id),
          )
        : Array.from(people.values()).filter(
            (person) => !memberIds.has(person.id) && matches(person.name),
          )
      : [];

  return (
    <>
      <Modal.Header className={styles.settingsHeader}>
        <Modal.Heading className="text-base!">
          {section === "Details"
            ? `Edit ${label.toLowerCase()}`
            : `${label} members`}
        </Modal.Heading>
        <p className="truncate text-xs text-muted">{chat.name}</p>
      </Modal.Header>
      {canManage && (
        <div
          className={styles.settingsSections}
          role="group"
          aria-label="Conversation settings sections"
        >
          {(["Details", "Members"] as const).map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={section === item}
              onClick={() => {
                setSection(item);
                setFeedback(undefined);
              }}
            >
              {item}
              {item === "Members" && !publicChannel && (
                <span className={styles.settingsCount}>
                  {chat.members.length}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
      <Modal.Body className={styles.settingsBody}>
        {feedback && (
          <p
            role={feedback.error ? "alert" : "status"}
            className={
              feedback.error ? styles.settingsError : styles.settingsFeedback
            }
          >
            {feedback.text}
          </p>
        )}
        {section === "Details" && canManage ? (
          <>
            <div
              className={styles.photoSettings}
              data-drop-active={photoDrop.over}
              {...photoDrop.handlers}
            >
              <ConversationPhoto
                endpoint={photoUrl}
                version={chat.photoVersion}
                large
              />
              <div className="min-w-0 space-y-2">
                <p className="text-sm font-medium text-foreground">
                  {label} photo
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={photoInput}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    hidden
                    onChange={(event) => {
                      const file = event.currentTarget.files?.[0];
                      event.currentTarget.value = "";
                      if (file) upload(file);
                    }}
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    isPending={busy === "photo"}
                    isDisabled={busy !== null}
                    onPress={() => photoInput.current?.click()}
                  >
                    <Camera aria-hidden="true" className="size-4" />
                    {chat.photoVersion ? "Change photo" : "Upload photo"}
                  </Button>
                  {chat.photoVersion && (
                    <Button
                      size="sm"
                      variant="ghost"
                      isPending={busy === "remove-photo"}
                      isDisabled={busy !== null}
                      onPress={() =>
                        void run("remove-photo", "Photo removed.", () =>
                          apiClient(photoUrl, { method: "DELETE" }),
                        )
                      }
                    >
                      Remove
                    </Button>
                  )}
                </div>
                <p className="text-xs text-muted">
                  {photoDrop.over
                    ? "Drop to set the conversation photo"
                    : "Drop a JPEG, PNG or WebP here · Up to 5 MB"}
                </p>
              </div>
            </div>
            <form onSubmit={rename} className="grid gap-2">
              <label className="grid gap-2 text-sm font-medium text-foreground">
                {label} name
                <input
                  className={styles.settingsInput}
                  maxLength={100}
                  required
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </label>
              <Button
                className="justify-self-end"
                type="submit"
                variant="primary"
                size="sm"
                isPending={busy === "name"}
                isDisabled={
                  busy !== null || !name.trim() || name.trim() === chat.name
                }
              >
                Save name
              </Button>
            </form>
            {chat.kind === "PUBLIC" && (
              <p className="text-xs text-muted">
                Everyone in the workspace can access this public channel.
              </p>
            )}
          </>
        ) : (
          <>
            {!canManage && (
              <p className="text-xs text-muted">
                The conversation owner and workspace admins can manage members.
              </p>
            )}
            {publicChannel && (
              <p className="text-xs text-muted">
                The roster tracks channel members. Everyone in the workspace can
                still open this public channel.
              </p>
            )}
            <MemberSearch
              value={query}
              onChange={(value) => {
                setQuery(value);
                setMemberLimit(20);
                setPendingRemoval(null);
              }}
            />
            {canManage && (
              <section
                className="space-y-2"
                aria-labelledby="settings-add-members"
              >
                <h3
                  id="settings-add-members"
                  className="text-sm font-semibold text-foreground"
                >
                  Add members
                </h3>
                {publicChannel && (candidates.loading || candidates.error) ? (
                  <p role="status" className="text-sm text-muted">
                    {candidates.error || "Finding people…"}
                  </p>
                ) : available.length ? (
                  <ul className={styles.settingsMembersList}>
                    {available.slice(0, search ? 12 : 5).map((person) => (
                      <li key={person.id} className={styles.settingsMember}>
                        <UserAvatar
                          size="sm"
                          name={person.name}
                          src={
                            person.avatarUrl ?? people.get(person.id)?.avatarUrl
                          }
                        />
                        <span className="min-w-0 flex-1 truncate text-sm text-foreground">
                          {person.name}
                        </span>
                        <Button
                          size="sm"
                          variant="secondary"
                          isPending={busy === person.id}
                          isDisabled={busy !== null}
                          onPress={() => changeMember(person, true)}
                          aria-label={`Add ${person.name}`}
                        >
                          <UserPlus className="size-3.5" aria-hidden="true" />{" "}
                          Add
                        </Button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted">
                    {search
                      ? "No available members match your search."
                      : publicChannel
                        ? "Search for people to add."
                        : "All available workspace members have been added."}
                  </p>
                )}
                {available.length > (search ? 12 : 5) && (
                  <p className="text-xs text-muted">
                    Search to find more available members.
                  </p>
                )}
              </section>
            )}
            <section
              className="space-y-2"
              aria-labelledby="settings-current-members"
            >
              <h3
                id="settings-current-members"
                className="text-sm font-semibold text-foreground"
              >
                Current members
              </h3>
              {rosterError && (
                <p role="alert" className="text-sm text-danger">
                  Couldn’t load channel members.{" "}
                  <button
                    type="button"
                    className="text-ink underline"
                    onClick={() =>
                      setRosterRevision((revision) => revision + 1)
                    }
                  >
                    Try again
                  </button>
                </p>
              )}
              {publicChannel && !roster ? (
                !rosterError && (
                  <p role="status" className="text-sm text-muted">
                    Loading members…
                  </p>
                )
              ) : members.length ? (
                <ul className={styles.settingsMembersList}>
                  {members.slice(0, memberLimit).map((member) => {
                    const owner = member.userId === chat.ownerId;
                    const person = {
                      id: member.userId,
                      name: member.user.name,
                    };
                    return (
                      <li key={member.userId} className={styles.settingsMember}>
                        <UserAvatar
                          size="sm"
                          name={person.name}
                          src={
                            member.userId === user?.id
                              ? user.avatarUrl
                              : people.get(person.id)?.avatarUrl
                          }
                        />
                        <span className="min-w-0 flex-1 truncate text-sm text-foreground">
                          {person.name}
                        </span>
                        {owner ? (
                          <span className={styles.settingsCount}>Owner</span>
                        ) : !canManage ||
                          person.id === user?.id ? null : pendingRemoval ===
                          person.id ? (
                          <div className="flex items-center gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              isDisabled={busy !== null}
                              onPress={() => setPendingRemoval(null)}
                            >
                              Cancel
                            </Button>
                            <Button
                              size="sm"
                              variant="danger-soft"
                              isPending={busy === person.id}
                              isDisabled={busy !== null}
                              onPress={() => changeMember(person, false)}
                              aria-label={`Confirm removal of ${person.name}`}
                            >
                              Remove
                            </Button>
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            variant="ghost"
                            isDisabled={busy !== null}
                            onPress={() => setPendingRemoval(person.id)}
                            aria-label={`Remove ${person.name}`}
                          >
                            Remove
                          </Button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-sm text-muted">
                  No current members match your search.
                </p>
              )}
              {members.length > memberLimit && (
                <Button
                  size="sm"
                  variant="ghost"
                  onPress={() => setMemberLimit((count) => count + 20)}
                >
                  Show more members
                </Button>
              )}
              {publicChannel && roster?.nextCursor && (
                <Button
                  size="sm"
                  variant="ghost"
                  isPending={busy === "roster"}
                  isDisabled={busy !== null}
                  onPress={() => void moreMembers()}
                >
                  Load next roster page
                </Button>
              )}
            </section>
          </>
        )}
      </Modal.Body>
    </>
  );
}
