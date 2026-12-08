# WorkSphere

<div align="center">

**Enterprise-grade Project Management & Real-Time Team Collaboration Platform**

[![Turborepo](https://img.shields.io/badge/monorepo-turborepo-blue)](https://turbo.build/repo)
[![pnpm](https://img.shields.io/badge/package_manager-pnpm-orange)](https://pnpm.io/)
[![Next.js](https://img.shields.io/badge/frontend-Next.js%2016-black)](https://nextjs.org/)
[![NestJS](https://img.shields.io/badge/backend-NestJS%2012-red)](https://nestjs.com/)
[![PostgreSQL](https://img.shields.io/badge/relational_db-PostgreSQL%2017-blue)](https://www.postgresql.org/)
[![MongoDB](https://img.shields.io/badge/document_db-MongoDB%208-green)](https://www.mongodb.com/)
[![Redis](https://img.shields.io/badge/cache%20%26%20queue-Redis%207-darkred)](https://redis.io/)

</div>

---

## 📌 Overview

**WorkSphere** is a modern, enterprise-style workspace and project management platform built as a high-performance **Modular Monolith** inside a **Turborepo** monorepo. It converges the best aspects of tools like **Trello** (Kanban pipelines), **Slack** (real-time chat and presence), **Jira** (structured projects and RBAC), and **Basecamp** (centralized team hubs) into a unified developer-friendly ecosystem.

### Core Capabilities

- 📋 **Project & Task Management**: Flexible projects, tasks with priorities, status lifecycles, and deadlines.
- 🗂️ **Interactive Kanban Board**: Drag-and-drop task workflow with live multi-user synchronization.
- 💬 **Real-Time Communication**: 1-on-1 direct messaging, group project channels, typing indicators, and user presence powered by Redis and WebSockets.
- 👥 **Workspaces & Teams**: Multi-tenant workspace hierarchies with role-based access control (Owner, Admin, Member, Guest).
- 🔍 **Full-Text Global Search**: High-performance PostgreSQL full-text search indexing across tasks, projects, and entities.
- 🔔 **Real-Time Notifications & Reminders**: Socket-driven instant alerts and background cron/queue reminders.
- 📜 **Audit Trails & Activity Logs**: Immutable document logs capturing granular mutations across workspaces.
- 🔌 **Webhooks & Integrations**: External event subscription system with exponential backoff retries.

---

## 🏗️ Architecture & Technology Stack

```text
worksphere/
├── apps/
│   ├── api/                     # Backend NestJS Modular Monolith (NodeNext ESM)
│   │   ├── src/
│   │   │   ├── database/        # Prisma (PostgreSQL), Mongoose (MongoDB), Redis
│   │   │   ├── modules/         # Domain-driven NestJS modules (Search, Auth, Tasks, etc.)
│   │   │   └── main.ts          # API bootstrap entrypoint (Port 3001)
│   │   └── prisma/              # Prisma schema & migrations
│   └── web/                     # Frontend Next.js 16 App Router (Port 3000)
│       ├── app/                 # React Server Components & client islands
│       ├── components/          # Feature UI components
│       └── lib/                 # Utilities and API clients
├── packages/
│   ├── ui/                      # Shared reusable UI component library (@repo/ui)
│   ├── types/                   # Shared TypeScript models, contracts, and DTOs (@repo/types)
│   ├── typescript-config/       # Base and target tsconfig presets (@repo/typescript-config)
│   └── eslint-config/           # Monorepo linting configurations (@repo/eslint-config)
├── docker/
│   └── docker-compose.yml       # Local development containers (Postgres, Mongo, Redis)
└── turbo.json                   # Turborepo task pipeline configuration
```

### Multi-Database Design

See the [real-time chat architecture](docs/realtime-chat-architecture.md) for conversation permissions, message storage, live delivery, and setup.

WorkSphere leverages specialized data stores tailored to each domain requirement:
- **PostgreSQL 17 (Prisma ORM)**: Structured transactional data (Users, Workspaces, Teams, Projects, Tasks, Comments).
- **MongoDB 8 (Mongoose)**: Document-heavy and flexible schemas (Chat Messages, Notifications, Activity/Audit Logs).
- **Redis 7 (ioredis / BullMQ)**: Real-time user presence, cache layers, session invalidation, and background job queues.

---

## 🚀 Getting Started

### Prerequisites

Ensure you have the following installed locally:
- **Node.js**: `>= 24.0.0`
- **pnpm**: `>= 10.0.0` (Install via `corepack enable` or `npm i -g pnpm`)
- **Docker & Docker Desktop**: For running local databases

---

### 1. Clone & Install Dependencies

```bash
git clone <repository-url>
cd worksphere
pnpm install
```

---

### 2. Start Local Databases (Docker)

Spin up PostgreSQL, MongoDB, and Redis in background containers:

```bash
docker compose -f docker/docker-compose.yml up -d
```

| Container | Image | Local Port | Internal Port | Default Credentials |
| :--- | :--- | :--- | :--- | :--- |
| `worksphere-postgres` | `postgres:17-alpine` | `5433` | `5432` | User: `worksphere` / Pass: `worksphere_dev` / DB: `worksphere` |
| `worksphere-mongodb` | `mongo:8` | `27017` | `27017` | *No auth (dev)* |
| `worksphere-redis` | `redis:7-alpine` | `6379` | `6379` | *No auth (dev)* |

---

### 3. Environment Configuration

Create the environment file for `apps/api`:

```bash
# apps/api/.env
DATABASE_URL="postgresql://worksphere:worksphere_dev@localhost:5433/worksphere"
MONGODB_URI="mongodb://localhost:27017/worksphere"
REDIS_URL="redis://localhost:6379"
PORT=3001
```

---

### 4. Run Database Migrations

Apply Prisma database schema migrations to PostgreSQL:

```bash
cd apps/api
pnpm exec prisma migrate dev
```

Generate the Prisma Client:

```bash
pnpm exec prisma generate
```

---

### 5. Start the Development Servers

From the root directory, run:

```bash
pnpm dev
```

This starts all monorepo applications concurrently via Turborepo:
- **Frontend (`apps/web`)**: [http://localhost:3000](http://localhost:3000)
- **Backend API (`apps/api`)**: [http://localhost:3001](http://localhost:3001)

---

## 🛠️ Monorepo CLI Commands

Run commands from the repository root:

| Command | Action |
| :--- | :--- |
| `pnpm dev` | Starts all applications in watch/development mode |
| `pnpm build` | Builds all packages and applications with topological caching |
| `pnpm lint` | Runs linters across all workspaces |
| `pnpm check-types` | Type-checks all TypeScript projects |
| `pnpm format` | Formats code with Prettier across all workspaces |

### Workspace Filtering

Target specific applications using pnpm/Turborepo filters:

```bash
# Run dev server only for backend API
pnpm --filter api dev

# Run dev server only for frontend web app
pnpm --filter web dev

# Add a package to apps/api
pnpm --filter api add <package-name>
```

---

## 📖 Database Management & GUI Access

- **PostgreSQL**: Connect with [pgAdmin](https://www.pgadmin.org/) or [DBeaver](https://dbeaver.io/) to `localhost:5433` (`worksphere` / `worksphere_dev`).
- **MongoDB**: Connect with [MongoDB Compass](https://www.mongodb.com/products/tools/compass) to `mongodb://localhost:27017`.
- **Redis**: Connect with [Redis Insight](https://redis.io/insight/) to `localhost:6379`.

---

## 📜 Development Guidelines & Architecture Rules

Please review [AGENTS.md](AGENTS.md) and [docs/PROJECT_OVERVIEW.md](docs/PROJECT_OVERVIEW.md) for mandatory project invariants:
- **Strict Modular Monolith**: In-process dependency injection and event dispatching; no microservice splits.
- **NodeNext ESM**: All backend imports must be strict ESM with `.js` extensions.
- **Contract Decoupling**: Shared DTOs and contracts belong in `packages/types`.
- **Thin Controllers**: Business logic resides strictly in injectable services; database queries remain encapsulated.

---

## 📄 License

UNLICENSED - Internal & Private Repository.
