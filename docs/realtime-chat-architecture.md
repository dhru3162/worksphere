# WorkSphere real-time chat architecture

## Scope

Chat is part of the NestJS modular monolith. Open **Chat** in the workspace sidebar. The dashboard includes workspace direct messages, groups, public and private channels, and one conversation per existing project. Text messages support replies, sender edits and deletion, and paginated history. Group and private-channel owners can manage participants. Read progress is stored per member and visible in direct messages.

This design adapts the supplied proposal by using REST for durable writes and Socket.IO for live change signals. Both clients and reconnecting tabs read the same authorized REST history. A missed live event does not lose a message.

```mermaid
flowchart LR
  Web["WorkSphere chat UI"] -->|"HTTPS /api/v1"| Chat["NestJS Chat module"]
  Chat -->|"authorized change signals"| Web
  Chat --> PG["PostgreSQL / Prisma"]
  Chat --> Mongo["MongoDB / Mongoose"]
  Chat <-->|"change signals only"| Redis["Redis Pub/Sub"]
```

## Data and authorization

- PostgreSQL stores conversation identity, scope, explicit participants and monotonic read cursors. The workspace and sorted participant IDs uniquely identify a direct conversation. A unique project ID gives each project one chat.
- An active workspace membership is required for all traffic. A project chat additionally requires current project membership or project ownership. Private channels, groups, and direct messages require explicit participation. Workspace owners and admins may create channels. Group and private-channel owners manage explicit membership. Rejoining restores access to the full retained history.
- MongoDB stores messages. The compound `conversationId, createdAt, _id` index supports stable pagination. The partial unique index on `conversationId, senderId, clientMessageId` makes message retries idempotent and preserves compatibility with older message documents. Deletes leave a tombstone so replies and pagination remain stable.
- A reply stores the ID of the exact message it quotes. An existing reply can be quoted again. The target must be an active message in the same conversation.
- Chat requires an access JWT tied to an active WorkSphere session. The live connection also checks the configured web origin. It revalidates expiration, token version, account and session status, and conversation access before notifying a recipient.
- Socket.IO carries conversation IDs as invalidation signals. Message content is fetched through REST. Redis Pub/Sub relays across API instances, then each instance checks access for its local sockets. Redis is ephemeral. The client reconciles on connect and periodically to cover dropped signals.

## HTTP contract

All paths below are relative to `/api/v1/workspaces/{workspaceId}/chat`. Use the normal WorkSphere bearer token and response envelope. The request DTOs appear in Swagger under **Chat** at `/api/docs`.

| Method | Path | Input or result |
| --- | --- | --- |
| GET | `/directory` | Active workspace contacts and accessible projects |
| GET | `/unread` | Total unread messages and messages that mention you across accessible conversations |
| GET | `/presence?ids={id1,id2}` | Availability, online lease and unexpired status message for up to 100 visible workspace members |
| PATCH | `/status` | Set your workspace availability and optional custom status message with `{ availability, text, expiresAt }` |
| GET | `/conversations?after={id}` | Conversation page with `items`, per-conversation `unreadCount` and `latestMessage`, and `nextCursor` |
| GET | `/conversations?recent=1&search={name}&after={cursor}` | Up to 40 matching conversations ordered by activity. Search and cursor are optional |
| GET | `/conversations?ids={ids}` | Latest summaries for up to 20 accessible conversations |
| POST | `/conversations` | `kind`, optional `name`, `memberIds`, or `projectId` |
| PATCH | `/conversations/{id}` | Rename a managed group or channel with `{ name }` |
| POST | `/conversations/{id}/photo` | Replace the photo with the multipart field `photo`. Returns the new `photoVersion` |
| DELETE | `/conversations/{id}/photo` | Remove the photo. Returns `{ photoVersion: null }` |
| GET | `/conversations/{id}/photo/{version}` | Read the current WebP photo with workspace and conversation access |
| POST | `/conversations/{id}/members` | `{ userId }` |
| DELETE | `/conversations/{id}/members/{userId}` | Updated conversation |
| GET | `/conversations/{id}/members?after={userId}` | Public channel roster page |
| GET | `/conversations/{id}/people?search={name}` | Up to 12 people eligible for mentions. Public channel results include roster membership |
| GET | `/conversations/{id}/messages?before={id}` | Up to 50 items newest first, sender names, and next cursor |
| GET | `/conversations/{id}/messages/search?q={terms}&before={id}` | Indexed search of message text and attachment names in an accessible conversation |
| GET | `/conversations/{id}/messages/{messageId}/context` | Selected message with up to eight messages on either side |
| GET | `/conversations/{id}/pins?after={cursor}` | Shared pinned messages in newest-pin order |
| PUT / DELETE | `/conversations/{id}/messages/{messageId}/pin` | Pin or unpin a message for everyone who can access the conversation |
| PUT | `/conversations/{id}/messages/{messageId}/reactions` | Set your reaction with `{ kind, active }`. Returns the message ID and its reaction summaries |
| GET | `/conversations/{id}/reactions?ids={messageIds}` | Updated summaries for up to 20 comma-separated message IDs |
| POST | `/conversations/{id}/messages` | `{ clientMessageId, content?, replyTo?, attachmentIds? }` |
| POST | `/conversations/{id}/attachments/stage` | Multipart `draftId` and `file`; returns a private staged attachment ID |
| POST | `/conversations/{id}/attachments` | Multipart message with `clientMessageId`, `files`, optional `content` and `replyTo` |
| GET | `/conversations/{id}/messages/{messageId}/attachments/{attachmentId}` | Authorized binary download |
| POST | `/conversations/{id}/messages/{messageId}/attachments/{attachmentId}/media/ticket` | Issue a short-lived ticket for inline viewing or download |
| GET | `/conversations/{id}/messages/{messageId}/attachments/{attachmentId}/media/thumbnail` | Get a blurred thumbnail, generating and caching one for an older photo when possible |
| GET | `/conversations/{id}/messages/{messageId}/attachments/{attachmentId}/media?ticket={ticket}` | Stream authorized bytes with HTTP `Range` support |
| PATCH | `/conversations/{id}/messages/{messageId}` | `{ content }` |
| DELETE | `/conversations/{id}/messages/{messageId}` | Message tombstone |
| PATCH | `/conversations/{id}/read` | `{ messageId }`; response includes whether the cursor advanced |

Message bodies contain nonblank plain text up to 40,000 UTF-16 code units by default, subject to the HTTP JSON body limit. Clients generate a UUID v4 once per send attempt and reuse it on retry. The send response is the persisted message. Replies target original messages and any history cursor must resolve inside the requested conversation.

Messages include reaction summaries with `kind`, `count`, and `reacted` for the current viewer. A unique MongoDB index allows one record per conversation, message, person, and emoji. Setting the same reaction state again is idempotent. Reads aggregate only the requested message page or ID batch. Deleted messages do not expose reactions.

## Socket contract

Connect to namespace `/chat` on the API origin with a WebSocket transport and Socket.IO's default `/socket.io` path. Supply `{ token, workspaceId }` through Socket.IO handshake auth. The server sends `chat:changed` with `{ conversationId }` after committed conversation or message changes. Removed members receive a signal so their clients can drop the conversation. A reconnect reloads the conversation list and message history.

Message changes include `messageId` so an open thread can read just that message. Pin changes and deletions include `pinsChanged` so an open Pins panel only refreshes when its contents may have changed.

- `chat:watch` takes a conversation ID or `null`. Each socket watches at most one conversation after the API verifies both the session and conversation access. The API rechecks watched access during its session sweep and removes explicitly revoked members from the local subscription when it processes the change.
- `chat:typing` accepts `{ conversationId, active }` for the watched conversation. The event contains the authenticated sender ID, a per-connection source ID, and a sequence number. It carries no draft text. The browser sends a pulse at most every two seconds and stops on idle, blur or send. The server sends the remaining display time with each event, capped at five seconds. Receivers combine activity across a person's devices.
- Conversation-scoped Redis Pub/Sub routes typing between API instances. Socket.IO queues start and stop events on connected sockets. Repeated heartbeats can be dropped if the receiver is busy. A node replays up to 32 still-active sources it has already seen when an authorized socket opens the conversation. Redis multiplexes subscriptions on one connection per API instance, and typing delivery stays scoped to the local watchers for that conversation.
- `chat:presence` sends a workspace member ID after a status change or the first connection opening or last connection closing. The browser refreshes only if that person's avatar is visible. Events coalesce over 100 ms. A visible chat page also checks at two-second intervals to recover missed events and expired leases, with reads bounded to 100 observed people.
- `chat:activity-config` supplies the server's `idleTimeoutMs` on connection. The browser sends `chat:activity` with `{ idleForMs }` after real input, when becoming idle, and on reconnect. Reports coalesce over 15 seconds during continued activity at the default timeout. Shorter test timeouts reduce that interval to a third of the idle window. A return from idle is reported immediately. The server validates and bounds elapsed time, derives identity from the socket, and limits immediate Redis updates to once per second per connection.
- `chat:reaction` sends the conversation and message IDs to authorized thread watchers through the existing thread-scoped Redis subscription. The client batches IDs from loaded messages and reads fresh counts without reloading the transcript or changing unread state.

## Availability and custom status

MongoDB stores one availability and optional status message per workspace and user in `chat_statuses`. PostgreSQL remains the source of workspace membership. Each authenticated dashboard or chat socket holds its own three-second Redis lease in a per-user sorted set. API instances renew their connected sockets in batches every second using Redis server time. Disconnect removes only that socket's lease, so other tabs and devices keep the user online. Socket.IO pings every two seconds with a two-second timeout. Expired connections are excluded from reads even while another socket renews the key. This targets presence changes within three to five seconds under normal network and server conditions. A Redis read failure produces unknown connectivity. Status messages support up to 120 characters and can clear in an hour, at the end of the user's local day, in a week or on removal. An expired message is removed from API responses while the availability choice remains.

An additional sorted set tracks each connection's active lease. Its expiry is capped at the remaining idle window, so transport heartbeats cannot keep an inactive person Available. Any active tab or device makes the person active. Presence reads include an `idle` flag, and clients display Away when availability is Automatic and every connected session is inactive. Manual Away, Busy, and Focusing remain explicit saved choices. Activity tracking sends elapsed time without keystrokes, pointer coordinates, or message drafts.

Automatic Away defaults to five minutes. Set `CHAT_AUTO_AWAY_SECONDS=15` in the API environment and restart the API for a quick local check, then use `300` for the default. Set availability to Automatic, stop interacting with all windows signed in as that user, and observe from a different account. Input in an original window restores Available. Closing all original windows shows Offline.

## Advanced security and collaboration

The composer loads the packaged emoji dataset on demand and caches it in the browser module. Search text is indexed once per dataset load. Browsing uses continuous labeled category sections; category buttons jump to sections and scrolling updates the selected category. The viewport and short or empty sections maintain a consistent height. Variable-height section rows are virtualized with overscan, so scrolling through the collection keeps the number of mounted buttons bounded. Categories, skin tones, and emoji descriptions use accessible custom tooltips above the floating picker layer. Emoji selection and search do not call the chat API. The message history viewport, conversation list, message editor and formatting preview use the shared WorkSphere scroll rail.

Populated emoji categories flow consecutively without full-page padding; the picker viewport and empty-state height stay consistent. The independent `@repo/emoji-flags` workspace package owns flag rendering, Unicode metadata, SCSS and the local SVG assets. The web app consumes `EmojiFlag` in the picker (including Recently sent) and `renderEmojiFlags` for formatted messages and search highlights. The bundler emits fingerprinted same-origin assets; only rendered images are requested, with lazy loading and Unicode fallback. No CDN requests or flag asset copies in `apps/web/public` are needed. Original Unicode remains in messages and browser preferences. Twemoji 17.0.3 graphics attribution and the CC BY 4.0 license are kept within `packages/emoji-flags`; see its README for the asset update process and [Twemoji source](https://github.com/jdecked/twemoji/tree/v17.0.3).

The composer starts at one line and expands to six lines, capped at 24% of the visible viewport height, including the space remaining above an on-screen keyboard. Width changes and mobile viewport resize events recalculate the editor height; typing only measures the active textarea. Deleting or sending text shrinks it again. At the cap, native textarea scrolling is controlled by the shared rail, whose optional `contentVersion` refreshes geometry for controlled value changes without recreating observers. Formatting, mentions, paste attachments and keyboard shortcuts retain their existing handlers.

The Recently sent category keeps up to 48 distinct emoji graphemes in the browser's `worksphere-chat-emoji` IndexedDB database, keyed by authenticated account ID. It records only successful new message sends, including typed and pasted emojis; selection, failed sends and message edits do not update history. A single read/write transaction merges concurrent tab sends. Opening or refocusing the picker reloads the account's saved history. Storage failures fall back to memory without failing a message. This preference stays on the current browser/device and is removed when its site data is cleared; it does not use the server database or a third-party API.

The [security implementation notes](chat-security-and-collaboration.md) cover session revocation, rate limits, rollout, and the remaining phases from the advanced specification.

## Discovery, unread counts, and file sharing

- Workspace search asks the API for matching people, projects and conversations. Selecting a result opens the existing chat or creates it using conversation uniqueness rules. The sidebar initially asks for the newest page and loads older pages on demand. Live updates request the affected summaries and changed messages by ID while the server checks workspace and conversation access.
- Conversation search uses a MongoDB text index for message text and attachment names. The API creates this index at startup. Results are paginated excerpts. Opening a result fetches nearby context without loading earlier pages or advancing the read cursor.
- Anyone with conversation access can pin or unpin a message. The pin lives on the message in MongoDB, synchronizes through the existing chat change event, and clears when the message is deleted.
- Each list item includes a nullable `latestMessage` with `senderId`, `createdAt`, `kind` (`text`, `attachment`, or `deleted`), and up to 160 characters of `text`. Attachment-only and deleted previews have empty text. The sidebar groups chats by type and sorts each group by its latest activity.
- Each conversation list item includes a nullable `photoVersion`. Photos are square, 160-pixel WebPs stored once per conversation in MongoDB. Uploads accept JPEG, PNG, or WebP files up to 5 MB and 16 megapixels, and the API removes metadata when it re-encodes them. Clients fetch the versioned image only near the viewport. Settings changes use the existing `chat:changed` event.
- Conversation owners and workspace owners or admins can edit accessible groups and channels. Workspace managers must already have access to a private conversation. A public channel’s explicit roster is tracked separately from read receipts. Adding or removing roster members leaves the channel accessible to the workspace.
- Text sends and edits accept up to 30 optional `mentions` containing the recipient ID and UTF-16 `start` and `length` in the trimmed body. The API checks the recipient’s access and the label against the workspace directory before saving the mention. Conversation pages include `mentionCount` for unread messages that mention the viewer. The chat sidebar filters on that count, and the workspace uses it for in-app mention toasts.
- The composer and preview support bold, italic, strikethrough, and inline code. Formatting is stored as plain text using inline delimiters and rendered as React elements. Existing text and attachment messages use the same API contract.
- MongoDB counts visible messages newer than each user's read cursor. Own messages and deleted messages are excluded. Chat and dashboard badges refresh from Socket.IO signals with polling as a fallback. The dashboard shows a toast for an increase while the app is visible and the user is outside Chat. Hidden mobile threads do not advance the read cursor.
- The composer accepts up to four files of any type, at up to 200 MiB each. The API spools uploads to temporary disk, feeds ClamAV and private B2 through streams, and removes temporary files after request handling. The file must pass scanning before it is stored. Configure temporary disk space and reverse-proxy request limits for your upload concurrency and multipart overhead.
- Photo bubbles show only a blurred WebP thumbnail generated at 24 pixels or less. The browser requests the original only when a user opens the photo or downloads it. For older photos without a thumbnail, the API can generate one from legacy uploads up to 5 MiB. Browser-compatible video containers play inline using HTTP byte ranges. Playback depends on browser codec support, and unsupported media and other files remain downloadable. HTML, SVG, and unknown types are served as downloads.
- Media tickets are tied to a single attachment and a revocable session. The API checks the session, workspace, conversation, and message on every request. The API serves bytes from private storage. Deleted messages do not serve attachments. Configure reverse proxies to omit query strings from media access logs.
- Picking or dropping a file starts scanning and uploading it. The composer shows upload status and allows retry or removal. Conversation settings also accepts a single dropped photo for the existing photo upload flow. The API binds each staged chat attachment to the sender, conversation, and draft UUID. Send uses that UUID as `clientMessageId` and publishes only after the message is persisted. Unsent staging records expire after 24 hours. Cleanup checks for a persisted message before removing an expired object.
- Configure `CHAT_B2_BUCKET_NAME` with a dedicated private Backblaze bucket. The configured application key needs bucket ACL verification and object read, write, and cleanup access in that bucket. Public buckets and the avatar bucket are rejected. See [Backblaze bucket access controls](https://www.backblaze.com/docs/cloud-storage-map-iam-policies-and-s3-acls-to-backblaze-b2-access-controls).
- Configure `CHAT_CLAMAV_HOST` and optionally `CHAT_CLAMAV_PORT` (default 3310). Use a private interface for [ClamAV's INSTREAM protocol](https://docs.clamav.net/manual/Usage/ClamdProtocol.html), current signature updates, and stream and file limits of at least 200 MiB. The included configuration flags encrypted files and archives that exceed the scan budget. Missing scanning or private storage returns an attachment-specific error. Staging defaults to 16 files per minute per user.
- For local development, run `docker compose -f docker/docker-compose.yml --profile chat-attachments up -d clamav` and set `CHAT_CLAMAV_HOST=127.0.0.1`. If ClamAV is already running, recreate the container to pick up `docker/clamd.conf`. The container binds to localhost and persists its signature database. It may take a few minutes to become ready on first boot. See [ClamAV Docker setup](https://docs.clamav.net/manual/Installing/Docker.html).
- API startup sends a bounded ClamAV `PING`. The API logs a successful connection, an unavailable scanner, or a skipped check when the scanner is unconfigured. Scanner startup delays do not stop the rest of the API.
- Attachment metadata extends existing MongoDB documents. No relational migration is needed. The API cleans up partial uploads and concurrent retries it can identify. Configure operational cleanup for unreferenced B2 objects after ambiguous save failures and for versioned objects after retention expiry.

## Deployment and follow-up

1. Generate Prisma Client and apply the forward migration in `apps/api/prisma/migrations`. Use the API's existing `prisma7.config.ts` with the correct environment. Use Prisma migrate deploy for deployed environments.
2. Use the existing PostgreSQL, MongoDB and Redis settings. The application ensures MongoDB chat indexes at startup. If existing data contains conflicting client message IDs, resolve them before rollout.
3. Set `NEXT_PUBLIC_API_URL` as usual. Set `NEXT_PUBLIC_WS_URL` to the API origin when the socket uses a different public host. Allow the frontend origin in `CORS_ORIGIN`. The reverse proxy must forward WebSocket upgrades on `/socket.io`.
4. The current fanout checks access per connected workspace socket. At larger scale, add authorized subscription routing, backpressure, and queue/outbox support before expanding fanout. Monitor rejection rates, Redis delivery, message write latency and reconnect rates.
5. Benchmark concurrent sockets across API instances, lease refresh traffic, PostgreSQL session sweeps, and fanout in large channels. The scoped presence and typing paths reduce work outside the active conversation. This design does not establish a measured concurrency capacity.
6. Delivery receipts, group read indicators, durable notifications and mute/archive preferences still require separate contracts. Use durable processing for notifications that must survive Redis Pub/Sub gaps.
