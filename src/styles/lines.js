// Style C: line-motif scatter. Hand-drawn-feeling sparkles, stars, orbits, arcs and dots.
// "Hand-drawn" = smooth value-noise wobble along each stroke + Catmull-Rom curves + occasional
// second sketch pass. A focal orbit cluster anchors the composition; scatter density decays
// with distance and avoids the headline safe zone.
import { el, f, linearGradient, smoothPath } from '../svg.js';

const TAU = Math.PI * 2;

/** 1D smooth value noise sampler, seeded. */
function noise1(rng, knots = 8) {
  const v = Array.from({ length: knots + 1 }, () => rng.range(-1, 1));
  return (t) => {
    const x = Math.min(0.9999, Math.max(0, t)) * knots;
    const i = Math.floor(x), fr = x - i;
    const s = fr * fr * (3 - 2 * fr);
    return v[i] + (v[i + 1] - v[i]) * s;
  };
}

/** Wobble points along their local normal. amp in px. */
function wobble(rng, pts, amp, knots = 7) {
  const nx = noise1(rng, knots), ny = noise1(rng, knots);
  const n = pts.length;
  return pts.map((p, i) => {
    const t = i / Math.max(1, n - 1);
    return [p[0] + nx(t) * amp, p[1] + ny(t) * amp];
  });
}

function ellipsePts(cx, cy, rx, ry, rot, a0, sweep, steps) {
  const pts = [];
  const c = Math.cos(rot), s = Math.sin(rot);
  for (let i = 0; i <= steps; i++) {
    const a = steps ? a0 + (sweep * i) / steps : a0;
    const x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    pts.push([cx + x * c - y * s, cy + x * s + y * c]);
  }
  return pts;
}

/** Four-point concave sparkle as a single closed path. */
function sparklePath(rng, cx, cy, r) {
  const a0 = rng.range(-0.12, 0.12);
  const stretch = rng.range(0.6, 0.9); // horizontal arms shorter
  const k = rng.range(0.07, 0.16);
  const tips = [];
  for (let i = 0; i < 4; i++) {
    const a = a0 - Math.PI / 2 + (i * Math.PI) / 2;
    const rr = r * (i % 2 ? stretch : 1) * rng.range(0.94, 1.06);
    tips.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  let d = `M${f(tips[0][0])} ${f(tips[0][1])}`;
  for (let i = 0; i < 4; i++) {
    const a = a0 - Math.PI / 2 + (i * Math.PI) / 2 + Math.PI / 4;
    const cr = r * k * rng.range(0.8, 1.2);
    const ctl = [cx + Math.cos(a) * cr, cy + Math.sin(a) * cr];
    const t = tips[(i + 1) % 4];
    d += `Q${f(ctl[0])} ${f(ctl[1])} ${f(t[0])} ${f(t[1])}`;
  }
  return d + 'Z';
}

/** Five-point outline star, drawn as one wobbly stroke with a slight overshoot. */
function starPts(rng, cx, cy, r) {
  const a0 = -Math.PI / 2 + rng.range(-0.2, 0.2);
  const inner = rng.range(0.38, 0.5);
  const pts = [];
  for (let i = 0; i <= 10; i++) {
    const a = a0 + (i * Math.PI) / 5;
    const rr = (i % 2 ? r * inner : r) * rng.range(0.92, 1.06);
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  // overshoot past the start
  const p = pts[1];
  pts.push([pts[0][0] + (p[0] - pts[0][0]) * 0.25, pts[0][1] + (p[1] - pts[0][1]) * 0.25]);
  return pts;
}

export function lines(ctx) {
  const { rng, W, H, mat, id, focus, dark, focusMode } = ctx;
  const s = H / 900;
  const sw = rng.range(1.3, 1.9) * s * (dark ? 1 : 1.2);

  let defs = '';
  // One canvas-wide metallic band gradient: strokes pick up a sheen as they cross it.
  const ga = rng.range(0, TAU);
  const gx = Math.cos(ga) * W * 0.5, gy = Math.sin(ga) * H * 0.5;
  // Lines are thin, so keep the ramp on the legible side of the ladder for each theme.
  const T = mat.tones;
  const lightSet = dark ? [T.glint, T.hi] : [T.mid, T.lo];
  const darkSet = dark ? [T.mid, T.hi] : [T.deep, T.lo];
  const nStops = rng.int(5, 8);
  const inkStops = [];
  for (let i = 0; i < nStops; i++) {
    const o = i === 0 ? 0 : i === nStops - 1 ? 1 : (i + rng.range(-0.3, 0.3)) / (nStops - 1);
    inkStops.push({ o, c: rng.pick(i % 2 ? darkSet : lightSet) });
  }
  defs += linearGradient(`${id}-ink`, W / 2 - gx, H / 2 - gy, W / 2 + gx, H / 2 + gy, inkStops);
  const ink = `url(#${id}-ink)`;

  /** items: {kind, d, x, y, r, fill?, sketch?} — order later sorted by distance for draw-in. */
  const items = [];
  const strokeA = (extra = {}) => ({ fill: 'none', stroke: ink, 'stroke-width': sw, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...extra });

  // ---- focal cluster ---------------------------------------------------------
  const R = H * rng.range(0.2, 0.28);
  const tilt = rng.range(-0.6, 0.6);
  const orbits = rng.int(2, 4);
  for (let k = 0; k < orbits; k++) {
    const rx = R * (1 + k * rng.range(0.3, 0.48));
    const ry = rx * rng.range(0.26, 0.55);
    const rotA = tilt + rng.range(-0.25, 0.25);
    const a0 = rng.range(0, TAU);
    const sweep = rng.range(1.55, 1.92) * Math.PI;
    const pts = wobble(rng, ellipsePts(focus.x, focus.y, rx, ry, rotA, a0, sweep, 72), rx * 0.012, 9);
    items.push({ x: focus.x, y: focus.y, r: rx, d: smoothPath(pts), a: strokeA() });
    if (rng.chance(0.4)) {
      const pts2 = wobble(rng, ellipsePts(focus.x, focus.y, rx * 1.008, ry * 1.02, rotA + 0.01, a0 + 0.15, sweep * rng.range(0.4, 0.8), 48), rx * 0.014, 7);
      items.push({ x: focus.x, y: focus.y, r: rx, d: smoothPath(pts2), a: strokeA({ 'stroke-width': sw * 0.6, opacity: 0.45 }) });
    }
    if (rng.chance(0.7)) {
      // planet on the orbit
      const pa = a0 + sweep * rng.range(0.15, 0.85);
      const [p] = ellipsePts(focus.x, focus.y, rx, ry, rotA, pa, 0, 0);
      const pr = s * rng.range(3, 7);
      items.push({ x: p[0], y: p[1], r: pr, dot: true, d: '', circle: { cx: p[0], cy: p[1], r: pr }, fill: rng.chance(0.6) });
    }
  }
  // Centre motif
  const centre = rng.weighted([['sparkle', 0.55], ['star', 0.2], ['ring', 0.25]]);
  const cr = R * rng.range(0.32, 0.5);
  if (centre === 'sparkle') items.push({ x: focus.x, y: focus.y, r: cr, d: sparklePath(rng, focus.x, focus.y, cr), a: strokeA({ 'stroke-width': sw * 1.2 }), tw: true, fill: rng.chance(0.5) });
  else if (centre === 'star') items.push({ x: focus.x, y: focus.y, r: cr, d: smoothPath(wobble(rng, starPts(rng, focus.x, focus.y, cr), cr * 0.02), false, 0.35), a: strokeA({ 'stroke-width': sw * 1.2 }), tw: true });
  else {
    const rr = cr * 0.6;
    const pts = wobble(rng, ellipsePts(focus.x, focus.y, rr, rr, 0, rng.range(0, TAU), TAU * 1.08, 48), rr * 0.03);
    items.push({ x: focus.x, y: focus.y, r: rr, d: smoothPath(pts), a: strokeA() });
    items.push({ x: focus.x, y: focus.y, r: 4 * s, d: '', circle: { cx: focus.x, cy: focus.y, r: 4 * s }, fill: true, dot: true });
  }

  // ---- scatter -------------------------------------------------------------------
  const target = rng.int(16, 28);
  const placed = items.filter((i) => !i.dot).map((i) => ({ x: i.x, y: i.y, r: i === items[0] ? 0 : i.r * 0.3 }));
  const safe = focusMode === 'center'
    ? { x0: W * 0.3, x1: W * 0.7, y0: H * 0.38, y1: H * 0.62 }
    : focusMode === 'left'
      ? { x0: W * 0.55, x1: W * 0.95, y0: H * 0.25, y1: H * 0.8 }
      : { x0: W * 0.05, x1: W * 0.45, y0: H * 0.25, y1: H * 0.8 };
  let tries = 0, made = 0;
  while (made < target && tries++ < 900) {
    const x = rng.range(W * 0.03, W * 0.97);
    const y = rng.range(H * 0.05, H * 0.95);
    const dist = Math.hypot((x - focus.x) / W, (y - focus.y) / H);
    const inSafe = x > safe.x0 && x < safe.x1 && y > safe.y0 && y < safe.y1;
    if (rng.next() > Math.exp(-dist / 0.38) * (inSafe ? 0.08 : 1)) continue;
    const kind = rng.weighted([['sparkle', 0.36], ['star', 0.1], ['arc', 0.2], ['dot', 0.22], ['plus', 0.06], ['circle', 0.06]]);
    const near = Math.max(0.35, 1 - dist * 1.4);
    let r;
    if (kind === 'sparkle') r = s * rng.range(7, 30) * near * (rng.chance(0.12) ? 1.8 : 1);
    else if (kind === 'star') r = s * rng.range(9, 20);
    else if (kind === 'arc') r = s * rng.range(24, 90);
    else if (kind === 'dot') r = s * rng.range(1.6, 3.6);
    else r = s * rng.range(6, 14);
    const minGap = Math.max(r, 12 * s);
    if (placed.some((p) => Math.hypot(p.x - x, p.y - y) < p.r + minGap + 18 * s)) continue;
    // avoid sitting exactly on the cluster lines
    if (kind !== 'dot' && dist < R / H * 0.55) continue;
    placed.push({ x, y, r });
    made++;
    if (kind === 'sparkle') {
      items.push({ x, y, r, d: sparklePath(rng, x, y, r), a: strokeA({ 'stroke-width': sw * rng.range(0.8, 1.1) }), tw: true, fill: r < 14 * s ? rng.chance(0.55) : rng.chance(0.2) });
    } else if (kind === 'star') {
      items.push({ x, y, r, d: smoothPath(wobble(rng, starPts(rng, x, y, r), r * 0.03), false, 0.35), a: strokeA({ 'stroke-width': sw * 0.9 }), tw: true });
    } else if (kind === 'arc') {
      const pts = wobble(rng, ellipsePts(x, y, r, r * rng.range(0.85, 1), rng.range(0, TAU), rng.range(0, TAU), rng.range(0.3, 0.85) * Math.PI, 28), r * 0.02, 5);
      items.push({ x, y, r, d: smoothPath(pts), a: strokeA({ 'stroke-width': sw * rng.range(0.7, 1) }) });
      if (rng.chance(0.3)) {
        const pts2 = pts.map((p) => [p[0] + (p[0] - x) * 0.12, p[1] + (p[1] - y) * 0.12]);
        items.push({ x, y, r, d: smoothPath(wobble(rng, pts2, r * 0.02, 5)), a: strokeA({ 'stroke-width': sw * 0.6, opacity: 0.6 }) });
      }
    } else if (kind === 'dot') {
      items.push({ x, y, r, dot: true, d: '', circle: { cx: x, cy: y, r }, fill: true });
    } else if (kind === 'plus') {
      const a = rng.range(-0.3, 0.3);
      const seg = (ang) => {
        const dx = Math.cos(ang) * r, dy = Math.sin(ang) * r;
        return smoothPath(wobble(rng, [[x - dx, y - dy], [x, y], [x + dx, y + dy]], r * 0.06, 2));
      };
      items.push({ x, y, r, d: seg(a) + seg(a + Math.PI / 2), a: strokeA({ 'stroke-width': sw * 0.8 }), tw: true });
    } else {
      const pts = wobble(rng, ellipsePts(x, y, r, r, 0, rng.range(0, TAU), TAU * 1.1, 24), r * 0.06, 5);
      items.push({ x, y, r, d: smoothPath(pts), a: strokeA({ 'stroke-width': sw * 0.8 }) });
    }
  }

  // ---- emit, ordered by distance from focus for a ripple draw-in ------------------------
  items.forEach((it) => (it.dist = Math.hypot(it.x - focus.x, it.y - focus.y)));
  const maxD = Math.max(...items.map((i) => i.dist), 1);
  let body = '';
  items.forEach((it, i) => {
    const del = 0.15 + (it.dist / maxD) * 1.8 + (i % 5) * 0.05;
    let node;
    if (it.circle) {
      node = el('circle', { class: 'dot', ...it.circle, fill: it.fill ? ink : 'none', stroke: it.fill ? undefined : ink, 'stroke-width': it.fill ? undefined : sw * 0.8, style: `--del:${f(del + 0.8)}s` });
    } else {
      node = el('path', { class: 'ln', d: it.d, pathLength: 1, ...it.a, style: `--del:${f(del)}s` });
      if (it.fill) node += el('path', { class: 'fl', d: it.d, fill: ink, opacity: 0.9, style: `--del:${f(del + 1.2)}s` });
    }
    if (it.tw) {
      node = el('g', { class: 'tw', style: `--tw:${f(rng.range(3.5, 7))}s;--twd:${f(del + 2 + rng.range(0, 3))}s` }, node);
    }
    body += node;
  });

  const css = `
#${id} .ln{stroke-dasharray:1 1;animation:${id}-draw 2.4s cubic-bezier(.65,.05,.25,1) var(--del) both}
#${id} .fl,#${id} .dot{animation:${id}-fade 1.2s ease-out var(--del) both}
#${id} .tw{transform-box:fill-box;transform-origin:center;animation:${id}-tw var(--tw) ease-in-out var(--twd) infinite}
@keyframes ${id}-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
@keyframes ${id}-fade{from{opacity:0}}
@keyframes ${id}-tw{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.5;transform:scale(.86)}}`;

  return { defs, body, css };
}
