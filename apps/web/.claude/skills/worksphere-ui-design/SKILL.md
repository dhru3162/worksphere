---
name: worksphere-ui-design
description: Apply WorkSphere's approved Forest on Obsidian / Linen color palette to apps/web using shared CSS variables and HeroUI v3 semantic tokens.
---

# WorkSphere palette

Read [the exact approved colors](references/tokens.md) before changing web UI colors. Runtime definitions live in `apps/web/app/globals.css`.

- Use only the provided palette variables and semantic aliases. Do not add another hue, hardcoded component color, Tailwind palette color, or alternate theme accent.
- `--accent` is the deep forest primary-button fill in both themes; pair it with white `--on`. Use `--ink` for links, focus, small indicators and progress. Use `--soft` for subtle badges.
- Page/card/hover/disabled surfaces use `--bg`, `--surface`, `--raised`, `--overlay`. Borders use `--line`/`--line2`; text uses `--text`/`--text2`/`--text3`.
- Success uses `--ok`, danger uses `--bad`. Information/warnings reuse ink/neutral colors with clear labels/icons; do not introduce blue or amber.
- Map HeroUI and retained legacy tokens to these variables. Keep light/dark automatic; no per-component raw color fixes or circular variable aliases.
- Use the supplied font, radius and easing variables from the token reference. Keep the root `.dark` class and `data-theme` attribute synchronized. Theme metadata belongs here; HTML page designs do not.
- Preserve existing component APIs, live data, permissions, validation, accessibility, and user-requested page layouts. Use the custom `worksphere-ui` package for modals, confirmation dialogs, drawers, dropdowns and popovers. This shared package depends only on React/React DOM. Other existing app primitives may use HeroUI; app icons remain lucide-react. Shared overlays consume these same palette variables.
- Store no HTML mockups, exported designs, demo data, or alternate accent options in this skill. It defines palette usage only.
- Respect the user's verification preference. Do not run tests or browser checks when the user has prohibited them.
