/**
 * Outils partagés du film : maths, courbes, hasard reproductible, typo, images.
 * Tout est fonction du temps : une image du film ne dépend que de t.
 */
import timeline1 from '../../05_montage/timeline.json';
import timeline2 from '../../05_montage/timeline_v2.json';

/** index.html = V1 « Inside the Creative Mind » ; v2.html = V2 « Creative Universe ». */
export const VERSION = typeof location !== 'undefined' && /v2\.html$/.test(location.pathname) ? 2 : 1;
const timeline = VERSION === 2 ? timeline2 : timeline1;
export const TL = timeline;
export const W = timeline.width;
export const H = timeline.height;
export const FPS = timeline.fps;
export const BEAT = 60 / timeline.bpm;
export const BAR = BEAT * 4;
export const DROP = timeline.drop;
export const CUE = timeline.cues;
export const CHAP = Object.fromEntries(timeline.chapters.map((c) => [c.id, c]));

/* ---------- palette : celle du site + celles des projets ---------- */
export const C = {
  ink: '#0b0b0c', graphite: '#131416', graphite2: '#1b1d20', graphite3: '#26282c',
  bone: '#edebe5', boneDim: '#c9c7c1', fog: '#8f949b', fog2: '#61656c', accent: '#ff4f2b',
};
export const PALETTES = [
  { project: 'Stride', colors: [['Ink', '#0c0c0d'], ['Graphite', '#1b1d20'], ['Bone', '#edebe5'], ['Coral', '#ff5a4e']] },
  { project: 'Vanta', colors: [['Void', '#080708'], ['Carmine', '#9d1f17'], ['Pearl', '#d9d6d2'], ['Graphite', '#2b2c2f']] },
  { project: 'Maison Opale', colors: [['Paper', '#efe9df'], ['Sand', '#d8cfc1'], ['Ink', '#1d1a16'], ['Brass', '#9c7a44']] },
  { project: 'Quiet Rooms', colors: [['Lime plaster', '#e4ddd3'], ['Stone', '#bdb4a7'], ['Umber', '#23201c'], ['Terracotta', '#b0532d']] },
  { project: 'Afterimage', colors: [['Night', '#050506'], ['Ember', '#7a1f08'], ['Glow', '#ffc98a'], ['Amber', '#ffb547']] },
  { project: 'Oscillo', colors: [['Signal Blue', '#1b2bff'], ['Volt', '#e6ff3b'], ['Paper', '#f3f1ea'], ['Night', '#0a0b1e']] },
];
/** Couleurs « saveur » des éclosions (les accents des projets). */
export const FLAVOURS = ['#ff5a4e', '#ff4f2b', '#ffb547', '#e6ff3b', '#2b4bff', '#1b2bff', '#9d1f17', '#b0532d', '#a9dcff', '#9c7a44', '#ffc98a', '#edebe5'];

/* ---------- maths ---------- */
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const inv = (a, b, x) => clamp((x - a) / (b - a));
export const smooth = (a, b, x) => { const t = inv(a, b, x); return t * t * (3 - 2 * t); };
export const TAU = Math.PI * 2;

/** cubic-bezier → fonction de t (Newton), pour reprendre les courbes du site. */
export function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (t) => ((ax * t + bx) * t + cx) * t;
  const sy = (t) => ((ay * t + by) * t + cy) * t;
  const dx = (t) => (3 * ax * t + 2 * bx) * t + cx;
  return (x) => {
    if (x <= 0) return 0; if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) { const e = sx(t) - x; const d = dx(t); if (Math.abs(e) < 1e-5 || !d) break; t -= e / d; }
    return sy(clamp(t));
  };
}
export const E = {
  out: bezier(0.16, 1, 0.3, 1),          // --ease-out du site (arrivées)
  inOut: bezier(0.76, 0, 0.24, 1),       // --ease-in-out du site (transitions)
  soft: bezier(0.33, 1, 0.68, 1),
  out3: (t) => 1 - Math.pow(1 - clamp(t), 3),
  in3: (t) => Math.pow(clamp(t), 3),
  in2: (t) => Math.pow(clamp(t), 2),
  inOut3: (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
  outExpo: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * clamp(t))),
  inExpo: (t) => (t <= 0 ? 0 : Math.pow(2, 10 * clamp(t) - 10)),
  outBack: (t) => { const c1 = 1.4, c3 = c1 + 1; t = clamp(t); return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
};

/** Générateur pseudo-aléatoire reproductible (mulberry32). */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function hash1(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
export function vnoise(x) { const i = Math.floor(x), f = x - i; const u = f * f * (3 - 2 * f); return lerp(hash1(i), hash1(i + 1), u) * 2 - 1; }

/** Enveloppe d'impulsion : 1 au moment de l'événement, décroissance exponentielle. */
export function pulse(t, times, decay = 8) {
  let v = 0;
  for (const e of times) { const d = t - e; if (d >= 0 && d < 2) v = Math.max(v, Math.exp(-d * decay)); }
  return v;
}

/* ---------- typo ---------- */
export const F = {
  display: '"Archivo Variable", Archivo, sans-serif',
  serif: '"Instrument Serif", serif',
  sans: '"Inter Tight Variable", sans-serif',
  mono: '"Geist Mono Variable", monospace',
};
export function font(g, { size = 32, family = 'mono', weight = 400, italic = false, stretch = 'normal', spacing = 0 } = {}) {
  g.font = `${italic ? 'italic ' : ''}${weight} ${stretch === 'expanded' ? 'expanded ' : ''}${size}px ${F[family] || family}`;
  if ('fontStretch' in g) g.fontStretch = stretch;
  if ('letterSpacing' in g) g.letterSpacing = `${spacing}px`;
}

/** Libellé mono façon site (« 01 — Inspiration »), révélé de gauche à droite. */
export function chapterLabel(g, text, t, tin, tout, { x = 64, y = 170, color = C.bone } = {}) {
  if (!text) return;
  const a = inv(tin, tin + 0.5, t) * (1 - inv(tout - 0.35, tout, t));
  if (a <= 0) return;
  g.save();
  font(g, { size: 24, family: 'mono', weight: 400, spacing: 3 });
  g.textBaseline = 'middle';
  const [num, ...rest] = text.split(' — ');
  const label = `${num}  —  ${rest.join(' — ').toUpperCase()}`;
  const w = g.measureText(label).width + 40;
  const reveal = E.out(inv(tin, tin + 0.7, t));
  g.beginPath(); g.rect(x - 4, y - 30, (w + 8) * reveal, 60); g.clip();
  g.globalAlpha = a;
  g.fillStyle = C.accent;
  g.beginPath(); g.arc(x + 6, y, 6, 0, TAU); g.fill();
  g.fillStyle = color;
  g.fillText(label, x + 26, y + 1);
  g.restore();
}

/** Légende projet (bas d'image, dans la zone sûre Reels). */
export function caption(g, text, t, tin, tout, { x = 64, y = 1470, color = C.bone, size = 22 } = {}) {
  const a = inv(tin, tin + 0.25, t) * (1 - inv(tout - 0.2, tout, t));
  if (a <= 0) return;
  g.save();
  g.globalAlpha = a * 0.9;
  font(g, { size, family: 'mono', spacing: 2.5 });
  g.textBaseline = 'middle';
  g.fillStyle = color;
  g.fillText(text.toUpperCase(), x, y);
  g.restore();
}

/* ---------- images ---------- */
const cache = new Map();
export function loadImage(url) {
  if (cache.has(url)) return cache.get(url);
  const p = new Promise((res, rej) => {
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('image ' + url));
    im.src = url;
  });
  cache.set(url, p);
  return p;
}
export const IMG = {};
/** Charge un visuel du portfolio : work('stride/shoe_cover', 2200) */
export async function work(key, width = 1400) {
  const url = `/media/works/${key}-${width}.webp`;
  IMG[`${key}@${width}`] = await loadImage(url);
  return IMG[`${key}@${width}`];
}
export const im = (key, width = 1400) => IMG[`${key}@${width}`];

/** Dessine une image en « cover » dans un rectangle, avec point focal et zoom. */
export function cover(g, img, x, y, w, h, { fx = 0.5, fy = 0.5, zoom = 1, alpha = 1 } = {}) {
  if (!img) return;
  const s = Math.max(w / img.width, h / img.height) * zoom;
  const dw = img.width * s, dh = img.height * s;
  const dx = x + (w - dw) * fx, dy = y + (h - dh) * fy;
  g.save();
  g.globalAlpha *= alpha;
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.drawImage(img, dx, dy, dw, dh);
  g.restore();
}

export function rrect(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

export function hexToRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgba(h, a) { const [r, g, b] = hexToRgb(h); return `rgba(${r},${g},${b},${a})`; }
export function mixHex(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], t))).join(',')})`;
}

/** Monogramme NM : un seul trait continu (même tracé que le site). */
export const NM_POINTS = [[0, 100], [0, 0], [60, 100], [60, 0], [90, 60], [120, 0], [120, 100]];
export function polyLength(pts) {
  let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L;
}
/** Trace la polyligne jusqu'à la fraction `p` de sa longueur. */
export function strokePartial(g, pts, p) {
  const L = polyLength(pts) * clamp(p);
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const l = Math.hypot(x1 - x0, y1 - y0);
    if (acc + l >= L) { const k = (L - acc) / l; g.lineTo(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k); break; }
    g.lineTo(x1, y1); acc += l;
  }
  g.stroke();
}
