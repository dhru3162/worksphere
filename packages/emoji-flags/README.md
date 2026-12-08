# WorkSphere emoji flags

`@repo/emoji-flags` owns local flag SVG assets, their Unicode lookup, React rendering, SCSS and graphics attribution. It has no dependency on an application or Next.js, and makes no CDN or external service requests.

```tsx
import { EmojiFlag, renderEmojiFlags } from "@repo/emoji-flags";

<EmojiFlag unicode="🇮🇳" />;
<p>{renderEmojiFlags("Hello 🇮🇳")}</p>;
```

Other emojis and unsupported sequences remain Unicode text. The original Unicode remains in messages and browser preferences. Supported graphics have accessible labels and fall back to Unicode if loading fails.

The consuming bundler must support static SVG imports (URL strings or image metadata with a `src` property), React, and SCSS modules. Next.js provides these through the web app's existing toolchain. Static imports emit fingerprinted, same-origin assets; images load lazily and the SVG collection is not inlined into chat markup or JavaScript.

The 262 country, territory and subdivision flag sequences are selected from emojibase-data 18.0.0. Their SVG graphics are from the pinned Twemoji 17.0.3 release. When updating, regenerate `src/flags.ts` and update `assets/`, the source version and attribution together. Keep `NOTICE.txt` and `LICENSE-GRAPHICS.txt` with redistributed graphics. Flag graphic colors are content; this package does not introduce interface palette tokens.
