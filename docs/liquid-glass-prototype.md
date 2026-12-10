# Liquid Glass reading-level experiment

Open the app with `?glass=1` in the URL, then open Settings. Remove the query parameter and reload to compare the original. This is intentionally off by default. Both language selectors use the same setting values and persistence as before.

Only the reading-level picker changes: a small dark glass trigger, a short stretching popup (quick timing, 250 ms opening / 200 ms closing), and the existing item typography and selection indicator. No book, card, search, navigation or sync changes. The engine is lazy-loaded only when the opt-in Settings component mounts.

## Implementation

- Upstream [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass/tree/476bd84cf60d344ce76c76625bfde2ece43bfe4b/src/components/liquid-glass) engine, DOM snapshot, layer and popup are copied verbatim; MIT notice is in public/licenses.
- The documented GlassPopup composition is used on the existing UI SDK Select. No shader changes, dependency upgrades or downgrades.
- Keep the existing dark palette for the trigger and the CSS fallback. Upstream handles reduced motion and unavailable WebGL2; no reading data is sent anywhere by the prototype.
- The vendored source is excluded from lint and formatting to preserve upstream provenance; it remains included in TypeScript checking.

## Before merging

Not built or browser-tested in the authoring environment. In particular upstream was built with UI SDK beta.13 and the app uses beta.24; verify the popup lifecycle and top-layer behavior against the installed version.

1. With Node 24, run `npm ci`, `npm run check`, `npm test` and `npm run build`.
2. Run `npm run dev`, open `/?glass=1`, then Settings. Compare with `/` at desktop and mobile widths in Safari, Chrome and Firefox.
3. For each visible language, choose all three levels, reload, and confirm persisted selection. Check keyboard navigation/typeahead, Escape, focus return, outside click, rapid reopen, and screen reader label.
4. Test reduced motion, disabled WebGL2, scroll and viewport edges. Check focus/contrast and ensure no invisible or clipped options.
5. Compare ordinary cold startup and opted-in popup latency, dropped frames, long tasks and cleanup after repeated opens. No ordinary startup penalty, no persistent animation loop; reject if the effect is perceptibly slower than the original.

Keep the query parameter until this evidence is collected. Do not spread glass across content surfaces.
