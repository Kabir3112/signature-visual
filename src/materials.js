// Material (metal) + theme tokens. A material is a tone ladder derived from a hue/saturation,
// adjusted per theme so it reads on both black and ivory. Pure.
import { hsl, hexToHsl } from './color.js';

export const THEMES = {
  dark: {
    name: 'dark',
    bg: '#060607',
    bgLift: '#141518',
    ink: '#e9eaec',
    grain: 0.06,
    glow: 0.16,
    defaultMaterial: 'silver',
  },
  light: {
    name: 'light',
    bg: '#f5efe3',
    bgLift: '#fffaf1',
    ink: '#1d1a15',
    grain: 0.07,
    glow: 0.3,
    defaultMaterial: 'gold',
  },
};

const BASE = {
  silver: { h: 215, s: 8 },
  gold: { h: 41, s: 64 },
};

export const MATERIALS = ['silver', 'gold', 'custom'];

/**
 * @param {'silver'|'gold'|'custom'} kind
 * @param {string} accent  hex, used when kind === 'custom'
 * @param {'dark'|'light'} themeName
 */
export function makeMaterial(kind, accent, themeName) {
  let { h, s } = BASE[kind] || BASE.silver;
  if (kind === 'custom') {
    const c = hexToHsl(accent) || { h: 220, s: 40 };
    h = c.h;
    s = Math.min(80, Math.max(14, c.s));
  }
  const dark = themeName !== 'light';
  // Lightness ladder. Light theme sits lower so metal keeps contrast on ivory.
  const L = dark
    ? { glint: 97, hi: 85, mid: 64, lo: 40, deep: 17 }
    : { glint: 90, hi: 72, mid: 52, lo: 34, deep: 20 };
  // Warm metals shift hue across the ramp (yellower highlights, ruddier shadows) - reads as metal, not paint.
  const warm = kind === 'gold' ? 1 : kind === 'custom' ? 0.5 : 0;
  const tones = {
    glint: hsl(h + 6 * warm, s * 0.45, L.glint),
    hi: hsl(h + 4 * warm, s * 0.85, L.hi),
    mid: hsl(h, s, L.mid),
    lo: hsl(h - 5 * warm, s * 1.05, L.lo),
    deep: hsl(h - 9 * warm, s * 0.8, L.deep),
  };

  /**
   * Soft metallic band gradient: alternating light/dark bands at seeded offsets.
   * Returns stops [{o, c}].
   */
  function bands(rng, { min = 4, max = 7, bright = 0.5 } = {}) {
    const n = rng.int(min, max);
    const offs = [0, 1];
    for (let i = 0; i < n - 2; i++) offs.push(rng.range(0.06, 0.94));
    offs.sort((a, b) => a - b);
    let light = rng.chance(bright);
    return offs.map((o) => {
      const c = light
        ? rng.weighted([[tones.glint, 0.35], [tones.hi, 0.65]])
        : rng.weighted([[tones.mid, 0.5], [tones.lo, 0.38], [tones.deep, 0.12]]);
      light = !light;
      return { o, c };
    });
  }

  return { kind, h, s, tones, bands };
}
