# apps/web: Next.js Frontend Architecture Guidelines

`apps/web` is the web frontend client for WorkSphere, built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, and **shadcn/ui**.

---

## 1. Role in the Modular Monolith

`apps/web` serves as the primary user interface layer for WorkSphere.
- **Client-Backend Separation**: `apps/web` consumes the backend API exposed by `apps/api`.
- **Shared Contracts**: Never define ad-hoc backend contract interfaces inside `apps/web`. Import shared API DTOs, request payloads, and entity interfaces from `@repo/types`.
- **Shared UI**: Core primitive UI elements (buttons, inputs, dialogs, cards) must be consumed from `@repo/ui`.

---

## 2. Directory Structure

```text
apps/web/
├── app/                         # Next.js App Router
│   ├── (auth)/                  # Route group: Authentication flows (login, register)
│   ├── (dashboard)/             # Route group: Main authenticated application views
│   │   ├── layout.tsx           # Dashboard layout (sidebar, navbar)
│   │   └── page.tsx             # Dashboard landing
│   ├── api/                     # Route handlers (BFF / edge proxies / webhooks if needed)
│   ├── globals.css              # Global styles, Tailwind directives, theme variables
│   ├── layout.tsx               # Root HTML layout with fonts and providers
│   └── page.tsx                 # Public landing page
├── components/                  # Application-specific components
│   ├── layout/                  # Navigation bars, sidebars, footers
│   └── features/                # Domain-specific UI widgets (e.g., workspace-list, task-board)
├── hooks/                       # Custom React hooks (useSocket, useSse, useAuth)
├── lib/                         # App-specific utilities, API client, auth helpers
├── public/                      # Static assets (images, icons, SVG files)
├── eslint.config.js             # ESLint configuration extending @repo/eslint-config
├── next.config.js               # Next.js build configuration
├── package.json                 # Web workspace manifest
├── tsconfig.json                # TypeScript config extending @repo/typescript-config
└── AGENTS.md                    # Frontend architecture instructions (this file)
```

---

## 3. Server vs. Client Components

Next.js App Router uses React Server Components (RSC) by default. Follow these boundary rules:

### React Server Components (Default):
- Use for pages, layouts, and data-fetching containers.
- Benefits: Zero client JavaScript bundle overhead, direct access to server resources, enhanced SEO.
- Do NOT use React hooks (`useState`, `useEffect`, `useCallback`) or browser APIs inside Server Components.

### Client Components (`"use client"`):
- Use strictly when client-side interactivity is necessary:
  - Form controls and inputs requiring local state or events (`onChange`, `onSubmit`).
  - Interactive widgets (modals, dropdown triggers, accordions, tabs).
  - Custom hooks with side-effects (`useEffect`, event listeners).
  - Real-time connections (Socket.IO client, SSE listeners).
- **Push Client Components to the Leaves**: Keep client components as small and focused as possible at the leaves of the render tree.

---

## 4. UI Components & shadcn/ui Standards

1. **Primitive UI Components**:
   - Reusable primitive components (e.g. `Button`, `Dialog`, `Input`, `Card`, `DropdownMenu`) belong in `@repo/ui` using shadcn/ui / Radix UI patterns.
   - Import from the shared workspace package:
     ```typescript
     import { Button } from '@repo/ui/button';
     import { Card } from '@repo/ui/card';
     ```
2. **Feature Components**:
   - Complex, domain-specific components composed of multiple primitives belong in `apps/web/components/features/`.
3. **Tailwind CSS**:
   - Use utility-first Tailwind classes.
   - Define color schemes, radiuses, and tokens using CSS variables in `app/globals.css`.
   - Avoid arbitrary CSS inline styles or detached CSS files unless strictly necessary for third-party libraries.

---

## 5. Backend Communication & Real-Time Data

1. **HTTP API Calls**:
   - Use a centralized, typed API client (e.g., via `fetch` in `lib/api-client.ts`).
   - Validate responses against shared schemas/types from `@repo/types`.
   - Server-side data fetching should leverage Next.js native `fetch` caching and revalidation tags (`next: { tags: [...] }`).
2. **Real-Time Integration**:
   - **Socket.IO**: For bidirectional real-time features (collaborative workspaces, live presence, chat).
     - Encapsulate Socket.IO client connections in dedicated React hooks (`hooks/use-socket.ts`).
     - Always disconnect and clean up listeners in the hook's cleanup function on unmount.
   - **Server-Sent Events (SSE)**: For live streaming notifications, progress updates, or real-time event feeds.
     - Connect using `new EventSource(...)` inside a hook (`hooks/use-sse.ts`).
     - Handle connection retries, error events, and clean up with `eventSource.close()`.

---

## 6. Environment Variables & Security

1. **Client-Exposed Variables**:
   - Must be prefixed with `NEXT_PUBLIC_` (e.g., `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_WS_URL`).
   - These are embedded into browser JavaScript bundles at build time. Never store sensitive keys under `NEXT_PUBLIC_`.
2. **Server-Only Variables**:
   - Variables without `NEXT_PUBLIC_` (e.g., `SESSION_SECRET`, `API_INTERNAL_TOKEN`) are strictly accessible only in Server Components and Route Handlers.
   - Never leak server-only variables to the client.

---

## 7. Naming & Code Conventions

- **Component Files**: `kebab-case.tsx` (e.g., `task-item.tsx`, `workspace-card.tsx`).
- **Component Functions**: `PascalCase` matching the file intention (`export function TaskItem()`).
- **Hook Files**: `use-<name>.ts` (e.g., `use-debounce.ts`, `use-workspace.ts`).
- **Utility Files**: `kebab-case.ts` (e.g., `format-date.ts`, `api-client.ts`).
- **TypeScript**:
  - Strict mode enabled (`strictNullChecks: true`).
  - No implicit `any`.
  - Type props explicitly: `interface TaskItemProps { ... }`.
