# Decision log

> ADR-lite. Each entry: the decision, the context, and *why*. Knowing the why lets a
> future reader judge edge cases instead of blindly following the rule. Newest section
> first. Earlier per-round build decisions live in
> [archive/build-history.md](archive/build-history.md).

## 2026-12-12 — Full audit, picked fixes (Memo + Claude)

Branch `content/bruni-gap-2026-12`, uncommitted. Memo picked these from the audit report.

- **A11Y-4 · A keyboard-focused List row is readable again.** The heat hover makes `.row-front`
  `position: relative`, so it painted over the dark back face and its dark text hid the light text
  (about 1:1). On `:focus-visible` the back face is now lifted above the front (`z-index: 1`).
- **A11Y-5 · Invite "Start →" and "soon" at 0.7 black** (were 0.4, 2.9:1; now AA like the other row
  text, A11Y-3). The campaign rows' bare "→" stays 0.4 (decorative).
- **A6 · Record page `<title>` is "Title · Muse Archive"** (was "· cocoex Archive").
- **C-4 · Copy rules confirmed (Memo):** en dashes are fine in ranges ("6–8 September 2024",
  "Mixtapes 001–006"); only em dashes are out (C-2). The venue is "Cascina La Zerba" in full (S002
  keeps commas in its two-venue line so the closed facts card shows no city). Horizon 001's
  Startnext line reads "€375 by September 2025" (the figure dates from the closing day).
- **UX-14 · Idle swipe hint on the globe** (Memo). After 4 s untouched, a white disc swipes on a rising
  diagonal (15°) with a disc-wide, gradually fading trail in the lower third (repeats every 8 s, at most 3 times); the
  first press, wheel or key ends it for good; the globe doesn't move with it; the caption stays.
  *Why (Memo):* people who land and just look don't know they can turn the globe. Memo chose: only
  before the first touch, straight swipe + trail (then tilted to a rising diagonal), disc only, position B (above the pills).
- **UX-15 · The globe halo is a turning dust eclipse glow** (Memo). Still on the globe's outline
  (`--halo-r`, so it follows zoom), now a diffuse glow made mostly of fine white dust, densest at
  the rim and fading on a gaussian both ways (a soft spill inward, a long tail outward; glow and dust
  melt into the background with no edge, Memo), clumped around the circle; it turns about the screen centre when the
  globe is dragged (its spin about the vertical axis, with the coast). Memo tuned it in a sketch:
  brightness 2.0× (then 1.6×, "slightly too intense"), 30k specks, width 80, grain 1.0 at a 560px
  ring. Then "less intense, smoother, less dusty" (Memo): brightness 1.3×, 14k finer specks (grain
  0.8) at a lower share (`DUST 0.22`), and a wider glow falloff, so the soft glow carries the look; lengths scale with the ring.
  Below 768px the ring is pulled in to 0.85 of the outline (`DUST_PULL_NARROW`), since on phones the
  outline sits just off-screen and the dust was lost (Memo).
  Drawn on a 2D canvas (`halo-dust.js`, `#observatory-dust`), only when the ring or the turn
  changes, specks batched in 20 alpha levels (no per-frame noise, no big rotated layer: Safari).
  The CSS ring stays: `HALO_STYLE = 'classic'` in `observatory.js` brings it back.
  *Why (Memo):* "an eclipse effect halo, galaxy cloudy dusty"; chose diffuse glow, mostly dust,
  turns with the globe, around the whole globe.
- **M1 · Calmer press: the globe no longer shrinks on drag** (Memo: the motion felt "glitchy and
  intense"). Holding the globe used to pull the camera back by 2.5 + speed × 80: measured, the
  globe shrank 748 → 459px (61%) on every drag and sprang back about 0.4 s after release, and the
  dust halo pumped with it. Now `PRESS_PULLBACK = 0.4` in `globe.js` with no speed term: about
  92% (748 → 691px).
- **M2 · Discs no longer wobble while turning** (Memo). The shader smears each disc along the turn
  by speed; it was `min(.15, v × 15)` and fed the raw per-frame speed, so uneven mouse/touch events
  made the shapes flicker (right after a release the centre disc was a clear oval). Now a third of
  it, `min(.05, v × 5)` in `globe-shaders.js`, fed by `stretchVelocity` in `globe.js`, an eased copy
  of the speed (0.15 per 60 fps frame). Idle detection still uses the raw speed. M3 (snap that
  speeds up as it lands) and M4 (pills/logo end a drag) stay open.
- **List: what Stardust and Horizon are, said once at the top** (Memo). The two-sentence
  description (`CTA_BODY`) moved from the "Muses without a campaign yet" section up under the count
  line (`.observatory-list-about`), where Stardust and Horizon are first named. The dormant-muse
  rows drop "· No campaign yet" from each eyebrow (the section title says it) and "Start →" for the
  same bare "→" as the campaign rows; each mailto link's `aria-label` now says "start a campaign by
  email", since the row text no longer does.
  Its header is now built like the Archive header one step down (Memo: the lone line looked like
  something was missing, the title read bigger than "Archive"): title 20–24px (Archive 26–32px), the
  line "Pick a muse to start your campaign." (`INVITE_SUB`), then a full-width ink rule; the old
  border above the section is gone.
- **V-19 · Control pills are the dark twin of the cocoex.xyz comet toggle** (Memo, supersedes
  V-13's black glass). Same build as `comet.css .comet-pill` (1px rim, racing muse-spectrum line,
  spectrum drifting behind a frost, Canela capitals, sliding thumb), with a near-black frost and
  an off-white thumb. The List button became a real **Globe | List** toggle (Memo picked it over
  two single pills); Filter is one pill in the same skin that fills off-white with a count while a
  filter is on.
  Proportion (Memo: "too chunky"): 38px tall like the cocoex.xyz toggle's long, low ~5:1 (the
  toggle measures 190×38, cocoex.xyz 330×65); the chips stay 36px for tapping.
- **V-20 · The filter is a chip rail, not a card** (Memo picked B of three sketches: A glass card,
  B chip rail, C bottom sheet). The off-white card read as the one bright box on the black globe.
  Now two rows of dark chips above the pills, sideways-swipeable, with per-option counts (fading
  at 0), a live "n of 4 · Clear" line, and new Year + Country facets replacing the Place text box
  (four campaigns didn't need typing). Chips are 36px tall (audit: 21–22px before).
- **List subtitle without a count** (Memo): "4 campaigns · Stardust and Horizon" → "Stardust and
  Horizon"; the number isn't needed. Static in `index.html`, no longer set by JS.
- **Docs:** `ngoUrl:` / `partnerUrl:` and `thumb/hero-blur.webp` documented in data-schema.md and
  TEMPLATE.md; stale "← Archive", "bottom-left", "Raise →", seed and `vite.config.js` comments fixed.

## 2026-12-11 (later) — Heat hover v2, Muse logo header, chapter tabs (Memo + Claude)

Branch `content/bruni-gap-2026-12`, uncommitted (with everything below). Supersedes parts of V-14/V-15.

- **V-17 · Heat hover v2: a faint blurred hero under a light muse glow; no black face on hover.**
  The build makes `<slug>/thumb/hero-blur.webp` (360px wide, gaussian sigma 7, 2 to 4 KB) in
  `thumbs.mjs`; each row carries the path as `data-hero-blur`, and `initRowHeat` sets it as
  `--hero-blur` on that row's first hover (nothing loads before, nor on touch / reduced motion).
  `.row-front::before` is the photo (max 25%), `::after` the muse glow (30% at the cursor), both
  behind the text (isolation, z-index -1), masked to a circle that widens with `--glow` + `--reveal`.
  Text and muse symbol stay dark at every heat. Keyboard focus still shows the inverse back face.
  *Tried and dropped (Memo):* grain-dissolve edge (liked, then reverted: Safari choked on the SVG
  feTurbulence mask, and a PNG-tile version didn't feel right), 8px gaussian pixel blocks, white
  text over a deep tint, an inverse (difference) blend (grey on grey over mid-tones), an off-white
  text halo (too weak). *Why:* Memo, "more subtle, keep the text legible as black ... simple for
  disabled people to read".
- **A11Y-3 · List secondary text darker.** Eyebrow and place lines 0.55 / 0.5 → `rgba(0,0,0,0.7)`.
  The place line already failed AA at rest (3.9:1); now ≥ 5.3:1 at rest and over the darkest 2% of
  every hero photo with the glow at full. Titles 7.1 to 10.2:1 on hover. The invite "soon" text
  (0.4) still fails and was left (not in scope).
- **V-18 · List header A: the Muse logo inline before "Archive"** (supersedes V-14's text title).
  `muse/muse-logo-web.webp` (175×160, 6 KB, trimmed from `muse_logo_black.png`), 58px desktop /
  44px at 390px, `alt="Muse"` so the heading still reads "Muse Archive". Memo chose A of three
  sketches (inline / centred above / on the beam).
- **UX-10 · Next-step link is a bare "→" at the right of each step** (44px target; "Next step: X"
  stays as its aria-label and tooltip). Facts card: drop shadow and inset sheen removed, flat (Memo).
- **UX-13 · A different globe on every refresh** (Memo). The per-load seed already existed but only
  shuffled 4 campaigns, so each load showed the same 32 photos in near-identical places.
  `expandToLeaves(…, seed)` now picks which photos each campaign contributes (hero always in) and
  shuffles the leaf order. Within one load "clear filter" still returns the same globe.
- **UX-12 · Facts card layout + motion** (Memo: "very static", "messy"). Label above value in a
  two-column grid with hairlines; "Name (role)" lists split into name + quieter role (two-up when
  many; a capitalised bracket is a nickname and stays inline); one key figure set large (money
  transferred / participants); the Horizon question as a closing italic line. Open/close glides
  (height + padding, list fades in; WAAPI, reduced motion → instant). S001 data: partner
  "Cantine Volpi", event at "Cascina La Zerba · Volpedo" (Memo).
- **UX-11 · Facts card is collapsible** (`<details>`, Memo). Starts closed on every screen
  (2026-12-12, Memo; was open on desktop; set by an inline line before first paint; no JS → open). Closed: a slim band in the muse
  colour with one line of essentials (NGO/partner · date · city when authored "venue · city") +
  "Details +". Open: "Close −" top right. Native keyboard + screen-reader behaviour.
- **FIX · No List flash on the globe page.** The List (no-JS fallback) showed from first paint
  until `campaigns.json` arrived and `globe-active` was set, so each refresh flashed it. A tiny
  inline `<head>` script runs the same test as `maybeInitGlobe()` (no reduced motion + WebGL2)
  and sets `html.globe-boot`, which hides the List the same accessible way while booting. List
  returns if the data fails, after 6 s if the app never starts, and always for `list-only` / no JS.
- **UX-9 · NGO / partner names link to their Instagram** (Memo). Optional `ngoUrl:` / `partnerUrl:`
  frontmatter, https only, opens in a new tab with "(opens in a new tab)" for screen readers; linked
  in the facts block and the Stardust Choose step. Blank url → plain text. Set: Repair Together,
  Terra Nuda. Slow Food Tortona → @slowfoodterrederthona (Memo). Anffas Tortona → national @anffas_nazionale (Memo; the local @anffastortona is unnamed).
- **UX-8 · Globe caption top centre on desktop** (≥768px; level with the cocoex wordmark). It sat
  bottom-left above the pills and went unseen (Memo). Mobile keeps it centred above the pill row.
- **UX-7 · Step-led chapters on every record page (replaces the process band and chapter tabs).**
  `stepify()` in `record-template.mjs` groups the body's `<h2>` chapters under the process steps
  (`STEP_OF`: Stardust The work → Create, The event + The Comet → Raise, Impact (+ Images) →
  Impact; Horizon The question → Choose, The Future Lab + What the community proposed → Future
  Lab, The artworks → Create, The report → Raise, What came after + Impact → Impact; an unknown
  heading joins the step before). A still row of the hand-drawn step icons (number + name in the
  eyebrow caps, current one ink + muse underline, others' icons faded) is a WAI-ARIA tab set: one
  step at a time, its italic line first, arrows / Home / End, "Raise →" link at each step's end
  (aria "Next step: Raise"), `#step-…` deep links. A Stardust Choose step shows the muse glyph +
  "Muse · Cause" and "NGO <name>" from existing facts (no new copy; Memo: the NGO is picked
  with the cause). Opens on the first step with chapters. No JS
  → in-page links + stacked panels. The marquee band now only renders on a body with no `<h2>`
  (its CSS stays). *Why (Memo):* "combine the step illustration with the narrative"; pills and
  then eyebrow-caps chapter tabs came first and were replaced.

## 2026-12-10/11 — Audit fixes, List header, heat hover, shared footer (Memo + Claude)

Branch `content/bruni-gap-2026-12`, uncommitted (with the 2026-12-07 work below). Handover:
`~/Documents/Claude/Projects/cocoex/claude-code-handoff-2026-12-11-archive-fixes.md`.

- **UX-5 · Record back link is arrow-only.** `← Archive` became `←` with
  `aria-label="Back to the Muse Archive"`; the `#archive` hash stays (it skips the globe caption).
  *Why (Memo):* the back control shouldn't say "Archive". *Apply:* `record-template.mjs`.
- **UX-6 · Globe caption once per browser session.** `initCaption()` sets `sessionStorage`
  `muse-caption-seen`; a refresh skips it, a new browser session shows it. Blocked storage → it
  shows. *Why (Memo):* it showed on every refresh (that was the "pop-up" that vanished on click).
- **V-14 · List header B.** The 72px centred uppercase "MUSE ARCHIVE" became a small left-aligned
  Canela title + a count line (`N campaigns · Stardust and Horizon`, filled in `boot()` from the
  full archive) + the spectrum beam as a full-width 2px rule. The "Muses without a campaign yet"
  heading matches it. *Why (Memo):* the big title didn't fit; chose B of three sketches.
- **A11Y-1 · Keyboard focus into the hidden list switches to the List view.** On the globe the list
  is clipped for screen readers but its links were focusable, so Tab landed on invisible rows.
  `focusin` on `#observatory-list` calls `setListView(true)` (audit A1).
- **V-15 · Heat hover on List rows (replaces the glass tint + nudge).** Each row is two faces in
  one grid cell (`rowFaces()`): the front, and an aria-hidden back in the inverse colourway
  (#141414, off-white ink, muse glyph lifted toward white). `initRowHeat()` treats the cursor as a
  heat source: heat rises over `HEAT_RISE_S` 2.4 s, cools over `HEAT_FALL_S` 1.3 s; `--glow`
  (smoothstep) warms the front around the cursor first, then from `HEAT_REVEAL_FROM` 0.4 the back
  spreads out from the cursor as a soft-edged (`--feather` 110px) masked circle (smootherstep).
  Keyboard focus shows the back at once; touch / reduced motion get a plain fade. A rolling card
  flip and a weighted roll were tried first and dropped (Memo). *Next idea (Memo):* more noise or
  a gaussian pixelation in the heat.
- **V-16 · Record footer = the cocoex.xyz footer.** Ported `.site-footer` from cocoex-website
  `src/styles/events-footer.css` (branch `fix/footer-ev-registration`, incl. the VR 42627 B line):
  small-print mission + legal, 42px social buttons; ≥1024px a 3-column grid (mission left, socials
  + wordmark centre, legal right). Scoped under `.record-footer`; same class names + aria labels as
  cocoex.xyz so the two stay in step. Copy unchanged.
- **A11Y-2 · Gallery dots are a group, not a tablist.** `role="group"`, the current dot gets
  `aria-current="true"`. A pause button was built (audit A4) and removed at Memo's call (didn't fit
  the aesthetic); the gallery still auto-advances with no pause control (known WCAG 2.2.2 gap).

## 2026-12-07 — The List shows every campaign (Memo + Claude)

Branch `content/bruni-gap-2026-12`.

- **UX-4 · The List shows closed campaigns too; one list, not groups (reverses `3693894`).**
  `renderList()` keeps only the `!c.filler` guard; the `status !== 'closed'` filter is gone. Order
  is `listSort()`'s as before: upcoming → ongoing → closed, closed newest first. Status stays in
  each row's eyebrow (`Stardust 002 · Well-being · closed`); `LIST_VISIBLE = 5` and "View more"
  are unchanged; the "Muses without a campaign yet" section stays below. No new copy, globe
  untouched. *Why:* the List is the path for people who don't want the globe, and the only path
  for reduced-motion, no-WebGL and screen-reader visitors; with closed campaigns hidden they
  couldn't reach any past record. It also fixes Filter → Status → Closed, which rendered an
  empty List.
- **C-3 · Horizon 002 "Manifesto" is parked, not deleted.** `content/campaigns/HORIZON002.md`
  moved to `content/parked/HORIZON002.md` with a one-line note at the top of its frontmatter. The
  build reads only `content/campaigns/*.md`, so it leaves `campaigns.json` (now 4 entries), the
  globe and the List; it never had a record page, so the sitemap doesn't change. To republish,
  move the file back. *Why (Memo):* the charter it stands for is on hold, the BMFTR application
  was rejected in Nov 2026, its places don't match the current pilot list, and the record is
  still full of `[confirm]`. Hidden until the charter is confirmed.

## 2026-12-05 — After-event records, site audit, intro caption, process band (Memo + Claude)

Branch `content/s003-after-event`, published 2026-12-05 as `0695ae6` (fast-forwarded onto
`main`, deployed to archive.cocoex.xyz). Content, a site audit's fixes, and layer-4 redesigns.
The repo now lives at `osiom/muse-archive` (moved from `vithana7/museobservatory`).

- **C-1 · Stardust 002 + 003 after-event records.** S002 title is *Practicing Futures* (poster
  spelling); its ~€400 went straight to Terra Nuda, so `transferred` is empty. S003 is *History of
  Great People*, `status: ongoing` (sales and follow-through running), rewritten in the past tense
  (76 visitors, Katya naming rule, Matteo Osio credited, Sofiia Onishchenko out, Silat Beksi credited
  for the record and not "live"). S002's four artist portraits left the gallery; originals moved to
  `content/unused-images/stardust002/`. *Why:* Memo's archive-records handoff (2026-12-04).
- **C-2 · No long dashes in visible copy.** Every "—" in campaign copy, the landing text, muse
  descriptions, image alt text and page titles became a comma, colon, full stop or brackets
  (titles use " · "). *Why:* Memo — they read as AI register; the zine pass already removed them.
- **P-1 · Generated sitemap; share previews; formatted dates.** `dist/sitemap.xml` lists every
  published page; record pages get canonical + Open Graph/X tags with the hero as the share image;
  ISO dates print as "22 August 2026"; a multi-place `location` joins with " · " on record pages
  (it printed "Italy,Montacuto"). See data-schema.md "Record-page head + sitemap".
- **P-2 · Favicon = the Comet Collab mark.** `favicon.svg` (black, white in dark mode), plus
  `favicon.ico` and `apple-touch-icon.png` (black mark on white) in `public/`, used by the index
  and every record page. *Why:* Memo; also cleared the `/favicon.ico` 404.
- **UX-3 · The intro overlay is retired; a globe caption replaces it (supersedes UX-2).** Memo chose
  direction A of three (A caption · B title card · C Muse constellation). The overlay was a UI
  tutorial in a brand that reads as small-press publishing: no Space Mono, bold leads + mixed sizes,
  and it blocked the globe on every new session. Now the globe shows at once with a quiet caption
  that fades on first interaction (frontend.md "The globe caption"). `showLanding()`, `.landing*`,
  the index copy of `beam-glow` and the `muse-landing-seen` session flag are gone. *Later, maybe:* C.
- **V-11 · The process is a looping band (supersedes V-9's steps column).** Each step is the
  hand-drawn process icon from cocoex.xyz (`public/assets/images/process/`) + a Space Mono number +
  the step name + one line (the cocoex.xyz Comet Collab lines; Future Lab: "The community imagines
  the change together."). Icon map, confirmed by Memo: Choose = cloud, Future Lab = sun, Create =
  palette, Raise = hand reaching for the star, Impact = plant pot. Two tracks slide left for a
  seamless loop (≈42 s), pause on hover/focus, the copy track is `aria-hidden`; no lines at all (the hairlines and step connectors were removed at Memo's call; the only line on the page is the 2px title rule); reduced motion shows
  one static, wrapped row. The facts card now sits alone, centred (680px). *Why:* Memo — the stacked
  list read as "just a list down".
- **V-12 · The facts block is Muse glass.** After trying a boxed white card, a left Muse stroke,
  no line and a 2px outline, Memo chose a **filled** block in the campaign's Muse colour, styled on
  the cocoex.xyz Muse discs (`cocoex-website/src/styles/muse.css` `.muse-orbit-disc`): radial
  gradient + feTurbulence film grain (overlay) + a soft top sheen, inset shadows and a soft drop,
  28px radius, no border. Text flips per Muse (`museInk()` in `record-template.mjs`, WCAG
  contrast): white on Ares, Lunes, Dosei, Shukra; near-black (#141414) on Solis, Thunor, Rabu. The
  gradient moves toward `--accent-edge` (black under white text, white under dark text), so
  contrast only improves toward the edges. No-muse pages get black glass with white text.
  **Legibility audit (2026-12-05):** the first cut failed AA (labels 2.3–3.4:1 on the white-text
  Muses; white text 3.1–4.3 on Ares and Lunes, worst under the top sheen). Fixed by deepening the
  base 20% under white text only (`--accent-dim`), cutting the sheen from 16% to 5%, and raising
  labels from 72% to 90% of the text colour. Now body text and labels are ≥4.5:1 on all seven
  Muses at centre, top and edges (worst: Lunes 4.6; Thunor 10.6). Layout checked at 1280 / 600 /
  390px: labels sit on the first line of their value, no list entry breaks mid-name, no sideways
  scroll; on phones the label sits 6px above a 291px value column at 16px.
  Labels are Space Mono 11px; credit fields (`artist`, `partner`) and the `event` / `festival` /
  `participants` parts render one entry per line, label pluralised. On phones (≤560px) each
  label sits above its value. The page's only line is now the 2px title rule (`--rule`).
  *Apply:* `record-template.mjs` (`fact()` takes an array, `lines()`, `museInk()`, `--on-accent`
  and `--accent-edge` on `<body>`), `record.css` (`.record-facts`).
- **V-13 · The control pills are black glass, bottom-centre everywhere (supersedes S-3's left
  rail).** Memo: the pills "looked weird" — 21px vertical slivers with sideways Canela text on
  desktop, and a drifting muse gradient that came out muddy under its dark frost. Of three options
  previewed on the live globe (A quiet outline · B black glass · C paper), Memo chose B: the back
  face of the cocoex.xyz Muse discs (black radial, soft top sheen, pressed-in inner shadow, hairline
  inner ring, screen-blended grain), 40px tall, Space Mono 11px labels. Hover/open brightens the
  ring; list view softens the drop shadow on the light page. The rail is a horizontal row
  bottom-centre on desktop too, the facet panel opens upward and centred everywhere, and the globe
  caption sits above the row. `initPillColours()` and the `muse-drift` gradient were removed.
- **X-1 · No satellite widget in the archive.** It belongs on cocoex.xyz (see questions.md).

## 2026-07-28 — Public name "Muse Archive"; a one-time landing intro (Memo + Claude)

Two front-of-house touches, layer-4 only. Memo: the record-page back control said "Observatory"
(dev/repo name leaking to visitors), and the globe dropped a first-time visitor straight onto the
sphere with no "what is this / how does it work".

- **UX-1 · Public name is "Muse Archive"; "Observatory" is the repo/dev name only.** The record-page
  back pill now reads **"← Archive"**; `index.html` `<title>`/`og:title`/meta and the list `<h1>`
  say "Muse Archive"; the CSS comment headers inlined into record pages (`tokens.css`, `record.css`)
  were renamed so no shipped HTML shows "Observatory". *Why:* Memo — visitors shouldn't see the
  internal tool name; "Archive" is what the thing *is* to a reader. *Apply:* `record-template.mjs`
  (title + back-link label), `index.html`, `tokens.css`/`record.css` header comments. The repo,
  module dir (`src/observatory/`), and docs framing keep "Observatory" as the dev name.

- **UX-2 · One-time landing intro for globe visitors (Explore → globe).** *Superseded 2026-12-05 by UX-3 (globe caption).* A `hidden`-by-default
  `#observatory-landing` overlay (wordmark · "The Muse Archive" · beam · one-line lede · three
  how-it-works steps · **Explore**) reveals only to globe-capable visitors — `showLanding()` runs in
  `maybeInitGlobe()` *after* the `prefersReduced || !canWebGL2` return, so list-only visitors skip it
  (A-4: the list is self-explanatory). Explore dismisses it (`.is-dismissed`, `transitionend` + 700 ms
  fallback, Escape too); the globe's scroll-lock is made conditional on the landing being hidden so the
  intro owns the viewport until Explore. *Why:* Memo — a first-time visitor needs a short "what is this
  + how it works" before the bare globe; reuses the existing text/box + beam idiom, no new surface style.
  *Apply:* `index.html` (`#observatory-landing`), `observatory.css` (`.landing*` + ported `beam-glow`),
  `observatory.js` (`showLanding()`, conditional scroll-lock).

## 2026-07-28 — Auto web-image variants; ship sized, keep originals (Memo + Claude)

Record pages were the site's weight: they referenced the full-res originals (raw ~4000px exports,
1–2 MB each), so one gallery (horizon001 = 18 photos + hero) pulled ~23 MB. The globe was already
light (512px thumbs, P2.1); this finishes the same idea for the record pages and completes the
`sharp`-downscaling that D-4 had left as a manual `sips` pass.

- **P2.2 · Auto web-sized WebP variants; ship the variants, keep originals unshipped.** A build step
  generates a **web-sized WebP** next to each hero/gallery photo (`<slug>/web/<name>.webp`, long edge
  **≤1600px**, quality ~80); the record template references those instead of the originals. On the
  production build the originals are **stripped from `dist/`** wherever a variant exists (muse glyphs /
  logos / `cocoex-text.png` are never in the index, so they're untouched). Measured: horizon001's
  image payload **~23 MB → ~4.5 MB (~81% lighter)**; `dist/` image dir ~9 MB variants + ~1.6 MB thumbs.
  *Why:* Memo — "the website is too heavy". WebP (not WebM — that's video) at ~q80/1600px is
  visually identical for this use at ~1/5 the bytes; keeping originals in git preserves the archival
  source while the deploy stays lean. *Apply:* `scripts/observatory/variants.mjs` (mirrors
  `thumbs.mjs` — cached by mtime, non-fatal), wired in `vite-plugin-observatory.mjs` `buildStart`
  (auto on dev start + build) with the `dist/` strip in `closeBundle`; `record-template.mjs` `web()`
  helper points hero + gallery at the variant; `web/` gitignored like `thumb/`. No manual step, no
  slash command — the build hook *is* the automation. *Completes:* P2.1's deferred half. *Amends:*
  **D-4** (originals now committed-but-not-shipped, not "not committed"; downscaling now automated,
  not a manual `sips` pass).

## 2026-06-28 — Dormant-muse CTA discs on the globe (Memo + Claude)

Turning the globe's dead decoration into a call to action. cocoex has 7 muses = 7 causes, but only
some are "activated" (have a campaign); the rest were padded with inert `spacer` discs (G-F). Memo's
idea: give each **dormant** cause an interactive invitation instead. Layer-4 only — a sanctioned
extension of the globe (G-D's freeze was satisfied long ago; same rationale as the V-3/V-8 flip work).
Brief: `edit2706.md` (its "globe out of scope" line is amended). Concept firmed in
`~/.claude/plans/do-these-too-graceful-comet.md`; revised after Memo's review per
`~/.claude/plans/there-are-so-many-mossy-deer.md`.

- **G-H · Dormant causes become CTA discs (flip → invitation + `mailto:`); they REPEAT to fill the
  globe; the list carries the same invitation.** The dormant muses = `MUSES` whose slug appears in NO
  campaign's `muse` (computed against the FULL archive, not the per-load globe sample, so dormancy
  doesn't flicker) — today Lunes/Water · Ares/Rewilding · Thunor/Renewable Energy · Dosei/Zero Hunger.
  `buildItems` fills **all** the surplus vertices (those past the campaign leaves) with `kind:'muse-cta'`
  tiles, **repeating** the dormant muses round-robin (each appears on several discs, like a campaign's
  "leaves") — so today's 25 leaves + 17 CTAs = 42 and **no disc is blank**. The disc FRONT mirrors the
  cocoex-website **muse-orbit disc**: just the real white **muse symbol** (the `<muse>-white.png` glyph,
  NOT a generic mark — Memo) at ~78%, engraved, but at **0.5 opacity** so a dormant cause reads
  **inactive/muted** (no cause word — it didn't fit). The flip BACK puts the **cause on the eyebrow
  arch** (like a campaign card), the **muse NAME** ("Thunor") on its own line **above** a quiet "has no
  campaign yet" status line (so all four read consistently), then the muse's myth hook (from `data.js`),
  a shared body in cocoex voice (a Stardust turns an artist's work into Comets sold to fund the cause;
  a Horizon gathers a community in a Future Lab) and a **`mailto:`** **"Start"** button prefilled to
  cocoex's Proton address — NOT an Explore→record-page link (there is no record yet). Contact route is
  `mailto:` by design: zero backend (honours B-1), no third party (honours the Proton/privacy stance).
  Each tile gets a per-muse `slug` (`cta-<muse>`) so `arrangeOnGraph` keeps a muse's OWN repeats off
  adjacent vertices (different muses adjacent is fine). The CTAs sit on the globe regardless of the
  active filter (the gap they mark is a permanent archive fact). `spacer` discs (G-F) remain only as the
  **zero-dormant fallback** (every cause activated → nothing to invite → pad with blank discs as before).
  *Accessibility parity:* the globe flip is pointer-only, so the list view carries a distinct
  **"Muses without a campaign yet"** sub-section. Its rows **reuse the archive's own `.observatory-list-*`
  markup verbatim** (the muse-glyph "logo" + eyebrow `cause · No campaign yet` / name = muse / meta =
  hook + a "Start →" arrow, with the list's glass-hover + inverse styling) so it reads as a sibling of
  the real list, not a parallel style — the `mailto:` is the only difference from an archive row. It is
  NOT injected INTO the campaign list (honours A-4 / list honesty) — a separate `<section>` with its own
  heading, never an `<li>` in the campaign `<ul>`.
  *Why:* the surplus vertices were dead decoration; repeating the dormant muses makes the GAP both
  visible and *present* (Memo: "so many empty circles"), and inviting participation is genuine
  campaigning, not filler. Using the real muse symbols (not a "+"), the muted orbit-disc look, the
  muse-name headline + cocoex-voice body, and the reused list rows all keep it a sibling of what we
  already built (Memo: "use what we already built together as reference").
  *Apply:* `observatory.js` (`dormantMuseCTAs`/`ctaMailto`/CTA copy consts, `buildItems` repeat-to-fill,
  `fillFlip` muse-cta branch, `renderInvite` reusing `.observatory-list-*`), `tile-atlas.js`
  (`drawMuseCtaCell` muted-symbol + the `muse-cta` symbol preload), `globe.js`
  (`SIZE_BY_KIND['muse-cta']`), `observatory.css` (`.tile-flip-*.is-cta`, `.tile-flip-cta-*`, and just
  the bespoke `.observatory-invite` section header/intro — rows borrow `.observatory-list-*`),
  `index.html` (`.observatory-invite` section).
  *Refines:* **G-F** (the surplus-vertex fill is now repeated muse-symbol CTAs whenever a cause is
  dormant; blank spacers are only the zero-dormant fallback).
  *Eyeball-tunable:* the exact copy, the front symbol size/mute opacity, the disc size (1.0 vs
  campaigns' 0.9), and how many causes are dormant (data-derived — activating a muse's first campaign
  drops its CTA and frees its discs back to the remaining dormant muses).

## 2026-06-27 — Comet-branding pass on the campaign side + globe fidelity (Memo + Claude)

Carrying the cocoex website's **Comet Collab toggle** look (off-white, Canela, big uppercase
titles, two-column editorial, the liquid-glass rainbow "beam") into the list + record pages,
plus three globe-fidelity fixes Memo flagged while reviewing. Brief: `edit2706.md`. Still
layer-4 (G-D holds — none of these reopen device-polish; the globe ones are selection/asset/perf).

- **V-9 · Record page = two-column editorial (header + paired data row).** *The steps column is superseded 2026-12-05 by V-11 (process band); the facts card now stands alone.* Restructured from the
  V-7 single stack to: a full-width **header** (muse crest · eyebrow band `STARDUST 001 · CAUSE ·
  YEAR` · big uppercase title · full-width muse rule · location), a centred **lede/standfirst**
  (reuses the index `summary`), then a two-column **data row** — the factual block beside the
  campaign as **numbered steps** (Choose · Create · Raise · Impact; Horizon inserts **Future Lab**
  as a plain numbered item — *no* "+Horizon" badge, removed at Memo's call). The whole campaign-page
  text is **centre-aligned** on desktop (echoes the list page, kills the left-heavy void); on mobile
  the process reads **above** the dense facts card (non-interactive blocks, so the CSS reorder
  doesn't disturb tab order). The single **beam** lives once per page as a `.beam-glow` rainbow rim
  on the back-to-Observatory **pill** (ported from `cocoex-website` `base.css`/`comet.css`).
  *Reading order stays title → story → facts → steps* (columns are CSS only) — the a11y backbone.
  *Why:* the archive should read as a sibling of the main site; the first cut floated the steps in a
  void and the lede collided with the facts card (Memo screenshots). Steps are **labels-only** (the
  toggle's step *bodies* were dropped — Memo wanted a tighter right column).
  *Apply:* `record-template.mjs` (`renderSteps`, header/lede/data-grid markup, muse crest, beam pill),
  `record.css` (`.record-header`/`-title`/`-story`/`-data-grid`/`-steps*`/`-muse`, beam port).
  *Supersedes:* **V-7**'s `object-fit: cover` 4:5/16:9 hero (see V-10b) and single-column order.

- **V-10a · List view → "the archive".** The light list mode is restyled to the comet idiom:
  off-white, uppercase Canela title with a single animated **muse-spectrum hairline beam** beneath
  it, rows that keep their eyebrow/name/meta but gain a **bleeding glass hover** — a soft muse-tint
  highlight that extends past the text into the row gutters, carrying a subtle feTurbulence grain
  (two pseudos behind the row; fades in; gentle `translateX` nudge). A11y: the small row eyebrow +
  arrow go **ink** on white (pale muses fail AA as 11px text), the muse glyph is deepened so pale
  hues stay perceptible, the beam freezes under reduced-motion. The "The Archive" kicker tried above
  the title was removed (Memo).
  *Apply:* `index.html` (header markup), `observatory.css` (`.archive-beam`, `.observatory-list-*`
  light-mode rules + hover pseudos). The list stays a real `<ul>/<li>` — the accessible backbone.

- **V-10b · Hero = full-bleed band + focal point + parallax.** The record hero is now a deliberate
  **edge-to-edge full-bleed band** (escapes the centred `.record` + body padding via
  `calc(50% - 50vw)`), clamped to a cinematic height. Crop placement is controllable per campaign:
  **`heroFocus`** frontmatter (CSS `object-position`, default `center 30%` so heads survive) plus a
  **parallax drift** (the image sits taller than its clipped frame and moves slower than the page on
  scroll, revealing more; rAF-throttled, **frozen** under reduced-motion). A dev-only **`#place`**
  drag tool (open `/<slug>/#place`, drag the band) prints the exact `heroFocus` value to paste —
  inert without the hash.
  *Why:* the V-7 centre-crop lopped heads off group photos (Memo); a focal point + parallax + a
  placement tool let him frame each banner without trial-and-error markdown edits.
  *Apply:* `record-template.mjs` (`heroFocus` → `--hero-focus`, inlined parallax + `#place` script),
  `record.css` (`.record-hero` frame + img sizing + reduced-motion pin). horizon001 set to
  `center 59%`. *Supersedes:* V-7's responsive aspect-ratio hero crop.

- **D-6 · `globeExclude` — keep a photo in the gallery but off the globe.** A frontmatter list of
  bare filenames the build emits as rooted paths; `selection.expandToLeaves` filters them out of the
  globe leaf pool while the record-page gallery keeps them. Used on STARDUST001 to drop the text
  **poster** (`1.jpg`) — it read poorly cropped to a disc.
  *Why:* Memo — text/poster images shouldn't become globe circles, but belong in the gallery.
  *Apply:* `build.mjs` (index `globeExclude`, omitted when empty), `selection.js` (`expandToLeaves`
  exclude set). Added to the `CampaignIndex` typedef + `data-schema.md`.

- **G-F · Globe fills surplus vertices with muse-colour discs — never a repeated photo.** The 42
  vertices rarely have 42 distinct photos (today: 25 leaves), so the old fill **cycled** the pool,
  repeating ~17 circles. Now `buildItems` pads the pool to `CAMPAIGN_CAP` with decorative
  **`kind:'spacer'`** muse-colour discs (cycling the seven muse hexes; rendered as the bare
  procedural disc — no label/symbol — and **inert on tap**). With the pool == vertex count,
  `arrangeOnGraph` no longer cycles, so **no photo is ever shown twice**; campaigns stay balanced via
  the per-campaign cap (V-6).
  *Why:* Memo — "don't show the same circle"; repeated identical photos read as a bug. Chosen from
  options (muse-disc fill vs. all-photos-no-cap vs. sparser globe).
  *Apply:* `observatory.js` (`buildItems` padding, spacer-skip in the flip tap), `tile-atlas.js`
  (skip spacer foreground). *Refines:* **V-6**/`arrangeOnGraph` (its "few distinct photos repeat
  across 42 vertices" case is now filled with discs, not duplicates). The client kind is named
  **`spacer`** (not `filler`) so it can't be confused with the build's unrelated `filler` index
  field (a content density-tile).

- **G-G · Globe seed is per-page-load random (amends G-B).** `makeSeed()` now caches the seed in a
  **module variable** (fresh each page load) instead of `sessionStorage`. It stays stable *within* a
  load (so "clear filter" returns the same landing, and back-forward cache keeps the globe on Back),
  but **re-rolls on every refresh** — so reloading lands on a different random arrangement.
  *Why:* Memo — every refresh reproduced the same landing (sessionStorage survived reloads). G-B's
  intent ("random per visit, stable mid-exploration") is preserved; "visit" is now a page load.
  *Apply:* `selection.js` (`makeSeed`). *Amends:* **G-B** (seed-once-per-session → per-load).

- **P2.1 (partial) · Globe-tile thumbnails via `sharp`.** The globe drew full-res photos
  (1–1.6 MB each) into ~512px circles and waited for *all* before any showed — slow. A build step
  now generates a **512px WebP** next to each photo (`<slug>/thumb/<name>.webp`, ~50 KB; ~40 MB →
  ~1.5 MB); the **globe loads the thumbnail**, record pages keep the full-res original. Generated in
  the vite plugin's `buildStart` (dev start + before the build copies `public/`→`dist/`), cached
  (skip if newer than source), **gitignored**, non-fatal (a missing thumb → plain disc).
  *Why:* Memo — circles took long to load. `sharp` is now a **build-time devDep** (never in the
  client bundle, verified). *Apply:* `scripts/observatory/thumbs.mjs`, `vite-plugin-observatory.mjs`
  (`buildStart`), `observatory.js` (`thumbUrl` swap in `buildItems`). *Advances:* the deferred
  `sharp` downscaling (D-4 / questions.md) — for the globe; the record-page half followed in P2.2.

- **Bugfix · record template reads the *derived* type/number.** `renderRecordPage` read
  `meta.type`/`meta.number` (never in frontmatter — they're filename-derived per D-1), so **every**
  record page's eyebrow said "Stardust" and the type-specific **facts block never rendered**. Fixed
  at the call site: `build.mjs` folds `p.index.type`/`number` into the `meta` passed to the template.
  Horizon pages now show "Horizon", their facts, and the Future Lab step.

## 2026-06-26 — Safari-mobile globe fix + drag weight (branch `fix/safari-globe-squish`)

The globe shipped correct on Chrome/desktop, but Memo found two mobile-Safari problems: the round
tiles rendered as tall **ellipses**, and the drag felt **slippery**. Both fixed on a branch off the
post-merge `main`; verified on Memo's iPhone (Safari) + a headless-Chrome regression. G-D still
holds — these are correctness/feel fixes within the layer-4 pass, not a reopening of device-polish.

- **X-2 · Safari globe "squish" = projection aspect from the RENDERED buffer + re-measure on every
  viewport change.** The tiles are uniform-scaled, camera-facing billboards, so an ellipse can only
  come from the projection's aspect ratio not matching the actual viewport. Two fixes:
  (1) `#updateProjectionMatrix` derives aspect from `gl.drawingBufferWidth/Height` (what's truly
  rendered, matching `gl.viewport`) instead of CSS `clientWidth/Height` — on iOS Safari the two can
  diverge (backing-store clamp/rounding, stale reads); (2) `resize()` now re-fires on `visualViewport`
  resize, `orientationchange`, a `ResizeObserver` on the canvas, and a double-rAF right after
  `.globe-active` — iOS Safari doesn't reliably fire `window.resize` when the URL bar shows/hides, so
  a boot-time aspect used to stick.
  *Why:* an aspect/viewport mismatch is the only thing that can stretch a uniform billboard; both
  fixes make the projection track the real rendered pixels, not a stale CSS proxy. Device-independent
  (same rationale as X-1). *Apply:* `globe.js` (`#updateProjectionMatrix`, `resize`); `observatory.js`
  boot (factored `resizeAll`/`resizeSoon` + the observers). Verify: Safari mobile (Memo) + headless
  Chrome (circles in landscape AND portrait). `?viewprobe` stays for diagnosis. The separate
  halo/sphere-centre **offset** misalignment is still open.

- **G-E · Globe drag "weight" is split touch vs mouse.** Touch (phones) felt too fast/slippery while
  desktop/mouse felt right, so `ArcballControl` branches on `pointerType`: mouse keeps the original
  feel; **touch** uses `touchDragGain = 0.40` (rotation-per-finger) + `touchGlideDamp = 0.08`
  (post-release settle), dialed in by Memo on Safari via a temporary `?dragtune` panel (since removed).
  Also `#project` normalises by `Math.max(w,h)` — both axes share the divisor so the feel is already
  isotropic; a short-edge (`Math.min`) experiment only ~doubled phone speed and was reverted.
  *Why:* a finger swipe covers far more of a small screen than a mouse drag, so touch needs less gain
  to feel controlled; Memo set the exact values by feel. *Apply:* `globe-controls.js`
  (`isTouch`/`touchDragGain`/`touchGlideDamp`). Desktop/mouse unaffected.

## 2026-06-26 — Record-page redesign + motion-craft pass (Memo + Claude)

More layer-4 polish (G-D satisfied). Two strands: the campaign **record pages** got a proper
hero / gallery / footer, and the globe view's **interactions** got a motion-craft pass. Exact
ms/scale/colour values stay eyeball-tunable; the *what + why* below are settled.

- **V-7 · Record page = cropped responsive hero + whole-artwork slideshow + cocoex footer.**
  The hero is cropped to a banner (`object-fit: cover`) — **4:5 on phones, 16:9 ≥600px** — so a
  big/tall source photo no longer dominates the header. The `images[]` gallery is now a swipeable
  continuously **auto-looping slideshow** (scroll-snap track + dot indicators + minimal background-less ‹ › arrows;
  seamless loop via a trailing clone of slide 0), each photo shown **whole** (`object-fit: contain`,
  page-matched letterbox) so artworks are never cropped.
  A **cocoex footer** (mirrors the main site: "Art moves people…" + Telegram / Instagram /
  LinkedIn + the cocoex wordmark + legal) anchors the foot as a full-bleed dark band.
  *Why:* Memo — the old full-width hero rendered huge on desktop and the responsive grid gave no
  way to look through a campaign's photos one at a time; the page needed the cocoex footer for
  brand consistency + reachable socials. Hero crop + slide-fit were chosen from side-by-side
  options (responsive crop; whole-artwork letterbox — keeping V-6's "art isn't crop-able" spirit).
  *Apply:* `record-template.mjs` (slideshow markup, footer markup, and a small **inlined** carousel
  script — record pages were script-free before; inlining keeps each page standalone, the same
  rationale as the inlined CSS) + `record.css` (`.record-hero` aspect-ratio, `.gallery-*` slideshow,
  `.record-footer` band). Degrades cleanly: 0 images → no slideshow/script; 1 image → a single static photo (no
  arrows/dots/autoplay). Honours `prefers-reduced-motion` (no auto-play; instant scroll). Footer assets (`cocoex-text.png`,
  social SVGs) already live in `public/assets/images/`.
  *Supersedes:* the V-6 `.record-gallery` grid (gallery layout was flagged tunable there).

- **V-8 · Motion-craft pass (Emil Kowalski framework) on the globe view.** A craft pass over
  layer-4 motion, establishing reusable conventions: (1) a shared strong **`--ease-out`** curve
  token (`cubic-bezier(.23, 1, .32, 1)`, `tokens.css`) replacing weak built-in `ease` on
  entrances; (2) **press feedback** — a subtle `:active { scale }` on every control (pills, chips,
  back link, gallery/footer buttons); (3) the **filter popup grows from its trigger pill**
  (origin-aware, ~180ms) instead of appearing instantly — driven by a class, not `@starting-style`,
  so it animates on **every iOS**, not just Safari 18+; (4) the flip is **asymmetric** — an
  expressive 0.55s grand open, a snappy un-bouncy 0.24s close (refines **V-3**); (5) every
  `:hover` gated behind `(hover: hover) and (pointer: fine)` so taps don't stick on the mobile
  rail. All new motion respects `prefers-reduced-motion`.
  *Why:* the motion "worked" but read under-finished — popups blinked in, nothing answered a
  press, close was as slow + bouncy as open, hovers stuck on touch. Emil's rules (origin-aware
  popovers, sub-300ms UI, strong custom easing, asymmetric enter/exit, press feedback, touch
  hover-gating) are the settled conventions; future layer-4 motion should follow them.
  *Apply:* `observatory.css` (press `:active` scales, `.filter-panel.is-open` entrance, hover
  media-query gating), `observatory.js` (`setOpen` class toggle + `closeFlip` inline snappy
  curve), `tokens.css` (`--ease-out`). Reviewed via the `review-animations` skill (verdict: pass).
  The one deliberate over-budget value: the flip **open** at 550ms (> Emil's 300ms UI ceiling) —
  kept as the hero moment.

## 2026-06-25 — Layer-4 art pass: controls, flip, tint (Memo + Claude)

The G-D freeze condition is **satisfied** — layers 1–3 are built, tested, and wired — so this
is the sanctioned "art last" phase (A-3 / G-D). The below is layer-4 polish in the working
tree; exact colour/size values stay eyeball-tunable, but the decisions (the *what* + *why*)
are settled.

- **V-1 · Controls = two always-visible pills (Filter + List); zoom is gesture-only.** The
  left rail (a bottom-centred row on mobile) holds just the Filter pill and the List toggle,
  both always visible — no menu to open. The draggable zoom slider is gone; pinch + scroll-
  wheel still drive `globe.setScale`.
  *Why:* an interim "coin" that split into Filter/Zoom/List buried the List behind an open step
  and spent ~0.6s of motion on a 3-item menu; once zoom proved redundant (the gestures already
  cover it) only two controls remained, for which a splitting menu isn't worth the friction —
  and a one-tap List is the reachability win the a11y review asked for.
  *Apply:* `index.html` `.filter-wrap` holds `.filter-control` + `.view-pill` directly;
  `observatory.js` dropped `initMenu` + the liquid-blob animation, renamed `initZoomControl` →
  gesture-only `initGlobeZoom`, and moved the per-pill muse colours to `initPillColours`.
  *Supersedes:* **S-3** (filter + zoom on one rail) — zoom left the rail; the panel still opens
  to the right on desktop, centred on mobile.

- **V-2 · Filter popup mirrors the LIST PAGE (brand surface), not a dark glass panel.** The
  facet panel is a scaled-down echo of the accessible list: off-white paper, brand serif,
  muse-glyph chip markers, hairline group dividers, a feTurbulence grain, rounded corners.
  *Why:* the dark liquid-glass panel read as a SaaS filter; the list page is the canonical
  on-brand surface (cocoex Brand Rules: off-white/ink, space as separator, no boxes), so the
  popup should feel like a small-press monograph card.
  *Apply:* `.filter-panel*` in `observatory.css`; chips emit the masked muse glyph (`chip()` in
  `observatory.js`). The control-pill labels match (serif eyebrow treatment); the Filter pill
  goes matte black while its panel is open (`aria-expanded`).

- **V-3 · Flip morph sizes to the VISIBLE disc; the tile is hidden through the motion.** The
  DOM flip-card grows from / lands on the tile's *rendered* disc, not the flat-quad radius —
  `DISC_VISIBLE_K` (≈1.7) scales the anchor (the spherised disc renders ~that much larger, the
  same fudge the tap hit-test uses). The WebGL tile stays hidden (`body.flip-open`) for the
  whole open + close motion and is hidden/revealed **instantly** at the endpoints.
  *Why:* sizing to the raw `getActiveTileScreen().r` made the card ~half the tile → a nested
  "two discs" on close; drawing both card + tile during the motion double-ringed them. Hiding
  the tile through the motion (only the card paints) + an instant, size-matched hand-off makes
  open/close read as one object.
  *Apply:* `openFlip`/`closeFlip` in `observatory.js`.

- **V-4 · Hero colour = "tamed" duotone (soften the photo, then a full `color` blend) + a
  light scrim.** The campaign hero is **softened first** (`contrast(0.82) brightness(1.06)`),
  then recoloured into the muse hue with a `color` blend at full strength (alpha 1.0); a soft
  radial scrim (centre 0.29) seats the centred white label. Kept **identical** on the WebGL
  tile (canvas `globalCompositeOperation` + `ctx.filter`) and the flip card (CSS
  `mix-blend-mode` + `filter`) so the morph hand-off shows no tint jump.
  *Why:* a flat wash read dull and `multiply` muddied; a *raw* `color` blend (the first cut,
  ~0.85) made the muse shade strong but kept 100% of the photo's tonal range, so punchy photos
  read **too contrasty/vivid** (Memo). Softening the photo *before* the blend compresses that
  contrast while the full-strength `color` keeps the hue bold — the editorial duotone, minus
  the harshness. The softer photo then needs less label seating, so the scrim dropped 0.5 → 0.29.
  *How chosen:* a temporary `?tint` live-compare panel (dev-gated, since removed) flipped
  soft-light / hue / tamed on the real globe + flip card in sync; Memo landed on
  `tamed · strength 1.00 · scrim 0.29`.
  *Apply:* `HERO_TINT` (blend/alpha/photoFilter/scrimCenter) in `tile-atlas.js`;
  `.tile-flip-hero` filter + `.tile-flip-hero-wash` + `.tile-flip-front.has-hero::before` in
  `observatory.css`. The tile ↔ flip values must stay in sync.

- **V-5 · Globe tiles +10%.** `baseScale` 0.25 → 0.275 so the disc cloud fills more of the
  sphere (less negative space). *Why:* Memo — the tiles read sparse. *Apply:* `globe.js`
  `#animate`. Verified (headless Chrome, calibrated to the live globe) that the +10% is safe re:
  the halo — tile *size* moves the limb only ~1–2%; position, not size, sets the outermost reach.

- **V-6 · Globe shows "leaves", record page is the "root" (campaign photos).** A campaign repeats
  across globe vertices (42 vertices, few campaigns); each repeat ("leaf") now shows a DIFFERENT
  photo from that campaign's set, and every leaf opens the same record page ("root"), which carries
  the campaign's full gallery + description. `images:` frontmatter (a list of bare filenames,
  long-defined in TEMPLATE but never wired) is now the gallery + the extra leaves.
  *Why:* Memo — duplicate circles showing the same photo read as a bug; diversifying them turns the
  repetition into intentional variety ("leaves of one plant") and surfaces more of each campaign's
  imagery, while keeping a single canonical page. Honest: the list/filters/sparse-guard stay
  **campaign-based** (leaves are a globe-only visual expansion, never new archive entries).
  *Apply:* `build.mjs` resolves + existence-checks `images[]` → `/assets/images/<slug>/<file>` and
  emits it; `selection.expandToLeaves()` (pure, round-robin, capped to `CAMPAIGN_CAP`) builds the
  leaves — `observatory.js` `buildItems` feeds them to the globe. The atlas/shader/flip were already
  per-item, so a leaf's photo shows on its circle, its flip front, and morphs seamlessly; the flip's
  "Explore" + every leaf resolve to the campaign `url`. Record page: `.record-hero` (the `hero`) +
  `.record-gallery` (the `images`) in `record-template.mjs` / `record.css` — both redesigned
  (cropped hero + slideshow + footer) in V-7. Photos are
  downscaled web copies (D-4 as it stood then: sips → ≤2400px JPG q85, HEIC/PNG converted — now
  superseded by the auto `web/*.webp` variants of P2.2) imported from the
  cocoex-website `comet-collabs/campaign-footage/`. The slideshow + leaves show `images[]` in
  **filename order** (numeric-aware, `build.mjs`), so the footage convention `00-hero` + `1, 2 … N`
  sets the cover and the order — renaming files reorders the slideshow, no frontmatter edit (Memo).
  *No "same background next to each other" (Memo):* `selection.arrangeOnGraph(pool, adjacency, count)`
  places the leaves onto the 42 globe vertices so no two ADJACENT circles share a photo (and
  same-campaign neighbours are minimised). Two phases — a greedy fill, then a **swap repair** that
  provably only removes same-photo adjacencies (each accepted swap lands both vertices clash-free),
  so it reaches **zero** clashes whenever the photo multiset allows (the greedy alone can stall when
  few distinct photos repeat across 42 vertices). The globe builds the icosahedron vertex adjacency
  (`#buildAdjacency`) and arranges in `setItems`/init, making `items.length === instanceCount` so the
  shader's `vInstanceId % count` is an identity map (vertex v → items[v]). Pure + tested on the real
  graph (0 clashes).
  *Balance — per-campaign leaf cap (`GLOBE_LEAVES_PER_CAMPAIGN = 8`):* a photo-heavy campaign no
  longer dominates the globe (horizon001's 18 photos would otherwise fill ~half the sphere). `expandToLeaves`
  caps each campaign to its hero + first 7 gallery photos for the GLOBE; the **full** set still shows
  on the record page. Real distribution now: horizon001 8 · stardust001 8 · stardust002 5 ·
  stardust003 3 · horizon002 1 = 25 leaves. *Why:* Memo — keep the globe a balanced sample, not a
  one-campaign wall. *Tunable/eyeball:* the per-campaign cover (`hero`), gallery contents, and the
  cap value (8).

## 2026-06-23 — Hardening fixes: sparse guard, view toggle, build-time sanitize (Memo + Claude)

Closing out the open A-4 / G-C questions and adding a build-time XSS guard.

- **A-4 · Sparse-set fallback = show the LIST, never pad the globe.** When a filter matches
  fewer than the threshold (`applySparseGuard`, default 6), the globe would repeat tiles and
  look broken, so we force the list view instead. We do NOT pad with placeholder/muse tiles.
  We also never forcibly switch BACK to the globe when matches are plentiful — the user's
  chosen view is respected once they've toggled.
  *Why:* padding fabricates archive entries that aren't real matches (dishonest); the list is
  already the honest, complete view of the matched set, so falling back to it is truthful.
  *Apply:* `observatory.js` `initFilters` `apply()` calls `setListView(true, globe)` when
  `active && applySparseGuard(matched).sparse`. Detection stays in `selection.js`.

- **G-C · Sighted globe ↔ list toggle built.** A List pill in the `.filter-wrap` rail
  (`#observatory-view-toggle`) flips the page between the WebGL globe and the accessible
  list as a first-class sighted peer. `body.list-view` reverses the a11y clip (restores
  document flow + scroll) and hides the globe + cosmic backdrop; the rail stays reachable.
  *Why:* the list was rendered + kept in sync but only reachable as an a11y-only clipped
  sliver — the "first-class peer" decision (G-C) was half-done.
  *Apply:* `setListView(on, globe)` is the ONE source of truth (freeze/thaw + resize on
  return, aria-pressed + label swap); used by both the toggle and the A-4 fallback. The pill
  is naturally absent in reduced-motion / no-WebGL2 mode (the rail is hidden until
  `.globe-active`, only added on the globe path).

- **SEC-1 · Build-time HTML sanitization (DOMPurify).** Markdown bodies are sanitized with
  `isomorphic-dompurify` (default profile) AFTER `marked.parse` and BEFORE the `[confirm]`
  highlight injection; the `[confirm]` note text is HTML-escaped. DOMPurify is a **devDep,
  build-time only** — same model as `marked`/`gray-matter`, never shipped to the client.
  *Why:* an authored markdown body could otherwise smuggle `<script>`/event handlers into a
  static record page. Sanitizing at build keeps the client bundle parser-free.
  *Apply:* `scripts/observatory/build.mjs` `generateObservatory()`; `esc` is now exported
  from `record-template.mjs` and reused. Verified the parser/sanitizer don't leak into
  `dist/assets/*.js`.

- **X-1 · Cross-browser fix = in-shader ordered dither (not a CSS-only patch).** Safari
  rendered the near-black cosmic backdrop visibly grainier/banded than Chrome. Root cause:
  8-bit backbuffer banding in the near-black gradients (brightness ~0.003–0.05), which
  Chrome dithers and Safari does not — amplified by the cloud's CSS `brightness()` lift and
  stacked `mix-blend-mode`. Fix: a shared GLSL `DITHER` chunk adds ±1 LSB ordered dither
  before the 8-bit write in `INTRO_FRAG`/`STARFIELD_FRAG`, and the cloud filter is softened
  (`brightness(1.5→1.25)`, `blur(2→3px)`).
  *Why:* the banding is a quantization artefact at the GPU write, so the durable fix lives in
  the shader (device-independent), not in a per-browser CSS hack. The control system also
  went dark-glass (filter/zoom/view pills + panel) so it reads on the dark backdrop.
  *Apply:* `src/webgl/shaders/glsl-utils.js` exports `DITHER`; `intro-frag.js` applies it.
  Verify in BOTH Safari (Memo eyeballs) and headless Chrome. This is a one-off cross-browser
  correctness fix, NOT a reopening of the frozen globe device-polish (G-D still holds).

- **DEPLOY-1 · GitHub Pages via Actions; base is conditional for the project subpath.** *Now served from the custom-domain root (archive.cocoex.xyz, base `/`); the workflow no longer sets `GITHUB_PAGES`, so the subpath branch is dormant. Repo moved to `osiom/muse-archive`.* The
  site deploys to `vithana7.github.io/museobservatory/` through a GitHub Actions workflow
  (`.github/workflows/deploy.yml`: `npm ci` → `npm test` → `npm run build` → deploy `dist/`).
  Vite `base` is `/museobservatory/` when `GITHUB_PAGES=1` (the workflow sets it) and `/`
  otherwise (local dev + the custom domain).
  *Why:* the build is static-output, so Pages needs no runtime — it serves `dist/`. A project
  repo without a custom domain serves under `/<repo>/`, so a hardcoded `base:'/'` would 404
  every asset; making it conditional keeps local dev and a future custom-domain move at root.
  The `npm test` gate means a content/markdown change that breaks a test blocks the deploy
  rather than shipping broken.
  *Apply:* paths Vite can't rewrite (they live in JSON/JS, not HTML) are re-rooted at runtime
  against `import.meta.env.BASE_URL` — `observatory.js` maps `campaigns.json` `url`/`hero`
  via `withBase()`; the record-page template takes `base` (back-link + favicon) threaded from
  the Vite plugin's `config.base`. **Enabling Pages itself (Settings → Pages → Source: GitHub
  Actions) is an admin toggle, not in the repo** — a collaborator can't flip it.

## 2026-06-22 — Selection layer (layer 3) built + wired (Memo + Claude)

Locked while building + wiring the selection module (`src/observatory/selection.js`,
tested in `selection.test.mjs`; consumed by `observatory.js` `boot`/`maybeInitGlobe`/
`initFilters`). The filter UI ships as a left-edge pill → facet panel (S-2 below).

- **S-1 · Globe campaign cap = 42; muses leave the globe.** The globe is a fixed 42-vertex
  icosahedron. Muses no longer ride the globe — they live solely in the filter as the
  **"Muse"** facet — so all 42 vertices hold campaigns (`CAMPAIGN_CAP = 42`).
  *Why:* past the vertex ceiling tiles collide (`i % count`); a fixed cap keeps the globe a
  bounded render regardless of archive size (G-A/G-B). Pulling the 7 muse anchors out of the
  render reclaims their vertices for campaigns and makes the globe purely Stardust/Horizon.
  *Apply:* `sample()` defaults to 42. `buildItems()` now emits **campaign tiles only** (the
  muse-anchor prepend + the muse flip-card branch were removed). The muse facet click-to-
  filter idea is now realised *in the filter panel*, not on a globe tile.
  *Supersedes:* the earlier S-1 (cap 35, muses-on-globe), which is no longer in effect.

- **S-2 · Filter shows the TRUE matching set, never a re-sample.** Session-random sampling
  is the *initial unfiltered landing state only*. Once any filter is active, show all
  matching campaigns (up to the cap), in index order; clearing all filters restores the
  same session sample (the seed is reused). Facets are **single-select per group** (re-click
  to toggle off; picking a second value in a group replaces the first — mutual exclusion).
  *Why:* random-sampling a filtered set could hide campaigns the user explicitly asked for
  ("filter to Italy" dropping Italian campaigns) — Memo's red line.
  *Apply:* `filterCampaigns()` returns the full ANDed match, uncapped; the caller caps to
  `CAMPAIGN_CAP` for the globe and feeds the *same* set to the list so the two views agree.
  Facets ANDed: muse/type/status exact (case-insensitive). **geo = a case-insensitive REGEX**
  tested against *all* of a record's geo strings (`locations[]` + the joined `location`, plus
  structured `city`/`region`/`country` when A-1 lands); an invalid pattern (half-typed `(`)
  falls back to a literal substring so the filter never throws mid-keystroke.

- **S-3 · Filter + zoom share one left rail; panel opens to the right.** *Rail position + look superseded 2026-12-05 by V-13 (bottom-centre black-glass pills, panel opens upward).* Both controls reuse
  the comet pill's beam-glow + liquid-glass look. The rail is vertically centred on the left
  edge (clears the cocoex logo); the zoom pill sits below the filter pill with inline −/+
  glyphs. The facet panel opens to the *right* of the filter pill (white liquid-glass body)
  rather than pushing the zoom down.
  *Why:* the original top-left filter overlapped the logo; a vertically-centred rail clears
  it, and a right-opening panel keeps the zoom anchored.
  *Apply:* markup in `index.html` (`.filter-wrap` rail), styles in `observatory.css`. UI
  detail, not load-bearing — restyle freely.
  *Superseded 2026-06-25 (V-1):* zoom left the rail (gesture-only); the rail now holds the
  Filter + List pills, and the facet panel is an off-white brand card (V-2), not dark glass.

## 2026-06-22 — Data/backend hardening (Memo + Claude)

Making the content pipeline rock-solid for CRUD before any selection/view work.

- **D-1 · Filename is the identity authority.** `type`, `number`, `slug` are derived
  from the filename (`STARDUST001.md` → `stardust` / `1` / `stardust001`), never authored
  in frontmatter. Pattern: `(STARDUST|HORIZON)\d{3}`.
  *Why:* identity lived in three places (filename + frontmatter `slug` + the number/type
  re-encoded in the filename) with nothing enforcing agreement — a silent-drift footgun.
  One authority means rename-the-file is the *only* way to retype/renumber, and the URL
  moves with it automatically.
  *Apply:* new campaigns are named `TYPE+NNN.md`; never add `type`/`number`/`slug` to
  frontmatter (the build warns + ignores if you do).

- **D-2 · URL = lowercased filename.** `STARDUST001.md` serves at `/stardust001/`. The
  human-readable tail (`-cantine-volpi`) is dropped from the slug.
  *Why:* the slug must be 100% derivable from the filename with zero sync; a free-text tail
  reintroduces a second editable field. Uppercase on disk reads as a clear ID; lowercase
  URL stays web-conventional.
  *Apply:* the old `/stardust-001-cantine-volpi/` form is gone. No redirects built — the
  site isn't live yet, so there are no inbound links to preserve. Add redirects only if we
  ever rename a *published* slug.

- **D-4 · Assets live in `public/assets/images/<slug>/`; originals committed, not shipped.**
  Images served at `/assets/images/<slug>/<file>`; `hero` is a bare filename resolved there. The
  full-res originals **are** committed (archival) but are **not shipped** — the build strips them
  from `dist/` wherever a generated web variant exists. *(Amended by P2.2, 2026-07-28 — see below;
  originally "originals not committed or shipped, downscaled by a manual `sips` pass".)*
  *Why:* the slug already names the campaign — making it the folder name removes the only
  remaining path-sync footgun, and `public/` is what Vite serves at root. The original full-res
  footage (drone/phone, HEIC, ~50 MB/campaign) was the live publish blocker (OBS-1/2/3); shipping
  only the sized variants keeps `dist/` small.
  *Apply:* authors drop originals at any size into `public/assets/images/<slug>/`; the build
  derives shipped `web/*.webp` variants + `thumb/*.webp` globe tiles (P2.2). Build resolves +
  existence-checks the originals under `public/assets/images/<slug>/`; slideshows lazy-load.

- **D-5 · `location` is a list; build emits array + joined display.** Authored as a YAML
  list (one entry per place); `campaigns.json` carries `locations: [...]` and a `" · "`
  joined `location` string.
  *Why:* multi-place events (HORIZON002: Berlin·Krefeld·Salzburg·Tortona) can't live in one
  freeform string and still be counted/filtered. The array is the truth; the display string
  spares every view from re-joining.
  *Apply:* always a list, even for one place. A bare string is tolerated (wrapped) but warns.
  This is the *list* shape; the per-place *structured-geo* upgrade (A-1) is still deferred.

- **D-3 · Validation warns, never fails (drafts excepted).** Off-pattern filename, unknown
  muse/status, missing hero file, redundant identity fields, page-worthy-without-title →
  grouped warnings at build end; the build still completes.
  *Why:* Memo previews work-in-progress constantly; a hard fail would block iteration. The
  warnings are a to-fix checklist, not a gate. The single hard gate stays the draft/
  `[confirm]` rule (C1) — unfinished records never reach `dist/`.
  *Apply:* don't promote these warnings to errors without Memo's call; if a strict CI gate
  is ever wanted, add it as a separate `--strict` build flag, not the default.

## 2026-06-22 — Foundation review (Memo + Claude)

Sparring session that re-validated the target, goal, and architecture before building
the engineering foundation. Memo is not a software engineer; these were pressure-tested
together.

### The globe

- **G-A · Globe is the "wow" view, demoted from navigation.** It renders a bounded
  subset, never the whole archive.
  *Why:* a sphere hides half its tiles and InfiniteMenu has a hard ~42-tile ceiling; as
  an archive grows the globe can't show everything. Navigation must come from filters.
  *Apply:* never try to render all campaigns on the globe; feed it a subset.

- **G-B · Session-random sample per visit.** The globe's initial (unfiltered) state is a
  random, session-stable sample. No auth — "random per login" means per visit/session.
  *Why:* keeps the globe a fixed, performant size regardless of archive growth, and gives
  the "you happen to be on these" ambient feel Memo wants.
  *Apply:* seed once per session so tiles don't reshuffle mid-exploration; fresh next visit.
  *Amended 2026-06-27 (G-G): "per session" is now per page-load — the seed re-rolls on every
  refresh; the why above still holds. See G-G.*

- **G-C · Grid/list is a first-class peer.** Not a hidden "fallback".
  *Why:* for *finding* and *scanning* a list is strictly better than a globe; it's also
  the accessibility + no-WebGL path. We already built it — promote it.

- **G-D · Globe device-polish is frozen** until the scaling foundation (layers 1–3)
  exists. The Safari-blur / flip / pinch rounds wait.
  *Why:* 8 rounds of polish went onto a base that didn't yet scale. Foundation before art.
  *Apply:* don't reopen blur/flip/halo work until layer 3 is built + tested.

### Backend & data

- **B-1 · Markdown is the source of truth; git-CMS is the deferred upgrade.** No server,
  no database. `campaigns.json` (compiled) is the only data payload to the browser.
  *Why:* campaigns are infrequent, curated artefacts — a server-backed CMS would be infra
  solving problems we don't have. See the full table in [architecture.md](architecture.md).
  *Apply:* if file-editing becomes the bottleneck, add Decap/Tina (web form → commits the
  same markdown), not Strapi.

- **A-1 · Structured geo.** `location` becomes `{ city, region, country, display }`;
  `region` = administrative (e.g. Piedmont); `display` = free editorial text, never parsed.
  *Why:* the old freeform string can't be filtered by country/region/city reliably.
  *Apply:* structured fields drive filters; `display` is cosmetic; degrade when fields absent.

- **A-2 · Selection layer is client-side; the build stays dumb.** `build.mjs` emits the
  *complete* `campaigns.json`. Session-random + ANDed filters run in the browser.
  *Why:* no auth/server, public site — dynamic per-session behaviour must be client-side;
  pre-baking samples would make "random per visit" impossible.

- **A-3 · Build order: schema → selection layer (built + tested) → wire views.** Art last.
  *Why:* layers 1–3 are device-independent pure logic; getting them solid + tested first
  means the visual layer can't destabilise the foundation.

- **A-4 · Sparse-set guard.** Below ~6 filtered campaigns the globe repeats them and looks
  broken. *Resolved 2026-06-23:* the fallback is **show the list, never pad** — see the
  2026-06-23 section above.

### Tooling & hygiene

- **T-1 · `dev.sh` with two modes.** `./dev.sh` (dev) + `./dev.sh preview` (real
  production build). *Why:* Memo needs to run it without a dev; preview exposes the real
  bundle / network / bloat truth.

- **T-2 · Cleanup, commit-first.** Current state is committed (recoverable), then remove
  confirmed-unused files in order. *Why:* "narrow the scope" measured, not reckless.

## Earlier decisions (Phases 1 & 3)

The original D1–D4 (domain, globe-as-index, tile taxonomy, markdown pipeline) and the
per-round build decisions (E1 clean URLs, F1→circle tiles, procedural disc, Safari LOD
bias, etc.) are preserved in [archive/build-history.md](archive/build-history.md). Note
several are superseded by the 2026-06-22 review above (e.g. globe-as-navigation → G-A).
