// Control panel. All art comes from the pure generate() module.
import { generate, STYLES } from './src/generate.js';

const $ = (s) => document.querySelector(s);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

const stage = document.getElementById('stage');
const eyebrowEl = document.getElementById('eyebrowEl');
const headEl = document.getElementById('headEl');
const picEl = document.getElementById('picEl');
const hair = document.getElementById('hair');

const EYEBROW = 'Portfolio \u2014 Selected work';
const CURTAINS = ['curtain', 'split', 'blinds', 'none'];
const FRAMES = ['none', 'line', 'mat', 'shadow'];
const BACKDROPS = ['art', 'plain', 'accent'];
const MAX_BUTTONS = 3;
// Component ids used on the stage and in the hash: eyebrow, headline, picture, buttons.
const COMP_IDS = ['eb', 'hd', 'im', 'b0', 'b1', 'b2'];
const IMG_MIN = 10;
const IMG_MAX = 70;

const defaults = {
  name: 'Amara Okafor', style: 'monogram', theme: 'dark', material: 'silver',
  accent: '#6f7cff', focus: 'right', variant: 0, animate: true, overlay: true,
  initial: '', eyebrow: EYEBROW, imgsize: 34, curtain: 'curtain', frame: 'line', bg: 'art',
};
// Kept out of `defaults` because both need a deep copy per reset.
const defaultButtons = () => [{ label: 'View work', url: '' }];

/** Buttons: "label|url~label|url". Separators are stripped from input. */
function encodeButtons(list) {
  return list.map((b) => `${b.label}|${b.url}`).join('~');
}
function decodeButtons(s) {
  if (!s) return [];
  return String(s).split('~').slice(0, MAX_BUTTONS).map((part) => {
    const i = part.indexOf('|');
    return i < 0
      ? { label: clean(part), url: '' }
      : { label: clean(part.slice(0, i)), url: clean(part.slice(i + 1)) };
  });
}
const clean = (s) => String(s).replace(/[|~]/g, '').slice(0, 120);

/** Positions: "eb,12.3,40.1!hd,6.0,52.4". Malformed entries are dropped. */
function encodePos(map) {
  return COMP_IDS.filter((id) => map[id])
    .map((id) => `${id},${map[id][0].toFixed(1)},${map[id][1].toFixed(1)}`)
    .join('!');
}
function decodePos(s) {
  const out = {};
  if (!s) return out;
  for (const part of String(s).split('!')) {
    const m = /^(eb|hd|im|b[0-2]),(\d{1,3}(?:\.\d+)?),(\d{1,3}(?:\.\d+)?)$/.exec(part);
    if (!m) continue;
    const x = +m[2], y = +m[3];
    if (x > 100 || y > 100) continue;
    out[m[1]] = [x, y];
  }
  return out;
}

function readHash() {
  try {
    const p = new URLSearchParams(location.hash.slice(1));
    const o = {};
    for (const k of Object.keys(defaults)) if (p.has(k)) o[k] = p.get(k);
    if ('variant' in o) o.variant = +o.variant || 0;
    if ('imgsize' in o) o.imgsize = Math.min(IMG_MAX, Math.max(IMG_MIN, +o.imgsize || defaults.imgsize));
    if ('eyebrow' in o) o.eyebrow = String(o.eyebrow).slice(0, 120);
    for (const k of ['animate', 'overlay']) if (k in o) o[k] = o[k] !== '0';
    if ('style' in o && !STYLES.includes(o.style)) delete o.style;
    if ('curtain' in o && !CURTAINS.includes(o.curtain)) delete o.curtain;
    if ('frame' in o && !FRAMES.includes(o.frame)) delete o.frame;
    if ('bg' in o && !BACKDROPS.includes(o.bg)) delete o.bg;
    o.buttons = p.has('b') ? decodeButtons(p.get('b')) : defaultButtons();
    o.pos = decodePos(p.get('p'));
    return o;
  } catch { return { buttons: defaultButtons(), pos: {} }; }
}
const state = { ...defaults, ...readHash() };

function writeHash() {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(state)) {
    if (k === 'buttons' || k === 'pos' || v === defaults[k]) continue;
    p.set(k, typeof v === 'boolean' ? (v ? '1' : '0') : String(v));
  }
  const b = encodeButtons(state.buttons);
  if (b !== encodeButtons(defaultButtons())) p.set('b', b);
  const pos = encodePos(state.pos);
  if (pos) p.set('p', pos);
  history.replaceState(null, '', p.toString() ? `#${p}` : location.pathname);
}

function genOpts(extra = {}) {
  return {
    name: state.name,
    style: state.style,
    theme: state.theme,
    material: state.material,
    accent: state.accent,
    focus: state.focus,
    variant: state.variant,
    initial: state.initial,
    ...extra,
  };
}

// --- link safety ------------------------------------------------------------
// Only http/https/mailto ever reach an href. The scheme is read off a parsed URL
// rather than sniffed from the raw string, so "jAvAsCrIpT:" has nowhere to hide.
const OK_SCHEMES = ['http:', 'https:', 'mailto:'];
function safeUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return { href: '', bad: false };
  let u = null;
  try { u = new URL(s); } catch { /* fall through to the bare-host guess */ }
  if (!u) {
    try { u = new URL(`https://${s}`); } catch { return { href: '', bad: true }; }
  }
  if (!OK_SCHEMES.includes(u.protocol)) return { href: '', bad: true };
  return { href: u.href, bad: false };
}

// --- uploaded image ------------------------------------------------------------
// Kept out of `state` on purpose: an object URL is per-tab and cannot be shared.
let imageUrl = '';

function setImage(file) {
  if (imageUrl) URL.revokeObjectURL(imageUrl);
  imageUrl = file ? URL.createObjectURL(file) : '';
  // Removing the attribute rather than blanking it avoids a request for the page itself.
  if (imageUrl) $('#shot').src = imageUrl;
  else $('#shot').removeAttribute('src');
}

// --- accent wash ----------------------------------------------------------------
/** "#rrggbb" -> [r, g, b]; falls back to the default accent on anything odd. */
function rgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim());
  const n = parseInt(m ? m[1] : '6f7cff', 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// --- stage components ---------------------------------------------------------
const buttonEls = [];

function rebuildStageButtons() {
  for (const el of buttonEls.splice(0)) el.remove();
  state.buttons.forEach((b, i) => {
    const a = document.createElement('a');
    a.className = 'comp cta';
    a.dataset.id = `b${i}`;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.draggable = false;
    a.title = 'Drag to reposition, double-click to reset';
    stage.insertBefore(a, hair);
    buttonEls.push(a);
  });
}

function paintStageButtons() {
  state.buttons.forEach((b, i) => {
    const a = buttonEls[i];
    if (!a) return;
    a.textContent = `${b.label || 'Button'} \u00a0\u2192`;
    const { href } = safeUrl(b.url);
    if (href) a.href = href;
    else a.removeAttribute('href');
    a.hidden = !state.overlay;
  });
}

/** Visible components, in stacking order. */
const comps = () => [eyebrowEl, headEl, picEl, ...buttonEls];

/** Preset spots for the current Composition, in stage percentages. */
let preset = {};

function layout() {
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  if (!w || !h) return;
  preset = {};

  if (state.overlay) {
    const gapE = h * 0.045;
    const gapC = h * 0.07;
    const gapB = w * 0.014;
    const hE = eyebrowEl.offsetHeight;
    const hH = headEl.offsetHeight;
    const hB = buttonEls.length ? buttonEls[0].offsetHeight : 0;
    const total = hE + gapE + hH + (buttonEls.length ? gapC + hB : 0);
    let y = Math.max(0, (h - total) / 2);

    const anchor = (width) => state.focus === 'center' ? (w - width) / 2
      : state.focus === 'left' ? w * 0.94 - width
        : w * 0.06;

    preset.eb = [anchor(eyebrowEl.offsetWidth) / w * 100, y / h * 100];
    y += hE + gapE;
    preset.hd = [anchor(headEl.offsetWidth) / w * 100, y / h * 100];
    y += hH + gapC;
    const rowW = buttonEls.reduce((a, e) => a + e.offsetWidth, 0) + gapB * Math.max(0, buttonEls.length - 1);
    let x = anchor(rowW);
    for (const e of buttonEls) {
      preset[e.dataset.id] = [x / w * 100, y / h * 100];
      x += e.offsetWidth + gapB;
    }
  }

  // The picture sits across the stage from the text: Right text -> picture right,
  // Left text -> picture left, Centre text -> picture down in the bottom corner.
  if (imageUrl) {
    const pw = picEl.offsetWidth / w * 100;
    const ph = picEl.offsetHeight / h * 100;
    preset.im = state.focus === 'left'
      ? [6, Math.max(0, (100 - ph) / 2)]
      : state.focus === 'center'
        ? [Math.max(0, 94 - pw), Math.max(0, 92 - ph)]
        : [Math.max(0, 94 - pw), Math.max(0, (100 - ph) / 2)];
  }

  applyPositions();
}

function applyPositions() {
  for (const el of comps()) {
    const p = state.pos[el.dataset.id] || preset[el.dataset.id];
    if (!p) continue;
    el.style.left = `${p[0]}%`;
    el.style.top = `${p[1]}%`;
  }
}

// --- render ---------------------------------------------------------------------
let last = null;
function render() {
  const live = state.animate && !reduced.matches;
  // generate() always runs: Save SVG works whatever the backdrop is showing.
  const res = generate(genOpts({ animate: live }));
  last = res;
  const showArt = state.bg === 'art';
  $('#art').innerHTML = showArt ? res.svg : '';
  $('#art').hidden = !showArt;

  const [r, g, b] = rgb(state.accent);
  stage.style.setProperty('--wash', `rgba(${r},${g},${b},.38)`);
  stage.style.setProperty('--wash2', `rgba(${r},${g},${b},0)`);

  picEl.hidden = !imageUrl;
  picEl.style.width = `${state.imgsize}%`;
  for (const f of FRAMES) picEl.classList.toggle(`fr-${f}`, state.frame === f);
  for (const c of CURTAINS) picEl.classList.toggle(`cur-${c}`, state.curtain === c);

  // Keep the motion classes; only the theme/backdrop part of the list changes.
  stage.classList.toggle('dark', state.theme !== 'light');
  stage.classList.toggle('light', state.theme === 'light');
  for (const k of BACKDROPS) stage.classList.toggle(`bg-${k}`, state.bg === k);
  for (const f of ['right', 'center', 'left']) stage.classList.toggle(`f-${f}`, state.focus === f);

  if (buttonEls.length !== state.buttons.length) rebuildStageButtons();
  paintStageButtons();
  eyebrowEl.hidden = !state.overlay;
  headEl.hidden = !state.overlay;
  hair.hidden = !state.overlay;

  eyebrowEl.textContent = state.eyebrow;
  const parts = res.options.name.split(/\s+/);
  const first = parts.shift();
  headEl.innerHTML = '';
  const em = document.createElement('em');
  em.textContent = first;
  headEl.append(em, document.createTextNode(` ${parts.join(' ')}`.trimEnd()));

  $('#meta').innerHTML = `Variant <b>${state.variant}</b>`;

  syncControls();
  layout();
  writeHash();
}

function syncControls() {
  const live = document.activeElement;
  if (live !== $('#name')) $('#name').value = state.name;
  if (live !== $('#initial')) $('#initial').value = state.initial;
  if (live !== $('#eyebrow')) $('#eyebrow').value = state.eyebrow;
  $('#accent').value = state.accent;
  $('#animate').checked = state.animate;
  $('#overlay').checked = state.overlay;
  $('#imgsize').value = String(state.imgsize);
  $('#imgsizeVal').textContent = `${state.imgsize}%`;
  $('#initialField').hidden = state.style !== 'monogram';
  $('#imageOpts').hidden = !imageUrl;
  document.querySelectorAll('.seg').forEach((seg) => {
    const key = seg.dataset.key;
    seg.querySelectorAll('button').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.v === state[key]));
    });
  });
  if ($('#btnList').children.length !== state.buttons.length) buildButtonRows();
  $('#addBtn').hidden = state.buttons.length >= MAX_BUTTONS;
}

/** Rows are rebuilt only when the count changes, so typing never loses focus. */
function buildButtonRows() {
  const list = $('#btnList');
  list.innerHTML = '';
  state.buttons.forEach((b, i) => {
    const row = document.createElement('div');
    row.className = 'btnrow';

    const label = document.createElement('input');
    label.type = 'text';
    label.value = b.label;
    label.placeholder = 'Label';
    label.setAttribute('aria-label', `Button ${i + 1} label`);
    label.addEventListener('input', () => {
      state.buttons[i].label = clean(label.value);
      paintStageButtons();
      layout();
      writeHash();
    });

    const kill = document.createElement('button');
    kill.type = 'button';
    kill.className = 'kill';
    kill.textContent = '\u00d7';
    kill.setAttribute('aria-label', `Remove button ${i + 1}`);
    kill.addEventListener('click', () => {
      state.buttons.splice(i, 1);
      for (let k = i; k < MAX_BUTTONS; k++) delete state.pos[`b${k}`];
      rebuildStageButtons();
      buildButtonRows();
      render();
    });

    const url = document.createElement('input');
    url.type = 'text';
    url.className = 'url';
    url.value = b.url;
    url.placeholder = 'example.com';
    url.setAttribute('aria-label', `Button ${i + 1} link`);

    const err = document.createElement('p');
    err.className = 'note err';
    err.textContent = 'Only http, https and mailto links can be used.';
    err.hidden = !safeUrl(b.url).bad;

    url.addEventListener('input', () => {
      state.buttons[i].url = clean(url.value);
      err.hidden = !safeUrl(state.buttons[i].url).bad;
      paintStageButtons();
      writeHash();
    });

    row.append(label, kill, url, err);
    list.append(row);
  });
}

// --- dragging the components ------------------------------------------------------
let drag = null; // { id, el, x, y, left, top, moved }

stage.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.comp');
  if (!el || (e.pointerType === 'mouse' && e.button !== 0)) return;
  const s = stage.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  drag = {
    id: e.pointerId, el, x: e.clientX, y: e.clientY,
    left: r.left - s.left, top: r.top - s.top, moved: false,
  };
  // Capture up front so the pointer can leave the component mid-drag.
  el.setPointerCapture(e.pointerId);
});

stage.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  if (!drag.moved) {
    // A small threshold keeps a plain click on a button free to navigate.
    if (Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    drag.el.classList.add('dragging');
  }
  const s = stage.getBoundingClientRect();
  const r = drag.el.getBoundingClientRect();
  const x = Math.min(Math.max(0, s.width - r.width), Math.max(0, drag.left + dx));
  const y = Math.min(Math.max(0, s.height - r.height), Math.max(0, drag.top + dy));
  // Percentages of the stage, so the position survives a resize.
  state.pos[drag.el.dataset.id] = [x / s.width * 100, y / s.height * 100];
  applyPositions();
});

function endDrag(e) {
  if (!drag || e.pointerId !== drag.id) return;
  if (drag.el.hasPointerCapture(drag.id)) drag.el.releasePointerCapture(drag.id);
  if (drag.moved) {
    drag.el.classList.remove('dragging');
    writeHash();
  }
  // Cleared after the click event, which fires once the pointer is released.
  const was = drag;
  drag = null;
  if (was.moved) {
    justDragged = true;
    setTimeout(() => { justDragged = false; }, 0);
  }
}
let justDragged = false;
stage.addEventListener('pointerup', endDrag);
stage.addEventListener('pointercancel', endDrag);

// A drag that ends on a link must not follow it; a plain click still does.
stage.addEventListener('click', (e) => {
  if (justDragged && e.target.closest('.comp')) e.preventDefault();
});

// Double-click sends one component back to its Composition preset.
stage.addEventListener('dblclick', (e) => {
  const el = e.target.closest('.comp');
  if (!el) return;
  e.preventDefault();
  delete state.pos[el.dataset.id];
  applyPositions();
  writeHash();
});

// --- hover tilt + highlight -------------------------------------------------------
const MAX_SHIFT = 14; // px
const MAX_TILT = 3;   // deg

stage.addEventListener('pointermove', (e) => {
  if (reduced.matches) return;
  const r = stage.getBoundingClientRect();
  const nx = (e.clientX - r.left) / r.width - 0.5;  // -0.5 .. 0.5
  const ny = (e.clientY - r.top) / r.height - 0.5;
  stage.classList.add('hot');
  stage.style.setProperty('--tx', `${(nx * MAX_SHIFT * 2).toFixed(2)}px`);
  stage.style.setProperty('--ty', `${(ny * MAX_SHIFT * 2).toFixed(2)}px`);
  stage.style.setProperty('--ry', `${(nx * MAX_TILT * 2).toFixed(2)}deg`);
  stage.style.setProperty('--rx', `${(-ny * MAX_TILT * 2).toFixed(2)}deg`);
  stage.style.setProperty('--gx', `${(e.clientX - r.left).toFixed(1)}px`);
  stage.style.setProperty('--gy', `${(e.clientY - r.top).toFixed(1)}px`);
});

stage.addEventListener('pointerleave', () => {
  stage.classList.remove('hot');
  for (const v of ['--tx', '--ty', '--rx', '--ry']) stage.style.removeProperty(v);
});

// --- scroll reveal + parallax ------------------------------------------------------
let ticking = false;
function updateScroll() {
  if (reduced.matches) {
    stage.style.setProperty('--drift', '0px');
    return;
  }
  const r = stage.getBoundingClientRect();
  const vh = innerHeight || 1;
  // Gentle drift keyed to how far the stage centre is through the viewport.
  const centre = (r.top + r.height / 2) / vh;
  stage.style.setProperty('--drift', `${((0.5 - centre) * 22).toFixed(2)}px`);
}
function onScroll() {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => { ticking = false; updateScroll(); });
}
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', () => { onScroll(); layout(); }, { passive: true });

new IntersectionObserver((entries, obs) => {
  for (const en of entries) if (en.isIntersecting) { stage.classList.add('shown'); obs.unobserve(en.target); }
}, { threshold: 0.08 }).observe(stage);

// --- wiring -------------------------------------------------------------------
let debounce;
const soon = () => { clearTimeout(debounce); debounce = setTimeout(render, 120); };
$('#name').addEventListener('input', (e) => { state.name = e.target.value; state.variant = 0; soon(); });
$('#initial').addEventListener('input', (e) => { state.initial = e.target.value; soon(); });
$('#eyebrow').addEventListener('input', (e) => {
  state.eyebrow = e.target.value.slice(0, 120);
  eyebrowEl.textContent = state.eyebrow;
  layout();
  writeHash();
});
$('#accent').addEventListener('input', (e) => { state.accent = e.target.value; if (state.material !== 'custom') state.material = 'custom'; soon(); });
$('#imgsize').addEventListener('input', (e) => {
  state.imgsize = +e.target.value;
  $('#imgsizeVal').textContent = `${state.imgsize}%`;
  picEl.style.width = `${state.imgsize}%`;
  layout();
  writeHash();
});
$('#animate').addEventListener('change', (e) => { state.animate = e.target.checked; render(); });
$('#overlay').addEventListener('change', (e) => { state.overlay = e.target.checked; render(); });
$('#addBtn').addEventListener('click', () => {
  if (state.buttons.length >= MAX_BUTTONS) return;
  state.buttons.push({ label: 'Learn more', url: '' });
  rebuildStageButtons();
  buildButtonRows();
  render();
});
$('#reseed').addEventListener('click', () => { state.variant += 1; render(); });
$('#file').addEventListener('change', (e) => { setImage(e.target.files[0] || null); render(); });
$('#removeImage').addEventListener('click', () => {
  setImage(null);
  $('#file').value = '';
  render();
});
// The natural height is only known once the file has decoded.
$('#shot').addEventListener('load', layout);
$('#download').addEventListener('click', () => {
  if (!last) return;
  const blob = new Blob([last.svg], { type: 'image/svg+xml' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `signature-${last.options.nameKey.replace(/[^a-z0-9]+/g, '-')}-${last.options.style}-${last.options.theme}.svg`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
document.querySelectorAll('.seg').forEach((seg) => {
  seg.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    state[seg.dataset.key] = b.dataset.v;
    // Picking a Composition preset discards every custom position.
    if (seg.dataset.key === 'focus') state.pos = {};
    render();
  });
});
reduced.addEventListener('change', render);
// A link pasted into an already-open tab should apply, not sit there inert.
// writeHash() uses replaceState, which fires no hashchange, so this cannot loop.
addEventListener('hashchange', () => {
  Object.assign(state, defaults, { buttons: defaultButtons(), pos: {} }, readHash());
  rebuildStageButtons();
  buildButtonRows();
  render();
});

rebuildStageButtons();
buildButtonRows();
render();
// Web fonts land after first paint and change every measurement.
if (document.fonts) document.fonts.ready.then(layout).catch(() => {});
