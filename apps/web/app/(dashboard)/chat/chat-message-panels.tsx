"use client";

import { Button } from "@heroui/react";
import { ArrowLeft, Pin, PinOff } from "lucide-react";
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { Modal } from "worksphere-ui/modal";
import { ChatAttachment } from "./chat-attachment";
import type { Message } from "./chat-message";
import { FormattedMessage } from "./message-format";
import { useMessagePage } from "./use-message-page";
import styles from "./chat.module.scss";

const date = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

type MessagePanel =
  { kind: "pins" } | { kind: "context"; id: string; fromPins: boolean };
export type { MessagePanel };

function MessagePreview({
  message,
  me,
  sender,
  footer,
}: {
  message: Message;
  me: string;
  sender: string;
  footer?: ReactNode;
}) {
  return (
    <>
      <div className="flex flex-wrap items-baseline gap-x-2 text-xs text-muted">
        <span className="font-semibold text-foreground">{sender}</span>
        <time dateTime={message.createdAt}>
          {date.format(new Date(message.createdAt))}
        </time>
      </div>
      {message.deletedAt ? (
        <p className="text-sm italic text-muted">Message deleted</p>
      ) : (
        message.content && (
          <p className="whitespace-pre-wrap break-words text-sm text-foreground">
            <FormattedMessage
              text={message.content}
              mentions={message.mentions}
              viewerId={me}
            />
          </p>
        )
      )}
      {footer}
    </>
  );
}

export function ChatMessagePanel({
  open,
  panel,
  onOpenChange,
  onPanelChange,
  url,
  apiBase,
  me,
  revision,
  pinPending,
  pinError,
  togglePin,
}: {
  open: boolean;
  panel: MessagePanel;
  onOpenChange: (open: boolean) => void;
  onPanelChange: (panel: MessagePanel) => void;
  url: string;
  apiBase: string;
  me: string;
  revision: number;
  pinPending: string | null;
  pinError: string;
  togglePin: (message: Message) => void;
}) {
  const pins = panel.kind === "pins";
  const anchor = useRef<HTMLLIElement>(null);
  const shownAnchor = useRef("");
  const endpoint = open
    ? url + (pins ? "/pins" : "/messages/" + panel.id + "/context")
    : null;
  const page = useMessagePage(endpoint, revision);
  useEffect(() => {
    if (!open || panel.kind !== "context") {
      shownAnchor.current = "";
      return;
    }
    if (anchor.current && shownAnchor.current !== panel.id) {
      shownAnchor.current = panel.id;
      anchor.current.scrollIntoView({ block: "center" });
    }
  }, [open, panel, page.page]);
  const names = useMemo(
    () => new Map(page.page?.senders.map(({ id, name }) => [id, name])),
    [page.page],
  );
  const sender = (id: string) =>
    id === me ? "You" : (names.get(id) ?? "Workspace member");

  return (
    <Modal isOpen={open} onOpenChange={onOpenChange}>
      <Modal.Backdrop>
        <Modal.Container scroll="inside">
          <Modal.Dialog>
            <Modal.CloseTrigger />
            <Modal.Header className={styles.settingsHeader}>
              <Modal.Heading className="text-base!">
                {pins ? "Pinned messages" : "Message context"}
              </Modal.Heading>
            </Modal.Header>
            <Modal.Body className={styles.settingsBody}>
              {panel.kind === "context" && panel.fromPins && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="self-start"
                  onPress={() => onPanelChange({ kind: "pins" })}
                >
                  <ArrowLeft className="size-4" aria-hidden="true" /> Back to
                  pins
                </Button>
              )}
              {page.loading && (
                <p role="status" className="text-sm text-muted">
                  Loading {pins ? "pins" : "message context"}…
                </p>
              )}
              {(page.error || pinError) && (
                <p role="alert" className="text-sm text-danger">
                  {page.error || pinError}
                </p>
              )}
              {!page.loading &&
                !page.error &&
                !page.page?.items.length &&
                pins && (
                  <p className="text-sm text-muted">No pinned messages yet.</p>
                )}
              <ul className="space-y-2">
                {page.page?.items.map((message) => (
                  <li
                    key={message.id}
                    ref={
                      panel.kind === "context" && panel.id === message.id
                        ? anchor
                        : undefined
                    }
                    className={styles.resultItem}
                    data-anchor={
                      panel.kind === "context" && panel.id === message.id
                    }
                  >
                    <MessagePreview
                      message={message}
                      me={me}
                      sender={sender(message.senderId)}
                      footer={
                        message.attachments?.length ? (
                          pins ? (
                            <p className="truncate text-xs text-muted">
                              {message.attachments
                                .map((file) => file.fileName)
                                .join(", ")}
                            </p>
                          ) : (
                            <div className="flex min-w-0 flex-wrap gap-2">
                              {message.attachments.map((file) => (
                                <ChatAttachment
                                  key={file.id}
                                  file={file}
                                  apiBase={apiBase}
                                  endpoint={
                                    url +
                                    "/messages/" +
                                    message.id +
                                    "/attachments/" +
                                    file.id
                                  }
                                />
                              ))}
                            </div>
                          )
                        ) : undefined
                      }
                    />
                    {pins && (
                      <p className="text-xs text-muted">
                        Pinned by{" "}
                        {message.pin ? sender(message.pin.userId) : "a member"}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      {pins && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onPress={() =>
                            onPanelChange({
                              kind: "context",
                              id: message.id,
                              fromPins: true,
                            })
                          }
                        >
                          View context
                        </Button>
                      )}
                      {!message.deletedAt && (
                        <Button
                          size="sm"
                          variant="ghost"
                          isPending={pinPending === message.id}
                          isDisabled={pinPending !== null}
                          onPress={() => togglePin(message)}
                        >
                          {message.pin ? (
                            <PinOff className="size-3.5" aria-hidden="true" />
                          ) : (
                            <Pin className="size-3.5" aria-hidden="true" />
                          )}{" "}
                          {message.pin ? "Unpin" : "Pin"}
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
              {page.page?.nextCursor && (
                <Button
                  size="sm"
                  variant="secondary"
                  className="self-start"
                  isPending={page.loadingMore}
                  onPress={() => void page.loadMore()}
                >
                  Load more pins
                </Button>
              )}
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
