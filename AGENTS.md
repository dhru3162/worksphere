<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": true` in the root `turbo.json` or `turbo.jsonc` to opt in; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->

# WorkSphere Architecture & Development Guidelines

Welcome to WorkSphere. This document establishes the permanent, mandatory architectural rules, structure, and development practices for the entire repository. Every developer and AI agent working on this codebase must adhere strictly to these principles.

---


## 1. Architecture Overview

WorkSphere is an enterprise-grade project management and team collaboration platform architected as a **Modular Monolith** organized in a **Turborepo** monorepo managed with **pnpm**.

- **Modular Monolith**:
  - The backend runs within a single unified NestJS process (`apps/api`), avoiding the operational fragility, network overhead, and complexity of microservices.
  - Features are encapsulated into domain modules communicating through explicit in-process NestJS Dependency Injection or internal events/queues.
  - Strictly **no microservices**: do not split features into separate HTTP services, containers, or distributed RPC runtimes.
- **TypeScript & Native ESM**:
  - Both frontend and backend are written in strict TypeScript.
  - The backend runs on native Node.js ECMAScript Modules (`NodeNext`) requiring strict relative import paths with `.js` extensions and `import.meta` globals.
- **Monorepo Orchestration**:
  - Managed with **pnpm workspaces** and **Turborepo** for optimized task execution, topological builds, and remote/local caching.
- **Polyglot Persistence Layer**:
  - **PostgreSQL 17**: The primary relational data store managed via **Prisma ORM**.
  - **MongoDB 8**: Flexible document database managed via **Mongoose** for audit logs, real-time chats, and notifications.
  - **Redis 7**: In-memory data store for caching, user presence tracking, and **BullMQ** background job queues.

---


## 2. Monorepo & Backend Directory Structure


### Monorepo Map

```text
worksphere/
├── apps/
│   ├── api/                     # Backend NestJS Modular Monolith application
│   │   ├── src/
│   │   │   ├── common/          # Cross-cutting infrastructure & shared utilities
│   │   │   ├── config/          # [Planned] Centralized configuration & environment schemas
│   │   │   ├── database/        # Database connections (Prisma, Mongoose, Redis)
│   │   │   ├── infrastructure/  # [Planned] External adapters, BullMQ workers, WebSocket gateways
│   │   │   ├── modules/         # Isolated domain-driven NestJS modules
│   │   │   ├── app.module.ts    # Root application module orchestrating domain modules
│   │   │   └── main.ts          # Application bootstrap entrypoint
│   │   ├── prisma/              # Prisma schema & migrations
│   │   └── AGENTS.md            # Backend-specific architecture instructions
│   └── web/                     # Frontend Next.js application (App Router)
├── packages/
│   ├── ui/                      # Shared reusable UI component library (worksphere-ui)
│   ├── types/                   # Shared TypeScript models, contracts, DTO types (@repo/types)
│   ├── typescript-config/       # Base and target tsconfig presets (@repo/typescript-config)
│   └── eslint-config/           # Monorepo linting configurations (@repo/eslint-config)
├── docker/
│   └── docker-compose.yml       # Local development containers (Postgres, Mongo, Redis)
├── turbo.json                   # Turborepo task pipeline configuration
├── pnpm-workspace.yaml          # Monorepo workspace declarations
└── AGENTS.md                    # Root architecture instructions (this file)
```

### Backend Structure (`apps/api/src/`)

The backend codebase adheres to a clear separation of concerns across five top-level areas:

1. `common/` (_Implemented_):
   - Cross-cutting components shared across all modules without domain business logic.
   - `decorators/`: Request metadata, auth, and parameter extractors (`@CurrentUser`, `@Public`, `@Roles`, `@Permissions`, `@ResponseMessage`).
   - `dto/`: Shared response envelopes (`ApiResponseDto`, `ApiErrorResponseDto`).
   - `filters/`: Global exception handling (`HttpExceptionFilter`).
   - `interceptors/`: Unified response transformation (`ResponseInterceptor`).
   - `interfaces/`: Core shared contracts (`ApiResponse<T>`, `AuthenticatedUser`).
   - `middleware/`: HTTP pipeline utilities (`RequestIdMiddleware`).
   - `services/`: Global context and logging (`RequestContextService`, `AppLoggerService`).
   - `utils/`: Pure helper functions decoupled from NestJS and databases (`date.util.ts`, `file.util.ts`, `string.util.ts`).
2. `config/` (_Planned_):
   - Centralized, validated environment variable configurations and validation schemas (e.g., using `@nestjs/config` and type-safe schemas).
3. `database/` (_Implemented_):
   - Dedicated connection modules, service wrappers, and schemas for persistent data stores:
     - `prisma/`: PrismaService lifecycle hooks and PostgreSQL client initialization.
     - `mongodb/`: MongooseModule configuration and document schemas (`notifications`, `activity-logs`, `chat-messages`).
     - `redis/`: Redis connection client initialization and lifecycle management.
4. `modules/` (_Implemented / Expanding_):
   - Self-contained domain modules containing controllers, services, entities, and feature DTOs:
     - `search/` (_Implemented_): Full-text search engine utilizing PostgreSQL GIN/tsvector indexing.
     - _Planned domain modules_: `auth/`, `users/`, `workspaces/`, `projects/`, `tasks/`, `comments/`, `chat/`, `notifications/`, `webhooks/`.
5. `infrastructure/` (_Planned_):
   - Adapters for external services, Socket.IO gateways, Server-Sent Events (SSE) dispatchers, and BullMQ queue producers/processors.

---

## 3. Common Infrastructure Conventions

All incoming requests and outgoing responses pass through standardized infrastructure mechanisms:

1. **Global API Response Interceptor (`ResponseInterceptor`)**:
   - Intercepts all successful controller responses and wraps them in a standardized JSON envelope (`success`, `message`, `data`, `timestamp`, `path`, `requestId`).
   - Resolves custom response messages configured via `@ResponseMessage()`.
2. **Global HTTP Exception Filter (`HttpExceptionFilter`)**:
   - Catches all exceptions (`HttpException` and unhandled errors).
   - Returns a consistent error envelope (`success: false`, `statusCode`, `error`, `message`, `timestamp`, `path`, `requestId`, `details`).
   - Integrates with `AppLoggerService` to log errors accompanied by the request ID and call stack.
3. **Request ID Middleware (`RequestIdMiddleware`)**:
   - Intercepts every inbound HTTP request.
   - Reads existing `X-Request-ID` or generates a cryptographically random UUID (`randomUUID()`).
   - Attaches `x-request-id` to the request headers and sets `X-Request-ID` on the HTTP response header.
4. **`RequestContextService` (AsyncLocalStorage)**:
   - Uses Node.js `AsyncLocalStorage` to maintain request-scoped context across asynchronous call chains without manual parameter passing.
   - Provides access to the current `requestId` throughout downstream services and loggers.
5. **`AppLoggerService`**:
   - Context-aware logging service wrapping NestJS `Logger`.
   - Automatically prefixes log messages with the current request ID (`[Request ID: <uuid>] <message>`) retrieved from `RequestContextService`.
6. **Built-in Custom Decorators**:
   - `@ResponseMessage(message: string)`: Overrides the default envelope message (`'Request successful'`) for a controller endpoint.
   - `@CurrentUser(field?)`: Parameter decorator extracting the authenticated user payload from `request.user`.
   - `@Public()`: Marks an endpoint as publicly accessible, bypassing global authentication guards.
   - `@Roles(...roles: string[])`: Attaches required role metadata for RBAC authorization guards.
   - `@Permissions(...permissions: string[])`: Attaches required permission keys for fine-grained capability guards.
7. **Common API Interfaces & DTOs**:
   - `ApiResponse<T>`: Strict TypeScript interface representing standard success envelopes.
   - `AuthenticatedUser`: Canonical interface representing the decoded JWT user context (`id`, `email`, `roles`, `permissions`).
   - `ApiResponseDto<T>` and `ApiErrorResponseDto`: Swagger-annotated generic DTO classes for OpenAPI documentation.
8. **Swagger OpenAPI Documentation**:
   - Generated automatically using `@nestjs/swagger` and available at `/api/docs`.
   - Controllers and endpoints must be annotated with `@ApiTags()`, `@ApiOperation()`, and appropriate response schemas.
9. **Pure Utility Functions (`src/common/utils/`)**:
   - Utility functions (date formatting, string manipulation, file validation/sanitization) must remain **pure functions**.
   - Utilities must remain completely decoupled from NestJS decorators, controllers, and database drivers.

---

## 4. Coding Conventions

1. **Strict TypeScript & ESM**:
   - Maintain `"strict": true` across all tsconfig targets.
   - All relative imports in `apps/api` **must include the explicit `.js` extension** (e.g., `import { Foo } from './foo.js'`).
   - Use `import.meta.dirname` and `import.meta.filename` instead of `__dirname` or `__filename`.
2. **NestJS Dependency Injection**:
   - Always inject dependencies via constructor injection.
   - Never instantiate services, repositories, or database clients using `new` inside application code.
3. **Separation of Concerns (Thin Controllers, Rich Services)**:
   - **Controllers are thin**: Map routes, extract parameters (`@Param()`, `@Query()`, `@Body()`), invoke DTO validation, and delegate to services. No SQL, no Prisma queries, and no business calculations in controllers.
   - **Services hold business logic**: Manage transactional boundaries, orchestrate domain workflows, enforce business rules, and communicate with database abstractions.
4. **Input Validation via DTOs**:
   - Every mutating endpoint must define an explicit DTO using `class-validator` and `class-transformer`.
   - Global `ValidationPipe` enforces `{ whitelist: true, forbidNonWhitelisted: true, transform: true }`.
5. **Security & Zero-Trust Client Data**:
   - **Never trust client-provided roles, permissions, or ownership claims.**
   - User identity, workspace memberships, and permissions must be derived exclusively from verified JWT tokens and server-side database checks.
6. **Package Restraint**:
   - Do not install redundant or speculative third-party dependencies.
   - Prefer Node.js built-ins and established NestJS/Turborepo tools.

---

## 5. Database Conventions

WorkSphere employs specialized data stores based on domain requirements:

| Database          | Responsibility                                                                               | Tooling / Access                                        |
| :---------------- | :------------------------------------------------------------------------------------------- | :------------------------------------------------------ |
| **PostgreSQL 17** | Relational, transactional business data: Users, Workspaces, Teams, Projects, Tasks, Comments | **Prisma ORM** (`@prisma/client`, `@prisma/adapter-pg`) |
| **MongoDB 8**     | High-volume, flexible document data: Notifications, Activity Logs, Chat Messages             | **Mongoose** (`@nestjs/mongoose`, `mongoose`)           |
| **Redis 7**       | Cache storage, user presence, session tracking, BullMQ job queues                            | **ioredis** (`ioredis`)                                 |

### Database Rules & Migrations:

1. **Prisma Migrations for PostgreSQL**:
   - All relational schema changes must be driven by Prisma schema modifications (`apps/api/prisma/schema.prisma`).
   - Apply migrations using `pnpm exec prisma migrate dev`.
2. **Never Alter Applied Migrations**:
   - **Never modify, edit, or delete existing migration SQL files that have already been applied to any environment.**
   - New database changes must always be introduced via a new forward migration.
3. **Encapsulated Data Access**:
   - Keep Prisma and Mongoose operations within domain services or database layer providers.
   - Business services must not construct raw SQL or access database drivers directly unless performing specialized indexing queries (e.g. tsvector search).

---

## 6. API Standards & Envelope Specifications

- **Global Route Prefix**: All HTTP endpoints are served under `/api/v1` (configured via `app.setGlobalPrefix('api/v1')`).
- **Swagger Documentation**: Available at `/api/docs`.
- **Request ID Header**: Inbound and outbound HTTP headers must contain `X-Request-ID`.

### Standard Success Response Envelope

Every successful API response returns HTTP status `200` or `201` wrapped in this structure:

```json
{
  "success": true,
  "message": "Request successful",
  "data": {},
  "timestamp": "2026-11-20T17:00:00.000Z",
  "path": "/api/v1/search/tasks",
  "requestId": "550e8400-e29b-41d4-a716-446655440000"
}
```

### Standard Error Response Envelope

Exceptions caught by `HttpExceptionFilter` return the appropriate HTTP error code wrapped in this structure:

```json
{
  "success": false,
  "statusCode": 404,
  "error": "Not Found",
  "message": "The requested task was not found",
  "timestamp": "2026-11-20T17:00:00.000Z",
  "path": "/api/v1/tasks/task-123",
  "requestId": "550e8400-e29b-41d4-a716-446655440000",
  "details": null
}
```

### Standard HTTP Status Codes:

- `200 OK`: Standard successful retrieval or mutation.
- `201 Created`: Resource successfully created.
- `204 No Content`: Successful action with no return payload.
- `400 Bad Request`: Validation failure or malformed payload.
- `401 Unauthorized`: Missing or invalid authentication token.
- `403 Forbidden`: Authenticated user lacks sufficient roles or permissions.
- `404 Not Found`: Target resource does not exist.
- `409 Conflict`: Conflict with current state (e.g., duplicate unique field).
- `500 Internal Server Error`: Unhandled server-side exception.

---

## 7. Turborepo & Workspace Rules

1. **Dependency Management**:
   - Use `pnpm` exclusively. Never use `npm` or `yarn`.
   - Workspace packages are declared as dependencies via `workspace:*` (e.g., `"worksphere-ui": "workspace:*"`).
   - Install packages in the appropriate workspace using the `--filter` flag:
     `pnpm --filter api add <package>` or `pnpm --filter web add <package>`.
2. **Turborepo Pipelines**:
   - Run commands through Turbo:
     - `pnpm dev` - Starts development servers for all workspaces.
     - `pnpm build` - Runs build pipelines with topological dependency ordering and output caching.
     - `pnpm lint` - Lints all workspaces.
     - `pnpm check-types` - Runs TypeScript type checking across all workspaces.
3. **Strict Dependency Graph Rules**:
   - Applications (`apps/*`) may depend on shared packages (`packages/*`).
   - Packages must **never** depend on applications (`apps/*`).
   - Packages should avoid inter-package dependencies unless strictly required (e.g., `packages/ui` using `@repo/types`).
   - **Zero Circular Dependencies**: Cyclic dependencies across packages or modules are strictly forbidden.
4. **No Code Duplication**:
   - Shared data contracts, API schemas, and cross-cutting types belong in `packages/types`.
   - Shared, presentational UI components belong in `packages/ui`.
   - If a utility or type is used by both `apps/api` and `apps/web`, it MUST be extracted to a shared package.

---

## 8. Naming & Folder Conventions

- **File Names**: Always `kebab-case` with descriptive suffixes:
  - Modules: `<name>.module.ts`
  - Controllers: `<name>.controller.ts`
  - Services: `<name>.service.ts`
  - DTOs: `<action>-<name>.dto.ts` (e.g., `create-workspace.dto.ts`)
  - Entities / Schemas: `<name>.entity.ts` / `<name>.schema.ts`
  - Filters: `<name>.filter.ts`
  - Interceptors: `<name>.interceptor.ts`
  - Middleware: `<name>.middleware.ts`
  - Decorators: `<name>.decorator.ts`
  - Utils: `<name>.util.ts`
  - React Components: `kebab-case.tsx` or `PascalCase.tsx`.
- **Class & Interface Names**:
  - Classes: `PascalCase` matching file purpose (`WorkspaceService`, `CreateWorkspaceDto`, `HttpExceptionFilter`).
  - Interfaces / Types: `PascalCase` (`ApiResponse`, `AuthenticatedUser`, `WorkspaceMetadata`).
- **Methods and Variables**: `camelCase`.
- **Constants**: `UPPER_SNAKE_CASE` for configuration keys and metadata tokens (`ROLES_KEY`, `PERMISSIONS_KEY`).

---

## 8b. Frontend UI Standard

- `apps/web` UI is built with **HeroUI v3** on Tailwind v4 using the brand tokens in `apps/web/app/globals.css`.
- Before any UI work, follow the `worksphere-ui-design` skill: `apps/web/.claude/skills/worksphere-ui-design/SKILL.md`.
- Do not introduce another UI kit or icon library; icons are `lucide-react`.

---

## 9. Development Workflow & Engineering Standards

7. **Follow the Existing Architecture**:
   - Adhere strictly to the established modular monolith structure and conventions.
   - Do not invent alternative patterns or split services into microservices.
8. **Explain Architectural Decisions**:
   - When introducing changes or patterns, provide clear, concise technical reasoning based on these guidelines.
9. **No Unprompted Testing Tasks**:
   - Do NOT add testing tasks, test scripts, or test suites unless explicitly requested by the user.
10. **Verification**:
    - Verify changes using `pnpm lint` and `pnpm check-types` to ensure clean compilation and type safety across all workspaces.


## Supplied website design system

All `apps/web` pages follow **Forest on Obsidian / Linen**, using only the supplied palette variables in `app/globals.css`. Read the maintained `worksphere-ui-design` skill and its palette table before UI work. This replaces the prior Ember palette, typography and radius guidance. No new color hues or per-page hardcoded colors.


## Shared overlay components

Modal, AlertDialog, Drawer, Dropdown and Popover come from the local **`worksphere-ui`** package in `packages/ui`. These are custom native React components, with no UI-library dependency in that package. Use their explicit Trigger and heading/body/footer parts, and retain roots while toggling `isOpen` so exits animate. Other existing app primitives may continue using HeroUI. The palette remains defined in `apps/web/app/globals.css`.
