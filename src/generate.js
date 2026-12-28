// Signature Visual generator - pure entry point.
//
//   generate(options) -> { svg, id, seed, options, palette }
//
// No DOM, no globals, no Math.random: identical input => byte-identical SVG.
// `animate: false` produces the static fallback (no <style>, final-frame geometry).
// With `animate: true` the motion CSS is still wrapped in
// @media (prefers-reduced-motion: no-preference), so the SVG is safe to inline anywhere.
import { createRng, hashString, normalizeName } from './rng.js';
import { el, f, radialGradient } from './svg.js';
import { THEMES, makeMaterial } from './materials.js';
import { monogram } from './styles/monogram.js';
import { prisms } from './styles/prisms.js';
import { lines } from './styles/lines.js';

export const STYLES = ['monogram', 'prisms', 'lines'];
export const FOCUS = ['right', 'center', 'left'];
const RENDERERS = { monogram, prisms, lines };

const FALLBACK_NAME = 'Your Name';

/** First grapheme (best effort) of the first word, upper-cased. */
export function initialFrom(name) {
  const first = String(name ?? '').trim().split(/\s+/)[0] || FALLBACK_NAME;
  return Array.from(first)[0].toLocaleUpperCase();
}

export function normalizeOptions(o = {}) {
  const theme = o.theme === 'light' ? 'light' : 'dark';
  const material = ['silver', 'gold', 'custom'].includes(o.material) ? o.material : THEMES[theme].defaultMaterial;
  const name = String(o.name ?? '').trim() || FALLBACK_NAME;
  const initial = Array.from(String(o.initial ?? '').trim()).slice(0, 2).join('') || initialFrom(name);
  return {
    name,
    nameKey: normalizeName(name),
    initial,
    style: STYLES.includes(o.style) ? o.style : 'monogram',
    material,
    accent: o.accent || '#6f7cff',
    theme,
    variant: Number.isFinite(+o.variant) ? Math.floor(+o.variant) : 0,
    focus: FOCUS.includes(o.focus) ? o.focus : 'right',
    width: +o.width > 0 ? +o.width : 1600,
    height: +o.height > 0 ? +o.height : 900,
    animate: o.animate !== false,
    background: o.background !== false,
    grain: o.grain !== false,
    idPrefix: o.idPrefix ? String(o.idPrefix).replace(/[^a-zA-Z0-9_-]/g, '') : '',
  };
}

function focusPoint(mode, W, H, rng) {
  const y = H * rng.range(0.45, 0.55);
  if (mode === 'center') return { x: W * 0.5, y: H * 0.5 };
  if (mode === 'left') return { x: W * rng.range(0.28, 0.36), y };
  return { x: W * rng.range(0.64, 0.72), y };
}

function background(ctx, o) {
  const { rng, W, H, theme, mat, id, focus } = ctx;
  let defs = '';
  let body = '';
  if (o.background) {
    body += el('rect', { width: W, height: H, fill: theme.bg });
    // SVG gradients interpolate un-premultiplied, so each glow keeps ONE colour and only fades alpha
    // (mixing colour + alpha in one ramp produces a grey halo ring).
    const R = Math.max(W, H) * 0.62;
    defs += radialGradient(`${id}-lift`, focus.x, focus.y, R, [
      { o: 0, c: theme.bgLift, a: 1 },
      { o: 1, c: theme.bgLift, a: 0 },
    ]);
    defs += radialGradient(`${id}-tint`, focus.x, focus.y, R * 0.7, [
      { o: 0, c: mat.tones.mid, a: theme.glow * 0.3 },
      { o: 0.6, c: mat.tones.mid, a: theme.glow * 0.08 },
      { o: 1, c: mat.tones.mid, a: 0 },
    ]);
    body += el('rect', { width: W, height: H, fill: `url(#${id}-lift)` });
    body += el('rect', { width: W, height: H, fill: `url(#${id}-tint)` });
  }
  const grainSeed = rng.int(1, 9999); // always consumed so toggling grain never shifts the art
  if (o.grain) {
    defs += el('filter', { id: `${id}-grain`, x: 0, y: 0, width: '100%', height: '100%' },
      el('feTurbulence', { type: 'fractalNoise', baseFrequency: 0.85, numOctaves: 2, seed: grainSeed, stitchTiles: 'stitch' }) +
        el('feColorMatrix', { type: 'saturate', values: 0 }));
  }
  return { defs, body, grain: o.grain ? el('rect', { width: W, height: H, filter: `url(#${id}-grain)`, opacity: theme.grain, style: 'pointer-events:none' }) : '' };
}

export function generate(options = {}) {
  const o = normalizeOptions(options);
  const key = `${o.nameKey}#${o.variant}`;
  const seed = hashString(key);
  const rng = createRng(hashString(`${key}|${o.style}`));
  const theme = THEMES[o.theme];
  const mat = makeMaterial(o.material, o.accent, o.theme);
  const id = o.idPrefix || `sv${seed.toString(36)}${o.style[0]}${o.theme[0]}${o.material[0]}`;
  const W = o.width, H = o.height;
  const focus = focusPoint(o.focus, W, H, rng);
  const ctx = { rng, W, H, theme, mat, id, initial: o.initial, focus, focusMode: o.focus, dark: o.theme === 'dark' };

  const bg = background(ctx, o);
  const art = RENDERERS[o.style](ctx);
  const css = o.animate && art.css
    ? `<style>@media (prefers-reduced-motion: no-preference){${art.css.replace(/\s*\n\s*/g, '')}}</style>`
    : '';

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" id="${id}" viewBox="0 0 ${f(W)} ${f(H)}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Signature artwork">` +
    css +
    `<defs>${bg.defs}${art.defs}</defs>` +
    bg.body +
    art.body +
    bg.grain +
    `</svg>`;

  return {
    svg,
    id,
    seed,
    options: o,
    palette: { ...mat.tones, bg: theme.bg, ink: theme.ink },
  };
}
