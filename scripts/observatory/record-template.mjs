// Muse Observatory — record-page HTML template (Phase 1, minimal/correct).
// Visual design is Phase 2; this renders a clean, self-contained static page.
//
// CSS is INLINED (tokens.css + record.css) so each record is fully standalone —
// no dependency on Vite's bundle graph or any /src path that won't exist in dist.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');

// Inline tokens + record CSS. Read fresh each call (cheap; keeps dev preview in
// sync when either stylesheet is edited).
function inlineCss() {
  const tokens = fs.readFileSync(path.join(ROOT, 'src/styles/tokens.css'), 'utf8');
  const record = fs.readFileSync(path.join(ROOT, 'src/observatory/record.css'), 'utf8');
  return `${tokens}\n${record}`;
}

export const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const blank = (v) => v == null || v === '';
const present = (...parts) => parts.filter((p) => !blank(p));

// Public origin for absolute URLs (canonical, share previews, sitemap) — the custom domain in
// public/CNAME. Kept here so the template and the sitemap agree.
export const SITE_URL = 'https://archive.cocoex.xyz/';

// A bare ISO date (YYYY-MM-DD, as build.mjs normalises YAML dates) → "22 August 2026", to match
// the hand-written dates elsewhere ("10–11 July 2026"). Anything else passes through untouched.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December'];
export function formatDate(v) {
  const m = String(v ?? '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return v;
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
}

// location is a list of places (D-5); older/bare values may be a single string.
const placeList = (v) => (Array.isArray(v) ? v : [v]).filter((p) => !blank(p));

// ── Muse-glass text colour (2026-12-05) ─────────────────────────────────────────────────────
// The facts block is filled with the Muse colour, so its text must flip to whichever ink reads:
// white on the deep Muses (Ares, Lunes, Dosei, Shukra), near-black on the light ones (Solis,
// Thunor, Rabu). The gradient then moves AWAY from the text colour at the edges (darker under
// white text, lighter under dark text) so contrast only improves towards the edges. Under white
// text the base is also deepened by 20% (`dim`): audited 2026-12-05, this keeps body text AND the
// Space Mono labels at ≥4.5:1 (WCAG AA) on all seven Muses, at the centre, the top sheen and the
// edges (worst case Lunes 4.6). Dark-text Muses keep their exact colour (dim 0%).
function luminance(hex) {
  const h = String(hex).replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(h)) return null;
  const ch = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
export function museInk(hex) {
  const L = luminance(hex);
  if (L == null) return { ink: '#ffffff', edge: '#000000', dim: '20%' };   // no muse → black glass, white text
  const onWhite = contrast(L, 1);
  const onDark = contrast(L, luminance('#141414'));
  return onWhite >= 4 || onWhite >= onDark
    ? { ink: '#ffffff', edge: '#000000', dim: '20%' }   // deepen base + darken edges under white text
    : { ink: '#141414', edge: '#ffffff', dim: '0%' };   // exact colour, lighten edges under dark text
}

// One <dt>/<dd> row, or '' when the value is blank. An ARRAY value renders one entry per line
// (a plain <ul>), so long credit lists never wrap mid-run with a "·" stranded at a line start.
function fact(label, value) {
  const items = (Array.isArray(value) ? value : [value]).filter((v) => !blank(v));
  if (!items.length) return '';
  const dd = items.length > 1
    ? `<ul class="fact-lines">${items.map((v) => `<li>${esc(v)}</li>`).join('')}</ul>`
    : esc(items[0]);
  return `<div class="fact"><dt>${esc(label)}</dt><dd>${dd}</dd></div>`;
}
// Credit fields are authored as one string joined by " · " (artist, partner): split into lines.
const lines = (v) => (blank(v) ? [] : String(v).split(/\s+·\s+/));

// Render the type-specific factual block from frontmatter (present fields only).
function renderFacts(meta) {
  const rows = [];
  if (meta.type === 'stardust') {
    rows.push(fact(lines(meta.artist).length > 1 ? 'Artists' : 'Artist', lines(meta.artist)));
    rows.push(fact(lines(meta.partner).length > 1 ? 'Partners' : 'Partner', lines(meta.partner)));
    rows.push(fact('NGO', meta.ngo));
    rows.push(fact('Fund split', meta.fundSplit));
    rows.push(fact('Funds raised', meta.fundsRaised));
    if (meta.transferred && !blank(meta.transferred.amount)) {
      const t = meta.transferred;
      rows.push(fact('Transferred', present(t.amount, t.to && `→ ${t.to}`, t.date && `(${formatDate(t.date)})`).join(' ')));
    }
    if (meta.event && present(meta.event.name, meta.event.date, meta.event.location).length) {
      const e = meta.event;
      rows.push(fact('Event', present(e.name, formatDate(e.date), e.location)));
    }
  } else if (meta.type === 'horizon') {
    rows.push(fact('Host', meta.host));
    rows.push(fact(lines(meta.partner).length > 1 ? 'Partners' : 'Partner', lines(meta.partner)));
    if (meta.festival && present(meta.festival.name, meta.festival.date, meta.festival.location).length) {
      const f = meta.festival;
      rows.push(fact('Festival', present(f.name, formatDate(f.date), f.location)));
    }
    rows.push(fact('Embedded artist', meta.embeddedArtist));
    if (meta.participants && !blank(meta.participants.total)) {
      const p = meta.participants;
      const bits = present(
        p.total && `${p.total} total`,
        p.community && `${p.community} community`,
        p.embeddedArtists && `${p.embeddedArtists} embedded`,
        p.nationalities && `${p.nationalities} nationalities`,
      );
      rows.push(fact('Participants', bits));
    }
    rows.push(fact('Question', meta.question));
  }
  const html = rows.filter(Boolean).join('\n');
  return html ? `<aside class="record-facts"><dl>${html}</dl></aside>` : '';
}

// The campaign process as a full-bleed, slowly LOOPING band (2026-12-05; was a stacked list):
// each step is the hand-drawn process icon from cocoex.xyz + a Space Mono number + the step name +
// its one line (same lines as the cocoex.xyz Comet Collab steps). Stardust: Choose → Create →
// Raise → Impact. Horizon inserts the Future Lab. The track renders TWICE for a seamless loop; the
// second copy is aria-hidden, so screen readers get one clean ordered list. Reduced motion → a
// static, wrapped row (CSS).
const PROCESS_STEPS = {
  choose: { title: 'Choose', line: 'Align with one of the seven Muses.' },
  'future-lab': { title: 'Future Lab', line: 'The community imagines the change together.' },
  create: { title: 'Create', line: 'Make the work. Any form, any medium.' },
  raise: { title: 'Raise', line: 'Launch the campaign: events, sales, participation.' },
  impact: { title: 'Impact', line: 'Funds reach the cause. Everything is transparent.' },
};
function renderSteps(type, base = '/') {
  const keys = type === 'horizon'
    ? ['choose', 'future-lab', 'create', 'raise', 'impact']
    : ['choose', 'create', 'raise', 'impact'];
  const items = keys.map((key, i) => {
    const s = PROCESS_STEPS[key];
    const num = String(i + 1).padStart(2, '0');
    return `<li class="process-step"><img class="process-icon" src="${base}assets/images/process/${key}.png" alt="" width="120" height="120"><span class="process-text"><span class="process-num">${num}</span><span class="process-title">${esc(s.title)}</span><span class="process-line">${esc(s.line)}</span></span></li>`;
  }).join('\n');
  const typeName = type === 'horizon' ? 'Horizon' : 'Stardust';
  return `<section class="record-process" aria-label="How a ${typeName} campaign works">
<p class="process-label">How a ${typeName} works</p>
<div class="process-marquee">
<ol class="process-track">
${items}
</ol>
<ol class="process-track" aria-hidden="true">
${items}
</ol>
</div>
</section>`;
}

/**
 * @param {{ meta: object, slug?: string, joined: {cause,hex}|null, bodyHtml: string, draft: boolean,
 *          base?: string, hero?: string|null, images?: string[], lede?: string|null }} args
 *        base = Vite's base path ('/' or '/museobservatory/'); always trailing-slashed.
 *        hero/images = root-absolute /assets/images/<slug>/<file> paths (re-rooted onto base here).
 *        lede = short plain-text story for the left column (the index `summary`).
 * @returns {string} full <!doctype html> document
 */
export function renderRecordPage({ meta, slug = meta.slug, joined, bodyHtml, draft, base = '/', hero = null, images = [], lede = null }) {
  const accent = joined?.hex || 'var(--color-black)';
  const typeLabel = meta.type === 'horizon' ? 'Horizon' : 'Stardust';
  const numLabel = blank(meta.number) ? '' : ` ${String(meta.number).padStart(3, '0')}`;
  const cause = joined?.cause || null;
  // Eyebrow band, toggle-style: STARDUST 001 · BIO-DIVERSITY · 2025 (type label · cause · year).
  const eyebrow = present(`${typeLabel}${numLabel}`, cause, meta.year).join(' · ');
  const places = placeList(meta.location);
  const meta2 = places.join(' · ');   // location sits under the title
  const desc = present(cause, `${typeLabel}${numLabel}`, ...places).join(' · ');
  const title = meta.title || meta.slug;
  // Share previews (Open Graph / X): the story line when there is one, else the factual line;
  // the hero's web variant as the image (originals are stripped from dist).
  const shareDesc = lede || desc;
  const pageUrl = `${SITE_URL}${slug}/`;

  // root-absolute (/assets/…) → base-rooted (subpath-safe on GitHub Pages), same as the favicon.
  const asset = (p) => `${base}${String(p).replace(/^\//, '')}`;
  // A photo's web-sized WebP variant: /assets/images/<slug>/<name>.jpg → …/<slug>/web/<name>.webp
  // (generated by variants.mjs). Record pages reference these instead of the multi-MB originals;
  // originals stay on disk for archival but are stripped from the shipped dist. Non-photo assets
  // (muse glyphs, logos) never pass through here.
  const variant = (p, ext) => {
    const rel = String(p).replace(/^\//, '');
    const dir = rel.slice(0, rel.lastIndexOf('/'));
    const name = rel.slice(rel.lastIndexOf('/') + 1).replace(/\.[^.]+$/, '');
    return `/${dir}/web/${name}.${ext}`;
  };
  const web = (p) => variant(p, 'webp');
  const avif = (p) => variant(p, 'avif');
  // A <picture> that prefers AVIF (smaller), falls back to WebP; the <img> carries alt/loading.
  const picture = (p, attrs) =>
    `<picture><source srcset="${esc(asset(avif(p)))}" type="image/avif"><img src="${esc(asset(web(p)))}" ${attrs}></picture>`;
  // muse crest atop the header — the white muse silhouette tinted to the muse hue via a CSS mask
  // (same device as the list glyph). Decorative (the cause is named in the eyebrow); omitted when
  // a campaign has no muse assigned.
  const museSlug = blank(meta.muse) ? null : String(meta.muse).toLowerCase();
  const museGlyph = museSlug
    ? `<span class="record-muse" style="--glyph:url('${esc(asset('/assets/images/muse/' + museSlug + '-white.png'))}')" aria-hidden="true"></span>`
    : '';
  // heroFocus = the cover-crop focal point (CSS object-position), so a campaign can keep heads/
  // subjects in frame. Defaults high ('center 30%') since faces usually sit in the upper third.
  const heroFocus = blank(meta.heroFocus) ? 'center 30%' : String(meta.heroFocus);
  const heroFig = hero
    ? `<figure class="record-hero" style="--hero-focus:${esc(heroFocus)}">${picture(hero, `alt="${esc(title)}" loading="lazy"`)}</figure>`
    : '';
  const galleryImgs = (Array.isArray(images) ? images : []).filter(Boolean);
  const multi = galleryImgs.length > 1;
  // Swipeable, auto-LOOPING slideshow: scroll-snap track (native swipe) + minimal ‹ › arrows + dots,
  // plus a continuous auto-advance that loops seamlessly — all wired by the inlined script below.
  // Each photo shows WHOLE (contain; page-coloured letterbox) so artworks aren't cropped.
  const gallery = galleryImgs.length
    ? `<section class="record-gallery" aria-label="Campaign images">
<div class="gallery-viewport">
<ul class="gallery-track" id="gallery-track">
${galleryImgs.map((src, i) => `<li class="gallery-slide">${picture(src, `alt="${esc(title)}, image ${i + 1}" loading="lazy"`)}</li>`).join('\n')}
</ul>
${multi ? `<button type="button" class="gallery-arrow gallery-prev" aria-label="Previous image"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 6 9 12 15 18"/></svg></button>
<button type="button" class="gallery-arrow gallery-next" aria-label="Next image"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 6 15 12 9 18"/></svg></button>` : ''}
</div>
${multi ? '<div class="gallery-dots" role="tablist" aria-label="Choose image"></div>' : ''}
</section>`
    : '';

  // cocoex footer — mirrors the main site (dark band: mission · socials · wordmark · legal).
  const footer = `<footer class="record-footer">
<p class="footer-mission">Art moves people.<br>People move the world.</p>
<div class="footer-social" aria-label="Social media links">
<a href="https://t.me/coco_ex" target="_blank" rel="noopener noreferrer" aria-label="Telegram"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg></a>
<a href="https://instagram.com/cocoex_" target="_blank" rel="noopener noreferrer" aria-label="Instagram"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 0C8.74 0 8.333.015 7.053.072 5.775.132 4.905.333 4.14.63c-.789.306-1.459.717-2.126 1.384S.935 3.35.63 4.14C.333 4.905.131 5.775.072 7.053.012 8.333 0 8.74 0 12s.015 3.667.072 4.947c.06 1.277.261 2.148.558 2.913.306.788.717 1.459 1.384 2.126.667.666 1.336 1.079 2.126 1.384.766.296 1.636.499 2.913.558C8.333 23.988 8.74 24 12 24s3.667-.015 4.947-.072c1.277-.06 2.148-.262 2.913-.558.788-.306 1.459-.718 2.126-1.384.666-.667 1.079-1.335 1.384-2.126.296-.765.499-1.636.558-2.913.06-1.28.072-1.687.072-4.947s-.015-3.667-.072-4.947c-.06-1.277-.262-2.149-.558-2.913-.306-.789-.718-1.459-1.384-2.126C21.319 1.347 20.651.935 19.86.63c-.765-.297-1.636-.499-2.913-.558C15.667.012 15.26 0 12 0zm0 2.16c3.203 0 3.585.016 4.85.071 1.17.055 1.805.249 2.227.415.562.217.96.477 1.382.896.419.42.679.819.896 1.381.164.422.36 1.057.413 2.227.057 1.266.07 1.646.07 4.85s-.015 3.585-.074 4.85c-.061 1.17-.256 1.805-.421 2.227-.224.562-.479.96-.899 1.382-.419.419-.824.679-1.38.896-.42.164-1.065.36-2.235.413-1.274.057-1.649.07-4.859.07-3.211 0-3.586-.015-4.859-.074-1.171-.061-1.816-.256-2.236-.421-.569-.224-.96-.479-1.379-.899-.421-.419-.69-.824-.9-1.38-.165-.42-.359-1.065-.42-2.235-.045-1.26-.061-1.649-.061-4.844 0-3.196.016-3.586.061-4.861.061-1.17.255-1.814.42-2.234.21-.57.479-.96.9-1.381.419-.419.81-.689 1.379-.898.42-.166 1.051-.361 2.221-.421 1.275-.045 1.65-.06 4.859-.06l.045.03zm0 3.678c-3.405 0-6.162 2.76-6.162 6.162 0 3.405 2.76 6.162 6.162 6.162 3.405 0 6.162-2.76 6.162-6.162 0-3.405-2.76-6.162-6.162-6.162zM12 16c-2.21 0-4-1.79-4-4s1.79-4 4-4 4 1.79 4 4-1.79 4-4 4zm7.846-10.405c0 .795-.646 1.44-1.44 1.44-.795 0-1.44-.646-1.44-1.44 0-.794.646-1.439 1.44-1.439.793-.001 1.44.645 1.44 1.439z"/></svg></a>
<a href="https://www.linkedin.com/company/cocoex/" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg></a>
</div>
<img src="${base}assets/images/cocoex-text.png" alt="cocoex" class="footer-wordmark" loading="lazy">
<p class="footer-legal">cocoex e.V. · Berlin<br>Non-profit registered association<br>VR 42627 B · Amtsgericht Charlottenburg</p>
</footer>`;

  // Inlined slideshow controller (only with >1 photo). Keeps each record page standalone (same
  // reason the CSS is inlined). Native scroll-snap does the swipe; this auto-advances + loops
  // CONTINUOUSLY (seamless via a trailing clone of slide 0), builds the dots, syncs on manual
  // swipe, pauses during an active drag, and honours reduced-motion (no auto-play).
  const galleryScript = multi
    ? `<script>
(function () {
  var track = document.getElementById('gallery-track');
  if (!track) return;
  var slides = Array.prototype.slice.call(track.children);
  var N = slides.length;
  if (N < 2) return;
  var dotsWrap = document.querySelector('.gallery-dots');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DELAY = 3500;
  var idx = 0, timer = null;
  // Seamless loop: a clone of slide 0 trails the last real slide, so advancing past the end
  // glides into an identical frame, then we snap back to the real first invisibly.
  var clone = slides[0].cloneNode(true);
  clone.setAttribute('aria-hidden', 'true');
  track.appendChild(clone);
  var dots = slides.map(function (s, i) {
    var d = document.createElement('button');
    d.type = 'button'; d.className = 'gallery-dot';
    d.setAttribute('aria-label', 'Go to image ' + (i + 1));
    d.addEventListener('click', function () { stop(); go(i); start(); });
    dotsWrap.appendChild(d); return d;
  });
  function nearest() {
    var n = 0, best = Infinity, ch = track.children;
    for (var i = 0; i < ch.length; i++) {
      var d = Math.abs(ch[i].offsetLeft - track.scrollLeft);
      if (d < best) { best = d; n = i; }
    }
    return n;
  }
  function setDots(a) {
    for (var i = 0; i < dots.length; i++) dots[i].setAttribute('aria-selected', String(i === a));
  }
  function go(i) {
    idx = i;
    track.scrollTo({ left: track.children[i].offsetLeft, behavior: reduce ? 'auto' : 'smooth' });
    setDots(i % N);
  }
  function next() { go(idx >= N ? 1 : idx + 1); }
  function prev() { go(idx <= 0 ? N - 1 : idx - 1); }
  function advance() { if (!document.hidden) next(); }
  function start() { if (!reduce && !timer) timer = setInterval(advance, DELAY); }
  function stop() { clearInterval(timer); timer = null; }
  var settle;
  track.addEventListener('scroll', function () {
    clearTimeout(settle);
    settle = setTimeout(function () {
      var n = nearest();
      if (n === N) { track.scrollTo({ left: 0, behavior: 'auto' }); idx = 0; setDots(0); }
      else { idx = n; setDots(n % N); }
    }, 120);
  }, { passive: true });
  track.addEventListener('pointerdown', stop, { passive: true });
  window.addEventListener('pointerup', function () { setTimeout(start, 800); }, { passive: true });
  var prevBtn = document.querySelector('.gallery-prev');
  var nextBtn = document.querySelector('.gallery-next');
  if (prevBtn) prevBtn.addEventListener('click', function () { stop(); prev(); start(); });
  if (nextBtn) nextBtn.addEventListener('click', function () { stop(); next(); start(); });
  setDots(0);
  start();
})();
</script>`
    : '';

  // Hero parallax: the image sits taller than its clipped frame and drifts SLOWER than the page as
  // the band crosses the viewport, "buffering" the scroll and revealing more of the photo (heads
  // included). rAF-throttled, passive; skipped entirely under prefers-reduced-motion (CSS then
  // pins the image static at its focal point).
  const heroScript = hero
    ? `<script>
(function () {
  var frame = document.querySelector('.record-hero');
  if (!frame) return;
  var img = frame.querySelector('img');
  if (!img) return;

  // ── placement mode: open the page with #place to DRAG the banner crop and read off the value to
  //    paste into the campaign's frontmatter (heroFocus). Dev/authoring aid; inert without the hash.
  if (location.hash === '#place') {
    img.style.transform = 'none'; img.style.top = '0'; img.style.height = '100%';
    img.style.cursor = 'grab'; img.setAttribute('draggable', 'false');
    var pct = 50, cur = getComputedStyle(frame).getPropertyValue('--hero-focus'), m = cur.match(/(\\d+(?:\\.\\d+)?)%/);
    if (m) pct = parseFloat(m[1]); else if (/bottom/.test(cur)) pct = 100; else if (/top/.test(cur)) pct = 0;
    var tag = document.createElement('div');
    tag.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:9999;background:#111;color:#fff;font:13px/1.4 ui-monospace,monospace;padding:9px 13px;border-radius:8px;box-shadow:0 6px 22px rgba(0,0,0,.45)';
    document.body.appendChild(tag);
    function apply() { img.style.objectPosition = 'center ' + Math.round(pct) + '%'; tag.textContent = 'heroFocus: center ' + Math.round(pct) + '%   — drag the image, then paste this into the .md'; }
    apply();
    var drag = false, y0 = 0, p0 = 0;
    img.addEventListener('pointerdown', function (e) { drag = true; y0 = e.clientY; p0 = pct; img.style.cursor = 'grabbing'; img.setPointerCapture(e.pointerId); e.preventDefault(); });
    img.addEventListener('pointermove', function (e) { if (!drag) return; pct = Math.max(0, Math.min(100, p0 + (y0 - e.clientY) / frame.offsetHeight * 100)); apply(); });
    img.addEventListener('pointerup', function () { drag = false; img.style.cursor = 'grab'; });
    return;   // no parallax while placing
  }

  // ── parallax (default): the image drifts SLOWER than the page as the band crosses the viewport,
  //    "buffering" the scroll and revealing more of the photo. Skipped under reduced-motion.
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var amp = 0, ticking = false;
  function measure() { amp = frame.offsetHeight * 0.06; }   /* drift ≤ the 8% overflow per side */
  function update() {
    ticking = false;
    var r = frame.getBoundingClientRect();
    var span = window.innerHeight + r.height;
    var p = (window.innerHeight - r.top) / span;            /* 0 entering → 1 leaving */
    p = p < 0 ? 0 : p > 1 ? 1 : p;
    img.style.transform = 'translate3d(0,' + (amp * (0.5 - p) * 2).toFixed(1) + 'px,0)';
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  measure(); update();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { measure(); update(); }, { passive: true });
})();
</script>`
    : '';

  const draftBanner = draft
    ? `<p class="record-draft-banner">Draft — contains unverified <code>[confirm]</code> notes; not published.</p>`
    : '';

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(meta.title || meta.slug)} · cocoex Archive</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="${draft ? 'noindex' : 'index, follow'}">
<link rel="canonical" href="${esc(pageUrl)}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="cocoex">
<meta property="og:url" content="${esc(pageUrl)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(shareDesc)}">
${hero ? `<meta property="og:image" content="${esc(SITE_URL + web(hero).replace(/^\//, ''))}">` : ''}
<meta name="twitter:card" content="${hero ? 'summary_large_image' : 'summary'}">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(shareDesc)}">
${hero ? `<meta name="twitter:image" content="${esc(SITE_URL + web(hero).replace(/^\//, ''))}">` : ''}
<link rel="icon" href="${base}favicon.ico" sizes="32x32">
<link rel="icon" href="${base}favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${base}apple-touch-icon.png">
<link rel="preconnect" href="https://use.typekit.net">
<link rel="stylesheet" href="https://use.typekit.net/afs8ors.css">
<style>@font-face{font-family:'Space Mono';src:url('${base}assets/fonts/SpaceMono-Regular.woff') format('woff');font-weight:400;font-style:normal;font-display:swap}
${inlineCss()}</style>
</head>
<body class="observatory-record" style="--accent:${accent};--on-accent:${museInk(joined?.hex).ink};--accent-edge:${museInk(joined?.hex).edge};--accent-dim:${museInk(joined?.hex).dim}">
${draftBanner}
<a class="record-back beam-glow" href="${base}#archive">← Archive</a>
<article class="record">
<header class="record-header">
${museGlyph}
<p class="record-eyebrow">${esc(eyebrow)}</p>
<h1 class="record-title">${esc(title)}</h1>
${meta2 ? `<p class="record-meta">${esc(meta2)}</p>` : ''}
</header>
${lede ? `<p class="record-story">${esc(lede)}</p>` : ''}
<div class="record-data-grid">
${renderFacts(meta)}
</div>
${renderSteps(meta.type, base)}
${heroFig}
<div class="record-body">
${bodyHtml}
</div>
${gallery}
</article>
${footer}
${galleryScript}
${heroScript}
</body>
</html>
`;
}
