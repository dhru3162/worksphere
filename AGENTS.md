<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": true` in the root `turbo.json` or `turbo.jsonc` to opt in; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->

# WorkSphere Architecture & Development Guidelines

Welcome to WorkSphere. This document establishes the permanent, mandatory architectural rules, structure, and development practices for the entire repository. Every developer and AI agent working on this codebase must adhere strictly to these principles.

---

## 1. Core Architectural Paradigm: Modular Monolith

WorkSphere is structured as a **Modular Monolith** organized in a **Turborepo** monorepo managed with **pnpm**.

- **Single Deployable Units with High Modularity**:
  - Backend application: `apps/api` (NestJS)
  - Frontend application: `apps/web` (Next.js)
  - Shared packages: `packages/*`
- **Strictly No Microservices**:
  - Do NOT split backend features into separate microservice repositories, microservice containers, or independent HTTP services.
  - All backend business domains run within the unified `apps/api` NestJS runtime.
  - Communication across modules must occur via **in-process NestJS Dependency Injection** (direct service method calls) or internal event dispatchers / BullMQ queues.
- **Encapsulation & Boundaries**:
  - Each module owns its domain logic, entities/schemas, DTOs, and services.
  - Cross-module access must happen exclusively through explicitly exported provider interfaces. Never reach into the private internal implementation of another module.

---

## 2. Technology Stack Overview

| Layer | Technologies | Role / Guidance |
| :--- | :--- | :--- |
| **Frontend** | Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui | Located in `apps/web`. Employs React Server Components (RSC) and client islands. |
| **Backend** | NestJS 12+, TypeScript, ESM (`NodeNext`) | Located in `apps/api`. Modular monolith backend adhering to strict ESM imports (`.js`). |
| **Databases** | PostgreSQL, MongoDB, Prisma | PostgreSQL for primary relational/transactional data; MongoDB for documents/audit/flexible logs. Prisma as primary ORM/data access. |
| **Infrastructure** | Redis, BullMQ, Docker Compose, Socket.IO, SSE | Redis for caching & queues; BullMQ for async background jobs; Socket.IO & SSE for real-time events. |
| **Monorepo** | Turborepo, pnpm workspaces | Manages workspace dependencies, caching, and task pipelines. |

---

## 3. Workspace Directory Map

```text
worksphere/
├── apps/
│   ├── api/                     # Backend NestJS Modular Monolith application
│   │   ├── src/
│   │   │   ├── modules/         # Independent, domain-driven NestJS modules
│   │   │   ├── app.module.ts    # Root application module orchestrating domain modules
│   │   │   └── main.ts          # Application bootstrap entrypoint
│   │   ├── test/                # E2E & integration tests (Vitest)
│   │   └── AGENTS.md            # Backend-specific architecture instructions
│   └── web/                     # Frontend Next.js application (App Router)
│       ├── app/                 # Next.js App Router (pages, layouts, route handlers)
│       ├── components/          # Application-specific UI components
│       ├── hooks/               # Custom React hooks
│       ├── lib/                 # Utility functions, API clients, realtime clients
│       └── AGENTS.md            # Frontend-specific architecture instructions
├── packages/
│   ├── ui/                      # Shared reusable UI component library (@repo/ui)
│   ├── types/                   # Shared TypeScript models, contracts, DTO types (@repo/types)
│   ├── typescript-config/       # Base and target tsconfig presets (@repo/typescript-config)
│   └── eslint-config/           # Monorepo linting configurations (@repo/eslint-config)
├── docker/
│   └── docker-compose.yml       # Local development containers (Postgres, Mongo, Redis)
├── turbo.json                   # Turborepo task pipeline configuration
├── pnpm-workspace.yaml          # Monorepo workspace declarations
└── AGENTS.md                    # Root architecture instructions (this file)
```

---

## 4. Turborepo & Workspace Rules

1. **Dependency Management**:
   - Use `pnpm` exclusively. Never use `npm` or `yarn`.
   - Workspace packages are declared as dependencies via `workspace:*` (e.g., `"@repo/ui": "workspace:*"`).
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

## 5. Architectural Invariants (Must Follow)

1. **Modular Monolith Integrity**:
   - Every feature in `apps/api` lives inside its own self-contained module under `src/modules/<feature-name>/`.
   - No module may directly import another module's internal classes, models, or files. Only the target module's exported services or interfaces may be injected.
2. **Separation of Concerns**:
   - **Controllers are thin**: Responsible solely for HTTP route binding, parameter extraction, invoking validation pipes, and delegating to services. No SQL, no Prisma queries, no business calculations in controllers.
   - **Services contain business logic**: Orchestrate transactions, validate business constraints, trigger events, and interact with the database abstraction layer.
   - **Data Access is decoupled**: Database operations are encapsulated in Prisma service layers or dedicated repositories. Business logic must never be tightly coupled to raw database drivers.
3. **Realtime & Asynchronous Workflows**:
   - Heavy, long-running, or deferred operations (e.g. emails, reports, sync tasks) must be offloaded to **BullMQ** queues powered by **Redis**.
   - Interactive events must be broadcasted via **Socket.IO** (bidirectional) or **Server-Sent Events (SSE)** (unidirectional streaming).
4. **ESM and NodeNext Strictness**:
   - The backend runs on native Node.js ESM with `"moduleResolution": "nodenext"`.
   - All relative file imports within `apps/api` MUST explicitly include the `.js` file extension (e.g., `import { FooService } from './foo.service.js'`).
   - Node built-in globals like `__dirname` and `__filename` are replaced by `import.meta.dirname` and `import.meta.filename`.
5. **Configuration and Secret Security**:
   - Never hardcode database connection strings, API secrets, Redis URLs, or auth keys in the codebase.
   - Read configurations exclusively from environment variables via configuration modules.
   - Provide default fallback configs only for local Docker compose services in `.env.example`.
6. **Package Restraint**:
   - Do NOT install redundant or speculative dependencies.
   - Prefer existing tools and NestJS/Next.js ecosystem standards before adding third-party packages.

---

## 6. Naming & Folder Conventions

- **File Names**: Always `kebab-case` with descriptive suffixes:
  - Modules: `<name>.module.ts`
  - Controllers: `<name>.controller.ts`
  - Services: `<name>.service.ts`
  - DTOs: `<action>-<name>.dto.ts` (e.g., `create-workspace.dto.ts`)
  - Entities/Schemas: `<name>.entity.ts` / `<name>.schema.ts`
  - React Components: `kebab-case.tsx` or `PascalCase.tsx` (consistently followed within the package).
- **Class & Interface Names**:
  - Classes: `PascalCase` matching file purpose (`WorkspaceService`, `CreateWorkspaceDto`).
  - Interfaces / Types: `PascalCase` (e.g., `WorkspaceMetadata`, `UserRole`).
- **Methods and Variables**: `camelCase`.
- **Constants**: `UPPER_SNAKE_CASE` for immutable global primitives or configuration keys.

---

## 7. Adding New Features Checklist

When introducing a new feature to WorkSphere:
1. **Define Shared Contracts**: Place any shared types/DTO interfaces in `packages/types` if consumed by both frontend and backend.
2. **Backend Module**: Create `apps/api/src/modules/<feature-name>/` with module, controller, service, DTOs, and tests.
3. **Database Migration**: If the feature requires schema updates, add models to the Prisma schema, run migrations, and keep data access isolated.
4. **Register in Root Module**: Import the feature module into `apps/api/src/app.module.ts`.
5. **Frontend View**: Create the corresponding pages or routes in `apps/web/app/` using React Server Components by default, pulling UI primitives from `@repo/ui`.
6. **Verification**: Run `pnpm lint` and `pnpm check-types` across the repository to ensure strict type safety.
