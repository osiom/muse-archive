// Muse Observatory — index page entry.
//
// Single data source: /campaigns.json (emitted by the build pipeline,
// served from memory in dev). It feeds BOTH the globe (decorative) and the
// accessible list fallback (the real, semantic source of truth).
//
// The list renders ALWAYS. The globe is layered on top only when motion is allowed
// AND WebGL2 is available — otherwise the list IS the experience (reduced-motion /
// low-power / screen-reader path). When the globe is active the list is hidden
// visually but kept in the accessibility tree (the canvas is aria-hidden).

import '../styles/tokens.css';
import './observatory.css';
import { Globe } from './globe.js';
import { createStarfield } from '../webgl/starfield.js';
import { createIntroStarfield } from '../webgl/intro-starfield.js';
import { createDustHalo } from './halo-dust.js';
import { CAMPAIGN_CAP, makeSeed, sample, filterCampaigns, campaignCountries, expandToLeaves } from './selection.js';
import { MUSES } from '../data.js';

// BASE_URL is '/' in dev and '/museobservatory/' on the GitHub Pages subpath build (always
// trailing-slashed). campaigns.json bakes root-absolute paths (/campaigns.json, /<slug>/,
// /assets/...) which Vite's base can't rewrite (they live in JSON/JS, not HTML) — so we
// re-root them at runtime against BASE_URL.
const BASE = import.meta.env.BASE_URL;
const withBase = (p) => (p ? BASE + p.replace(/^\//, '') : p);
const CAMPAIGNS_URL = withBase('/campaigns.json');

// Canonical muse hexes (from tokens.css). Hardcoded so the globe never depends on
// getComputedStyle('--<muse>') resolving in time — on Safari the imported CSS var
// reads back as '' during boot, which painted every muse disc grey (#888 fallback).
const MUSE_HEX = {
  lunes: '#5783A6', ares: '#D54D2E', rabu: '#8CB07F', thunor: '#F8D86A',
  shukra: '#7F49A2', dosei: '#5E47A1', solis: '#D48348',
};

// ── dormant-muse CTA discs (decision G-H) ───────────────────────────────────────────────
// cocoex has 7 muses = 7 causes, but only some are "activated" (have a campaign in the archive).
// The dormant causes used to be dead decoration (spacer discs). Instead, each gets ONE interactive
// CTA disc on the globe: flipping it reveals a poetic invitation + a mailto: button to start a
// campaign. This makes the GAP visible ("these causes have no champion yet") and invites
// participation — genuine campaigning, not filler. Layer-4 only; the list-view invite block
// (renderInvite) is the accessible peer. Scope is the dormant muses only — scarcity keeps each
// invitation special; remaining vertices stay decorative spacers.

// The cocoex contact address the CTA mailto: opens (Proton, honours B-1 — no backend, no third
// party). Memo-provided 2026-06-28 — see docs/decisions.md G-H.
const CONTACT_EMAIL = 'coco3x@proton.me';

// Per-muse copy (locked with Memo — there-are-so-many-mossy-deer.md). `hook` is the per-cause myth
// line, drawn from the muse voice in data.js; `body` + `close` + the button label are shared across
// all four (one identical invitation). The flip HEADLINE uses the muse NAME (Memo's call).
const CTA_HOOK = {
  Water: 'Water is the condition for everything that lives.',
  Rewilding: 'The land that was razed is the first to rewild.',
  'Renewable Energy': 'The energy was always there. The question is what we do with it.',
  'Zero Hunger': 'The earth already knows how to feed us.',
};
// Body in cocoex voice (Version B), accurate to what the two programmes actually are: a Stardust is
// artist-led (work → Comets → sold → proceeds to the NGO); a Horizon is community-led (a Future Lab
// where a community imagines the change, then it's carried to an NGO). See content/campaigns/*.md.
const CTA_BODY = "A Stardust turns an artist's work into Comets, sold to fund the cause. A Horizon gathers a community in a Future Lab to imagine the change and carry it to an NGO.";
const CTA_CLOSE = 'Still waiting for its first campaign.';
// The line under the List's "Muses without a campaign yet" title (Memo 2026-12-12: "start your campaign").
const INVITE_SUB = 'Pick a muse to start your campaign.';
const CTA_ACTION = 'Start';

// A pre-filled mailto: to the cocoex address for a given cause (no backend, no third party).
const ctaMailto = (cause) =>
  `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`Starting a campaign for ${cause}`)}`
  + `&body=${encodeURIComponent(`I'd like to start a campaign for ${cause} with cocoex.`)}`;

// The dormant muses = MUSES whose slug appears in NO campaign's `muse` field (computed against the
// FULL archive, not the current globe sample — dormancy is an archive fact, not a per-view one).
// Returns one CTA descriptor per dormant muse, in MUSES order; buildItems REPEATS these across the
// globe's surplus vertices (each gets the per-muse 'cta-<slug>' campKey so arrangeOnGraph spreads a
// muse's repeats apart). `symbol` is the white muse glyph the chips + list marker already use.
function dormantMuseCTAs(allCampaigns) {
  const active = new Set(allCampaigns.map((c) => c.muse).filter(Boolean).map((m) => String(m).toLowerCase()));
  return MUSES
    .filter((m) => !active.has(m.name.toLowerCase()))
    .map((m) => {
      const slug = m.name.toLowerCase();
      return {
        kind: 'muse-cta',
        cause: m.cause,
        museName: m.name,
        museSlug: slug,
        hex: MUSE_HEX[slug] || '#888',
        symbol: withBase('/assets/images/muse/' + slug + '-white.png'),
        headline: `${m.name} has no campaign yet.`, // muse NAME, not the cause (Memo)
        hook: CTA_HOOK[m.cause] || '',
        action: ctaMailto(m.cause),
      };
    });
}

// Dormant-muse CTA descriptors, computed once from the full archive at boot (see boot()).
let dormantCTAs = [];

// Halo radius = geometric-equator projection × this. <1 pulls the ring in from the
// radius-2 equator onto the PERCEIVED tile-cloud edge (round 6 — halo was oversized).
const HALO_FIT = 0.70;
// Halo style (UX-15, Memo 2026-12-12): 'dust' = the turning dust eclipse glow (halo-dust.js);
// 'classic' = the earlier CSS ring (#observatory-halo), kept as a one-line way back.
const HALO_STYLE = 'dust';
const DUST_TURN = 1;   // dust turn per globe turn (about the vertical axis), 1 = the same rate
// Phones (Memo): the globe's outline sits just off a narrow screen, so the dust would be lost there.
// Below 768px its ring is pulled in to this share of the outline so the rim shows top and bottom.
const DUST_PULL_NARROW = 0.85;

let currentFocus = null; // the tile currently snapped to centre (drives tap → flip)

// Real archive entries only (no globe-only density fillers) — the set filters operate on.
const realCampaigns = (all) => all.filter((c) => !c.filler);

async function boot() {
  let campaigns = [];
  try {
    const res = await fetch(CAMPAIGNS_URL, { cache: 'no-store' });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    campaigns = await res.json();
    // Re-root the baked root-absolute paths onto BASE_URL (subpath-safe on GitHub Pages).
    campaigns = campaigns.map((c) => ({
      ...c,
      url: withBase(c.url),
      hero: withBase(c.hero),
      images: Array.isArray(c.images) ? c.images.map(withBase) : [],
    }));
  } catch (err) {
    console.error('[observatory] failed to load campaigns.json:', err);
    document.documentElement.classList.remove('globe-boot'); // no globe coming: show the List
    return; // the static list intro stays; nothing else to show
  }

  // The list is the complete, honest archive (layer 4 find/scan view).
  renderList(campaigns);
  // Header subtitle is static "Stardust and Horizon": the count was dropped (Memo, 2026-12-12).
  const about = document.querySelector('.observatory-list-about');
  if (about) about.textContent = CTA_BODY;
  // Dormant causes (no campaign yet) → CTA discs on the globe + an accessible invite block in the
  // list (G-H). Computed ONCE from the full archive so dormancy doesn't flicker with the sample.
  dormantCTAs = dormantMuseCTAs(realCampaigns(campaigns));
  renderInvite();
  initRowHeat();
  // The globe is a BOUNDED view (decision G-A/S-1): a session-stable random sample of up to
  // 42 campaigns (the full icosahedron — muses left the globe, so no vertices are reserved).
  // makeSeed() keeps it stable within the visit, fresh next time. Filters replace this with
  // the true matching set (S-2).
  const seed = makeSeed();
  const landing = sample(realCampaigns(campaigns), CAMPAIGN_CAP, seed);
  maybeInitGlobe(landing, campaigns);
}

// ── globe items: campaign tiles ONLY ────────────────────────────────────────────
// Muses no longer ride the globe (decision S-1, revised 2026-06-22): they live solely in
// the filter as the "Muse" facet. The globe shows only Stardust/Horizon campaign tiles.
// Each campaign is expanded into "leaves" (one tile per photo) so the duplicate circles a
// campaign occupies show DIFFERENT photos but all open the same record page (selection
// .expandToLeaves — Memo's "leaves & root"). The list/filters stay campaign-based.
const MUSE_HEXES = Object.values(MUSE_HEX);

// The globe draws each photo into a tiny circle, so it loads the build-time WebP THUMBNAIL
// (/assets/images/<slug>/thumb/<name>.webp) rather than the 1–1.6MB original — far less to
// download (the record pages still use the full-res files). Mirror of thumbs.mjs's path; a
// missing thumb degrades to a plain disc (loadImage resolves null). Round-absolute, no base —
// same as how the globe already loads photos.
const thumbUrl = (p) => (p ? p.replace(/\/([^/]+)\.[^.]+$/, '/thumb/$1.webp') : p);

function buildItems(campaigns, { filtered = false } = {}) {
  const items = expandToLeaves(campaigns, undefined, undefined, makeSeed()).map((c) => ({
    kind: 'campaign',
    title: c.title,
    cause: c.cause,
    muse: c.muse,          // muse slug — used to give filtered surplus discs the matching glyph
    summary: c.summary,
    hex: c.hex,
    hero: thumbUrl(c.hero) || null, // the LEAF's photo as a small globe thumbnail (full-res stays on record pages)
    url: c.url,
    hasPage: c.hasPage,
    type: c.type,
    number: c.number,
    status: c.status,
    year: c.year,
  }));
  // Dormant-cause CTA discs (G-H) fill ALL the surplus vertices — each dormant muse REPEATS across
  // several discs (like a campaign's "leaves"), so every non-photo circle is a tappable invitation
  // and none reads as dead decoration (Memo). Cycling round-robin spreads the repeats ~evenly; the
  // per-muse `slug` ('cta-<muse>') gives each muse its own campKey so arrangeOnGraph keeps a muse's
  // own repeats off adjacent vertices (different muses adjacent is fine).
  //
  // ONLY on the unfiltered landing globe: once the visitor has filtered (e.g. to one muse), the
  // OTHER causes' invitations are noise, so we skip the CTAs and fall through to inert spacer discs
  // for the surplus — the filtered globe shows just the matching campaigns' photos (Memo). The
  // dormant-cause invitation still lives permanently in the list view (renderInvite).
  if (dormantCTAs.length && !filtered) {
    for (let i = items.length, k = 0; i < CAMPAIGN_CAP; i++, k++) {
      const cta = dormantCTAs[k % dormantCTAs.length];
      items.push({
        ...cta,
        slug: `cta-${cta.museSlug}`,    // per-muse campKey → arrangeOnGraph spreads a muse's repeats
        hero: null, url: null, hasPage: false,
        title: cta.cause, summary: null, type: null, number: null, status: null, year: null,
      });
    }
    return items;
  }
  // Surplus fill with muse-colour discs rather than REPEATING photos. The sphere has CAMPAIGN_CAP
  // vertices but rarely that many distinct campaign photos, so the surplus vertices become discs
  // (kind:'spacer', hero:null → procedural coloured disc). Named 'spacer' (not 'filler') to avoid
  // colliding with the build's `filler` campaigns.json field. Reached either as the zero-dormant
  // fallback (every cause activated) OR whenever a filter is active (dormant CTAs suppressed above).
  // Guarantees no photo is ever shown twice ("don't show the same circle").
  //
  // Palette + glyph: when FILTERED, the surplus reads as the SELECTED muse(s) — each spacer takes one
  // of the matched set's hues AND the matching muse's engraved white symbol (drawMuseCell), so a
  // filtered globe is all one cause's colour+mark instead of a plain rainbow. Unfiltered fallback
  // cycles the seven muse colours with no glyph (purely decorative). arrangeOnGraph keeps same-colour
  // discs off adjacent vertices (campKey falls back to hex).
  const museSymbol = (slug) => (slug ? withBase('/assets/images/muse/' + slug + '-white.png') : null);
  // Distinct {hex, symbol} of the matched leaves, in first-seen order (usually one per selected muse).
  const filteredPalette = [];
  if (filtered) {
    const seen = new Set();
    for (const it of items) {
      if (!it.hex || seen.has(it.hex)) continue;
      seen.add(it.hex);
      filteredPalette.push({ hex: it.hex, symbol: museSymbol(it.muse) });
    }
  }
  const palette = filteredPalette.length
    ? filteredPalette
    : MUSE_HEXES.map((hex) => ({ hex, symbol: null }));
  for (let i = items.length; i < CAMPAIGN_CAP; i++) {
    const p = palette[i % palette.length];
    items.push({
      kind: 'spacer',
      hex: p.hex,
      symbol: p.symbol,               // set when filtered → atlas draws the muse glyph; null → plain disc
      hero: null, url: null, hasPage: false,
      title: '', cause: null, summary: null, type: null, number: null, status: null, year: null,
    });
  }
  return items;
}

// ── idle swipe hint (Memo, 2026-12-12) ──────────────────────────────────────────────────────
// For visitors who look but don't know the globe turns: after HINT_FIRST_MS with no interaction a
// white disc swipes across (CSS, .swipe-hint), then again every HINT_EVERY_MS, at most HINT_MAX
// times. The first press, wheel or key anywhere removes it for good (same events as the caption).
// It waits while the tab is hidden or the List / an open disc / the filter panel is showing, and
// skips visitors back from a record page (#archive), who already know. The globe never moves.
const HINT_FIRST_MS = 4000;
const HINT_EVERY_MS = 8000;
const HINT_MAX = 3;
function initSwipeHint() {
  const hint = document.getElementById('observatory-swipe-hint');
  if (!hint || location.hash === '#archive') return;
  const events = ['pointerdown', 'wheel', 'keydown'];
  let shown = 0;
  let timer = 0;
  const busy = () => document.hidden
    || document.body.classList.contains('list-view')
    || document.body.classList.contains('flip-open')
    || !!document.querySelector('.filter-panel.is-open');
  const play = () => {
    if (busy()) { timer = setTimeout(play, HINT_EVERY_MS); return; }   // try again later; not counted
    hint.hidden = false;
    hint.classList.remove('is-playing');
    void hint.offsetWidth;                     // restart the CSS animation
    hint.classList.add('is-playing');
    if (++shown < HINT_MAX) timer = setTimeout(play, HINT_EVERY_MS);
  };
  const stop = () => {
    clearTimeout(timer);
    hint.remove();
    events.forEach((e) => window.removeEventListener(e, stop));
  };
  events.forEach((e) => window.addEventListener(e, stop, { passive: true }));
  timer = setTimeout(play, HINT_FIRST_MS);
}

// ── globe caption (intro direction A, 2026-12-05) ─────────────────────────────────────────
// Replaced the full-screen intro overlay: the globe shows at once, with a quiet caption
// (label · one line · how-to hint) that fades on the visitor's first interaction with the page.
// Visitors arriving back from a record page (the "←" back link carries #archive) are already oriented,
// so they never see it; the hash is dropped from the URL either way.
// Once per browser session (Memo, 2026-12-10): a refresh doesn't bring it back; closing and
// reopening the browser does. sessionStorage can throw (blocked storage) → then it just shows.
const CAPTION_SEEN_KEY = 'muse-caption-seen';
function initCaption() {
  const caption = document.getElementById('observatory-caption');
  const cameFromArchive = location.hash === '#archive';
  if (cameFromArchive) history.replaceState(null, '', location.pathname + location.search);
  let seen = false;
  try { seen = sessionStorage.getItem(CAPTION_SEEN_KEY) === '1'; } catch { /* storage blocked */ }
  if (!caption || cameFromArchive || seen) return;

  caption.hidden = false;
  try { sessionStorage.setItem(CAPTION_SEEN_KEY, '1'); } catch { /* storage blocked */ }
  const events = ['pointerdown', 'wheel', 'keydown'];
  const fade = () => {
    caption.classList.add('is-faded');
    events.forEach((e) => window.removeEventListener(e, fade));
    const done = () => { caption.hidden = true; };
    caption.addEventListener('transitionend', done, { once: true });
    setTimeout(done, 1500); // fallback (reduced-motion: no transition)
  };
  events.forEach((e) => window.addEventListener(e, fade, { passive: true }));
}

function maybeInitGlobe(landing, allCampaigns) {
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canWebGL2 = (() => {
    try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
  })();
  if (prefersReduced || !canWebGL2) { document.body.classList.add('list-only'); return; } // list IS the experience (inverse styling)

  // Globe caption: only on the globe path (list-only visitors never see it; the list explains
  // itself). It sits over the live globe and fades on the first interaction.
  initSwipeHint();   // before initCaption, which drops the #archive hash it also reads
  initCaption();

  const canvas = document.getElementById('observatory-globe');
  if (!canvas) return;

  // cosmic backdrop, both drawn on the globe's RAF (no second loop). Sized off
  // window.innerWidth, so they're fine to create before the canvas is visible.
  // The cloud (intro cosmic-noise nebula, pulse 0) sits UNDER the opaque starfield
  // and is composited up via `mix-blend-mode: screen` in CSS — the starfield writes
  // opaque black, so a cloud literally behind it would be occluded.
  const starfield = createStarfield('observatory-starfield', { intensity: 0.275 });
  starfield.init();
  const cloud = createIntroStarfield('observatory-cloud');
  cloud.init();
  const halo = document.getElementById('observatory-halo');
  const dustCanvas = HALO_STYLE === 'dust' ? document.getElementById('observatory-dust') : null;
  const dust = dustCanvas ? createDustHalo(dustCanvas) : null;
  if (dust) document.body.classList.add('halo-dust');
  let dustAngle = 0;

  // mobile sits closer (camera too far at the desktop default on a narrow viewport).
  // Round 8 — one default for all devices: the focused-tile screen size as a fraction of the
  // viewport's SMALLER dimension depends only on scale, not orientation (the projection math
  // cancels), so mobile + desktop share the zoom range. 1.6 sits mid-range (see initGlobeZoom).
  let defaultScale = 1.6;
  const scaleOverride = parseFloat(new URLSearchParams(location.search).get('scale'));
  if (Number.isFinite(scaleOverride)) defaultScale = scaleOverride; // dev: ?scale=X preview a zoom level

  let globe;
  let lastHaloR = 0;
  const items = buildItems(landing);
  try {
    globe = new Globe(canvas, items, {
      scale: defaultScale, // pull the camera back so the sphere of tiles reads as a globe
      onActiveItemChange: (item) => { currentFocus = item; }, // drives tap → flip
      onMovementChange: () => {}, // no overlay to toggle (the flip is the detail view)
      onFrame: (now) => {
        cloud.render(now); starfield.render(now);
        // keep the halo glued to the sphere's silhouette + scaling with zoom.
        // getSphereScreenRadius() projects the GEOMETRIC equator (radius 2), which renders
        // larger than the PERCEIVED tile-cloud (limb tiles are sparse + depth-shrunk), so
        // the ring sat outside the visible curvature. HALO_FIT pulls it onto the cloud.
        if (halo) {
          const r = globe.getSphereScreenRadius?.();
          const fit = r ? r * HALO_FIT : 0;
          if (fit && Math.abs(fit - lastHaloR) > 0.5) { halo.style.setProperty('--halo-r', Math.round(fit) + 'px'); lastHaloR = fit; }
        }
        // the dust turns with the globe: its spin about the vertical axis (a sideways drag + its
        // coast) becomes a turn about the screen centre.
        if (dust) {
          const c = globe.control;
          if (c) dustAngle += c.rotationVelocity * 2 * Math.PI * c.rotationAxis[1] * DUST_TURN;
          dust.update(lastHaloR * (innerWidth < 768 ? DUST_PULL_NARROW : 1), dustAngle);
        }
      },
    });
  } catch (err) {
    console.error('[observatory] globe init failed, keeping list:', err);
    return;
  }

  // Reveal the canvas FIRST, then re-measure: the canvas is display:none until
  // .globe-active, so the size read during construction was 0×0 (→ NaN aspect →
  // nothing rasterises). resize() after it's visible gives a real viewport.
  document.body.classList.add('globe-active');
  // Lock page scroll while the globe is the view. We do this on <html> (the viewport scroller)
  // rather than body overflow — toggling overflow on the propagating <body> didn't re-enable
  // scrolling on Safari when switching to list-view. setListView clears it for the list.
  document.documentElement.style.overflow = 'hidden';
  globe.resize();
  // iOS Safari: the address bar can still be settling at this point, so the first measure can
  // catch a transient viewport shape and stick (round tiles → ellipses). Re-measure after the
  // next couple of paints, once layout/the URL bar have settled. (The standing listeners below
  // also re-correct on later viewport changes.)
  requestAnimationFrame(() => requestAnimationFrame(() => globe.resize()));
  globe.start();
  globe.loadAtlas();
  initGlobeZoom(globe);
  initFlip(canvas, globe);
  initFilters(globe, allCampaigns);
  initViewToggle(globe);

  // dev-only: ?flipdemo=N auto-opens the flip for items[N] (or the first hero campaign) after
  // settle, with a synthetic source rect — lets headless Chrome screenshot the OPEN END state
  // (a real click isn't possible there). Inert without the query param.
  const params = new URLSearchParams(location.search);
  // dev: ?zoomprobe writes the focused-tile on-screen size into <title> + a corner div so
  // headless Chrome (--dump-dom) can read the metric at a given ?scale=. Inert otherwise.
  if (params.has('zoomprobe')) {
    setTimeout(() => {
      const r = globe.getActiveTileScreen?.();
      const vmin = Math.min(window.innerWidth, window.innerHeight);
      const kind = currentFocus?.kind || '?';
      const msg = r ? `ZP scale=${globe.scaleFactor.toFixed(2)} r=${r.r.toFixed(1)} dia=${(r.r * 2).toFixed(1)} vmin=${vmin} ratio=${(r.r * 2 / vmin).toFixed(3)} kind=${kind}` : 'ZP no-tile';
      document.title = msg;
      console.info('[observatory]', msg);
    }, 1800);
  }
  // dev: ?viewprobe overlays a LIVE corner readout of the canvas↔viewport↔halo metrics so the
  // Safari "tiles spill past the halo" misalignment can be diagnosed by comparison (Memo runs
  // it in Safari; Chrome is read headless). The key tells: sphere CENTRE vs viewport centre
  // (offset) and getSphereScreenRadius vs clientWidth (scale). Updates as the address bar /
  // window moves. Inert without the query param.
  if (params.has('viewprobe')) {
    const box = document.createElement('div');
    box.id = 'observatory-viewprobe';
    box.setAttribute('aria-hidden', 'true');
    box.style.cssText = 'position:fixed;right:8px;top:8px;z-index:9999;max-width:46vw;padding:8px 10px;'
      + 'font:11px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace;white-space:pre;color:#0f0;'
      + 'background:rgba(0,0,0,0.82);border:1px solid #0f0;border-radius:6px;pointer-events:none;';
    document.body.appendChild(box);
    const read = () => {
      const c = globe.gl.canvas;
      const rect = c.getBoundingClientRect();
      const vv = window.visualViewport;
      const ctr = globe.getSphereScreenCenter?.();
      const rad = globe.getSphereScreenRadius?.();
      const haloR = parseFloat(getComputedStyle(halo || document.body).getPropertyValue('--halo-r')) || 0;
      const lines = [
        `dpr            ${window.devicePixelRatio}`,
        `window.inner   ${window.innerWidth} x ${window.innerHeight}`,
        `visualViewport ${vv ? `${Math.round(vv.width)} x ${Math.round(vv.height)} off=${Math.round(vv.offsetLeft)},${Math.round(vv.offsetTop)} scale=${vv.scale.toFixed(2)}` : 'n/a'}`,
        `canvas.client  ${c.clientWidth} x ${c.clientHeight}`,
        `canvas.rect    ${rect.width.toFixed(0)} x ${rect.height.toFixed(0)} @ ${rect.left.toFixed(0)},${rect.top.toFixed(0)}`,
        `drawingBuffer  ${globe.gl.drawingBufferWidth} x ${globe.gl.drawingBufferHeight}`,
        `sphere centre  ${ctr ? `${ctr.cx.toFixed(0)},${ctr.cy.toFixed(0)}` : 'null'}`,
        `viewport ctr   ${(c.clientWidth / 2).toFixed(0)},${(c.clientHeight / 2).toFixed(0)}`,
        `centre offset  Δx=${ctr ? (ctr.cx - c.clientWidth / 2).toFixed(0) : '?'} Δy=${ctr ? (ctr.cy - c.clientHeight / 2).toFixed(0) : '?'}`,
        `sphere radius  ${rad ? rad.toFixed(0) : 'null'}  (halo-r=${haloR.toFixed(0)}, fit=${HALO_FIT})`,
        `scale          ${globe.scaleFactor.toFixed(2)}`,
      ];
      box.textContent = 'VIEWPROBE\n' + lines.join('\n');
    };
    setInterval(read, 400);
    read();
  }
  // homepage "Explore campaigns" deep-link: ?focus=stardust|horizon orients the globe so a campaign
  // of that programme is the centre tile (prefer one with a record page → a real "Explore" target).
  const focusType = params.get('focus');
  if (focusType === 'stardust' || focusType === 'horizon') {
    if (!globe.focusItem((it) => it.kind === 'campaign' && it.type === focusType && it.url)) {
      globe.focusItem((it) => it.kind === 'campaign' && it.type === focusType);
    }
  }

  const fd = params.get('flipdemo');
  if (fd !== null) {
    const idx = fd === '' ? items.findIndex((it) => it.kind === 'campaign' && it.hero) : (parseInt(fd, 10) || 0);
    const it = items[idx] || items[0];
    setTimeout(() => {
      const r = globe.getActiveTileScreen?.() || { cx: window.innerWidth / 2, cy: window.innerHeight * 0.62, r: 64 };
      openFlip(it, { cx: r.cx, cy: r.cy, r: Math.max(40, r.r) }, globe);
      // ?face=front holds the FRONT visible (skips the inner-shell flip) so the hero-matched
      // front face can be screenshotted (it's otherwise only seen during the <1s morph).
      if (params.get('face') === 'front') {
        setTimeout(() => document.getElementById('observatory-flip')?.classList.remove('is-open'), 60);
      }
    }, 700);
  }

  // Re-measure on every signal that can change the RENDERED viewport, debounced into one pass.
  // iOS Safari is why this is belt-and-braces: the canvas is `position:fixed; inset:0`, so its CSS
  // box barely moves when the URL bar shows/hides — but the VISUAL viewport (and thus the drawing
  // buffer's aspect) does, without firing `resize`. So we also listen on visualViewport +
  // orientationchange and observe the canvas box directly; otherwise a wrong aspect sticks and the
  // round tiles render as ellipses.
  let t;
  const resizeAll = () => { globe.resize(); starfield.resize(); cloud.resize(); };
  const resizeSoon = () => { clearTimeout(t); t = setTimeout(resizeAll, 150); };
  window.addEventListener('resize', resizeSoon);
  window.addEventListener('orientationchange', resizeSoon);
  window.visualViewport?.addEventListener('resize', resizeSoon);
  if (window.ResizeObserver) new ResizeObserver(resizeSoon).observe(globe.gl.canvas);
}

// ── globe zoom: gesture-only (scroll-wheel + two-finger pinch → globe.setScale) ───────
// The visible zoom slider was retired (decision: zoom is a quiet convenience, not a control);
// these gestures stay because they're free + natural. `frac` (0 = most zoomed-in) maps to scale.
function initGlobeZoom(globe) {
  // Bounds clamp the focused tile's on-screen size: MIN = camera closest = tile looms biggest
  // (most zoomed IN); MAX = comfortable, not tiny. Orientation-independent, so one range fits all.
  const MIN = 1.3, MAX = 2.1;
  let frac = Math.max(0, Math.min(1, ((globe.scaleFactor || 2.0) - MIN) / (MAX - MIN)));
  const apply = () => { frac = Math.max(0, Math.min(1, frac)); globe.setScale(MIN + frac * (MAX - MIN)); };

  // scroll-to-zoom (Google-Maps style); deltaY > 0 (scroll down / trackpad pinch in) → zoom OUT.
  // Mac trackpad pinch arrives as wheel+ctrlKey, so it's handled for free.
  window.addEventListener('wheel', (e) => {
    // Only own the wheel on the live globe. In list-view the globe is hidden and the document
    // must scroll — bailing here lets the page scroll instead of the wheel being eaten by zoom.
    if (!document.body.classList.contains('globe-active')) return;
    if (document.body.classList.contains('list-view')) return;
    e.preventDefault();
    frac += Math.max(-0.1, Math.min(0.1, e.deltaY * 0.0015));
    apply();
  }, { passive: false });

  // pinch-to-zoom (touch): two fingers on the globe canvas drive the SAME frac as the wheel.
  // Suppresses Arcball rotate while two pointers are down (globe.control.paused). Round 8 / OBS-13.
  const canvas = globe.canvas;
  if (canvas) {
    const pts = new Map();
    let baseDist = 0;
    let baseFrac = 0;
    const spread = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) { baseDist = spread(); baseFrac = frac; if (globe.control) globe.control.paused = true; }
    }, { passive: true });
    canvas.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2 && baseDist > 0) {
        // fingers apart (ratio > 1) → zoom IN (frac → 0 = MIN); together → zoom OUT (frac → 1 = MAX)
        frac = Math.max(0, Math.min(1, baseFrac - Math.log2(spread() / baseDist) * 0.9));
        apply();
        e.preventDefault();
      }
    }, { passive: false });
    const drop = (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (pts.size < 2) { baseDist = 0; if (globe.control) globe.control.paused = false; }
    };
    canvas.addEventListener('pointerup', drop);
    canvas.addEventListener('pointercancel', drop);
  }
}

// ── tile flip-card: tap the centred tile → a DOM card flips (front disc → black
//    detail face with name + cause + description). The WebGL tile can't flip itself,
//    so this stands in over it, in the orbit-card spirit. ───────────────────────────
function typeNumber(item) {
  const t = item.type === 'horizon' ? 'Horizon' : 'Stardust';
  const n = typeof item.number === 'number' ? ` ${String(item.number).padStart(3, '0')}` : '';
  return `${t}${n}`;
}

// Curved rim title (SVG textPath) along the inside TOP arc of the disc — seal-style. Frees the
// centre for the title + copy so nothing spills the circle (round 8 / OBS-11). Font-size (viewBox
// units) shrinks for long strings so they fit the arc; capped so short ones don't balloon.
function rimSvg(text) {
  const t = String(text).toUpperCase();
  const R = 43; // arc radius in viewBox units (card-relative; viewBox is 0 0 100 100)
  const fs = Math.max(3.0, Math.min(5.0, (Math.PI * R * 0.9) / (Math.max(1, t.length) * 0.62)));
  return `<svg class="tile-flip-rim" viewBox="0 0 100 100" xmlns:xlink="http://www.w3.org/1999/xlink" aria-hidden="true">
    <path id="tile-rim-path" fill="none" d="M ${50 - R},50 A ${R},${R} 0 0 1 ${50 + R},50"/>
    <text text-anchor="middle" font-size="${fs.toFixed(2)}"><textPath href="#tile-rim-path" xlink:href="#tile-rim-path" startOffset="50%">${esc(t)}</textPath></text>
  </svg>`;
}

function fillFlip(item) {
  const front = document.querySelector('#observatory-flip .tile-flip-front');
  const back = document.querySelector('#observatory-flip .tile-flip-back');
  if (!front || !back) return;
  front.style.setProperty('--accent', item.hex || '#111');
  back.style.setProperty('--accent', item.hex || '#ffffff');
  front.classList.remove('has-hero', 'is-cta');
  back.classList.remove('is-cta');

  // muse-cta — a dormant cause inviting its first campaign (G-H). FRONT mirrors the cocoex muse-orbit
  // disc: just the muse SYMBOL, engraved + MUTED (it reads inactive — no cause word, it doesn't fit).
  // BACK puts the cause on the eyebrow arch (like campaigns), the muse NAME above "has no campaign
  // yet" (so all four read consistently), then the myth hook + shared body + a mailto: "Start" button
  // (NOT an Explore→record-page link — there is no record yet).
  if (item.kind === 'muse-cta') {
    front.classList.add('is-cta');
    front.innerHTML = `<span class="tile-flip-cta-symbol" style="--glyph:url('${esc(item.symbol)}')" aria-hidden="true"></span>`;
    back.classList.add('is-cta');
    const body = [CTA_BODY, CTA_CLOSE].filter(Boolean).join(' ');
    back.innerHTML = rimSvg(item.cause) + `
      <h2 class="tile-flip-name tile-flip-cta-name">${esc(item.museName)}</h2>
      <p class="tile-flip-cta-status">has no campaign yet</p>
      ${item.hook ? `<p class="tile-flip-cta-hook">${esc(item.hook)}</p>` : ''}
      <p class="tile-flip-desc tile-flip-cta-desc">${esc(body)}</p>
      <a class="tile-flip-action" href="${esc(item.action)}">${esc(CTA_ACTION)}</a>`;
    return;
  }

  // campaign — the FRONT mirrors the WebGL tile (hero photo cover-fit + accent wash + label, or
  // the accent disc + label) so the morph grows from the SAME image the tile shows (round 8 / A).
  const typeWord = item.type === 'horizon' ? 'Horizon' : 'Stardust';
  const heroLayer = item.hero
    ? `<span class="tile-flip-hero" style="background-image:url('${esc(item.hero)}')"></span><span class="tile-flip-hero-wash"></span>`
    : '';
  front.innerHTML = `${heroLayer}<span class="tile-flip-front-label">${esc(typeNumber(item))}</span>`;
  if (item.hero) front.classList.add('has-hero');

  const action = item.url
    ? `<a class="tile-flip-action" href="${esc(item.url)}">Explore</a>`
    : '<span class="tile-flip-action tile-flip-action--inert">Soon</span>';
  const rim = [typeWord, item.cause, item.year].filter(Boolean).join(' · ');
  back.innerHTML = rimSvg(rim) + `
    <h2 class="tile-flip-name">${esc(item.title || '')}</h2>
    ${item.summary ? `<p class="tile-flip-desc">${esc(item.summary)}</p>` : ''}
    ${action}`;
}

let flipRect = null;   // the tile's on-screen circle at open — anchors the grow + the close
let flipGlobe = null;

// ROUND 8 — the card opens to a FIXED readable size (Memo: "always big enough to read"),
// DECOUPLED from the tile. The morph still ORIGINATES from the exact clicked tile (openFlip maps
// it onto {cx,cy,r}), so a tiny zoomed-out tile grows UP to this size with no jump. (Round 6 tied
// size to the tile → tiny cards when zoomed out + the "detached" feel. Round 8 splits the two:
// big final size, exact-tile origin.) Capped so it never exceeds a small viewport.
const FLIP_MAX_PX = 560;
// The WebGL disc renders LARGER than getActiveTileScreen()'s flat-quad radius: the shader spherises
// the quad and the centre tile bulges toward the camera (globe-shaders.js). This is the SAME
// magnification the tap hit-test compensates for (rect.r * 1.6 in initFlip). The flip morph must use
// the VISIBLE radius so the card grows from / lands ON the real disc — sizing to raw rect.r made the
// card ~half the tile, which read as two nested discs on close. Eyeball-tune (raise if a tile ring
// peeks at the end of close; lower if the card overshoots the disc).
const DISC_VISIBLE_K = 1.7;
function flipCardSize() {
  const vmin = Math.min(window.innerWidth, window.innerHeight);
  const target = vmin * 0.82;
  const floor = Math.min(300, vmin - 28);
  return Math.round(Math.max(floor, Math.min(target, FLIP_MAX_PX)));
}

// FLIP morph, flash-free: set the card's final (big) size, then in the SAME synchronous task set
// the INVERTED transform that maps it onto the clicked tile's screen circle AND unhide it, then
// force ONE reflow to commit that as the start state BEFORE any paint. So the browser never paints
// the un-inverted (centred, full-size) card — the old code unhid first and inverted a frame later,
// which painted one big centred frame = the "second card on top." The card centres in the viewport
// (the wrap is a fixed, symmetric flex box), so the centred rect's centre IS the viewport centre —
// no getBoundingClientRect (which needs a paint) required. The globe freezes + hides so the WebGL
// tile can't show beside the DOM card.
function openFlip(item, rect, globe) {
  const wrap = document.getElementById('observatory-flip');
  const card = wrap?.querySelector('.tile-flip-card');
  if (!wrap || !card || !item || !rect) return;
  flipRect = rect;
  flipGlobe = globe;
  fillFlip(item);

  const finalSize = flipCardSize();
  card.style.width = finalSize + 'px';

  // Hide the WebGL tile INSTANTLY (kill its 0.4s opacity fade) so it can't ghost under the growing
  // card — mirrors the instant reveal on close. Only the card paints during the grow.
  const g = document.getElementById('observatory-globe');
  if (g) g.style.transition = 'none';
  document.body.classList.add('flip-open');
  if (g) { void g.offsetWidth; g.style.transition = ''; }   // restore so close can reveal it instantly too
  if (globe) {
    globe.freeze();                                     // hold the tile still → close lands on it
    globe.canvas.style.pointerEvents = 'none';
  }

  const vpCx = window.innerWidth / 2;
  const vpCy = window.innerHeight / 2;
  const s = Math.max(0.04, (rect.r * DISC_VISIBLE_K * 2) / finalSize);
  card.style.transition = 'none';
  card.style.transform = `translate(${(rect.cx - vpCx).toFixed(1)}px, ${(rect.cy - vpCy).toFixed(1)}px) scale(${s.toFixed(4)})`;
  wrap.hidden = false;
  void card.offsetWidth;                                // commit the inverted start state pre-paint
  if (globe) console.info('[observatory] flip open — frozen:', globe._frozen === true, '· tile r(css):', Math.round(rect.r), '· card px:', finalSize, '· s:', s.toFixed(3));

  requestAnimationFrame(() => {
    card.style.transition = '';                         // CSS grow easing
    card.style.transform = '';                          // → identity (grows to centre)
    wrap.classList.add('is-open');                      // inner shell flips
  });
}

function closeFlip() {
  const wrap = document.getElementById('observatory-flip');
  const card = wrap?.querySelector('.tile-flip-card');
  const inner = wrap?.querySelector('.tile-flip-inner');
  if (!wrap || wrap.hidden) return;
  // CLOSE is a system response, not a deliberate act → snap it: fast + NO overshoot, asymmetric
  // against the expressive 0.55s open (Emil). Set on BOTH the card (shrink) and inner (flip-back)
  // BEFORE toggling is-open so the rotate uses the snappy curve too, not the CSS open easing.
  const CLOSE = 'transform 0.24s cubic-bezier(0.23, 1, 0.32, 1)';
  if (inner) inner.style.transition = CLOSE;
  if (card) card.style.transition = CLOSE;
  // Fade the backdrop out WITH the card (0.2s), not its slower 0.4s open fade — otherwise the
  // overlay is hidden mid-fade and the last sliver of dim visibly snaps off.
  wrap.style.transition = 'background 0.2s cubic-bezier(0.23, 1, 0.32, 1)';
  wrap.classList.remove('is-open');                      // flip back to front + fade backdrop
  // Shrink back onto the LIVE (still-frozen) tile — recompute its rect so we land where the tile
  // actually is, not a stale open-time position.
  const rect = flipGlobe?.getActiveTileScreen?.() || flipRect;
  if (card && rect) {
    const finalSize = parseFloat(card.style.width) || flipCardSize();
    const vpCx = window.innerWidth / 2;
    const vpCy = window.innerHeight / 2;
    const s = Math.max(0.04, (rect.r * DISC_VISIBLE_K * 2) / finalSize);
    card.style.transform = `translate(${(rect.cx - vpCx).toFixed(1)}px, ${(rect.cy - vpCy).toFixed(1)}px) scale(${s.toFixed(4)})`;
  }
  // The globe tile stays HIDDEN + frozen for the whole shrink (body.flip-open → globe opacity 0):
  // only the card paints, so there's no second disc to double-ring against. It's revealed in done().
  const done = () => {
    card?.removeEventListener('transitionend', onEnd);
    clearTimeout(timer);
    // Reveal the tile INSTANTLY (kill the 0.4s opacity fade) so it's already on-screen the moment the
    // card hides — the card ended at the tile's real size + position (DISC_VISIBLE_K), so the hand-off
    // is invisible. Reveal-then-hide in one synchronous task → a single paint, no gap, no overlap.
    const g = document.getElementById('observatory-globe');
    if (g) g.style.transition = 'none';
    document.body.classList.remove('flip-open');
    if (g) { void g.offsetWidth; g.style.transition = ''; }   // restore so the OPEN still fades the tile out
    wrap.hidden = true;                                        // hide the card now the tile is under it
    if (card) { card.style.transition = 'none'; card.style.transform = ''; card.style.width = ''; } // reset → next open recomputes
    if (inner) inner.style.transition = '';                   // reset → next open uses the CSS open easing
    wrap.style.transition = '';                               // reset → next open uses the CSS 0.4s backdrop fade-in
    if (flipGlobe) { flipGlobe.thaw(); flipGlobe.canvas.style.pointerEvents = ''; }
    flipRect = null;
    flipGlobe = null;
  };
  const onEnd = (e) => { if (e.target === card && e.propertyName === 'transform') done(); };
  card?.addEventListener('transitionend', onEnd);
  const timer = setTimeout(done, 320); // fallback if transitionend doesn't fire (matches the 0.24s snappy close)
}

function initFlip(canvas, globe) {
  const wrap = document.getElementById('observatory-flip');
  if (!wrap) return;

  // a tap (not a drag) opens the flip — but ONLY when it lands on the focused tile's disc
  let dx = 0, dy = 0, t0 = 0, moved = false;
  canvas.addEventListener('pointerdown', (e) => { dx = e.clientX; dy = e.clientY; t0 = Date.now(); moved = false; });
  canvas.addEventListener('pointermove', (e) => {
    if (Math.hypot(e.clientX - dx, e.clientY - dy) > 6) moved = true;
  });
  canvas.addEventListener('pointerup', (e) => {
    if (moved || Date.now() - t0 >= 400 || !currentFocus) return;
    if (currentFocus.kind === 'spacer') return;   // decorative muse disc — nothing to open

    const rect = globe?.getActiveTileScreen();
    if (!rect) return;
    // Hit the WHOLE disc, not just the symbol. The vertex shader spherises the quad so the
    // VISIBLE disc renders larger than the flat-quad rect.r — a tight tolerance left the
    // disc's outer ring / negative space un-clickable. 1.6× comfortably covers it (the
    // focused tile is the only interactive thing centre-screen, so being generous is safe).
    if (Math.hypot(e.clientX - rect.cx, e.clientY - rect.cy) > rect.r * 1.6) return;
    openFlip(currentFocus, rect, globe);
  });

  // close on a click anywhere OUTSIDE the visible disc, or Escape. The card is a SQUARE
  // (border-radius only makes it LOOK round — its transparent corners still catch clicks),
  // so the old `e.target === wrap` test missed every click that landed in those corner zones
  // → it felt like leaving the circle took several clicks. Measure the click against the disc
  // radius instead: outside the disc closes (one tap); inside keeps the "Explore" link live.
  wrap.addEventListener('click', (e) => {
    const card = wrap.querySelector('.tile-flip-card');
    const r = (parseFloat(card?.style.width) || flipCardSize()) / 2;
    const cx = window.innerWidth / 2, cy = window.innerHeight / 2;
    if (Math.hypot(e.clientX - cx, e.clientY - cy) > r) closeFlip();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeFlip(); });
}

// ── globe ↔ list view toggle (G-C) ──────────────────────────────────────────────
//    Switches the page between the WebGL globe and the accessible list as a first-class
//    sighted peer. ONE source of truth (setListView) used by both the toggle button and
//    the sparse-set guard (A-4, which force-shows the list when a filter matches too few).
//    The button is found by id internally so apply() can call this without threading it.
function setListView(on, globe) {
  document.body.classList.toggle('list-view', on);
  // Scroll-lock lives on <html>: clear it for the list (document scrolls), re-lock for the globe.
  document.documentElement.style.overflow = on ? '' : 'hidden';
  if (on) {
    globe?.freeze();
  } else {
    globe?.thaw();
    // the canvas was display:none → re-measure on the way back (mirrors maybeInitGlobe).
    globe?.resize();
  }
  syncViewToggle(on);
}

// Globe | List toggle (2026-12-12): each option is a pressed/unpressed button; the thumb slides
// under the pressed one (its width + offset measured, so the two labels can differ in length).
function syncViewToggle(listOn) {
  const group = document.getElementById('observatory-view-toggle');
  if (!group) return;
  let pressed = null;
  for (const b of group.querySelectorAll('.view-opt')) {
    const on = (b.dataset.view === 'list') === listOn;
    b.setAttribute('aria-pressed', String(on));
    if (on) pressed = b;
  }
  const thumb = group.querySelector('.view-thumb');
  if (thumb && pressed) {
    thumb.style.width = `${pressed.offsetWidth}px`;
    thumb.style.transform = `translateX(${pressed.offsetLeft - 3}px)`;   // 3 = the toggle's padding
  }
}

function initViewToggle(globe) {
  const group = document.getElementById('observatory-view-toggle');
  if (!group) return;
  group.addEventListener('click', (e) => {
    const b = e.target.closest('.view-opt');
    if (!b) return;
    const toList = b.dataset.view === 'list';
    if (toList !== document.body.classList.contains('list-view')) setListView(toList, globe);
  });
  // place the thumb once the fonts have laid the labels out (and again if they swap late)
  syncViewToggle(document.body.classList.contains('list-view'));
  document.fonts?.ready.then(() => syncViewToggle(document.body.classList.contains('list-view')));
  window.addEventListener('resize', () => syncViewToggle(document.body.classList.contains('list-view')));

  // A1 (2026-12-11): on the globe the list is sr-only-clipped but its links stay focusable, so
  // Tab past the pills landed on invisible links. Keyboard focus entering the list now switches
  // the page to the List view, so the focused row is visible. Screen readers still read the list
  // in place; the List/Globe pill switches back.
  const list = document.getElementById('observatory-list');
  list?.addEventListener('focusin', (e) => {
    if (document.body.classList.contains('list-view')) return;
    setListView(true, globe);
    e.target.scrollIntoView?.({ block: 'nearest' });
  });
}

// ── per-pill muse colour ──────────────────────────────────────────────────────────────────
// ── filter control: a bottom-centre pill → a panel of facets that narrow the globe ──
//    No filter → the session-random sample (S-2 landing state). Any filter active →
//    the TRUE matching set, capped at CAMPAIGN_CAP for the globe (S-2). The list always
//    mirrors the same set so the two views agree.
const TYPE_LABEL = { stardust: 'Stardust', horizon: 'Horizon' };
const STATUS_LABEL = { ongoing: 'Ongoing', upcoming: 'Upcoming', closed: 'Closed' };

function initFilters(globe, allCampaigns) {
  const toggle = document.getElementById('observatory-filter-toggle');
  const panel = document.getElementById('observatory-filter-panel');
  const wrap = document.querySelector('.filter-wrap');
  if (!toggle || !panel || !wrap) return;

  // Filter rail (option B, Memo 2026-12-12): no card. Two rows of dark comet-style chips that
  // swipe sideways, sitting just above the pills, so the globe stays in view; a live result line
  // under them. Class-driven open/close (.is-open) so the fade animates on every iOS version; the
  // `hidden` attribute stays in the HTML as the no-JS fallback.
  panel.removeAttribute('hidden');
  panel.setAttribute('role', 'region');
  panel.setAttribute('aria-label', 'Filters');
  const isOpen = () => panel.classList.contains('is-open');

  const pool = allCampaigns.filter((c) => !c.filler); // real entries only
  // Every group is multi-select: OR within a group, AND across groups (see filterCampaigns).
  const facets = { muse: [], type: [], status: [], year: [], country: [] };
  const seed = makeSeed(); // reuse the session seed so "clear" returns the SAME landing sample

  // Option sets come from the data, so only real values are offered.
  const uniq = (vals) => [...new Set(vals.filter((v) => v != null && v !== ''))];
  const options = {
    muse: uniq(pool.map((c) => c.muse)),
    type: uniq(pool.map((c) => c.type)),
    status: uniq(pool.map((c) => c.status)),
    year: uniq(pool.map((c) => c.year)).sort((x, y) => y - x).map(String),
    country: uniq(pool.flatMap(campaignCountries)).sort(),
  };
  const titleCase = (v) => String(v).charAt(0).toUpperCase() + String(v).slice(1);
  const labelFor = {
    muse: titleCase,
    type: (t) => TYPE_LABEL[t] || titleCase(t),
    status: (st) => STATUS_LABEL[st] || titleCase(st),
    year: String,
    country: String,
  };
  const groupName = { muse: 'Muse', type: 'Comet collab', status: 'Status', year: 'Year', country: 'Country' };
  const museHex = (m) => pool.find((c) => c.muse === m)?.hex || MUSE_HEX[m] || '#888';

  const chip = (key, value) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'filter-chip';
    b.dataset.group = key;
    b.dataset.value = value;
    b.setAttribute('aria-pressed', 'false');
    let marker = '';
    if (key === 'muse') {
      // the muse glyph, tinted to its hue (the list-page marker)
      b.style.setProperty('--chip', museHex(value));
      b.style.setProperty('--glyph', `url('${esc(withBase('/assets/images/muse/' + value + '-white.png'))}')`);
      marker = '<span class="filter-chip-glyph" aria-hidden="true"></span>';
    }
    b.innerHTML = `${marker}<span class="filter-chip-label">${esc(labelFor[key](value))}</span><span class="filter-chip-n" aria-hidden="true"></span>`;
    return b;
  };

  const rail = document.createElement('div');
  rail.className = 'filter-rail';
  // row 1: who and how (muse, comet collab); row 2: state, when, where
  for (const keys of [['muse', 'type'], ['status', 'year', 'country']]) {
    const row = document.createElement('div');
    row.className = 'filter-row';
    for (const key of keys) {
      if (!options[key].length) continue;
      const g = document.createElement('div');
      g.className = 'filter-group';
      g.setAttribute('role', 'group');
      g.setAttribute('aria-label', groupName[key]);
      for (const v of options[key]) g.appendChild(chip(key, v));
      row.appendChild(g);
    }
    rail.appendChild(row);
  }
  panel.appendChild(rail);

  // result line: "1 of 4 · Clear" while filtering, the plain total otherwise
  const result = document.createElement('div');
  result.className = 'filter-result';
  result.innerHTML = '<span class="filter-count" aria-live="polite"></span><button type="button" class="filter-clear" hidden>Clear</button>';
  panel.appendChild(result);
  const countEl = result.querySelector('.filter-count');
  const clearBtn = result.querySelector('.filter-clear');
  const pillCount = toggle.querySelector('.filter-pill-count');

  const activeCount = () => Object.values(facets).reduce((n, arr) => n + arr.length, 0);

  // render = false only for the first paint of the counts: the landing globe + list are already
  // drawn by boot(), so re-setting them here would rebuild the globe for nothing.
  const apply = (render = true) => {
    const n = activeCount();
    const active = n > 0;
    // No filter → the session-random landing sample. Any filter → the true matching set (S-2).
    const matched = active ? filterCampaigns(pool, facets) : pool;
    const forGlobe = active ? matched.slice(0, CAMPAIGN_CAP) : sample(pool, CAMPAIGN_CAP, seed);
    // A filtered globe is a FOCUSED view: no dormant CTA discs, inert spacers instead (Memo).
    if (render) {
      globe.setItems(buildItems(forGlobe, { filtered: active }));
      renderList(active ? matched : allCampaigns);
    }

    // per-chip counts: how many campaigns that option gives with the OTHER groups as they are;
    // options that would give none fade (still pressable, so nothing feels broken)
    for (const b of panel.querySelectorAll('.filter-chip')) {
      const { group: key, value } = b.dataset;
      const k = filterCampaigns(pool, { ...facets, [key]: [value] }).length;
      b.querySelector('.filter-chip-n').textContent = String(k);
      b.classList.toggle('is-empty', k === 0 && b.getAttribute('aria-pressed') !== 'true');
    }

    countEl.textContent = active
      ? `${matched.length} of ${pool.length}`
      : `${pool.length} campaign${pool.length === 1 ? '' : 's'}`;
    clearBtn.hidden = !active;
    // the pill says a filter is on even when the rail is closed
    toggle.classList.toggle('has-filter', active);
    if (pillCount) pillCount.textContent = active ? ` · ${n}` : '';
    toggle.setAttribute('aria-label', active ? `Filter campaigns, ${n} active` : 'Filter campaigns');
    wrap.classList.toggle('is-open', isOpen() || active);
  };

  panel.addEventListener('click', (e) => {
    const b = e.target.closest('.filter-chip');
    if (!b) return;
    const { group: key, value } = b.dataset;
    const sel = facets[key];
    const at = sel.indexOf(value);
    if (at === -1) sel.push(value); else sel.splice(at, 1);
    b.setAttribute('aria-pressed', String(at === -1));
    apply();
  });

  clearBtn.addEventListener('click', () => {
    for (const key of Object.keys(facets)) facets[key] = [];
    for (const c of panel.querySelectorAll('.filter-chip')) c.setAttribute('aria-pressed', 'false');
    apply();
    toggle.focus();
  });

  const setOpen = (open) => {
    panel.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    wrap.classList.toggle('is-open', open || activeCount() > 0);
    if (open) for (const r of panel.querySelectorAll('.filter-row')) r.scrollLeft = 0;
  };
  toggle.addEventListener('click', () => setOpen(!isOpen()));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen()) { setOpen(false); toggle.focus(); }
  });
  // click anywhere outside the rail (pills + chips) closes it
  document.addEventListener('pointerdown', (e) => {
    if (isOpen() && !wrap.contains(e.target)) setOpen(false);
  });
  apply(false);
}

// ── accessible list fallback (REQUIRED — screen reader / keyboard / reduced-motion
//    / no-WebGL2). Built from the same campaigns.json the globe consumes. ─────────
// How many archive rows show before the "View more" reveal (the rest stay hidden until asked).
const LIST_VISIBLE = 5;

// Reading order (Memo): next UPCOMING → ONGOING → most-recent CLOSED. Only `status` + `year` exist
// in the index (no per-campaign date), so year is the time key: upcoming ascends (soonest next),
// closed descends (most recent first), ongoing sits between. Same-status+year falls back to the
// build's type/number order for a stable tiebreak.
const LIST_STATUS_ORDER = { upcoming: 0, ongoing: 1, closed: 2 };
function listSort(a, b) {
  const sa = LIST_STATUS_ORDER[a.status] ?? 9;
  const sb = LIST_STATUS_ORDER[b.status] ?? 9;
  if (sa !== sb) return sa - sb;
  const ya = Number(a.year) || 0;
  const yb = Number(b.year) || 0;
  if (ya !== yb) return a.status === 'closed' ? yb - ya : ya - yb; // closed: newest first; else soonest first
  if (a.type !== b.type) return String(a.type).localeCompare(String(b.type));
  return (a.number ?? 99) - (b.number ?? 99);
}

// Two-faced rows (Memo, 2026-12-11): the front is the row as it reads; the back is the SAME
// content in the inverse colourway, revealed by the heat hover / keyboard focus (CSS +
// initRowHeat). The back is aria-hidden, so the link's accessible name comes once.
function rowFaces(html) {
  return `<span class="row-card"><span class="row-face row-front">${html}</span>`
    + `<span class="row-face row-back" aria-hidden="true">${html}</span></span>`;
}

// ── heat hover for the list rows (Memo, 2026-12-11; see observatory.css "Heat row") ───────────
// Each row's heat climbs while the pointer rests on it and cools when it leaves. Heat runs
// linearly in time; what you SEE is eased: --glow (warmth around the cursor) follows a smoothstep
// from the start, and --reveal (the soft-edged inverse circle spreading from the cursor) only
// begins at 40% heat and follows a smootherstep, so the row deepens gradually rather than snapping
// black. Full turn ≈ 2.4 s of resting; cooling ≈ 1.3 s. Delegated on <main>, so rows re-rendered by
// the filters keep working. Off for touch and reduced motion (the CSS fade stays).
const HEAT_RISE_S = 2.4;
const HEAT_FALL_S = 1.3;
const HEAT_REVEAL_FROM = 0.4;
function initRowHeat() {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const main = document.getElementById('observatory-list');
  if (!main) return;
  document.body.dataset.rowHover = 'heat';

  const rows = new Map();   // link → { heat, on }
  let raf = 0, last = 0;
  const smooth = (t) => t * t * (3 - 2 * t);
  const smoother = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const tick = (now) => {
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    let busy = false;
    for (const [link, st] of rows) {
      st.heat = Math.max(0, Math.min(1, st.heat + (st.on ? dt / HEAT_RISE_S : -dt / HEAT_FALL_S)));
      const glow = smooth(Math.min(1, st.heat / 0.7));
      const rev = smoother(Math.max(0, (st.heat - HEAT_REVEAL_FROM) / (1 - HEAT_REVEAL_FROM)));
      const r = link.getBoundingClientRect();
      const full = Math.hypot(r.width, r.height) + 140;   // + the feather, so the edge clears the row
      link.style.setProperty('--glow', glow.toFixed(3));
      link.style.setProperty('--reveal', (rev * full).toFixed(1) + 'px');
      if (!st.on && st.heat === 0) rows.delete(link);
      else if (st.on ? st.heat < 1 : st.heat > 0) busy = true;   // still warming or still cooling
    }
    raf = busy ? requestAnimationFrame(tick) : 0;
    if (!raf) last = 0;
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
  const linkOf = (e) => e.target.closest?.('a.observatory-list-link');

  main.addEventListener('pointermove', (e) => {
    const link = linkOf(e);
    if (!link) return;
    const face = link.querySelector('.row-front');
    const r = (face || link).getBoundingClientRect();
    link.style.setProperty('--hx', (e.clientX - r.left).toFixed(0) + 'px');
    link.style.setProperty('--hy', (e.clientY - r.top).toFixed(0) + 'px');
    const st = rows.get(link) || { heat: 0, on: false };
    if (link.dataset.heroBlur && !link.style.getPropertyValue('--hero-blur')) {
      link.style.setProperty('--hero-blur', `url('${link.dataset.heroBlur}')`);
    }
    st.on = true; rows.set(link, st); kick();
  });
  main.addEventListener('pointerout', (e) => {
    const link = linkOf(e);
    if (!link || link.contains(e.relatedTarget)) return;
    const st = rows.get(link);
    if (st) { st.on = false; kick(); }
  });
}

function listRow(c) {
  const li = document.createElement('li');
  li.className = 'observatory-list-item';

  const inner = c.url ? document.createElement('a') : document.createElement('div');
  inner.className = 'observatory-list-link';
  if (c.url) inner.href = c.url;
  if (c.hex) inner.style.setProperty('--accent', c.hex);
  // Heat hover image: the build's pre-blurred hero (thumbs.mjs). Only the path rides on the row;
  // initRowHeat sets it as --hero-blur on the first hover, so nothing loads before that.
  if (c.hero) inner.dataset.heroBlur = withBase(c.hero.replace(/[^/]+$/, 'thumb/hero-blur.webp'));

  const typeLabel = c.type === 'horizon' ? 'Horizon' : 'Stardust';
  const num = typeof c.number === 'number' ? ` ${String(c.number).padStart(3, '0')}` : '';
  const eyebrow = [`${typeLabel}${num}`, c.cause, c.status].filter(Boolean).join(' · ');
  const meta = [c.year, c.location].filter(Boolean).join(' · ');
  // The muse glyph (tinted to the muse hex via a CSS mask) replaces the plain colour dot;
  // campaigns without a muse keep the neutral dot. withBase() keeps the path subpath-safe.
  const marker = c.muse
    ? `<span class="observatory-list-glyph" style="--glyph:url('${esc(withBase('/assets/images/muse/' + c.muse + '-white.png'))}')" aria-hidden="true"></span>`
    : '<span class="observatory-list-chip" aria-hidden="true"></span>';

  inner.innerHTML = rowFaces(`
    ${marker}
    <span class="observatory-list-text">
      <span class="observatory-list-eyebrow">${esc(eyebrow)}</span>
      <span class="observatory-list-name">${esc(c.title || c.slug)}</span>
      ${meta ? `<span class="observatory-list-meta">${esc(meta)}</span>` : ''}
    </span>
    ${c.url ? '<span class="observatory-list-go" aria-hidden="true">→</span>' : '<span class="observatory-list-soon">soon</span>'}
  `);

  li.appendChild(inner);
  return li;
}

function renderList(campaigns) {
  const ul = document.querySelector('.observatory-list-items');
  if (!ul) return;
  ul.innerHTML = '';

  // globe-only density tiles aren't real archive entries — keep the list honest (A-4). Every real
  // campaign is listed, closed included (Memo, 2026-12-07): the list is the non-globe, accessible
  // path to the whole archive. listSort orders upcoming → ongoing → closed (newest first); the
  // "muses without a campaign yet" invite section sits beneath it.
  const rows = campaigns.filter((c) => !c.filler).slice().sort(listSort);

  rows.forEach((c, i) => {
    const li = listRow(c);
    if (i >= LIST_VISIBLE) li.hidden = true; // overflow rows revealed by "View more"
    ul.appendChild(li);
  });

  // "View more" — reveal the rows past LIST_VISIBLE, then remove itself. Absent when the set fits.
  const existing = document.getElementById('observatory-list-more');
  if (existing) existing.remove();
  if (rows.length > LIST_VISIBLE) {
    const btn = document.createElement('button');
    btn.id = 'observatory-list-more';
    btn.type = 'button';
    btn.className = 'observatory-list-more';
    btn.textContent = `View more (${rows.length - LIST_VISIBLE})`;
    btn.addEventListener('click', () => {
      for (const li of ul.querySelectorAll('.observatory-list-item[hidden]')) li.hidden = false;
      btn.remove();
    });
    ul.after(btn);
  }
}

// ── dormant-cause invitation (G-H) — the ACCESSIBLE peer of the globe's CTA discs ──────────────
//    The globe flip is pointer-only, so keyboard / screen-reader visitors get the same invitation
//    here, in the list. A distinct sub-section with its OWN heading — NOT fake archive rows (honours
//    A-4 / list honesty): each dormant cause is a real mailto: link, the same the disc opens.
function renderInvite() {
  const section = document.querySelector('.observatory-invite');
  if (!section) return;
  if (!dormantCTAs.length) { section.hidden = true; section.innerHTML = ''; return; }

  // Rows reuse the archive's OWN markup (.observatory-list-*) so they're visually identical to the
  // real list — the muse glyph "logo", the eyebrow/name/meta stack, the go arrow, and all the
  // list-inverse + glass-hover styling come for free. Mapping: eyebrow = the cause alone (the section
  // title already says "without a campaign yet", Memo 2026-12-12), name = muse name (matches the flip
  // headline), meta = the muse's myth hook, then the same bare "→" as the campaign rows (no "Start").
  // The link is the mailto: (not a record-page href); its aria-label says so, since the row text no
  // longer does.
  const rows = dormantCTAs.map((cta) => `
    <li class="observatory-list-item">
      <a class="observatory-list-link" href="${esc(cta.action)}" style="--accent:${esc(cta.hex)}"
         aria-label="${esc(`${cta.museName}, ${cta.cause}: start a campaign by email`)}">${rowFaces(`
        <span class="observatory-list-glyph" style="--glyph:url('${esc(cta.symbol)}')" aria-hidden="true"></span>
        <span class="observatory-list-text">
          <span class="observatory-list-eyebrow">${esc(cta.cause)}</span>
          <span class="observatory-list-name">${esc(cta.museName)}</span>
          <span class="observatory-list-meta">${esc(cta.hook)}</span>
        </span>
        <span class="observatory-list-go" aria-hidden="true">→</span>`)}
      </a>
    </li>`).join('');

  section.innerHTML = `
    <h2 id="observatory-invite-title" class="observatory-invite-title">Muses without a campaign yet</h2>
    <p class="observatory-invite-sub">${esc(INVITE_SUB)}</p>
    <span class="observatory-invite-rule" aria-hidden="true"></span>
    <ul class="observatory-list-items">${rows}</ul>`;
  section.hidden = false;
}

function esc(s) {
  return String(s).replace(/[&<>"]/g, (ch) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]
  ));
}

boot();
