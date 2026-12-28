// Tiny string-based SVG builder. Pure: works in browser, Node, edge, or SSR.

/** Round to 2 decimals for compact, stable output. */
export const f = (n) => {
  const r = Math.round(n * 100) / 100;
  return Object.is(r, -0) ? '0' : String(r);
};

export function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function attrs(o) {
  let out = '';
  for (const k in o) {
    const v = o[k];
    if (v === undefined || v === null || v === false) continue;
    out += ` ${k}="${typeof v === 'number' ? f(v) : esc(v)}"`;
  }
  return out;
}

export const el = (tag, a = {}, children) =>
  children == null ? `<${tag}${attrs(a)}/>` : `<${tag}${attrs(a)}>${children}</${tag}>`;

/** stops: [{o: 0..1, c: '#hex', a?: opacity}] */
export function stopsMarkup(stops) {
  return stops
    .map((s) => el('stop', { offset: s.o, 'stop-color': s.c, 'stop-opacity': s.a ?? undefined }))
    .join('');
}

export function linearGradient(id, x1, y1, x2, y2, stops, units = 'userSpaceOnUse') {
  return el('linearGradient', { id, x1, y1, x2, y2, gradientUnits: units }, stopsMarkup(stops));
}

export function radialGradient(id, cx, cy, r, stops, units = 'userSpaceOnUse') {
  return el('radialGradient', { id, cx, cy, r, gradientUnits: units }, stopsMarkup(stops));
}

/** Polygon points -> path data. */
export function polyPath(pts, close = true) {
  return pts.map((p, i) => `${i ? 'L' : 'M'}${f(p[0])} ${f(p[1])}`).join('') + (close ? 'Z' : '');
}

/** Catmull-Rom spline through points -> smooth cubic path (hand-drawn curves). */
export function smoothPath(pts, closed = false, tension = 1) {
  const n = pts.length;
  if (n < 2) return '';
  const get = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    const t = tension / 6;
    const c1 = [p1[0] + (p2[0] - p0[0]) * t, p1[1] + (p2[1] - p0[1]) * t];
    const c2 = [p2[0] - (p3[0] - p1[0]) * t, p2[1] - (p3[1] - p1[1]) * t];
    d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return closed ? d + 'Z' : d;
}
