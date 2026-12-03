# Palette usage

The approved Forest on Obsidian / Linen palette is defined in [tokens.md](tokens.md) and implemented in `apps/web/app/globals.css`. It replaces the previous Ember palette. This skill contains no HTML designs and does not prescribe page composition.

Define the exact light/dark colors once, then map HeroUI and compatibility tokens to them. Use forest accent plus white on-color for primary actions; ink for readable links/focus/indicators; soft for tinted badges. Neutral surfaces, borders and text follow the supplied tokens. Success/danger use ok/bad; other notices reuse neutral/ink colors with text and icons.

Do not create self-referential aliases such as `--surface: var(--surface)` or override foreground/background pairs in individual pages. Retain existing UI functionality and accessible interactions.
