# worksphere-ui: Shared Component Library Guidelines

`packages/ui` (`worksphere-ui`) is the shared, design-system-aligned component package for WorkSphere.

---

## 1. Scope & Purpose

- **Pure Presentation & Primitives**: Provides reusable, accessible, unopinionated UI primitives (e.g., buttons, cards, dialogs, dropdowns, inputs, avatars).
- **Zero Business Logic**: Components in `worksphere-ui` must **never** execute API requests, access databases, or depend on backend domain models.
- **Shared Across Apps**: Designed to be imported by `apps/web` and any future web client applications.

---

## 2. Component Design & Architecture

1. **Native React components**:
   - Runtime dependencies are React and React DOM only. Do not add a UI, positioning, icon, or animation library to this package.
   - Own the native DOM primitives, keyboard handling, focus behavior, positioning and open/close presence in this package.
   - Tailwind utilities are allowed; the consuming app scans this package via its Tailwind source configuration. No separate runtime library is needed.
   - Consume the app-provided theme tokens; never define palette colors here.
   - Shared overlays are Modal, AlertDialog, Drawer, Dropdown and Popover. See README.md for their composition and CSS import.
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
import { Button } from "worksphere-ui/button";
import { Card } from "worksphere-ui/card";
```

---

## 4. Naming Conventions

- **File Names**: `kebab-case.tsx` (e.g., `button.tsx`, `dropdown-menu.tsx`, `dialog.tsx`).
- **Component Names**: `PascalCase` matching the file intention (`Button`, `DropdownMenu`, `Dialog`).
- **Props Interfaces**: `<ComponentName>Props` (e.g., `ButtonProps`, `CardProps`).
