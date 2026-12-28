// Style A: gradient-bar monogram. A giant initial used as a clip, filled with vertical
// metallic bars of seeded widths, gaps and band gradients; ghost bars continue faintly
// beyond the letter, plus a hairline outline echo and a sheen highlight.
import { el, esc, f, linearGradient } from '../svg.js';

export const SERIF_STACK =
  "'Cormorant Garamond','Cormorant','Fraunces','Instrument Serif','Bodoni 72','Didot',Georgia,'Times New Roman',serif";

export function monogram(ctx) {
  const { rng, W, H, mat, theme, id, initial, focus, dark } = ctx;
  const chars = Array.from(initial).length || 1;
  const italic = rng.chance(0.4);
  const fs = H * (chars > 1 ? rng.range(0.62, 0.72) : rng.range(1.02, 1.16));
  const cx = focus.x;
  const by = focus.y + fs * 0.35; // ~cap-height centring for classic serifs

  const textA = {
    x: cx,
    y: by,
    'text-anchor': 'middle',
    'font-family': SERIF_STACK,
    'font-size': fs,
    'font-style': italic ? 'italic' : 'normal',
    'font-weight': 400,
  };
  const glyph = esc(initial);

  // ---- bars ---------------------------------------------------------------
  const halfW = fs * 0.58 * chars + fs * 0.25;
  const x0 = cx - halfW;
  const x1 = cx + halfW;
  const n = Math.round(rng.int(18, 34) * (chars > 1 ? 1.35 : 1));
  const gapRatio = rng.range(0.16, 0.42);
  const rhythm = rng.pick(['even', 'random', 'swell']);
  const weights = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    let w;
    if (rhythm === 'even') w = rng.range(0.85, 1.15);
    else if (rhythm === 'swell') w = 0.5 + 1.2 * Math.sin(Math.PI * t) ** 2 + rng.range(-0.15, 0.15);
    else w = rng.chance(0.12) ? rng.range(1.8, 2.6) : rng.range(0.45, 1.4);
    weights.push(w);
  }
  const total = weights.reduce((a, b) => a + b, 0);
  const unit = (x1 - x0) / total;
  const stagger = rng.chance(0.45);

  let defs = '';
  let bars = '';
  let ghost = '';
  let cursor = x0;
  const yTop = -H * 0.06;
  const hBar = H * 1.12;
  weights.forEach((w, i) => {
    const slot = w * unit;
    const bw = Math.max(1.2, slot * (1 - gapRatio));
    const bx = cursor + (slot - bw) / 2;
    cursor += slot;
    const gid = `${id}-b${i}`;
    defs += linearGradient(gid, 0, 0, 0, 1, mat.bands(rng, { min: 4, max: 6 }), 'objectBoundingBox');
    // Staggered mode lifts the top of some bars, so the letter reads as carved by light.
    let top = yTop + rng.range(-1, 1) * H * 0.03;
    if (stagger && rng.chance(0.22)) top = by - fs * rng.range(0.35, 0.62);
    const style = `--d:${f(rng.range(5, 11))}s;--del:${f(-rng.range(0, 10))}s;--a:${f(rng.range(4, 12))}px`;
    bars += el('rect', { class: 'bar', x: bx, y: top, width: bw, height: hBar - (top - yTop), fill: `url(#${gid})`, style });
    if (i % 2 === 0) ghost += el('rect', { x: bx, y: 0, width: bw, height: H, fill: `url(#${gid})` });
  });

  // ---- defs: clip + masks + sheen -----------------------------------------
  defs += el('clipPath', { id: `${id}-clip` }, el('text', textA, glyph));
  // Ghost bars fade out horizontally away from the letter.
  defs += linearGradient(`${id}-gfade`, x0 - fs * 0.6, 0, x1 + fs * 0.6, 0, [
    { o: 0, c: '#fff', a: 0 },
    { o: 0.5, c: '#fff', a: 1 },
    { o: 1, c: '#fff', a: 0 },
  ]);
  defs += linearGradient(`${id}-vfade`, 0, 0, 0, H, [
    { o: 0, c: '#fff', a: 0 },
    { o: 0.5, c: '#fff', a: 1 },
    { o: 1, c: '#fff', a: 0 },
  ]);
  const maskBox = { maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: W, height: H };
  defs += el('mask', { id: `${id}-gmask`, ...maskBox }, el('rect', { x: 0, y: 0, width: W, height: H, fill: `url(#${id}-gfade)` }));
  defs += el('mask', { id: `${id}-vmask`, ...maskBox }, el('rect', { x: 0, y: 0, width: W, height: H, fill: `url(#${id}-vfade)` }));
  const sheenW = fs * rng.range(0.28, 0.5);
  defs += linearGradient(`${id}-sheen`, 0, 0, 1, 0, [
    { o: 0, c: mat.tones.glint, a: 0 },
    { o: 0.5, c: mat.tones.glint, a: dark ? 0.55 : 0.45 },
    { o: 1, c: mat.tones.glint, a: 0 },
  ], 'objectBoundingBox');
  const sheenX = x0 + (x1 - x0) * rng.range(0.15, 0.6);

  // ---- body -----------------------------------------------------------------
  const ghostOpacity = dark ? rng.range(0.05, 0.09) : rng.range(0.08, 0.13);
  const echoDx = fs * rng.range(0.015, 0.035) * rng.sign();
  const echoDy = fs * rng.range(0.01, 0.025);
  let body = '';
  body += el('g', { mask: `url(#${id}-gmask)`, opacity: ghostOpacity }, el('g', { mask: `url(#${id}-vmask)` }, ghost));
  body += el('text', {
    ...textA,
    x: cx + echoDx,
    y: by + echoDy,
    fill: 'none',
    stroke: mat.tones.hi,
    'stroke-width': 1,
    opacity: dark ? 0.16 : 0.22,
  }, glyph);
  body += el(
    'g',
    { 'clip-path': `url(#${id}-clip)` },
    el('rect', { x: x0, y: 0, width: x1 - x0, height: H, fill: dark ? '#000' : mat.tones.deep, opacity: dark ? 0.6 : 0.08 }) +
      el('g', { class: 'bars' }, bars) +
      el('g', { class: 'sheen' },
        el('rect', { x: sheenX, y: -H * 0.1, width: sheenW, height: H * 1.2, fill: `url(#${id}-sheen)`, transform: `skewX(-12)`, style: 'mix-blend-mode:screen' }))
  );
  body += el('text', { ...textA, fill: 'none', stroke: mat.tones.glint, 'stroke-width': 0.8, opacity: dark ? 0.28 : 0.35 }, glyph);

  const css = `
#${id} .bar{animation:${id}-drift var(--d) ease-in-out var(--del) infinite alternate}
#${id} .sheen{animation:${id}-sweep 9s cubic-bezier(.55,0,.25,1) 1.2s infinite}
@keyframes ${id}-drift{from{transform:translateY(calc(var(--a) * -1))}to{transform:translateY(var(--a))}}
@keyframes ${id}-sweep{0%{transform:translateX(${f(-(sheenX - x0) - sheenW * 2)}px)}55%,100%{transform:translateX(${f(x1 - sheenX + sheenW)}px)}}`;

  return { defs, body, css };
}
