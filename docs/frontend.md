# Frontend — current spec & assessment

> How the **views** (layer 4) and the **selection layer** (layer 3, now built + wired)
> work, what's solid, and what's still open. Companion to
> [architecture.md](architecture.md) (the 4-layer model) — this doc is the layer-3/4
> detail. If something here disagrees with the code, one of them is wrong — fix it
> (`/doc-minder`).

## Scope

The frontend is everything the browser runs: a small **globe caption** (globe visitors
only), the WebGL globe (the "wow" view), the grid/list (the find/scan peer), and the
generated static record pages. It consumes one payload — `campaigns.json` — and nothing
else. No framework, no router, no server calls beyond that one fetch.

```
campaigns.json ──fetch──► observatory.js (orchestrator)
                              │
                              ├─ renderList(campaigns)      → grid/list (always built)
                              └─ maybeInitGlobe(campaigns)  → Globe.setItems(subset)
```

## The stack (verdict: appropriate)

| Choice | Where | Verdict |
|--------|-------|---------|
| Vanilla JS, no framework | all of `src/` | **Sound** at this size. Hand-rolled DOM is the cost; acceptable for a mostly-static site. |
| Vite | `vite.config.js` + `vite-plugin-observatory.mjs` | **Good fit.** Markdown pipeline runs as a build script invoked by the plugin's `closeBundle()`; dev serves generated JSON/HTML via middleware. Markdown never enters the client bundle. |
| `gl-matrix` (only client dep) | globe math | **Justified.** Tiny, math-only. Scratch objects reused per-frame to avoid GC stutter (`globe.js` animate loop). |
| WebGL2 + custom shaders | `globe*.js`, `tile-atlas.js` | **The structural risk.** Ported from reactbits InfiniteMenu; carries the 42-vertex ceiling (below) and a long device-fight history (frozen per G-D). |

## The globe caption (globe visitors only)

The full-screen intro overlay was retired on 2026-12-05 (decision UX-3). The globe now shows at
once, with `#observatory-caption` (`.globe-caption`, `hidden` + `aria-hidden` in `index.html`): a
Space Mono label "Muse Archive", one Canela line ("Every campaign cocoex has set in motion."), and a
Space Mono hint ("Drag to turn · tap/click a disc to open", switched by `(hover: hover)`). It sits
top centre on desktop, level with the cocoex wordmark (UX-8), and centred just above the Filter + Globe | List row on mobile (≤767px), with a
soft dark text-shadow instead of a box so drifting discs can't swallow it.

`initCaption()` (`observatory.js`) is called in `maybeInitGlobe()` after the
`prefersReduced || !canWebGL2` return, so list-only visitors never see it (the list is the
accessible view; A-4). It fades on the first `pointerdown` / `wheel` / `keydown` and is skipped
(and the hash dropped) when arriving via the record pages' "←" back link (`#archive`). It shows **once per browser session** (`sessionStorage` `muse-caption-seen`, Memo 2026-12-10): a refresh skips it, a new browser session shows it again. The globe's scroll-lock is now
unconditional. Space Mono is self-hosted (`public/assets/fonts/SpaceMono-Regular.woff`, Latin
subset, OFL licence alongside), never Google Fonts.

**The halo (UX-15, 2026-12-12).** Behind the starfield sits an eclipse glow on the globe's outline:
`#observatory-dust`, a 2D canvas drawn by `halo-dust.js` (a soft radial glow plus a light seeded white dust,
denser at the rim and clumped around the circle). Its radius is the same `--halo-r` the old CSS ring
used (sphere radius × `HALO_FIT`; × 0.85 below 768px so the rim shows on phones); it turns with the globe's sideways spin and redraws only when the
radius or turn changes. `HALO_STYLE = 'classic'` in `observatory.js` restores the CSS ring
(`#observatory-halo`, hidden by `body.halo-dust` otherwise).

**Idle swipe hint (UX-14, 2026-12-12).** For visitors who look but don't drag: after 4 s with no
interaction a white disc (`#observatory-swipe-hint`, 36px at 0.55, aria-hidden) swipes on a rising
diagonal (15°, lower left to upper right) with a 130px trail as wide as the disc that fades in gradually, in the lower third above the pills (69% of the
height on mobile, 83% on desktop: the gap under the focused disc). It repeats every 8 s, at most 3 times, and the first press,
wheel or key anywhere removes it for good. The globe doesn't move with it. `initSwipeHint()`
(`observatory.js`, called just before `initCaption()`) waits while the tab is hidden or the List,
an open disc or the filter panel is showing, and skips `#archive` arrivals; reduced-motion and
no-WebGL visitors never reach it (list-only).

## How the globe actually works

`Globe` (`src/observatory/globe.js`) renders a **fixed 42-vertex icosahedron**, confirmed:
`IcosahedronGeometry` starts with 12 vertices (`globe-geometry.js:120`), `subdivide(1)`
adds 30 deduped edge-midpoints (`globe-geometry.js:52`, `#getMidPoint` cache at `:108`) =
**42**. `instanceCount` is read straight off that geometry. Tile `i` renders item
`i % count` — in JS (`#computeInstanceColors/Scales`) and again in the shader
(`globe-shaders.js`, `vInstanceId % uItemCount`).

**Consequence:** the globe does **not** scale by adding tiles. Past the ceiling, items
collide on the same vertex or never render. This is by design (decision G-A) — the globe
is a *bounded view*, not navigation.

**The budget is the full 42 campaign slots.** Muses left the globe as *navigation* (decision S-1,
revised): `buildItems()` emits **campaign leaves** (V-6) — the old 7-muse-anchor prepend was
removed — so the vertices hold campaigns and `CAMPAIGN_CAP = 42`. The muse facet moved into the
filter panel. When there are fewer distinct photos than vertices (usually), `buildItems` fills the
surplus — with the **dormant-cause CTA discs** (`kind:'muse-cta'`, decision G-H) whenever a cause is
dormant, or decorative **muse-colour discs** (`kind:'spacer'`, inert) as the zero-dormant fallback —
rather than repeating a photo, so **no circle is ever shown twice** (decision G-F). These spacer discs
are *not* the muses returning to navigation; the kind is named `spacer` (not `filler`) to avoid
confusion with the build's unrelated `filler` index field.

**Dormant-cause CTA discs (G-H).** The causes with no campaign yet (`MUSES` whose slug is in no
campaign's `muse`) **repeat across all the surplus vertices** (like a campaign's "leaves"), so every
non-photo disc is a tappable invitation and none is blank. Each disc shows just the real white **muse
symbol** (mirroring the cocoex muse-orbit disc, ~78% engraved) at **0.5 opacity** so it reads
inactive/muted — no cause word. The flip back puts the **cause on the eyebrow arch**, the **muse name**
above a "has no campaign yet" line, then the myth hook, a cocoex-voice body, and a `mailto:` **"Start"**
button (no record page exists to "Explore"). A per-muse `slug` (`cta-<muse>`) lets `arrangeOnGraph` keep
a muse's own repeats off adjacent vertices. The list view carries the same invitation as a distinct
**"Muses without a campaign yet"** sub-section whose rows **reuse the archive's `.observatory-list-*`
markup** (muse-glyph logo + the cause as eyebrow + name/meta + the same bare "→" as campaign rows,
`mailto:` href, `aria-label` "…: start a campaign by email") for keyboard/screen-reader parity. Its
header mirrors the Archive header one step down: title, "Pick a muse to start your campaign.", a
full-width ink rule (2026-12-12). The Stardust/Horizon description sits under the Archive header — a separate section, never injected into the campaign list (A-4 honesty).
Activating a muse's first campaign automatically drops its CTA and frees its discs to the remaining
dormant muses (the set is data-derived from the full archive).

**`setItems()` is a genuine, race-guarded seam** (`globe.js`): it swaps the item
array, recomputes per-instance colour/scale, and rebuilds the atlas, with a guard against
a newer `setItems()` racing an in-flight atlas upload (`:298`, `:324`). This is exactly
the hook the selection layer needs — **no globe changes required to filter.**

### What breaks first as the archive grows

The render cost is fixed (one `drawElementsInstanced`, 42 instances). The thing that
grows is the **tile atlas**: `tile-atlas.js` builds a `⌈√N⌉ × ⌈√N⌉` grid of 512 px cells.
The selection layer now caps the globe's input at ≤ 42 (`CAMPAIGN_CAP`), so N is bounded
and the atlas can't outgrow common GPU `MAX_TEXTURE_SIZE` limits. **The old "feed it the
whole list" risk is closed** — the globe only ever sees a bounded subset. Each cell's photo is
the build-generated **512px WebP thumbnail** (`<slug>/thumb/<name>.webp`, decision P2.1/G-F), not
the full-res original, so the atlas loads in ~1.5 MB instead of ~40 MB. Record pages load a larger
**web-sized WebP variant** (`<slug>/web/<name>.webp`, ≤1600px, decision P2.2) — never the originals,
which are stripped from the shipped `dist/`.

## The selection layer (layer 3) — built + tested

**Status: built + wired.** `src/observatory/selection.js` is the pure (no DOM/WebGL)
scaling engine, covered by `selection.test.mjs` (`node:test`, no deps — the layer-3
analogue of `build.test.mjs`). Three exports:

- `sample(campaigns, n = CAMPAIGN_CAP, seed)` — seeded Fisher–Yates shuffle (mulberry32);
  same `(campaigns, seed)` → same subset/order. Non-mutating. The seed comes from
  `makeSeed()` — a **module-cached** random int, **fresh each page load** but stable within a
  load (so "clear filter" returns the same landing; back-forward cache keeps the globe on Back).
  Every refresh re-rolls it → a different landing (decision G-G, amends G-B). The same seed also
  drives `expandToLeaves(…, seed)`: which photos each campaign contributes (hero always in) and the
  leaf order, so each load looks visibly different (UX-13).
- `filterCampaigns(campaigns, { muse, type, geo, status })` — ANDed facets, returns the
  **true** match (uncapped; caller caps). muse/type/status are exact case-insensitive;
  geo is a case-insensitive **regex** over all geo fields (`geoFields()` collects
  `locations[]` + `location` + future structured `city`/`region`/`country`), with a
  literal-substring fallback when the pattern is invalid.
- `applySparseGuard(matches, threshold = 6)` — returns `{ items, sparse, threshold }`. The
  A-4 fallback is **resolved**: when a filter match is sparse, `initFilters` `apply()` forces
  the list view (`setListView(true, globe)`) — never pads the globe (decisions A-4, 2026-06-23).

Wired in `observatory.js`: `boot()` samples the landing set and calls `maybeInitGlobe()`;
`initFilters()` derives facet options from the live data, builds the filter UI, and on
every facet change recomputes the set and calls `globe.setItems()` + `renderList()` so the
globe and list always agree. Clearing all filters restores the original session sample.

### Locked semantics

See S-1/S-2 in [decisions.md](decisions.md): cap 42 (muses in the filter, not on the
globe); filter = the true ANDed set, never a re-sample; multi-select (OR within a group) with
year + country facets since 2026-12-12 (the geo regex stays in `filterCampaigns`, no UI).
The rail is the Filter pill + the Globe | List toggle, gesture-only zoom (V-19/V-20).

## The grid/list — a first-class peer (globe ↔ list toggle built)

`renderList()` (`observatory.js`) runs **unconditionally** on boot and emits real semantic
markup: `<a href="/slug/">` for page-worthy campaigns, `<div>` for drafts. It is
keyboard-reachable, screen-reader-sane, and re-rendered with the filtered set so it
mirrors the globe. It lists **every real campaign, closed included** (only globe filler tiles
are left out), in one list ordered upcoming → ongoing → closed (closed newest first), with the
status in each row's eyebrow; rows past `LIST_VISIBLE` (5) sit behind "View more". The
"Muses without a campaign yet" invite section follows it (decisions UX-4, 2026-12-07).
The list header is the Muse logo (`muse-logo-web.webp`, `alt="Muse"`) inline before a small Canela
"Archive", a subtitle ("Stardust and Horizon", static; the count was dropped 2026-12-12) and the spectrum beam as a full-width rule (V-14 → V-18, 2026-12-11).
Rows hover with a **heat** effect (V-15 → V-17, decisions 2026-12-11): `initRowHeat()` warms a row
under a resting cursor; a faint pre-blurred copy of the campaign hero (`thumb/hero-blur.webp`,
loaded on first hover) and a light muse glow spread from the cursor behind dark text. Keyboard
focus shows the inverse back face (`rowFaces()`) at once; touch / reduced motion get a plain fade.
Secondary row text is `rgba(0,0,0,0.7)` for AA contrast (A11Y-3).
On the globe the list is clipped for screen readers, but keyboard focus entering it (Tab past the
pills) calls `setListView(true)` so the focused row is visible (audit A1, 2026-12-11).

The `.filter-wrap` rail holds **the Filter pill and the Globe | List toggle**
(`#observatory-view-toggle`, a `role="group"` of two pressed/unpressed buttons with a sliding
off-white thumb, V-19). It flips the page between the WebGL globe and the list as a first-class
sighted peer (G-C); one tap, no menu to open. `body.list-view` reverses
the a11y clip — restoring document flow + scroll — and hides the globe + cosmic backdrop while
the rail stays reachable. `setListView(on, globe)` is the one source of truth (freeze/thaw +
resize-on-return, `syncViewToggle` for aria-pressed + the thumb) and is shared by both the toggle and the A-4
sparse fallback. When WebGL2 is unavailable or `prefers-reduced-motion` is set, the list is
the experience and the rail is naturally absent (`maybeInitGlobe`).

## Navigation & UX — honest verdict

**Solid.** The control rail is two always-visible pills; filters + the view toggle landed:

1. **Filter pill + Globe | List toggle**, a bottom-centred row on every screen, styled as the
   dark twin of the cocoex.xyz Stardust | Horizon toggle (`.comet-pill-dark`: racing spectrum
   rim, near-black frost, Canela capitals, off-white thumb; V-19, replaces V-13's black glass).
   (An interim coin-split menu was tried and retired; see the 2026-06-25 decision.)
2. **Filters** — the Filter pill opens a **chip rail** (no card, V-20): two rows of dark chips
   above the pills (Muse with glyphs, Stardust/Horizon · Status, Year, Country), each row
   swiping sideways when it doesn't fit, then a result line ("1 of 4 · Clear"). Multi-select:
   OR within a group, AND across (`filterCampaigns`, now with `year` + `country`; countries come
   from `campaignCountries()`, the text after the last " · " of each location). Each chip shows
   how many campaigns it would give with the other groups as set, and fades at 0. While a
   filter is on, the pill fills off-white and reads "Filter · N". The Place text box is gone.
3. **Zoom is gesture-only** — pinch + scroll-wheel drive `globe.setScale` (`initGlobeZoom`);
   the draggable zoom slider was retired (it duplicated the gestures and cluttered the rail).
4. **Full-page navigation tears state.** Record pages are separate static HTML — a comet-style
   **two-column editorial** (header: muse crest · eyebrow band · big uppercase title · muse rule;
   then a centred lede; then the facts card (Muse colour + grain, flat, text flipped per Muse for contrast, V-12), a `<details>` that starts closed as a one-line pill and glides open into a two-column grid (UX-11/12; NGO/partner link to Instagram, UX-9), centred; then a **full-bleed hero band** with
   per-campaign `heroFocus` crop + scroll parallax, the body as **step-led chapters** (UX-7: the process-step icons are the tabs, chapters grouped under their step by `stepify()`; replaces the separate process band), the swipeable photo slideshow (dots are a `role="group"` with `aria-current`), and the cocoex.xyz-matched (V-16)
   footer (V-9/V-10b; small inlined scripts drive the slideshow + parallax). Its top-left back
   control is an **arrow-only "←"** beam pill (`aria-label="Back to the Muse Archive"`; Memo, 2026-12-10). Clicking "Explore" is a
   real navigation, and returning re-boots the page (**fresh** random sample now — G-G, globe reset,
   list re-render). Acceptable for now (no SPA router by design), but worth noting.

**What is already good:** interaction itself is smooth — the arcball control
(`globe-controls.js`) has quaternion drag + inertia + snap-to-tile, with touch weighted heavier
than mouse so phones don't feel slippery (G-E); two-finger pinch zoom is gated so it doesn't fight
rotation, and the flip-card freezes the globe so the focused tile can't drift (`globe.js`). Accessibility is solid: canvas is `aria-hidden`, the list is
semantic and keyboard-navigable, reduced-motion fully gates the globe.

### A correction worth recording

Earlier analysis flagged a "leaking rAF loop" and a "critical shader bug." On reading the
source, both are overstated:

- **The rAF loop already pauses when hidden.** `#frame` skips animate+render while
  `document.hidden` and only reschedules (`globe.js:365`); `dispose()` cancels the rAF and
  removes the visibilitychange listener. Under full-page navigation the browser
  tears down the whole JS context anyway — **there is no cross-navigation leak.** `dispose()`
  now also `gl.delete*`s the textures/buffers/program/VAO (done 2026-06-23); the only
  remaining deferred item is window/document listener teardown, speculative SPA plumbing
  since no in-place re-init exists today (see [questions.md](questions.md)).
- **`createProgram` (`globe.js:32`) is a smell, not a crash.** If a shader fails to
  compile it skips the attach, then `linkProgram` fails and the function returns `null`
  (`:42`) — it does not silently link garbage. Worth tightening (bail on first null) but
  not urgent.

## Open questions (carry-overs)

- **Q3 `filler` tiles:** the build's `filler` notion vs. selection-layer sampling — does
  one subsume the other? (still open — see [questions.md](questions.md).)
- **`createProgram` hardening / listener teardown:** minor smells, deferred — see
  [questions.md](questions.md).

## What's done vs. next

**Done:** the selection layer is built, tested (`npm test` green), and wired — sample on
landing, ANDed filters → true matching set, multi-select facets incl. year + country, muses moved
off the globe into the filter, the Filter pill + Globe | List toggle on one rail (S-1/S-2, V-19/V-20). The sighted
globe↔list toggle (G-C) and the sparse fallback (A-4) are built; build-time HTML
sanitization (SEC-1), the Safari near-black dither (X-1), and the Safari-mobile globe squish fix +
touch drag weight (X-2 / G-E) landed; GitHub Pages deploy with a subpath-safe `base` (DEPLOY-1) is
wired. Decisions in [decisions.md](decisions.md).

**Next (not yet built):**
- **Structured geo (A-1)** when filters need per-place facets — `geoFields()` already folds
  `city`/`region`/`country` in, so the regex matcher picks them up with no caller change.
- **Q3 `filler` tiles:** decide whether layer-3 sampling subsumes the build's `filler` notion.
