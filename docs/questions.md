# Open questions & things to sort

> The living list of what's genuinely undecided or known-broken. Locked choices live in
> [decisions.md](decisions.md); this file is only the *open* set. When a question is
> resolved, move it to `decisions.md` (with its *why*) and delete it here. Don't force
> these prematurely — an honest "TBD" beats a fake decision.

## Selection layer (layer 3) — the scaling engine

The module is **built + wired + tested** (see [frontend.md](frontend.md) and S-1/S-2/S-3
in [decisions.md](decisions.md)). The cap/muses and filter↔sample questions are resolved
(cap 42, muses moved into the filter; filter = the true set). A-4 (sparse-set fallback =
show the list, never pad) and G-C (sighted globe↔list toggle) are now resolved + built —
see the 2026-06-23 section in [decisions.md](decisions.md). What's still open:

- **Q · The `filler` tile concept.** `build.mjs` still has a `filler` notion ("globe-only
  density tile, skipped in the accessible list") — a primitive precursor to layer-3
  sampling. With sampling now in place, decide whether the selection layer subsumes it.
  *Naming note:* this content `filler` (a campaigns.json field) is **distinct** from the
  client-side `kind:'spacer'` muse-colour discs that pad the globe to 42 vertices (decision G-F).
  The client kind was renamed `filler` → `spacer` (2026-06-27) precisely to remove that collision.
  Since G-H, `spacer` discs only appear as the **zero-dormant fallback** — the surplus vertices are
  filled with repeated dormant-muse CTA discs whenever any cause is dormant (today they always are).

## Data schema

- **Q · `display` vs structured geo authority.** *Leaning (per A-1):* structured fields
  (`city`/`region`/`country`) are authoritative for filtering; `display` is free editorial
  text, never parsed. Confirm we don't want to auto-derive `display` from the structured
  fields (i.e. accept that Memo keeps them consistent, template-guided).

- **Q · Structured geo (A-1) — when to build.** Deferred. The decision is locked (A-1);
  the *build* is not scheduled — do it only when filters actually need per-place facets
  (country/region/city). Until then `location` stays the list shape (D-5).

## Known follow-ups (not blocking)

- **Q · Automate image downscaling (`sharp`).** *Resolved — see P2.1 (globe thumbs, 512px) + P2.2
  (record-page web variants, ≤1600px WebP) in [decisions.md](decisions.md).* Authors now drop
  originals at any size; the build derives both the shipped variants and the globe tiles, and strips
  the originals from `dist/`. No manual `sips` pass remains.

- **Q · `createProgram` hardening.** `globe.js:32` skips the attach on a failed shader
  compile, then relies on `linkProgram` to fail — returns `null` correctly but double-logs.
  Tighten to bail on the first null shader. Smell, not a bug; see [frontend.md](frontend.md).

- **Q · `dispose()` listener teardown.** `dispose()` now `gl.delete*`s the textures/buffers/
  program/VAO (done 2026-06-23). Window/document listener teardown (`initGlobeZoom`/
  `initFilters`/`maybeInitGlobe` — incl. the globe's viewport re-measure listeners added for X-2:
  `window.resize`/`orientationchange`/`visualViewport` resize + a canvas `ResizeObserver`) is
  explicitly DEFERRED — no in-place re-init exists today, so it's speculative SPA plumbing; build
  it only if a future SPA re-inits the globe in-place.

- **Q · Satellite widget: not in the archive (flagged 2026-12-05).** The satellite widget
  (Sound · Imprint · Press · Accessibility; spec in `~/Documents/Claude/Projects/cocoex/
  satellite-widget-implementation.md`) belongs on **cocoex.xyz**, not here. Reasons: it is a
  fixed, draggable overlay at `z-index: 9999` that would fight the globe's drag/pinch gestures
  and sit on top of the Filter + Globe | List rail; and the archive already has its own controls.
  The archive keeps a plain footer link back to cocoex.xyz instead. Revisit only if the two sites
  share one nav shell, or if the archive gains sound (e.g. a listening layer for La Luna).

- **Q · Landing intro redesign.** *Resolved 2026-12-05 (Memo chose direction A).* The
  full-screen "Muse Archive" intro overlay is gone. The globe now shows at once with a quiet
  caption (Space Mono label "Muse Archive", one Canela line, a drag/tap hint) top centre on
  desktop (UX-8) and centred above the pill row on mobile; it fades on the first pointer/wheel/key
  interaction and is skipped when returning via the "←" back link (#archive). Space Mono is
  self-hosted (`public/assets/fonts/`, OFL, Latin subset), not loaded from Google Fonts.
  Possible later step: direction C (a Muse-constellation entrance) once S003 is closed out.
