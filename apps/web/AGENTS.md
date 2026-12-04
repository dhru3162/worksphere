# apps/web: Next.js Frontend Architecture Guidelines

`apps/web` is the web frontend client for WorkSphere, built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS v4**, and **HeroUI v3**.

---

## 1. Role in the Modular Monolith

`apps/web` serves as the primary user interface layer for WorkSphere.

- **Client-Backend Separation**: `apps/web` consumes the backend API exposed by `apps/api`.
- **Shared Contracts**: Never define ad-hoc backend contract interfaces inside `apps/web`. Import shared API DTOs, request payloads, and entity interfaces from `@repo/types`.
- **UI components**: Primitive UI elements (buttons, inputs, dialogs, cards, tables) come from **HeroUI v3** (`@heroui/react`). See section 4 and the `worksphere-ui-design` skill.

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

## 4. UI Components & HeroUI Standards

The UI standard is **HeroUI v3 + Tailwind v4**, themed with WorkSphere brand tokens. **Before writing or changing any UI, read the `worksphere-ui-design` skill** (`apps/web/.claude/skills/worksphere-ui-design/SKILL.md`) and the HeroUI docs shipped with the package (`node_modules/@heroui/react/docs/llms.txt`).

1. **Primitives**:
   - Use `@heroui/react` components (`Button`, `Card`, `Table`, `Modal`, `AlertDialog`, `Dropdown`, `Popover`, `TextField`, `Chip`, `Avatar`, `Skeleton`, ...). They are compound components and need no provider.
   - Handlers are `onPress` (buttons) and `onChange(value)` (fields).
   - Icons: `lucide-react` only.
2. **Theming**:
   - All colours, radii and shadows come from tokens in `app/globals.css` (`bg-surface`, `text-muted`, `bg-accent`, `rounded-card`, ...). No hard-coded colours, no large radii (`rounded-2xl`/`rounded-3xl`).
   - Legacy `neu-*` classes are not allowed in new code. Auth screens keep their bespoke CSS.
3. **Feature Components**:
   - Domain-specific components composed of HeroUI primitives live in `apps/web/components/` (e.g. `components/workspaces/`). Shared presentational helpers live in `components/ui/` (`PageHeader`, `StatCard`, `UserAvatar`, `WorkspaceMark`).
4. **Feedback**:
   - Toasts via `notify.*` (`components/ui/toast-provider.tsx`); destructive actions confirmed with `AlertDialog`.
5. **Extra libraries** (install per feature with `pnpm --filter web add`): Tiptap for rich text, `react-markdown` + `remark-gfm` for markdown, `pdfjs-dist` / `docx-preview` / `mammoth` / `xlsx` for document previews. Do not add another UI kit or icon set.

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

## Supplied website design system

All `apps/web` pages follow **Forest on Obsidian / Linen**, using only the supplied palette variables in `app/globals.css`. Read the maintained `worksphere-ui-design` skill and its palette table before UI work. This replaces the prior Ember palette, typography and radius guidance. No new color hues or per-page hardcoded colors.


## Shared overlay components

Modal, AlertDialog, Drawer, Dropdown and Popover come from the local **`worksphere-ui`** package in `packages/ui`. These are custom native React components, with no UI-library dependency in that package. Use their explicit Trigger and heading/body/footer parts, and retain roots while toggling `isOpen` so exits animate. Other existing app primitives may continue using HeroUI. The palette remains defined in `apps/web/app/globals.css`.
