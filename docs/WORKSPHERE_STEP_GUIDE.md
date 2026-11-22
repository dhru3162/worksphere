# WorkSphere --- Development Step Guide

> **Purpose:** This is the project continuity guide. Use it to remember
> what WorkSphere is, what has already been implemented, what each
> development step is for, and what remains to be built.
>
> **How to use this guide:** Continue from the first item marked **IN
> PROGRESS** or **NOT STARTED**. Complete one step at a time. After
> implementing a step, update its status and record any important
> decisions or errors fixed.

_Last updated: 20 November 2026_

---

## 1. Project overview

**Project:** WorkSphere\
**Type:** Full-stack project management and team collaboration platform\
**Architecture:** Single Backend Application (Modular Monolith)

WorkSphere is intended to let users organize work, manage projects,
assign tasks, collaborate, communicate, share files, and monitor
progress.

The project is a learning project intended to practise realistic backend
and full-stack engineering patterns.

### Main feature areas

1.  Authentication and sessions
2.  Users and profiles
3.  Workspaces and workspace membership
4.  Roles and permissions (RBAC)
5.  Projects and project membership
6.  Tasks, assignments, priorities, statuses and deadlines
7.  Kanban board
8.  Comments and discussions
9.  Real-time chat
10. Notifications
11. File uploads and downloads
12. Search, filtering, sorting and pagination
13. Analytics and dashboards
14. Activity logs
15. Webhooks and delivery retries

### Agreed project constraints

- Use a **modular monolith**, not microservices.
- Keep one NestJS backend application.
- Use TypeScript.
- Use pnpm and TurboRepo.
- Build the backend step by step and explain what each component does
  and why it is needed.
- Do not add a testing phase to the learning roadmap unless requested.
- Do not replace or restructure working project files without a clear
  reason.
- The user will share screenshots or errors when useful; do not ask
  for screenshots at every step.

---

## 2. Technology stack

---

Area Technology Planned responsibility

---

Monorepo TurboRepo + pnpm Manage applications and
shared packages

Frontend Next.js + TypeScript User interface

Styling Tailwind CSS + UI styling and
shadcn/ui components

Backend NestJS + TypeScript Modular REST API

Backend module system ESM / NodeNext Keep the existing ESM
setup

Relational database PostgreSQL Users, workspaces,
projects, tasks,
comments and
relationships

ORM Prisma 7 PostgreSQL schema and
database access

Document database MongoDB + Mongoose Chat messages, activity
logs and notification
history

Cache / coordination Redis + ioredis Cache, presence and
shared ephemeral state

Background jobs BullMQ Invitations,
notifications, file
processing and webhook
delivery

Real-time Socket.IO Chat, presence and live
task/project updates

API documentation Swagger / OpenAPI Explore and document
REST endpoints

Local infrastructure Docker Compose Run PostgreSQL, MongoDB
and Redis locally

Initial file storage Local storage Store uploaded files
during early
development
-----------------------------------------------------------------------

### Data ownership guidelines

- **PostgreSQL:** relational and transactional data.
- **MongoDB:** high-volume or flexible document/event data.
- **Redis:** cache and short-lived coordination state. Do not use it
  as the source of truth for core records.
- **BullMQ:** asynchronous jobs and retries.

---

## 3. Repository and environment

### Expected repository layout

Preserve the actual generated files and add to them; do not overwrite
the repository blindly.

```text
worksphere/
├── apps/
│   ├── api/                  # NestJS backend
│   ├── web/                  # Next.js frontend
│   └── docs/                 # Turbo-generated docs app, if retained
├── packages/
│   ├── eslint-config/
│   ├── typescript-config/
│   └── ui/
├── docker/
│   └── docker-compose.yml
├── docs/
│   └── PROJECT_OVERVIEW.md
├── AGENTS.md                 # If present in the repository
├── package.json
├── pnpm-workspace.yaml
└── turbo.json
```

### Important environment details

- NestJS app: `apps/api`
- Next.js app: `apps/web`
- PostgreSQL host port: **5433** (container port remains 5432)
- MongoDB host port: **27017**
- Redis host port: **6379**
- API port: **4000**
- Frontend development origin currently allowed by CORS:
  `http://localhost:3000`
- Prisma config filename in this project: `prisma7.config.ts`
- NestJS uses ESM / NodeNext. Relative TypeScript imports in source
  commonly use `.js` extensions.

### Docker commands

Start local infrastructure:

```bash
docker compose -f docker/docker-compose.yml up -d
```

Stop containers without deleting persistent data:

```bash
docker compose -f docker/docker-compose.yml down
```

> Avoid `down -v` unless you intentionally want to delete the database
> volumes and all persisted local data.

### Environment variables

The API `.env` has been configured with values following this pattern:

```env
DATABASE_URL="postgresql://worksphere:worksphere_dev@localhost:5433/worksphere?schema=public"
MONGODB_URI="mongodb://localhost:27017/worksphere"
REDIS_URL="redis://localhost:6379"
NODE_ENV=development
PORT=4000
```

Do not commit real production secrets. Keep local environment files out
of version control.

---

## 4. Completed setup and backend foundation

The statuses below reflect the work completed in the project
conversation. If the local code differs, inspect the repository before
changing anything.

### Phase A --- Project foundation

---

Step Work Status

---

A1 Create a new TurboRepo DONE
project named  
`worksphere`

A2 Keep the generated DONE
`apps/web` Next.js app  
and shared packages

A3 Create the NestJS app DONE
at `apps/api` using  
pnpm

A4 Select ESM / NodeNext DONE
for NestJS

A5 Configure API DONE
development script and  
Turbo development  
workflow

A6 Create project overview DONE
/ guidance structure
-----------------------------------------------------------------------

**Why this phase exists:** It establishes the monorepo and the
applications before adding infrastructure or business features.

### Phase B --- Local infrastructure and database connections

---

Step Work Status

---

B1 Configure Docker Compose DONE
for PostgreSQL, MongoDB  
and Redis

B2 Start the containers and DONE
persist data using Docker
volumes

B3 Configure environment DONE
variables

B4 Install and configure DONE
Prisma 7 for PostgreSQL

B5 Create `PrismaService` DONE
and `PrismaModule`

B6 Configure Mongoose and DONE
MongoDB connection

B7 Create initial MongoDB DONE
schemas for chat  
messages, activity logs  
and notifications

B8 Configure MongoDB indexes DONE

B9 Install and configure DONE
ioredis

B10 Create `RedisService` and DONE
`RedisModule`

B11 Register shared DONE
database/infrastructure  
modules in `AppModule`
-------------------------------------------------------------------------

**Why this phase exists:** Feature modules should use shared database
connections rather than each creating their own clients.

### Phase C --- Initial relational data model

Initial PostgreSQL models include:

- `User`
- `Workspace`
- `WorkspaceMember`
- `Project`
- `ProjectMember`
- `Task`
- `TaskAssignee`
- `Comment`

Initial enums include:

- `WorkspaceRole`
- `ProjectRole`
- `TaskStatus`
- `TaskPriority`

Initial indexes were added for common relationships and query patterns,
including membership lookups, project/task filtering, task comments and
due dates.

---

Step Work Status

---

C1 Define core Prisma DONE
models and relations

C2 Add uniqueness DONE
constraints for  
membership and  
assignment pairs

C3 Add initial query DONE
indexes

C4 Create and apply Prisma DONE
migrations

C5 Recover local migration DONE
drift and reset  
disposable local  
development data

C6 Enable PostgreSQL DONE
`pg_trgm` extension

C7 Add trigram indexes for DONE
partial text matching

C8 Add PostgreSQL DONE
full-text search index  
for task title and  
description
-----------------------------------------------------------------------

**Migration rule:** Once a migration has been applied, do not edit its
SQL file. Make a new migration for subsequent schema changes. The
earlier local migration issue was resolved by resetting the disposable
local database and replaying migrations.

### Phase D --- Search API

---

Step Work Status

---

D1 Install DONE
`class-validator` and  
`class-transformer`

D2 Configure global DONE
`ValidationPipe`

D3 Create `SearchQueryDto` DONE
with query and limit  
validation

D4 Create `SearchService` DONE
using Prisma raw SQL  
and PostgreSQL  
full-text search

D5 Create DONE
`SearchController` and  
`GET /search/tasks`

D6 Register `SearchModule` DONE
in `AppModule`
-----------------------------------------------------------------------

Current endpoint (with global prefix):

```http
GET /api/v1/search/tasks?q=backend&limit=20
```

The search uses PostgreSQL full-text search (`to_tsvector`,
`plainto_tsquery`, `@@`, `ts_rank`). Trigram indexes support partial
matching use cases, but they are not the same as full-text search.

**Search note:** A result count of zero can be expected when there are
no matching task records. It is not automatically evidence that the
search implementation is broken.

### Phase E --- API standards and documentation

---

Step Work Status

---

E1 Install DONE
`@nestjs/swagger`

E2 Configure Swagger DONE
title, description,  
version and bearer auth

E3 Add global API prefix DONE
`api/v1`

E4 Configure CORS for the DONE
local frontend origin

E5 Install and configure DONE
Helmet

E6 Configure global DONE
validation options

E7 Enable graceful DONE
shutdown hooks

E8 Add Swagger annotations DONE
to the search endpoint  
and DTO
-----------------------------------------------------------------------

Swagger UI:

```text
http://localhost:4000/api/docs
```

Search endpoint:

```text
http://localhost:4000/api/v1/search/tasks?q=backend
```

If Helmet's Content Security Policy blocks Swagger UI assets, adjust the
CSP appropriately for the Swagger route/environment. Do not remove
security headers indiscriminately.

---

## 5. Common backend infrastructure --- current phase

## 5. Phase 16: Common backend infrastructure (COMPLETE)

The common infrastructure is intended to prevent every feature module
from reimplementing response formatting, exception handling, request
tracing and shared decorators.
The common infrastructure prevents every feature module from reimplementing response formatting, exception handling, request tracing, Swagger schemas, and shared authorization decorators.

### Current folder structure

### Final folder structure

```text
apps/api/src/common/
├── decorators/
│   ├── current-user.decorator.ts
│   ├── permissions.decorator.ts
│   ├── public.decorator.ts
│   ├── response-message.decorator.ts
│   └── current-user.decorator.ts
│   └── roles.decorator.ts
├── dto/
│   ├── api-error-response.dto.ts
│   └── api-response.dto.ts
├── filters/
│   └── http-exception.filter.ts
├── interceptors/
│   └── response.interceptor.ts
├── interfaces/
│   ├── api-response.interface.ts
│   └── authenticated-user.interface.ts
├── interceptors/
│   └── response.interceptor.ts
├── middleware/
│   └── request-id.middleware.ts
├── services/
│   ├── app-logger.service.ts
│   └── request-context.service.ts
├── utils/
│   ├── date.util.ts
│   ├── file.util.ts
│   ├── index.ts
│   └── string.util.ts
└── common.module.ts
```

### Completed Phase 16 steps

  -------------------------------------------------------------------------
  Step                    Work                      Status
  ----------------------- ------------------------- -----------------------
  16.1                    Create common folders:    DONE
                          filters, interceptors,    
                          interfaces, middleware    
                          and utils                 

  16.2                    Understand the NestJS     DONE
                          request lifecycle         

  16.3                    Define `ApiResponse<T>`   DONE
                          interface                 

  16.4                    Implement global          DONE
                          `HttpExceptionFilter`     

  16.5                    Implement global          DONE
                          `ResponseInterceptor`     

  16.6                    Generate and return an    DONE
                          `X-Request-ID` for each   
                          request                   

  16.7                    Create reusable           DONE
                          `AppLoggerService` and    
                          use it in SearchService   

  16.8                    Create                    DONE
                          `RequestContextService`   
                          with Node.js              
                          `AsyncLocalStorage`       

  16.9                    Connect the exception     DONE
                          filter to request-aware   
                          logging using dependency  
                          injection                 

  16.10                   Create                    DONE
                          `@ResponseMessage()` and  
                          read its metadata using   
                          `Reflector`               

  16.11                   Create                    DONE
                          `AuthenticatedUser`       
                          interface and             
                          `@CurrentUser()`          
                          decorator                 

  16.12                   Create `@Public()`        DONE
                          decorator using           
                          `SetMetadata`             

  16.13                   Create reusable           DONE
                          `@Roles(...)` and         
                          `@Permissions(...)`       
                          metadata decorators       

  16.14                   Add `requestId` to        DONE
                          successful response       
                          envelope and headers      

  16.15                   Add Swagger response DTOs DONE
                          (`ApiResponseDto<T>`,     
                          `ApiErrorResponseDto`)    

  16.16                   Create pure utility       DONE
                          helpers (date, file,      
                          string) in `common/utils` 

  16.17                   Review common             DONE
                          infrastructure            
                          integration and verify    
                          compilation               
  -------------------------------------------------------------------------

### Implementation notes & conventions established

#### Standard successful response

`ApiResponse<T>` wraps all controller results in:

```typescript
export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  timestamp: string;
  path: string;
  requestId: string;
}
```

The response interceptor resolves custom messages set via `@ResponseMessage('...')` or falls back to `'Request successful'`.

#### Standard error response

`HttpExceptionFilter` captures all exceptions and formats them uniformly:

```json
{
  "success": false,
  "statusCode": 404,
  "error": "Not Found",
  "message": "Resource not found",
  "timestamp": "2026-11-20T17:00:00.000Z",
  "path": "/api/v1/resource",
  "requestId": "550e8400-e29b-41d4-a716-446655440000",
  "details": null
}
```

#### Request ID and context-aware logging

- `RequestIdMiddleware` assigns/forwards `X-Request-ID`.
- `RequestContextService` manages execution context using Node.js `AsyncLocalStorage`.
- `AppLoggerService` automatically prepends `[Request ID: <uuid>]` to logs.
- The exception filter uses the shared logger and request context.

#### Dependency injection registration

The global exception filter and response interceptor are registered through NestJS application tokens (`APP_FILTER`, `APP_INTERCEPTOR`).

#### Current user decorator

`@CurrentUser()` reads `request.user`. It does **not** authenticate the request by itself; a future authentication guard/strategy validates the JWT and populates `request.user`.

------------------------------------------------------------------------

## 6. Current phase --- Phase 17: Authentication and Session Management (COMPLETE)

**Goal:** Establish user identity securely, support multi-device sessions with rotating refresh tokens, hash credentials with Argon2, enforce global authentication guards, and deliver a premium neumorphic frontend experience.

> Comprehensive architecture specification: [`docs/AUTHENTICATION_ARCHITECTURE.md`](AUTHENTICATION_ARCHITECTURE.md)  
> Operational skill guide: `.agents/skills/auth-session-management/SKILL.md`

### Phase 17 roadmap & progress

  -------------------------------------------------------------------------
  Step                    Work                      Status
  ----------------------- ------------------------- -----------------------
  17.1                    Authentication            DONE
                          architecture and          
                          planning                  

  17.2                    Authentication database   DONE
                          schema (`AuthSession` &   
                          `PasswordResetToken`)     

  17.3                    Install authentication    DONE
                          dependencies (passport,   
                          jwt, argon2, cookies)     

  17.4                    Password hashing using    DONE
                          Argon2 (PasswordService)  

  17.5                    User registration         DONE
                          (RegisterDto, validation) 

  17.6                    User login and            DONE
                          credential verification   

  17.7                    JWT access-token          DONE
                          generation (15m TTL)      

  17.8                    Refresh-token generation  DONE
                          and hashed storage        

  17.9                    Refresh-token rotation    DONE
                          and reuse detection       

  17.10                   Multi-device session      DONE
                          management endpoints      

  17.11                   Logout and session        DONE
                          revocation mechanisms     

  17.12                   Forgot and reset password DONE
                          token workflows           

  17.13                   Passport JWT access       DONE
                          strategy                  

  17.14                   JWT authentication guard  DONE

  17.15                   Global authentication     DONE
                          guard (`APP_GUARD`)       

  17.16                   Integrate `@Public()` and DONE
                          `@CurrentUser()` in auth  

  17.17                   Roles and permissions     DONE
                          guards integration        

  17.18                   Swagger authentication    DONE
                          documentation             

  17.19                   Neumorphic Frontend Design DONE
                          (Light & Dark Mode, Sileo)
  -------------------------------------------------------------------------

### Detailed Step Breakdown

#### Step 17.1 --- Authentication architecture and planning (DONE)
- **Goal:** Design the complete hybrid stateless/stateful authentication architecture.
- **Completed Work:** Documented in `docs/AUTHENTICATION_ARCHITECTURE.md` and established the `auth-session-management` skill. Defined token lifetimes, Argon2 hashing parameters, multi-device session schema, and CSRF mitigation.

#### Step 17.2 --- Authentication database schema (`AuthSession`) (SCHEMA DEFINED / PENDING MIGRATION)
- **Goal:** Add `AuthSession` model to `apps/api/prisma/schema.prisma` and establish a one-to-many relation with `User`.
- **Status:** Schema definition added to `schema.prisma` with `refreshTokenHash` (`@unique`), `expiresAt`, `revokedAt`, `lastUsedAt`, `userAgent`, `ipAddress`, and compound indexes. Forward migration pending execution.

#### Step 17.3 --- Install authentication dependencies (DONE)
- **Goal:** Install required packages in `apps/api`.
- **Completed Work:** Added `@nestjs/passport`, `@nestjs/jwt`, `passport`, `passport-jwt`, `argon2`, and `cookie-parser`.

#### Step 17.4 --- Password hashing using Argon2 (DONE)
- **Goal:** Create an isolated `PasswordService` for memory-hard Argon2id hashing and verification.
- **Completed Work:** Implemented `PasswordService` in `apps/api/src/common/services/password.service.ts` using `argon2.HashOptions` and `argon2.argon2id` (`memoryCost: 19456`, `timeCost: 2`, `parallelism: 1`). Provides `hashPassword()` and `verifyPassword()`.

#### Step 17.5 --- User registration (DONE)
- **Goal:** Implement `POST /api/v1/auth/register` with input validation, duplicate email handling, Argon2 hashing, and safe user projection.
- **Completed Work:**
  1. **DTO Validation Rules (`RegisterDto`)**:
     - `name`: string, trimmed, min 2, max 80 characters (`@IsString()`, `@MinLength(2)`, `@MaxLength(80)`).
     - `email`: valid email, trimmed, normalized to lowercase, max 254 characters (`@IsEmail()`, `@MaxLength(254)`).
     - `password`: string, min 12, max 128 characters (`@IsString()`, `@MinLength(12)`, `@MaxLength(128)`).
  2. **Argon2 Integration**: Injected `PasswordService` into `AuthService` to securely hash raw passwords before storing.
  3. **Duplicate Email Handling**:
     - Pre-query check via `prisma.user.findUnique({ where: { email } })` throwing `ConflictException('Email is already registered.')`.
     - Database error catch for Prisma code `P2002` re-throwing `ConflictException('Email is already registered.')`.
  4. **Safe User Response**: Explicit Prisma select projection `{ id: true, name: true, email: true, createdAt: true }` strictly omitting `passwordHash`.
  5. **Controller & Swagger**: Decorated with `@Public()`, `@Post('register')`, `@HttpCode(HttpStatus.CREATED)`, `@ResponseMessage('Account registered successfully')`, and OpenAPI schemas. Verified working successfully with CUID v2 generated user ID.

#### Step 17.6 --- User login and credential verification (IN PROGRESS)
- **Goal:** Validate user email and password securely, returning user data while preparing for session tokens.
- **Implemented Work:**
  1. **Login Endpoint**: `POST /api/v1/auth/login` implemented in `AuthController.login()` annotated with `@Public()`, `@HttpCode(HttpStatus.OK)`, `@ResponseMessage('Login successful')`, `@ApiOkResponse`, and `@ApiUnauthorizedResponse`.
  2. **Login DTO Validation (`LoginDto`)**:
     - `email`: `@IsEmail()`, `@MaxLength(254)`, trimmed and normalized to lowercase via `@Transform()`.
     - `password`: `@IsString()`, `@MinLength(12)`, `@MaxLength(128)`.
  3. **Argon2 Password Verification**: Fetches stored `user.passwordHash` and executes `await this.passwordService.verifyPassword(password, user.passwordHash)`.
  4. **Generic Invalid-Credentials Response**: Throws identical `UnauthorizedException('Invalid email or password.')` for both unknown emails and incorrect passwords, preventing account enumeration and timing side-channels.
  5. **Safe User Response**: Returns `{ user: { id, name, email } }` strictly excluding `passwordHash`.
  6. **Pending Work**: Token generation (stateless 15-minute JWT access token + 7-day rotating refresh token in `HttpOnly` cookie) and persistent `AuthSession` record creation are scheduled for Steps 17.7 and 17.8.

#### Step 17.7 --- JWT access-token generation (PLANNED)
- **Goal:** Issue stateless 15-minute JWT access tokens with payload containing `sub`, `email`, `roles`, `permissions`, and `sessionId`.

#### Step 17.8 --- Refresh-token generation and storage (PLANNED)
- **Goal:** Issue 7-day cryptographically random refresh tokens, set in `HttpOnly` `SameSite=Lax` cookies, and store their Argon2 hash in `AuthSession`.

#### Step 17.9 --- Refresh-token rotation and reuse detection (PLANNED)
- **Goal:** Implement `POST /api/v1/auth/refresh` to atomically rotate refresh tokens. If a previously consumed or revoked token is received, immediately revoke the session.

#### Step 17.10 --- Session management (PLANNED)
- **Goal:** Provide `GET /api/v1/auth/sessions` listing all active devices for the authenticated user with metadata.

#### Step 17.11 --- Logout and session revocation (PLANNED)
- **Goal:** Implement single-device logout (`POST /api/v1/auth/logout`), remote session termination (`DELETE /api/v1/auth/sessions/:id`), and revoke-all killswitch (`POST /api/v1/auth/logout-all`).

#### Step 17.12 --- Forgot and reset password (PLANNED)
- **Goal:** Implement time-limited cryptographic password reset tokens and automatic session revocation upon password update.

#### Step 17.13 --- JWT strategy (PLANNED)
- **Goal:** Implement `JwtAccessStrategy` extending `PassportStrategy(Strategy, 'jwt')` extracting Bearer tokens and returning `AuthenticatedUser`.

#### Step 17.14 --- JWT authentication guard (PLANNED)
- **Goal:** Implement `JwtAuthGuard` handling validation errors and throwing standard `UnauthorizedException`.

#### Step 17.15 --- Global authentication guard (PLANNED)
- **Goal:** Register `JwtAuthGuard` globally using `APP_GUARD` in `app.module.ts`.

#### Step 17.16 --- Integrate `@Public()` and `@CurrentUser()` (PLANNED)
- **Goal:** Ensure `JwtAuthGuard` checks `IS_PUBLIC_KEY` via `Reflector` to bypass public endpoints, and controllers cleanly extract `request.user` via `@CurrentUser()`.

#### Step 17.17 --- Roles and permissions guards (PLANNED)
- **Goal:** Implement `RolesGuard` and `PermissionsGuard` checking `@Roles()` and `@Permissions()` metadata against authenticated user claims.

#### Step 17.18 --- Swagger authentication documentation (PLANNED)
- **Goal:** Add `@ApiBearerAuth()`, `@ApiCookieAuth()`, request DTOs, and response schemas to OpenAPI documentation.

---

## 7. Planned feature development roadmap

The following is the intended order after common infrastructure.
Implement each feature incrementally: schema/model, DTO validation,
service, controller, Swagger documentation, authorization, and relevant
database indexes.

### Phase 17 --- Authentication and sessions (DONE)

**Goal:** Establish user identity securely, support multi-device sessions with rotating refresh tokens, hash credentials with Argon2, and enforce global authentication guards.

> Note: Detailed architecture specification is available in [`docs/AUTHENTICATION_ARCHITECTURE.md`](AUTHENTICATION_ARCHITECTURE.md). Steps 17.1–17.19 are fully implemented, verified, and source-code audited. Phase 17 is COMPLETE.

### Phase 18 --- Users (NEXT STEP)

**Goal:** Manage user profiles and account information.

Work items: 1. Read the current user's profile. 2. Update profile
fields. 3. Change password securely. 4. Add user lookup/search. 5. Add
pagination and validation. 6. Protect account data with authentication
and authorization.

### Phase 19 --- Workspaces and memberships

**Goal:** Allow users to create workspaces and collaborate.

Work items: 1. Create workspace CRUD. 2. Associate the creator as owner. 3. Add workspace membership operations. 4. Invite users. 5.
Accept/reject invitations. 6. Remove members and handle ownership
changes. 7. Enforce workspace-level membership rules. 8. Add pagination,
filters and Swagger documentation.

### Phase 20 --- Roles and permissions (RBAC)

**Goal:** Control what users can do within workspaces and projects.

Work items: 1. Define workspace roles and project roles. 2. Define
permission names and their meaning. 3. Decide which roles grant which
permissions. 4. Implement authorization guards. 5. Read role/permission
metadata using `Reflector`. 6. Verify permissions against server-side
membership records. 7. Apply authorization to workspace and project
endpoints.

### Phase 21 --- Projects

**Goal:** Manage projects inside workspaces.

Work items: 1. Create project CRUD. 2. Validate workspace membership. 3.
Add project members and roles. 4. Manage project status and dates. 5.
Add project filtering, sorting and pagination. 6. Protect operations
with authorization.

### Phase 22 --- Tasks and assignments

**Goal:** Build the core task-management workflow.

Work items: 1. Create task CRUD. 2. Assign tasks to one or more users. 3. Validate project/workspace membership. 4. Add status and priority
changes. 5. Add due dates and overdue handling. 6. Add labels if
required. 7. Add filtering, sorting and pagination. 8. Record meaningful
task activity. 9. Add authorization for task operations.

### Phase 23 --- Kanban board

**Goal:** Present tasks by workflow status.

Work items: 1. Define allowed status transitions. 2. Create board and
column APIs. 3. Support moving a task between statuses. 4. Support
ordering tasks within a column if required. 5. Validate that a task
belongs to the relevant project. 6. Later broadcast changes using
Socket.IO.

### Phase 24 --- Comments and discussions

**Goal:** Enable collaboration on tasks and projects.

Work items: 1. Create comments. 2. Read comments with pagination. 3.
Edit/delete comments with ownership/permission checks. 4. Add mentions
when the notification model is ready. 5. Store relevant activity events.

### Phase 25 --- File management

**Goal:** Upload and retrieve project/task attachments.

Work items: 1. Define file metadata in PostgreSQL. 2. Implement local
file storage initially. 3. Validate file size, type and access
permissions. 4. Upload and associate files with tasks/projects. 5.
Download files securely. 6. Delete files and metadata safely. 7. Later
consider object storage.

### Phase 26 --- Notifications

**Goal:** Inform users about relevant events.

Work items: 1. Define notification types and document schema. 2. Create
notification persistence operations. 3. Implement unread/read state. 4.
Add pagination and filtering. 5. Generate notifications for assignments,
comments and invitations. 6. Later deliver real-time updates through
Socket.IO and background jobs.

### Phase 27 --- Real-time chat

**Goal:** Support direct and group communication.

Work items: 1. Design conversations and membership. 2. Implement
Socket.IO gateway and authentication. 3. Persist messages in MongoDB. 4.
Implement conversation history with cursor pagination. 5. Add
online/offline presence using Redis. 6. Add message delivery/read state
as required. 7. Add attachment support. 8. Enforce conversation
membership on every relevant operation.

### Phase 28 --- Activity logs

**Goal:** Maintain a useful history of important actions.

Work items: 1. Define activity event structure in MongoDB. 2. Record
actor, workspace, entity type, entity ID and timestamp. 3. Record
task/project/member changes. 4. Add filtering and cursor pagination. 5.
Add workspace activity views. 6. Avoid logging secrets or unnecessary
sensitive data.

### Phase 29 --- Search improvements

**Goal:** Provide useful search across WorkSphere.

Work items: 1. Expand search to projects, workspaces, users and
comments. 2. Combine full-text and partial matching where appropriate. 3. Add filters and sorting. 4. Add pagination. 5. Validate query length
and resource limits. 6. Inspect query plans and indexes with realistic
data. 7. Measure relevance and accuracy, not just speed.

### Phase 30 --- Background jobs

**Goal:** Move slow or retryable work outside HTTP request processing.

Work items: 1. Configure BullMQ using Redis. 2. Define queues and job
payloads. 3. Add workers/processors. 4. Handle retries and backoff. 5.
Add failed-job visibility and safe reprocessing. 6. Use jobs for
invitations, notifications, file processing and webhook delivery.

### Phase 31 --- Webhooks

**Goal:** Allow external systems to receive WorkSphere events.

Work items: 1. Define webhook endpoint/subscription models. 2. Allow
authorized users to register endpoints. 3. Sign outgoing webhook
requests. 4. Deliver events through BullMQ. 5. Implement retry/backoff
behavior. 6. Store delivery attempts and outcomes. 7. Add delivery
history and replay controls.

### Phase 32 --- Analytics and dashboards

**Goal:** Summarize project and task progress.

Work items: 1. Define metrics and their exact meanings. 2. Implement
workspace/project summaries. 3. Count completed, pending and overdue
tasks. 4. Add date-range filtering. 5. Optimize aggregation queries. 6.
Cache expensive summaries where appropriate.

### Phase 33 --- Frontend integration

**Goal:** Connect the Next.js UI to the completed backend capabilities.

Work items: 1. Establish shared API client and environment
configuration. 2. Build authentication pages and session handling. 3.
Build workspace and project navigation. 4. Build task lists and task
detail views. 5. Build the Kanban interface. 6. Add comments,
notifications and chat UI. 7. Add loading, empty and error states. 8.
Keep frontend authorization checks as UX only; backend remains
authoritative.

### Phase 34 --- Operational improvements

**Goal:** Prepare the application for reliable deployment.

Work items: 1. Separate development and production configuration. 2.
Manage secrets safely. 3. Add structured production logging. 4. Add
health/readiness endpoints. 5. Review database indexes and query plans. 6. Configure backups and restore procedures. 7. Review upload limits and
storage permissions. 8. Configure deployment and process shutdown
behavior. 9. Document environment setup and operational procedures.

---

## 8. Key implementation rules and lessons

1.  **Do not edit applied Prisma migration files.** Create a new
    migration for a new schema change.
2.  **Preserve ESM / NodeNext.** Do not switch module systems without a
    specific reason.
3.  **Use PostgreSQL port 5433 from the host.** The container listens on
    5432 internally.
4.  **Keep database responsibilities clear.** PostgreSQL is the source
    of truth for relational records; MongoDB stores the selected
    document/event data; Redis is for cache and coordination.
5.  **Do not trust client-supplied user IDs or roles.** Derive identity
    from verified authentication and authorization context.
6.  **`@CurrentUser()` is not authentication.** It only reads the user
    object already placed on the request by authentication
    infrastructure.
7.  **`@Public()` is only metadata.** It has no access-control effect
    until a guard reads it.
8.  **Avoid duplicate global registrations.** Use either the chosen
    dependency-injection registration or manual registration, not both.
9.  **Do not expose stack traces or internal exception details to
    clients.**
10. **Do not log passwords, access tokens, refresh tokens, or secrets.**
11. **Indexes should follow real query patterns.** Validate with
    representative data and `EXPLAIN ANALYZE`; an index existing does
    not guarantee the planner will use it.
12. **Keep controllers thin.** Controllers handle HTTP concerns;
    services contain application/business logic.
13. **Validate incoming data at API boundaries.** Continue using DTOs
    and the global `ValidationPipe`.
14. **Document endpoints as they are added.** Keep Swagger aligned with
    actual request and response contracts.
15. **Implement one step at a time.** Understand the purpose before
    adding more abstractions.

---

## 9. How to resume work in a new conversation

Use this prompt when continuing WorkSphere in a new chat:

> I am continuing my WorkSphere project. Please use the attached
> `WORKSPHERE_STEP_GUIDE.md` as the project source of truth. First
> identify the latest completed step and the next incomplete step.
> Continue with only that next step. Teach me what it is, why we need
> it, how it works, the exact files and code to add, and how to verify
> it. Preserve my existing TurboRepo, pnpm, NestJS ESM/NodeNext, Prisma
> 7, PostgreSQL, MongoDB and Redis setup. Do not ask me for screenshots
> at every step; I will share errors or screenshots when needed. Do not
> add a testing phase to the roadmap.

### Current resume point

- Phase 1--16 (Common infrastructure & cross-cutting components) are completed.
- Phase 17 (Authentication, Multi-device session rotation, Argon2id credentials, RBAC guards & frontend UI) is **COMPLETED**.
- The next planned task is **Phase 18 --- Users & Profiles**.

---

## 10. Progress update template

When a step is completed, update the table or add a note using this
format:

```text
Step:
Status: DONE / IN PROGRESS / BLOCKED
Files created or changed:
Important decisions:
Commands/migrations run:
Verification performed:
Known issue or next action:
```

This keeps the guide useful as a project handover and recovery document.
