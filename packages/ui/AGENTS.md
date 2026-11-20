# @repo/ui: Shared Component Library Guidelines

`packages/ui` (`@repo/ui`) is the shared, design-system-aligned component package for WorkSphere.

---

## 1. Scope & Purpose

- **Pure Presentation & Primitives**: Provides reusable, accessible, unopinionated UI primitives (e.g., buttons, cards, dialogs, dropdowns, inputs, avatars).
- **Zero Business Logic**: Components in `@repo/ui` must **never** execute API requests, access databases, or depend on backend domain models.
- **Shared Across Apps**: Designed to be imported by `apps/web` and any future web client applications.

---

## 2. Component Design & Architecture

1. **shadcn/ui & Radix UI Alignment**:
   - Built on top of accessible, unstyled primitives (such as Radix UI primitives).
   - Styled using Tailwind CSS utility classes and design tokens.
2. **Component Composition**:
   - Prefer composition (e.g., `<Card><CardHeader /><CardContent /></Card>`) over complex monolithic prop configurations.
   - Accept standard HTML attributes via prop forwarding (e.g., `React.ButtonHTMLAttributes<HTMLButtonElement>`) and forward `ref`s where appropriate.
3. **Strict TypeScript Typing**:
   - Every component must export an explicit props interface (e.g., `export interface ButtonProps ...`).
   - Disallow `any` types.

---

## 3. Package Exports & Usage

Components are organized in `src/` and mapped through `package.json` exports:
```json
"exports": {
  "./*": "./src/*.tsx"
}
```

### Consumption Pattern:
```typescript
// In apps/web
import { Button } from "@repo/ui/button";
import { Card } from "@repo/ui/card";
```

---

## 4. Naming Conventions

- **File Names**: `kebab-case.tsx` (e.g., `button.tsx`, `dropdown-menu.tsx`, `dialog.tsx`).
- **Component Names**: `PascalCase` matching the file intention (`Button`, `DropdownMenu`, `Dialog`).
- **Props Interfaces**: `<ComponentName>Props` (e.g., `ButtonProps`, `CardProps`).
