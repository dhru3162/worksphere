# Exact supplied tokens

Runtime source: `apps/web/app/globals.css`. The table below records the user-supplied palette. Do not add hues or alternate accents.

Approved source: `WorkSphere Palette.html` supplied by the user. Only its token values and theming rules are documented here; HTML designs are not included in the skill.

| Variable    | Linen light | Obsidian dark | Purpose                |
| ----------- | ----------- | ------------- | ---------------------- |
| `--bg`      | `#F2F3EE`   | `#060807`     | page                   |
| `--surface` | `#F8F9F5`   | `#0B0E0C`     | cards/sidebar          |
| `--raised`  | `#FCFDFA`   | `#121613`     | hover/active           |
| `--overlay` | `#EAECE5`   | `#181D19`     | disabled inputs/tracks |
| `--line`    | `#E1E4DB`   | `#1C221E`     | borders                |
| `--line2`   | `#CDD2C6`   | `#29312C`     | stronger borders       |
| `--text`    | `#141A16`   | `#F2F5F1`     | primary text           |
| `--text2`   | `#4F5751`   | `#A3ABA5`     | secondary text         |
| `--text3`   | `#646C66`   | `#838C86`     | metadata/hints         |
| `--accent`  | `#1F5F3F`   | `#1F5F3F`     | primary button fill    |
| `--ink`     | `#1F5F3F`   | `#7BCB9F`     | links/focus/indicators |
| `--soft`    | `#1F5F3F1A` | `#7BCB9F24`   | subtle badges/focus    |
| `--ok`      | `#1F8A4C`   | `#6FD39B`     | success                |
| `--bad`     | `#C2362F`   | `#F0645E`     | danger                 |
| `--on`      | `#FFFFFF`   | `#FFFFFF`     | text on forest         |

Use `bg-background text-foreground`, `bg-surface`, `bg-default`/`bg-raised`, `bg-overlay`, `border-border`/`border-border-strong`, `text-muted`/`text-subtle`, `text-ink`, `bg-soft`, `bg-accent text-accent-foreground`, `text-success` and `text-danger`. HeroUI colors map to these variables; never use raw Tailwind hues.

## Other supplied theme variables

| Variable       | Value                               |
| -------------- | ----------------------------------- |
| `--radius-sm`  | `10px`                              |
| `--radius-md`  | `14px`                              |
| `--radius-lg`  | `20px`                              |
| `--ease`       | `cubic-bezier(.2,.7,.2,1)`          |
| `--font-sans`  | Geist, system-ui, sans-serif        |
| `--font-serif` | Instrument Serif, serif             |
| `--font-mono`  | Geist Mono, ui-monospace, monospace |

Use the locally loaded Geist font variables for the sans/mono family aliases. `--font-display` aliases `--font-serif`; the card/control/tile radius names alias lg/sm/md. Theme selection must keep the root `.dark` class and `data-theme` attribute synchronized. Do not duplicate colors in page components.

The supplied type scale is display 52px/serif400, section22px/Geist600, title15px/Geist600, body14px/Geist400 with1.6 line height, metadata10.5px/GeistMono500. Corners are10/14/20/full. Motion uses700ms rise12px,60ms stagger and200ms hover, with reduced-motion support. These are theme constants, not stored page layouts.
