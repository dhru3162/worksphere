# WorkSphere: Project Overview & Engineering Specification

---

## 1. Executive Summary & Product Vision

### 1.1 What is WorkSphere?

**WorkSphere** is an enterprise-grade, production-style **Project Management and Team Collaboration Platform**. It provides individuals, cross-functional teams, and growing organizations with a unified digital workspace to organize projects, execute workflows, manage tasks, coordinate in real time, exchange files, and gain actionable operational insights.

Inspired by industry-standard systems such as **Trello** (visual Kanban task pipelines), **Basecamp** (centralized project hubs and discussions), **Slack** (instant channel-based and direct team messaging), and **Jira** (structured project backlogs, permissions, and status workflows), WorkSphere converges disparate workplace tools into a cohesive, high-performance ecosystem.

### 1.2 The Problem WorkSphere Solves

Modern product and engineering teams suffer from **contextual fragmentation** and **tool fatigue**:

- **Tool Sprawl**: Teams juggle separate applications for task management, real-time messaging, documentation, file sharing, and project metrics.
- **Siloed Communication**: Important project decisions made in chat threads are disconnected from task boards and tickets, leading to lost context and missed deadlines.
- **Architectural Complexity**: Many existing collaboration systems are either bloated SaaS monoliths or overly complex, fragile microservice clusters. WorkSphere addresses this with a resilient **Modular Monolith** architecture that balances modularity, developer velocity, and maintainability.

### 1.3 Target Audience & Personas

| Persona                 | Role & Objectives                                                 | Key Platform Capabilities                                                                                   |
| :---------------------- | :---------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------- |
| **Individual Users**    | Personal organization, task tracking, focused personal delivery.  | Personal dashboard, assigned task queues, deadline reminders, activity feeds.                               |
| **Team Members**        | Daily collaborative delivery, task execution, peer communication. | Drag-and-drop Kanban boards, task discussions, 1-on-1 and group chat, file uploads, notifications.          |
| **Team Administrators** | Workflow oversight, team coordination, resource assignment.       | Team roster management, project creation, role assignments, sprint/deadline tracking, task delegation.      |
| **Workspace Owners**    | Strategic governance, organization security, workspace lifecycle. | Workspace creation/deletion, membership invites, workspace-level permissions, billing/audit logs, webhooks. |

---

## 2. Core Feature Matrix

WorkSphere is structured around 14 core functional feature sets designed to support complete project lifecycles.

```mermaid
graph TD
    Auth[1. Authentication & Identity] --> Workspaces[2. Workspace Management]
    Workspaces --> Teams[3. Team Management]
    Workspaces --> Projects[4. Project Management]
    Projects --> Tasks[5. Task Management]
    Tasks --> Kanban[6. Kanban Board]
    Tasks --> Comments[7. Comments & Discussions]
    Tasks --> Files[10. File Management]
    Projects --> Files
    Workspaces --> Chat[8. Real-Time Chat]
    Tasks --> Notifications[9. Notification System]
    Projects --> Notifications
    Workspaces --> Search[11. Global Search]
    Workspaces --> Analytics[12. Analytics Engine]
    Workspaces --> Activity[13. Activity Logs]
    Workspaces --> Webhooks[14. Webhooks System]
```

### 2.1 Authentication & Identity

- **User Registration**: Secure account onboarding with email verification capability.
- **Login & Logout**: Secure credential authentication.
- **JWT Architecture**: Dual-token mechanism utilizing short-lived Access Tokens and secure, rotatable Refresh Tokens.
- **Password Security**: Strong hashing utilizing argon2 or bcrypt with salts.
- **Self-Service Password Recovery**: Secure forgot password workflows with time-limited cryptographic reset tokens.
- **Session Management**: Server-side tracking and invalidation of active user sessions across multiple devices backed by Redis.

### 2.2 Workspace Management

- **Workspace Lifecycle**: Create, read, update, and soft-delete multi-tenant workspace environments.
- **Membership Invitations**: Send tokenized email invitations to prospective team members.
- **Member Roster Control**: View, modify membership status, or remove users from a workspace.
- **Workspace-Level Permissions**: Granular access controls governing resource creation, workspace settings, and administrative operations.

### 2.3 Team Management

- **Team Provisioning**: Group workspace members into functional squads, departments, or cross-functional teams.
- **Member Lifecycle**: Add and remove members from specific teams without altering global workspace membership.
- **Role-Based Access Control (RBAC)**: Assign discrete roles (Owner, Admin, Member, Guest/Viewer) with hierarchical privilege cascades.
- **Permission Matrix**: Fine-grained capability checks (e.g., `canCreateProject`, `canDeleteTask`, `canInviteMember`).

### 2.4 Project Management

- **Project CRUD**: Create, configure, archive, and delete projects bound to workspaces.
- **Metadata Management**: Rich descriptions, scope definitions, project lead assignments, and target deadlines.
- **Project Members**: Explicit project membership assignment and collaborator lists.
- **Status Workflows**: Configurable project statuses (Planning, Active, On Hold, Completed, Archived).
- **Progress Tracking**: Real-time calculated progress metrics based on task completion percentages.

### 2.5 Task Management

- **Task Lifecycle**: Create, modify, assign, reassign, and delete tasks within projects.
- **Prioritization & Urgency**: Multi-tier priority levels (Urgent, High, Medium, Low).
- **Time Boxing**: Strict due dates, start dates, and deadline tracking.
- **Status State Machine**: Deterministic transitions across task life stages.
- **Rich Content**: Detailed markdown-enabled descriptions, tags, and categorical labels.
- **Task Assets**: Comments, discussions, file attachments, and historical audit logs embedded within task details.

### 2.6 Kanban Board

- **Visual Status Columns**: Standard lifecycle stages (`To Do`, `In Progress`, `In Review`, `Completed`) with custom column ordering.
- **Interactive Drag-and-Drop**: Fluid, client-side reordering of task cards between and within columns.
- **Real-Time Board Synchronization**: Instantaneous board state broadcast via Socket.IO so all concurrent team members view live task moves.

### 2.7 Comments & Discussions

- **Collaborative Commenting**: Add contextual commentary directly to task tickets.
- **Threaded Replies**: Nested reply hierarchies for focused technical discussions.
- **Content Governance**: Authors can edit and delete comments with revision timestamps.
- **Team Mentions**: `@mention` syntax auto-triggering direct notifications to referenced users.

### 2.8 Real-Time Chat

- **Direct Messaging (1-on-1)**: Private, end-to-end coordinated conversations between team members.
- **Group Channels**: Project-level and team-level group conversation rooms.
- **Historical Archives**: Scalable, indexed message history with smooth pagination.
- **Presence Engine**: Live online, idle, and offline presence indicators powered by Redis heartbeat keys.
- **Delivery Guarantees**: Sent, delivered, and read receipt statuses.
- **In-Chat File Sharing**: Seamless sharing of project files, screenshots, and assets within chat threads.

### 2.9 Notification System

- **Event Triggers**: Automated alerts for task assignments, project milestones, comment mentions, status shifts, and upcoming deadlines.
- **Real-Time Delivery**: Immediate UI push alerts via Socket.IO and Server-Sent Events.
- **Notification Inbox**: Persistent notification center with read/unread flags and mark-all-read actions.
- **Deadline Reminders**: BullMQ-scheduled background cron jobs warning assignees of approaching deadlines.

### 2.10 File Management

- **Upload & Storage**: Secure file upload pipelines (initially local filesystem with absolute path hashing; architected for S3/object store parity).
- **Resource Association**: Link attachments directly to tasks, comments, and project dashboards.
- **Metadata Tracking**: Filename, MIME type, storage path, byte size, uploader identity, and checksum.
- **Security & Quotas**: Strict file type whitelisting and payload size limits.

### 2.11 Global Search & Discovery

- **Cross-Entity Search**: Search simultaneously across projects, tasks, comments, and team members.
- **Query Filters & Sorting**: Filter by assignees, status, labels, date ranges, and priorities.
- **Cursor & Offset Pagination**: High-efficiency pagination ensuring performant query execution over large data sets.

### 2.12 Analytics & Reporting

- **Project Portfolio Metrics**: Total vs. completed vs. active projects per workspace.
- **Task Velocity**: Pending, completed, and overdue task distributions.
- **Team Productivity Metrics**: Completion rates and distribution of workload per assignee.
- **Progress Trajectory**: Historical burndown tracking and completion estimates.

### 2.13 Activity Logs & Audit Trails

- **Comprehensive Auditing**: Immutable event recording for every entity mutation (task created, status updated, member removed, project renamed).
- **Contextual Attribution**: Captures timestamp, actor ID, action type, previous state, and updated state.
- **Activity Stream Filtering**: Filter workspace logs by date, user, project, or event category.

### 2.14 Webhooks & External Integrations

- **Endpoint Registration**: Workspace owners can register external HTTPS endpoints.
- **Event Subscriptions**: Subscribe to specific event topics (e.g., `task.created`, `project.completed`, `member.joined`).
- **Resilient Delivery**: BullMQ-backed queue workers delivering payloads with exponential backoff retries.
- **Audit History**: Logged delivery attempts, HTTP response codes, latency, and error payloads.

---

## 3. Technology Stack & Architectural Roles

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                           CLIENT TIER                                   │
│  apps/web (Next.js App Router, React Server Components, Client Islands) │
│  packages/ui (@repo/ui - shadcn/ui primitives, Tailwind CSS)            │
│  packages/types (@repo/types - Shared TypeScript DTOs & Contracts)      │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │ HTTP / REST / Socket.IO / SSE
┌────────────────────────────────────▼────────────────────────────────────┐
│                         BACKEND RUNTIME                                 │
│  apps/api (NestJS 12+ Modular Monolith - Native NodeNext ESM)           │
│                                                                         │
│  ┌─────────────────────────┐  ┌──────────────────────────────────────┐  │
│  │   Domain Modules (13)   │  │       Real-Time & Background         │  │
│  │   Auth, Projects, Tasks │  │       Socket.IO Gateways, SSE        │  │
│  │   Users, Comments, etc. │  │       BullMQ Job Producers & Workers │  │
│  └───────────┬─────────────┘  └──────────────────┬───────────────────┘  │
│              │                                   │                      │
│              ▼                                   ▼                      │
│  ┌─────────────────────────┐  ┌──────────────────────────────────────┐  │
│  │      Data Access        │  │          Cache & Queues              │  │
│  │  Prisma ORM / Mongo DAO │  │         ioredis Client               │  │
│  └───────────┬─────────────┘  └──────────────────┬───────────────────┘  │
└──────────────┼───────────────────────────────────┼──────────────────────┘
               │                                   │
┌──────────────▼───────────────────────────────────▼──────────────────────┐
│                        DATA & STORAGE TIER                              │
│  PostgreSQL (Relational)  │  MongoDB (Documents)  │  Redis (Cache/Queue)│
│  Prisma Schema Models     │  Audit & Chat Logs    │  BullMQ & Presence  │
└─────────────────────────────────────────────────────────────────────────┘
```

| Layer                       | Technology                   | Primary Architectural Responsibility                                                                                                                          |
| :-------------------------- | :--------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Frontend Framework**      | **Next.js (App Router)**     | Powers `apps/web`. Employs React Server Components (RSC) for zero-bundle data fetching, SEO, and fast rendering, alongside Client Islands for interactive UI. |
| **Frontend Styling**        | **Tailwind CSS & shadcn/ui** | Accessible, headless primitives (Radix UI) styled with consistent Tailwind utility tokens. Shared presentational components live in `@repo/ui`.               |
| **Type Safety**             | **TypeScript**               | Strict static type safety spanning the entire monorepo. Shared API contracts and DTO interfaces live in `@repo/types`.                                        |
| **Backend Runtime**         | **NestJS 12+ (ESM)**         | Houses `apps/api`. Provides enterprise dependency injection, modular encapsulation, decorators, validation pipes, and standardized error handling.            |
| **API Transports**          | **REST & GraphQL**           | REST for standardized CRUD, file streams, and predictable webhooks; GraphQL for flexible dashboard data aggregation and nested relationship queries.          |
| **Relational Database**     | **PostgreSQL 17**            | The single source of truth for all structured, relational, ACID-compliant business data (Users, Workspaces, Projects, Tasks, Comments).                       |
| **Document Database**       | **MongoDB 8**                | High-throughput document store for polymorphic, append-heavy data (Chat messages, Activity audit logs, Notification records).                                 |
| **Data Access Layer**       | **Prisma ORM**               | Schema-driven migrations, type-safe query generation, connection management, and interactive database transactions for PostgreSQL.                            |
| **In-Memory Store**         | **Redis 7**                  | Sub-millisecond latency cache, session and presence tracking, distributed lock manager, and transport backend for BullMQ.                                     |
| **Background Processing**   | **BullMQ**                   | Distributed job scheduling, delayed queues, retries with exponential backoff, dead-letter queues, and background task orchestration.                          |
| **Real-Time Bidirectional** | **Socket.IO**                | WebSocket-based bidirectional communication for real-time chat, live Kanban board position syncing, and user presence.                                        |
| **Real-Time Streaming**     | **Server-Sent Events (SSE)** | Low-overhead unidirectional HTTP streaming for long-running task progress, exports, and server alerts.                                                        |
| **Monorepo Tooling**        | **Turborepo & pnpm**         | Topological task pipeline execution (`build`, `dev`, `lint`, `check-types`), shared configurations, and fast isolated workspace dependencies.                 |
| **Containerization**        | **Docker & Compose**         | Predictable local and production infrastructure orchestration for PostgreSQL, MongoDB, and Redis.                                                             |

---

## 4. Backend Architecture: Modular Monolith

WorkSphere intentionally rejects the distributed complexity, network overhead, and operational burdens of microservices. Instead, it adheres to a **Modular Monolith** pattern.

### 4.1 Architectural Rules

1. **Unified Application Process**: The entire backend executes within a single NestJS application in `apps/api`.
2. **Encapsulated Domain Modules**: Each business domain is packaged as an independent NestJS module with explicit boundaries.
3. **No Leaky Abstractions**: Modules communicate exclusively through explicitly exported Service providers or internal event buses. Direct cross-module imports of internal repositories, entities, or private files are prohibited.
4. **Thin Controllers**: Controllers handle only protocol details: HTTP route binding, parameter extraction, DTO validation pipes, and response status mapping.
5. **Rich Domain Services**: All business rules, transactions, permission verifications, and workflow logic live inside `@Injectable()` domain services.
6. **No Circular Dependencies**: Circular dependencies between modules are strictly forbidden. Asynchronous decoupling (via `@nestjs/event-emitter` or BullMQ) is used whenever bi-directional notifications occur.

### 4.2 Module Roster & Responsibilities

```text
apps/api/src/modules/
├── auth/            # JWT issuance, refresh rotation, password resets, session tracking
├── users/           # User profile management, preferences, avatars
├── workspaces/      # Workspace CRUD, billing status, workspace-level settings
├── members/         # Workspace membership, invitations, role definitions, RBAC checks
├── projects/        # Project lifecycle, milestones, progress calculation, project leads
├── tasks/           # Task tickets, priority state machines, deadlines, assignees, labels
├── comments/        # Task discussions, nested replies, user mentions
├── chat/            # 1-on-1 and group chat rooms, message persistence, presence
├── notifications/   # In-app alerts, read tracking, notification dispatcher
├── files/           # File upload handling, storage adapter, metadata tracking
├── analytics/       # Aggregation queries, workload metrics, project velocity
├── activity-logs/   # Immutable audit trail recording and filtering
└── webhooks/        # External endpoint registration, event dispatching, retry worker
```

---

## 5. Database Responsibilities & Data Partitioning

WorkSphere establishes a disciplined separation of concerns across its persistence layers:

```mermaid
erDiagram
    POSTGRESQL ||--o{ Users : contains
    POSTGRESQL ||--o{ Workspaces : contains
    POSTGRESQL ||--o{ Memberships : contains
    POSTGRESQL ||--o{ Projects : contains
    POSTGRESQL ||--o{ Tasks : contains
    POSTGRESQL ||--o{ Comments : contains
    POSTGRESQL ||--o{ FileMetadata : contains
    POSTGRESQL ||--o{ WebhookConfigs : contains

    MONGODB ||--o{ ChatMessages : stores
    MONGODB ||--o{ ActivityLogs : stores
    MONGODB ||--o{ NotificationHistory : stores

    REDIS ||--o{ UserSessions : caches
    REDIS ||--o{ OnlinePresence : caches
    REDIS ||--o{ BullMQQueues : coordinates
```

### 5.1 PostgreSQL (Relational & Transactional)

Managed via **Prisma ORM**. PostgreSQL is dedicated to relational entities that demand strong consistency, referential integrity, and ACID guarantees:

- **`User`**: Core accounts, password hashes, verified status.
- **`Workspace`**: Tenant containers, ownership identifiers, creation timestamps.
- **`WorkspaceMember`**: Relational join between users and workspaces with role designations.
- **`Project`**: Project containers scoped to workspaces with foreign keys to workspace and creator.
- **`ProjectMember`**: Project-specific collaborator assignments.
- **`Task`**: Task items with foreign keys to Project, Creator, Assignee, Parent Task, and status enums.
- **`TaskLabel` & `TaskAssignment`**: Many-to-many relationship tables.
- **`Comment`**: Relational task comments, author foreign keys, and optional parent comment ID (nested threads).
- **`FileMetadata`**: File names, storage keys, byte sizes, MIME types, and entity associations.
- **`WebhookSubscription`**: Registered destination URLs, shared secret tokens, and subscribed event arrays.

### 5.2 MongoDB (Document & High-Throughput Logs)

Managed via official MongoDB client/Mongoose integration. MongoDB handles flexible, polymorphic, and append-heavy data where relational schemas would become bottlenecks:

- **`ChatMessage`**: Room ID, sender ID, text content, attachment references, read receipts, and metadata.
- **`ActivityLog`**: Immutable audit logs capturing actor, action string, target entity type, entity ID, previous state snapshot, and new state snapshot.
- **`NotificationRecord`**: Historic notification entries, delivery channels, and dynamic notification payloads.
- **`WebhookDeliveryLog`**: Detailed payloads of webhook delivery attempts, request headers, response bodies, and latency timings.

### 5.3 Redis (In-Memory State & Coordination)

Managed via `ioredis`:

- **Cache Layer**: Frequently read, infrequently changed data (e.g., user profiles, workspace role matrices).
- **Session Store**: User refresh token white/blacklists and active authentication sessions.
- **Presence Engine**: Heartbeat key-value pairs with TTLs (e.g., `presence:user:<id> = "online"`).
- **Socket.IO Redis Adapter**: Horizontal multi-instance WebSocket coordination and room broadcasting.
- **BullMQ Infrastructure**: The backing message store for background job queues.

---

## 6. Real-Time & Asynchronous Processing

### 6.1 Background Processing with BullMQ

Asynchronous tasks are offloaded to BullMQ queues powered by Redis to ensure HTTP controllers return immediate responses without blocking:

- **`email-queue`**: Transactional emails (welcome messages, password resets, invitation links).
- **`notification-queue`**: Fan-out notification dispatching across connected devices and channels.
- **`file-processing-queue`**: Image thumbnail generation, metadata extraction, virus scanning.
- **`webhook-delivery-queue`**: HTTP POST delivery to subscriber URLs with exponential backoff (1s, 5s, 30s, 5m, 30m) and failure logging.
- **`cleanup-queue`**: Periodic purging of expired upload sessions and temporary tokens.

### 6.2 Real-Time Transports: Socket.IO vs. SSE

WorkSphere deliberately employs both real-time mechanisms based on communication topology:

| Protocol                     | Transport                  | WorkSphere Responsibilities                                                                                                                                                            |
| :--------------------------- | :------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Socket.IO**                | Full-duplex WebSockets     | - Real-time 1-on-1 and group chat messaging.<br>- Live user presence (online/offline/typing).<br>- Drag-and-drop Kanban board synchronization.<br>- Instant project status broadcasts. |
| **Server-Sent Events (SSE)** | Unidirectional HTTP Stream | - Background job progress bars (e.g., file export/import, batch uploads).<br>- Server-originated push alerts when bidirectional overhead is unnecessary.                               |

---

## 7. Non-Functional Requirements & Engineering Standards

1. **Modular Monolith Integrity**: Strict boundaries, dependency injection, and in-process communication. No microservices.
2. **Scalable Database Architecture**: Indexes on foreign keys, compound indexes for common query filters (e.g., `[workspaceId, status]`), and cursor-based pagination for endless scroll feeds.
3. **Consistent Error Handling**: Standardized HTTP exception envelope across all endpoints:
   ```json
   {
     "statusCode": 400,
     "message": "Validation failed",
     "errors": [{ "field": "email", "issue": "Invalid email address" }],
     "timestamp": "2026-11-20T12:00:00.000Z",
     "path": "/api/v1/auth/register"
   }
   ```
4. **Security & Access Control**:
   - Argon2/bcrypt password hashing with per-user salts.
   - JWT validation with secret rotation and expiration checks.
   - Guard-based RBAC (`@Roles(Role.ADMIN)`) and policy-based authorization (`@Can('update', 'Project')`).
   - Strict input validation and sanitization via standard schemas to protect against injection attacks.
5. **Caching & Invalidation**: Read-through caching on read-heavy entities with explicit event-driven invalidation upon updates.
6. **Configuration Security**: 100% environment-driven configuration via `@nestjs/config`. Zero secrets or credentials committed to source control.

---

## 8. Feature Categorization: MVP vs. Advanced

To facilitate structured execution, features are partitioned into an **Essential MVP** tier and an **Advanced Capabilities** tier.

```text
┌────────────────────────────────────────────────────────────────────────┐
│                        ESSENTIAL MVP (Core)                            │
│  - User Registration, Login, JWT Authentication, Password Reset       │
│  - Workspace Creation, Member Invitations, Basic Roles                 │
│  - Project CRUD & Member Association                                   │
│  - Task CRUD, Assignment, Priority, Due Dates                          │
│  - Interactive Kanban Board (To Do, In Progress, In Review, Done)      │
│  - Task Comments & Basic Discussions                                   │
│  - Local File Uploads & Task Attachment Associations                   │
│  - In-App Notifications for Task Assignments                           │
│  - Basic Filtering & Pagination                                        │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ Unlocks
┌───────────────────────────────────▼────────────────────────────────────┐
│                    ADVANCED CAPABILITIES (Enterprise)                  │
│  - Real-Time Chat (1-on-1, Group Channels, Presence Engine)            │
│  - Real-Time WebSocket Kanban Board Syncing Across Users               │
│  - BullMQ Background Job Retries & Dead Letter Queues                  │
│  - Webhook Subscriptions, Event Dispatching & Delivery Logs            │
│  - Deep Productivity Analytics & Project Velocity Metrics              │
│  - Immutable Activity Audit Logs with Rich Snapshots                   │
│  - GraphQL Aggregation API for Dashboards                              │
│  - Server-Sent Events (SSE) for Long-Running Job Streams               │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 9. Feature Dependency Matrix

The table below outlines the prerequisite dependencies required before implementing each capability:

| Feature Area        | Depends On                | Architectural Rationale                                                                |
| :------------------ | :------------------------ | :------------------------------------------------------------------------------------- |
| **Authentication**  | Database Setup, Docker    | Users must be persisted in PostgreSQL with secure hashing.                             |
| **Workspaces**      | Authentication            | Workspaces require an authenticated Owner.                                             |
| **Team Management** | Workspaces                | Teams and memberships belong to a workspace scope.                                     |
| **Projects**        | Workspaces, Teams         | Projects are created inside workspaces and assigned to teams/members.                  |
| **Tasks**           | Projects, Members         | Tasks must belong to a project and be assigned to workspace members.                   |
| **Kanban Board**    | Tasks                     | The board is a visual state representation of existing tasks.                          |
| **Comments**        | Tasks, Authentication     | Comments are attached to tasks and authored by authenticated users.                    |
| **File Management** | Tasks, Projects           | Files attach to tasks or projects, requiring entity foreign keys.                      |
| **Redis & BullMQ**  | Docker Infrastructure     | Background queues and caching require a running Redis instance.                        |
| **Real-Time Chat**  | Redis, Workspaces         | Chat messages require workspace scoping; presence and socket clustering rely on Redis. |
| **Notifications**   | BullMQ, Tasks, Projects   | Event triggers stem from task/project actions; queue handles async delivery.           |
| **Webhooks**        | BullMQ, Workspaces        | Webhook endpoints are configured per workspace; delivery is managed by queues.         |
| **Analytics**       | Projects, Tasks, Comments | Aggregates data across historical task, project, and team records.                     |
| **Activity Logs**   | MongoDB, All Entities     | Activity logging observes entity lifecycle mutations across all modules.               |

---

## 10. Development Roadmap (15 Phases)

```mermaid
flowchart TD
    P1[Phase 1: Foundation & Monorepo Architecture] --> P2[Phase 2: Docker & Infrastructure Services]
    P2 --> P3[Phase 3: Database Schema Design & Migrations]
    P3 --> P4[Phase 4: Authentication & Authorization Engine]
    P4 --> P5[Phase 5: Workspace & Team Management]
    P5 --> P6[Phase 6: Project & Task Management]
    P6 --> P7[Phase 7: Comments & File Management]
    P7 --> P8[Phase 8: Redis Caching & Session Layer]
    P8 --> P9[Phase 9: Background Queues with BullMQ]
    P9 --> P10[Phase 10: Real-Time Communication with Socket.IO]
    P10 --> P11[Phase 11: Notification System & Alerts]
    P11 --> P12[Phase 12: GraphQL & Webhook Subscriptions]
    P12 --> P13[Phase 13: Analytics Engine & Global Search]
    P13 --> P14[Phase 14: Performance Optimization & Indexing]
    P14 --> P15[Phase 15: Production Docker Deployment]
```

### Phase 1: Foundation & Monorepo Architecture

- Verify Turborepo pipeline caching and workspace link topology (`apps/api`, `apps/web`, `packages/*`).
- Solidify TypeScript compiler settings, ESLint standards, and Prettier formatting rules.
- Confirm native ESM (`NodeNext`) runtime configuration and relative import conventions (`.js`).

### Phase 2: Docker & Infrastructure Services

- Validate Docker Compose multi-container setup: PostgreSQL 17, MongoDB 8, Redis 7.
- Establish persistent data volumes, port bindings, and container health checks.
- Set up connection tests from `apps/api` to all three data stores.

### Phase 3: Database Schema Design & Migrations

- Author the unified Prisma schema covering `User`, `Workspace`, `Project`, `Task`, `Comment`, and `FileMetadata`.
- Execute initial PostgreSQL migrations.
- Establish the MongoDB connection module and Mongoose/native schemas for chat and audit logs.

### Phase 4: Authentication & Authorization Engine

- Implement `AuthModule` and `UsersModule`.
- Build registration, login, JWT access/refresh token rotation, password hashing, and forgot/reset password flows.
- Implement NestJS authentication guards and RBAC decorators.

### Phase 5: Workspace & Team Management

- Implement `WorkspacesModule` and `MembersModule`.
- Build workspace creation, member invitation tokens, roster listings, role modifications, and workspace permissions.

### Phase 6: Project & Task Management

- Implement `ProjectsModule` and `TasksModule`.
- Build project CRUD, member assignments, milestone tracking, and task state transitions.
- Build Kanban column query endpoints supporting high-performance status partitioning.

### Phase 7: Comments & File Management

- Implement `CommentsModule` with threaded replies and `@mention` parsing.
- Implement `FilesModule` supporting multipart file uploads, storage validation, metadata persistence, and task attachments.

### Phase 8: Redis Caching & Session Layer

- Integrate `ioredis` into NestJS application context.
- Implement caching interceptors for hot read endpoints (workspace profiles, user summaries).
- Implement Redis session tracking and token revocation blacklists.

### Phase 9: Background Jobs & Queues

- Integrate BullMQ (`@nestjs/bullmq`) backed by Redis.
- Implement queues and worker processors for email notifications, file processing, and scheduled cleanup tasks.
- Build dead-letter queue inspection and automatic retry logic.

### Phase 10: Real-Time Communication

- Implement `ChatModule` and Socket.IO gateways with Redis adapter.
- Build direct 1-on-1 messaging, group channel rooms, and user presence heartbeats.
- Wire real-time task movement events to synchronize Kanban boards across open clients.

### Phase 11: Notification System

- Implement `NotificationsModule`.
- Trigger notifications upon task assignments, comments, and project updates.
- Provide real-time push alerts via Socket.IO/SSE and persistent in-app notification inbox.

### Phase 12: GraphQL & Webhook Subscriptions

- Configure NestJS GraphQL module (`@nestjs/graphql`) for composite dashboard queries.
- Implement `WebhooksModule`: endpoint registration, cryptographic HMAC signing, BullMQ delivery worker with retries, and delivery logging.

### Phase 13: Analytics Engine & Global Search

- Implement `AnalyticsModule` providing portfolio rollups, velocity stats, and team productivity aggregations.
- Implement cross-entity search with multi-field filtering, sorting, and cursor pagination.

### Phase 14: Performance Optimization

- Perform database query analysis: add missing PostgreSQL compound indexes and MongoDB collection indexes.
- Optimize frontend RSC and Client Island bundles in `apps/web`.
- Implement API response compression and rate limiting via `@nestjs/throttler`.

### Phase 15: Production Docker Deployment

- Author multi-stage, production-optimized Dockerfiles for `apps/api` and `apps/web`.
- Configure environment variable injection, production secrets management, and reverse proxy routing.
- Execute full end-to-end integration verification across all services.
