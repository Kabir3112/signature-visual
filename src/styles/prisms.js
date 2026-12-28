// Style B: glass prisms. Faceted translucent polygons shaded by a seeded 2D light direction:
// each polygon is split into facets around a ridge apex; facets facing the light are brighter.
// Adds hairline metallic edges, a specular edge glow, a light beam and a faint floor reflection.
import { el, f, linearGradient, radialGradient, polyPath } from '../svg.js';
import { mix } from '../color.js';

const TAU = Math.PI * 2;
const rot = (p, a) => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)];

function makePolygon(rng, type, cx, cy, r) {
  const a0 = rng.range(0, TAU);
  let pts = [];
  if (type === 'gem') {
    const n = rng.int(5, 8);
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * TAU + rng.range(-0.22, 0.22) * (TAU / n);
      const rr = r * rng.range(0.78, 1.04);
      pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
    }
  } else if (type === 'shard') {
    const len = r * rng.range(1.7, 2.6);
    const w = r * rng.range(0.32, 0.55);
    pts = [
      [len / 2, rng.range(-0.08, 0.08) * w],
      [len * rng.range(0.0, 0.2), w / 2],
      [-len / 2, w * rng.range(0.05, 0.3)],
      [-len * rng.range(0.38, 0.5), -w * rng.range(0.2, 0.5)],
      [len * rng.range(-0.1, 0.1), -w / 2],
    ].map((p) => rot(p, a0));
  } else {
    for (let i = 0; i < 3; i++) {
      const a = a0 + (i / 3) * TAU + rng.range(-0.25, 0.25);
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
  }
  return pts.map((p) => [p[0] + cx, p[1] + cy]);
}

export function prisms(ctx) {
  const { rng, W, H, mat, theme, id, focus, dark } = ctx;
  const T = mat.tones;
  // Unit vector pointing TOWARD the light (upper half of the frame).
  const la = rng.range(-Math.PI * 0.85, -Math.PI * 0.15);
  const L = [Math.cos(la), Math.sin(la)];

  // ---- layout -------------------------------------------------------------
  const items = [];
  const mainR = H * rng.range(0.22, 0.3);
  items.push({ type: rng.weighted([['gem', 0.75], ['tri', 0.25]]), x: focus.x, y: focus.y, r: mainR, z: 0.75, main: true });
  const count = rng.int(3, 6);
  for (let i = 0; i < count; i++) {
    const a = rng.range(0, TAU);
    const d = H * rng.range(0.28, 0.58);
    const x = Math.min(W * 0.97, Math.max(W * 0.42, focus.x + Math.cos(a) * d * 1.3));
    const y = Math.min(H * 0.92, Math.max(H * 0.08, focus.y + Math.sin(a) * d));
    items.push({
      type: rng.weighted([['shard', 0.5], ['gem', 0.3], ['tri', 0.2]]),
      x, y, r: H * rng.range(0.05, 0.16), z: rng.range(0, 1),
    });
  }
  items.sort((a, b) => a.z - b.z);

  let defs = '';
  let body = '';

  // ---- light beam + glow ----------------------------------------------------
  const beamLen = Math.hypot(W, H);
  const src = [focus.x + L[0] * beamLen * 0.6, focus.y + L[1] * beamLen * 0.6];
  const perp = [-L[1], L[0]];
  const bw0 = H * 0.05, bw1 = H * rng.range(0.32, 0.5);
  const end = [focus.x - L[0] * H * 0.4, focus.y - L[1] * H * 0.4];
  const beam = [
    [src[0] + perp[0] * bw0, src[1] + perp[1] * bw0],
    [end[0] + perp[0] * bw1, end[1] + perp[1] * bw1],
    [end[0] - perp[0] * bw1, end[1] - perp[1] * bw1],
    [src[0] - perp[0] * bw0, src[1] - perp[1] * bw0],
  ];
  defs += linearGradient(`${id}-beam`, src[0], src[1], end[0], end[1], [
    { o: 0, c: T.glint, a: 0 },
    { o: 0.55, c: T.glint, a: dark ? 0.07 : 0.22 },
    { o: 1, c: T.glint, a: 0 },
  ]);
  defs += el('filter', { id: `${id}-soft`, x: '-20%', y: '-20%', width: '140%', height: '140%' }, el('feGaussianBlur', { stdDeviation: H * 0.03 }));
  body += el('path', { class: 'beam', d: polyPath(beam), fill: `url(#${id}-beam)`, filter: `url(#${id}-soft)` });
  defs += radialGradient(`${id}-halo`, focus.x, focus.y, mainR * 2.2, [
    { o: 0, c: T.mid, a: dark ? 0.22 : 0.28 },
    { o: 1, c: T.mid, a: 0 },
  ]);
  body += el('circle', { cx: focus.x, cy: focus.y, r: mainR * 2.2, fill: `url(#${id}-halo)` });

  // Glow filter for specular edges
  defs += el('filter', { id: `${id}-glow`, x: '-50%', y: '-50%', width: '200%', height: '200%' },
    el('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: 3.5, result: 'b' }) +
      el('feMerge', {}, el('feMergeNode', { in: 'b' }) + el('feMergeNode', { in: 'SourceGraphic' })));

  // ---- prisms ---------------------------------------------------------------
  let mainGroupId = null;
  let floorY = focus.y + mainR * 1.15;
  items.forEach((it, idx) => {
    const pts = makePolygon(rng, it.type, it.x, it.y, it.r);
    const c = pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length], [0, 0]);
    const apex = [c[0] + L[0] * it.r * rng.range(0.12, 0.3), c[1] + L[1] * it.r * rng.range(0.12, 0.3)];
    let g = '';
    // Body: darkens what's behind it so the glass reads as a dense, dark volume.
    g += el('path', { d: polyPath(pts), fill: dark ? '#000' : T.deep, opacity: dark ? 0.42 : 0.05 });

    let best = { b: -1, i: 0 };
    const facets = [];
    for (let i = 0; i < pts.length; i++) {
      const p1 = pts[i], p2 = pts[(i + 1) % pts.length];
      const mid = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
      let nx = mid[0] - apex[0], ny = mid[1] - apex[1];
      const nl = Math.hypot(nx, ny) || 1;
      nx /= nl; ny /= nl;
      let b = 0.5 + 0.5 * (nx * L[0] + ny * L[1]);
      b = Math.min(1, Math.max(0, b ** 1.4 + rng.range(-0.08, 0.08)));
      facets.push({ p1, p2, mid, b });
      if (b > best.b) best = { b, i };
    }
    facets.forEach((fc, i) => {
      const gid = `${id}-p${idx}f${i}`;
      const b = fc.b;
      const c0 = dark ? mix(T.deep, T.glint, 0.15 + b * 0.8) : mix(T.mid, '#ffffff', 0.15 + b * 0.85);
      const c1 = dark ? mix('#000000', T.mid, b * 0.55) : mix(T.deep, T.mid, 0.25 + b * 0.65);
      const a0 = dark ? 0.08 + 0.5 * b : 0.3 + 0.5 * b;
      const a1 = dark ? 0.03 + 0.22 * b : 0.16 + 0.3 * b;
      defs += linearGradient(gid, apex[0], apex[1], fc.mid[0], fc.mid[1], [{ o: 0, c: c0, a: a0 }, { o: 1, c: c1, a: a1 }]);
      g += el('path', { d: polyPath([apex, fc.p1, fc.p2]), fill: `url(#${gid})` });
    });
    // Ridges (apex -> vertices), very faint.
    g += el('path', {
      d: pts.map((p) => `M${f(apex[0])} ${f(apex[1])}L${f(p[0])} ${f(p[1])}`).join(''),
      fill: 'none', stroke: dark ? T.hi : T.lo, 'stroke-width': 0.7, opacity: dark ? 0.22 : 0.3,
    });
    // Refraction ghost: shrunken offset outline.
    const k = rng.range(0.55, 0.75);
    const off = [-L[0] * it.r * 0.08, -L[1] * it.r * 0.08];
    g += el('path', {
      d: polyPath(pts.map((p) => [c[0] + (p[0] - c[0]) * k + off[0], c[1] + (p[1] - c[1]) * k + off[1]])),
      fill: 'none', stroke: T.mid, 'stroke-width': 0.6, opacity: 0.18,
    });
    // Metallic hairline edge.
    const eid = `${id}-e${idx}`;
    defs += linearGradient(eid, it.x - it.r, it.y - it.r, it.x + it.r, it.y + it.r, mat.bands(rng, { min: 4, max: 6, bright: dark ? 0.7 : 0.2 }));
    g += el('path', { d: polyPath(pts), fill: 'none', stroke: `url(#${eid})`, 'stroke-width': it.main ? 1.4 : 1.1, 'stroke-linejoin': 'round', opacity: dark ? 0.85 : 0.9 });
    // Specular edge on the brightest facet.
    const sf = facets[best.i];
    g += el('path', {
      class: 'spec',
      d: `M${f(sf.p1[0])} ${f(sf.p1[1])}L${f(sf.p2[0])} ${f(sf.p2[1])}`,
      stroke: T.glint, 'stroke-width': it.main ? 2.2 : 1.6, 'stroke-linecap': 'round',
      filter: `url(#${id}-glow)`, opacity: dark ? 0.9 : 0.85,
      style: `--del:${f(-rng.range(0, 6))}s`,
    });

    // Depth of field: far/near small prisms blur.
    let filter;
    if (!it.main && (it.z < 0.3 || it.z > 0.9)) {
      const fid = `${id}-dof${idx}`;
      const sd = it.z < 0.3 ? (0.3 - it.z) * 14 + 1 : (it.z - 0.9) * 30 + 1;
      defs += el('filter', { id: fid, x: '-30%', y: '-30%', width: '160%', height: '160%' }, el('feGaussianBlur', { stdDeviation: sd }));
      filter = `url(#${fid})`;
    }
    const gid = `${id}-pr${idx}`;
    if (it.main) { mainGroupId = gid; floorY = Math.max(...pts.map((p) => p[1])) + H * 0.01; }
    const style = `--d:${f(rng.range(9, 16))}s;--del:${f(-rng.range(0, 12))}s;--ty:${f(rng.range(4, 10))}px;--r:${f(rng.range(0.6, 1.8) * rng.sign())}deg`;
    body += el('g', { class: 'pr', filter, opacity: it.main ? 1 : 0.55 + it.z * 0.45, style }, el('g', { id: gid }, g));
  });

  // ---- floor reflection of the main prism -------------------------------------
  if (!dark) {
    // Soft contact shadow so light glass sits on the ivory instead of floating flat.
    defs += el('filter', { id: `${id}-shadow`, x: '-50%', y: '-200%', width: '200%', height: '500%' }, el('feGaussianBlur', { stdDeviation: H * 0.02 }));
    const shadow = el('ellipse', { cx: focus.x, cy: floorY, rx: mainR * 1.05, ry: mainR * 0.1, fill: T.deep, opacity: 0.16, filter: `url(#${id}-shadow)` });
    body = body.replace(`<g class="pr"`, `${shadow}<g class="pr"`); // insert behind the prisms
  }
  if (mainGroupId && floorY < H * 0.97) {
    defs += linearGradient(`${id}-rfade`, 0, floorY, 0, floorY + mainR * 1.4, [
      { o: 0, c: '#fff', a: 1 },
      { o: 1, c: '#fff', a: 0 },
    ]);
    defs += el('mask', { id: `${id}-rmask`, maskUnits: 'userSpaceOnUse', x: 0, y: floorY, width: W, height: H - floorY },
      el('rect', { x: 0, y: floorY, width: W, height: H - floorY, fill: `url(#${id}-rfade)` }));
    body += el('path', { d: `M${f(W * 0.38)} ${f(floorY)}H${f(W)}`, stroke: T.hi, 'stroke-width': 0.6, opacity: dark ? 0.14 : 0.25 });
    body += el('g', { mask: `url(#${id}-rmask)`, opacity: dark ? 0.16 : 0.12 },
      el('use', { href: `#${mainGroupId}`, transform: `translate(0 ${f(floorY * 2)}) scale(1 -1)` }));
  }

  const css = `
#${id} .pr{transform-box:fill-box;transform-origin:center;animation:${id}-float var(--d) ease-in-out var(--del) infinite alternate}
#${id} .spec{animation:${id}-glint 6s ease-in-out var(--del) infinite}
#${id} .beam{animation:${id}-breathe 11s ease-in-out infinite alternate}
@keyframes ${id}-float{from{transform:translateY(calc(var(--ty) * -1)) rotate(calc(var(--r) * -1))}to{transform:translateY(var(--ty)) rotate(var(--r))}}
@keyframes ${id}-glint{0%,100%{opacity:.35}50%{opacity:1}}
@keyframes ${id}-breathe{from{opacity:.55}to{opacity:1}}`;

  return { defs, body, css };
}
