# WorkSphere chat security and collaboration

This document extends the [real-time chat architecture](realtime-chat-architecture.md) with the staged work from the Advanced Chat Security & Slack-Inspired Messaging Specification.

## Security Stage A implementation

- New access JWTs carry the existing `AuthSession.id` as `sid`. Passport checks the signed token, active user, token version, and ownership and status of that session. Chat REST and its Socket.IO namespace require `sid`. A tab using an older access token refreshes through the existing session flow. Older non-chat REST clients retain compatibility during token rollover.
- Socket.IO checks the exact origin against `CORS_ORIGIN`. Authentication associates the connection with the signed subject and validates the requested workspace. Socket state holds verified claims in process memory. JWT strings, message bodies, and session IDs are excluded from the rate-limit data and cross-instance messages.
- Each API instance checks its connected sockets against the shared PostgreSQL session records every five seconds. Revoking one session disconnects its tabs. Logging out all devices revokes all of the user's sessions. The next completed sweep disconnects affected idle sockets on all instances, including during Redis delivery outages. Outbound updates always recheck session and conversation access before sending. Long or unavailable database queries can delay idle disconnection. No chat updates are sent if authorization cannot be confirmed.
- Workspace membership, project membership, and private-conversation membership remain server-enforced. The socket accepts no room-join or message mutation events. The REST contract keeps UUID message idempotency, validates body and query DTOs, limits replies to one level, and rejects whitespace-only text, invalid Unicode surrogate code units, and null characters. The browser renders message text through React.
- Redis enforces shared fixed-window limits with atomic counters and expiry. REST returns the existing error envelope with HTTP 429 and a `Retry-After` header in seconds. REST returns 503 when the limiter is unavailable, so an unenforced write does not proceed. The socket uses `connect_error` data codes `AUTH_REQUIRED`, `INVALID_HANDSHAKE`, `ACCESS_DENIED`, `RATE_LIMITED`, or `UNAVAILABLE`. `RATE_LIMITED` includes `retryAfter` in seconds. No new HTTP paths or public chat events were added.

### Configuration

Each limit can be overridden with `CHAT_RATE_<OPERATION>_COUNT` and `CHAT_RATE_<OPERATION>_SECONDS`. Invalid values fail startup. All nodes serving the same deployment should use the same settings.

| Operation | Default | Scope |
| --- | --- | --- |
| CONNECT_IP | 120 / 60s | Socket transport peer address |
| CONNECT_USER | 30 / 60s | Authenticated user, across workspaces |
| READ_API | 240 / 60s | Authenticated user, directory, conversation list and history |
| CONVERSATION | 20 / 60s | Authenticated user, creation and membership changes |
| CONVERSATION_PHOTO | 5 / 60s | Authenticated owner, group or channel photo upload |
| SEND | 20 / 10s | Authenticated user, across workspaces |
| SEND_CONVERSATION | 12 / 10s | User and conversation within a workspace |
| EDIT | 10 / 60s | Authenticated user |
| DELETE | 10 / 60s | Authenticated user |
| RECEIPT | 30 / 60s | Authenticated user |
| WATCH | 80 / 60s | Authorized conversation subscription attempts by authenticated user |
| STATUS | 15 / 60s | Status changes by authenticated user |

`CHAT_MAX_TEXT_LENGTH` defaults to 40,000 and can be lowered. The framework's JSON request cap still applies to encoded payloads. `CHAT_SESSION_CHECK_SECONDS` defaults to 5 and accepts 1–60 seconds. Behind a reverse proxy, the transport peer address can represent multiple users. Set an appropriate peer budget, keep the per-user limit enabled, and enforce the client IP budget at the trusted proxy. Production deployment should use HTTPS/WSS and TLS-enabled database connections. This phase adds no schema or migration.

### Manual verification checklist

Use two signed-in browsers and two API instances connected to the same PostgreSQL and Redis. Check that signing out one session disconnects only that session's tabs, signing out all devices disconnects all of them, and an expired token refreshes into a new authorized socket. In a private conversation, remove a participant and verify their conversation list updates and subsequent history reads fail. Check that send requests split across the two instances share one rate budget, and that Redis unavailability returns 503 before a new message is stored.

## Remaining rollout phases

| Phase | Work |
| --- | --- |
| Security B | Private uploads, scanning, and authorized downloads are implemented. Database and Redis permission reviews, encrypted backups, and operational storage retention remain |
| Security C | Retention and deletion policies, structured audit trail, user blocking and reporting, data export |
| Core collaboration | Presence, workspace status messages, multi-device availability and expiring typing are implemented alongside direct messages, groups, channels, replies and direct read progress |
| Messaging experience | Threads, reactions, mentions, rich text, pins, bookmarks, permission-scoped message search, previews, and notification preferences |
| Advanced collaboration | Scheduled messages, reminders, polls, voice, calls, and screen sharing |
| Production readiness | Cross-instance acceptance, load and failure testing, monitoring, security review, and restore drills |

For future chat search, establish the allowed conversation set using current workspace, project, and explicit conversation access before querying MongoDB. Search results, counts, previews, and pagination must all use that scope.
