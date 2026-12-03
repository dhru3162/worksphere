---
name: frontend-state-management
description: Architecture and implementation guide for Frontend State Management in WorkSphere using Redux Toolkit and React Context API. Covers store setup for Next.js App Router, domain slices, typed hooks, Context orchestration providers, and security rules for auth tokens.
---

# WorkSphere Frontend State Management (Redux Toolkit + Context API)

WorkSphere (`apps/web`) uses a **hybrid state management architecture** combining **Redux Toolkit** for structured global domain state and **React Context API** for imperative orchestration, lifecycle side effects, and UI environment providers.

---

## 1. Decision Matrix: What Goes Where

| State Category | Tool | Location | Examples |
| :--- | :--- | :--- | :--- |
| **Global Domain & App State** | **Redux Toolkit** (`createSlice`) | `apps/web/store/slices/` | Authenticated `user`, `isServerReachable`, `workspaces`, `currentWorkspace`, future `projects`, `tasks`, `notifications` |
| **Imperative Orchestration & Side Effects** | **React Context API** | `apps/web/providers/` | `AuthProvider` (`login`, `logout`, `refreshSession`), `WorkspaceProvider` (`fetchWorkspaces`, `selectWorkspace`), `ThemeProvider`, `ToastProvider` |
| **Ephemeral UI & Form State** | **Local `useState` / `useRef`** | Component files | Input values, validation errors, modal open/close, drag-and-drop state |
| **Auth Tokens (Security-Critical)** | **Module Memory / `HttpOnly` Cookies** | `apps/web/lib/api-client.ts` | `inMemoryAccessToken` (never stored in Redux, `localStorage`, or `sessionStorage`) |

---

## 2. Directory Structure (`apps/web/`)

```text
apps/web/
├── store/
│   ├── index.ts                 # makeStore(), RootState, AppDispatch, AppStore
│   ├── hooks.ts                 # useAppDispatch, useAppSelector, useAppStore
│   ├── provider.tsx             # 'use client' StoreProvider (per-request/client ref)
│   └── slices/
│       ├── auth-slice.ts        # Auth & server-reachability state
│       └── workspace-slice.ts   # Workspaces list & active workspace state
├── providers/
│   ├── auth-provider.tsx        # Context API orchestrating auth flows + dispatching to authSlice
│   └── workspace-provider.tsx   # Context API orchestrating workspace flows + dispatching to workspaceSlice
└── hooks/
    └── use-auth.ts              # Consumer hook for AuthContext
```

---

## 3. Next.js App Router Rules for Redux Toolkit

1. **Per-Client Store Creation (`makeStore`)**:
   - Export a `makeStore()` factory in `apps/web/store/index.ts` instead of a module-level global singleton store, preventing cross-request state leakage during SSR.
   - Instantiate once on the client inside `StoreProvider` (`apps/web/store/provider.tsx`) using `useRef<AppStore | null>(null)`.
2. **Typed Hooks Only**:
   - Always import `useAppDispatch`, `useAppSelector`, and `useAppStore` from `apps/web/store/hooks.ts` — never raw `useDispatch` or `useSelector`.
3. **Disable DevTools in Production**:
   - Configure `devTools: process.env.NODE_ENV !== 'production'` in `configureStore`.
4. **Serializable State Only**:
   - Keep Redux slices strictly serializable (plain objects, arrays, primitives, ISO strings). Never store `Promise` instances, DOM refs, `File` objects, or functions in Redux state.

---

## 4. Context API + Redux Integration Pattern

Context providers (`AuthProvider`, `WorkspaceProvider`) act as the **orchestration layer** over Redux:

- **Read state** via `useAppSelector(...)` from Redux slices.
- **Mutate state** via `dispatch(...)` using slice actions (`setUser`, `setWorkspaces`, `selectWorkspaceById`, etc.).
- **Expose imperative workflows** via Context (`login`, `register`, `logout`, `refreshSession`, `refreshWorkspaces`, `selectWorkspace`) so components use clean domain hooks (`useAuth()`, `useWorkspace()`) without coupling UI components to API calls or routing side effects.

---

## 5. Security & API Rules

1. **Never Store Tokens in Redux**:
   - `accessToken` stays strictly in `inMemoryAccessToken` inside `apps/web/lib/api-client.ts`.
   - `refreshToken` stays strictly in an `HttpOnly` cookie managed by `apps/api`.
2. **Keep API Calls Out of Reducers**:
   - Network requests belong in `apps/web/lib/api/*` and are invoked by Context providers or async handlers, which then dispatch results to Redux slices.
3. **Reset Domain State on Logout / Session Expiry**:
   - Dispatch `clearAuthState()` and `resetWorkspaceState()` when sessions end or expire.
