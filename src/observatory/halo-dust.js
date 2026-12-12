// Dust halo (Memo, 2026-12-12): the globe's eclipse glow as a diffuse band of fine dust hugging the
// sphere's outline, turning when the globe is dragged. Same recipe as the sketch Memo tuned
// (A: brightness 2.0×, 30k specks, glow width 80, grain 1.0 at a 560px ring): a soft radial glow
// plus seeded specks, denser at the rim and thinning outward, clumped around the circle so it reads
// as dust clouds, not a clean ring. Achromatic on purpose (a tint would imply a muse colour).
//
// Drawn on a 2D canvas, and only when something changed (ring radius, turn angle, size), so an idle
// globe costs nothing. Specks are batched into a few alpha buckets (one fill per bucket), which keeps
// Safari's canvas fast. Sizes scale with the ring radius, so phone and desktop look alike.

const SKETCH_R = 560;          // the sketch's ring radius; every length below is relative to it
const WIDTH = 80;              // glow width (sketch px)
const BRIGHTNESS = 1.3;       // sketch 2.0 → 1.6 → 1.3: "less intense, smoother, less dusty" (Memo, 2026-12-12)
const GRAIN = 0.8;             // speck size (sketch px), times 0.5 to 1.5 per speck (was 1.0)
const SPECKS = 14000;          // at SKETCH_R; scaled by the ring's area (was 30000: less dusty)
const DUST = 0.22;             // speck opacity share (was 0.32): the soft glow carries more of the look
const MAX_SPECKS = 80000;
const BUCKETS = 20;            // alpha levels, one fill each (fine steps so faint dust tapers smoothly)

function mulberry32(s) {
  return () => {
    s |= 0; s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Specks in ring space: unit direction, offset past the rim (in widths), brightness, size jitter.
function makeSpecks(n) {
  const rand = mulberry32(7);
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2;
    const clump = 0.55 + 0.45 * Math.sin(a * 3 + 1.3) * Math.sin(a * 7 + 0.4) + 0.25 * Math.sin(a * 13 + 2.1);
    if (rand() > Math.max(0.15, clump)) continue;
    // Distance from the rim in glow widths: a short soft spill inward, a long tail outward. Both
    // sides fade on a gaussian, so the dust thins into the dark with no edge (Memo: "no sudden
    // sharp drop of opacity").
    const g = Math.abs(rand() + rand() + rand() - 1.5) / 1.5;          // 0..1, most near 0
    const inward = rand() < 0.35;
    const off = inward ? -Math.pow(g, 0.8) * 1.8 : Math.pow(g, 1.2) * 3.2;
    const fall = Math.exp(-Math.pow(off / (inward ? 0.75 : 1.25), 2));
    const bright = 0.3 + rand() * 0.7;
    out.push({ c: Math.cos(a), s: Math.sin(a), off, alpha: Math.min(1, bright * fall * DUST * BRIGHTNESS), size: 0.5 + rand() });
  }
  return out;
}

export function createDustHalo(canvas) {
  const ctx = canvas.getContext('2d');
  let specks = [];
  let made = 0;
  let w = 0, h = 0, dpr = 1;
  let radius = 0, angle = 0;
  let drawn = { radius: -1, angle: NaN, w: 0, h: 0 };

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  }

  function draw() {
    if (!radius) return;
    const k = radius / SKETCH_R;                     // sketch px → css px at this ring size
    const want = Math.min(MAX_SPECKS, Math.round(SPECKS * k * k));
    if (Math.abs(want - made) > made * 0.15) { specks = makeSpecks(want); made = want; }
    const cx = w / 2, cy = h / 2, wd = WIDTH * k;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    // the diffuse glow under the dust (the sketch's radial gradient)
    // a gaussian-shaped profile (many stops) rising from inside the rim and easing out far beyond
    // it, so the glow melts into the background instead of ending on a line
    const r0 = Math.max(0, radius - wd * 2), r1 = radius + wd * 4;
    const glow = ctx.createRadialGradient(cx, cy, r0, cx, cy, r1);
    const peak = radius;
    for (let i = 0; i <= 24; i++) {
      const rr = r0 + (r1 - r0) * (i / 24);
      const t = (rr - peak) / wd;
      const a = 0.07 * BRIGHTNESS * Math.exp(-Math.pow(t / (t < 0 ? 0.9 : 2.0), 2));   // wider, smoother falloff
      glow.addColorStop(i / 24, `rgba(236,238,244,${a.toFixed(4)})`);
    }
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    // the dust, rotated by the turn angle, batched by alpha
    const ca = Math.cos(angle), sa = Math.sin(angle), base = radius, grain = GRAIN * k;
    const paths = Array.from({ length: BUCKETS }, () => new Path2D());
    for (const p of specks) {
      if (p.alpha < 0.025) continue;
      const d = base + p.off * wd;
      const x = cx + (p.c * ca - p.s * sa) * d;
      const y = cy + (p.s * ca + p.c * sa) * d;
      if (x < -2 || y < -2 || x > w + 2 || y > h + 2) continue;
      const s = grain * p.size;
      paths[Math.min(BUCKETS - 1, Math.floor(p.alpha * BUCKETS))].rect(x, y, s, s);
    }
    ctx.fillStyle = '#fff';
    for (let b = 0; b < BUCKETS; b++) { ctx.globalAlpha = (b + 0.5) / BUCKETS; ctx.fill(paths[b]); }
    ctx.globalAlpha = 1;
    drawn = { radius, angle, w, h };
  }

  resize();
  window.addEventListener('resize', () => { resize(); drawn.w = -1; });

  return {
    // Called every globe frame; redraws only when the ring or the turn moved enough to see.
    update(nextRadius, nextAngle) {
      radius = nextRadius || radius; angle = nextAngle;
      if (Math.abs(radius - drawn.radius) > 0.5 || Math.abs(angle - drawn.angle) > 0.0004
          || w !== drawn.w || h !== drawn.h) draw();
    },
  };
}
