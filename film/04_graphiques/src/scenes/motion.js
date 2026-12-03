/**
 * 06 — MOTION. Les couleurs fondent dans Afterimage (la vraie pièce GLSL de
 * Noah, rejouée image par image), puis le moteur Oscillo écrit « MOTION » au
 * rythme de la musique, puis la timeline de montage… de ce film : la tête
 * de lecture rembobine tout le film en accéléré, et devient une ligne.
 */
import ev from '../../../05_montage/build/score_events.json';
import { Afterimage } from '../../../../src/project/live/afterimage.js';
import { drawSignalMark } from '../../../../src/project/live/oscillo.js';
import { W, H, C, E, inv, clamp, lerp, chapterLabel, caption, CHAP, TL, FPS, work, im, cover, rgba, font, loadImage, TAU, NM_POINTS, strokePartial } from '../lib.js';

const CH = CHAP.motion;
export const span = [CH.start - 0.35, CH.end];
const T0 = CH.start;
const T_OSC = T0 + 2.0, T_TL = T0 + 3.0, T_COL = CUE_COLLAPSE();
function CUE_COLLAPSE() { return TL.cues.collapse; }
const ENERGY = ev.energy;
const energyAt = (t) => ENERGY[clamp(Math.round(t * FPS), 0, ENERGY.length - 1)] || 0;

/* ---------- Afterimage : simulation pas à pas, reproductible ---------- */
const SIM_START = Math.round((T0 - 1.0) * FPS);
let piece = null, simFrame = -1, host = null;
function makePiece() {
  if (piece) piece.destroy();
  piece = new Afterimage(host, { scale: 1 });
  piece.setStudy(1);
  piece.time = 4.0;
  simFrame = SIM_START - 1;
}
function stepTo(frame) {
  if (!piece || frame < simFrame) makePiece();
  while (simFrame < frame) {
    simFrame++;
    const tt = simFrame / FPS;
    if (Math.abs(tt - (T0 + 0.9)) < 0.5 / FPS) piece.setStudy(0);
    const k = (tt - T0);
    piece.mouseGoal.set(0.5 + 0.32 * Math.sin(k * 1.9), 0.5 + 0.25 * Math.cos(k * 1.3));
    piece.pushGoal = 1;
    piece.frame(1 / FPS);
  }
}

/* ---------- vignettes de la timeline (le film lui-même) ---------- */
const CLIPS = [
  { id: 'act1', label: 'LIVING ROOM — POV', a: 0, b: 8.82, col: '#3b3046' },
  ...TL.chapters.map((c) => ({ id: c.id, label: (c.label || { transition: 'Into the screen', spark: 'The spark', finale: 'Signature' }[c.id]).toUpperCase().replace('—', '·'), a: c.start, b: c.end })),
];
const CLIP_COL = { transition: '#f3f2ee', spark: '#ff4f2b', inspiration: '#8f949b', type: '#edebe5', interface: '#1b2bff', form: '#9d1f17', colour: '#e6ff3b', motion: '#2b4bff', finale: '#0b0b0c' };
const THUMB = {
  act1: ['/film/05_montage/build/act1/0060.jpg', '/film/05_montage/build/act1/0280.jpg'],
  transition: ['/film/05_montage/build/board.png'],
  spark: ['/media/works/afterimage/art_a-800.webp'],
  inspiration: ['/media/works/stride/shoe_detail-800.webp', '/media/works/rooms/interior_chair-800.webp'],
  type: [null],
  interface: ['/media/works/screens/ui_stride_m-800.webp', '/media/works/screens/ui_opale_m-800.webp', '/media/works/screens/ui_oscillo_m-800.webp'],
  form: ['/media/works/stride/shoe_cover-800.webp', '/media/works/vanta/car_wheel-800.webp', '/media/works/opale/glasses_front-800.webp'],
  colour: [null],
  motion: ['/media/works/afterimage/art_b-800.webp', '/media/works/oscillo/osc_cover-800.webp'],
  finale: [null],
};
const TIMG = {};

export async function init() {
  host = document.createElement('canvas');
  Object.assign(host.style, { position: 'fixed', left: '-5000px', top: '0', width: `${W / 2}px`, height: `${H / 2}px` });
  document.body.appendChild(host);
  for (const [k, list] of Object.entries(THUMB)) TIMG[k] = await Promise.all(list.map((u) => (u ? loadImage(u) : null)));
}

function fmtTC(s) {
  const f = Math.floor((s % 1) * FPS), ss = Math.floor(s) % 60, mm = Math.floor(s / 60);
  return `00:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}:${String(f).padStart(2, '0')}`;
}

function drawThumb(g, id, film, x, y, w, h) {
  const list = TIMG[id] || [null];
  const c = CLIPS.find((q) => q.id === id);
  const k = clamp((film - c.a) / (c.b - c.a));
  const img = list[Math.min(list.length - 1, Math.floor(k * list.length))];
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  if (img) cover(g, img, x, y, w, h, { fx: id === 'transition' ? 0.5 : 0.5 });
  else if (id === 'type') { g.fillStyle = C.bone; g.fillRect(x, y, w, h); font(g, { size: w * 0.42, family: 'display', weight: 800, stretch: 'expanded' }); g.fillStyle = C.ink; g.textAlign = 'center'; g.fillText('Aa', x + w / 2, y + h * 0.58); g.textAlign = 'left'; }
  else if (id === 'colour') { ['#ff5a4e', '#9d1f17', '#9c7a44', '#b0532d', '#ffb547', '#1b2bff', '#e6ff3b'].forEach((col, i, arr) => { g.fillStyle = col; g.fillRect(x, y + (h / arr.length) * i, w, h / arr.length + 1); }); }
  else { g.fillStyle = C.ink; g.fillRect(x, y, w, h); g.strokeStyle = C.bone; g.lineWidth = Math.max(2, w * 0.02); g.save(); g.translate(x + w * 0.3, y + h * 0.42); g.scale(w * 0.0033, w * 0.0033); strokePartial(g, NM_POINTS, 1); g.restore(); }
  g.restore();
}

/* ---------- dessin ---------- */
export function draw(g, t, p, frame) {
  if (t < T_OSC) return drawAfterimage(g, t, p, frame);
  if (t < T_TL) return drawOscillo(g, t, p);
  return drawTimeline(g, t, p);
}

function drawAfterimage(g, t, p, frame) {
  stepTo(frame);
  const a = E.inOut(inv(T0 - 0.35, T0 + 0.1, t));
  g.globalAlpha = a;
  // étalonnage : la pièce est pensée pour un écran sombre, on la remonte pour le Reel
  g.filter = 'brightness(1.9) contrast(1.12) saturate(1.15)';
  g.drawImage(host, 0, 0, W, H);
  g.filter = 'none';
  g.globalAlpha = 1;
  chapterLabel(g, CH.label, t, T0 + 0.2, T_TL + 2.0);
  caption(g, 'Afterimage — generative light study · GLSL', t, T0 + 0.35, T_OSC - 0.05, { y: 1470 });
  p.bloom = 0.3; p.bloomThr = 0.5; p.vig = 0.3; p.ca = 2;
}

function drawOscillo(g, t, p) {
  const u = t - T_OSC;
  const e = energyAt(t);
  g.fillStyle = '#1b2bff'; g.fillRect(0, 0, W, H);
  const enter = E.out(inv(0, 0.25, u));
  drawSignalMark(g, 50, 690, W - 100, 420, { text: 'MOTION', freq: 0.25 + e * 1.6, amp: 0.12 + e * 2.6 * enter, t: t * 1.6, color: '#f3f1ea', accent: '#e6ff3b', rows: 38 });
  font(g, { size: 20, family: 'mono', spacing: 3 });
  g.fillStyle = '#f3f1ea'; g.textBaseline = 'middle';
  g.fillText('OSCILLO ENGINE — LIVE SIGNAL', 64, 320);
  g.fillStyle = '#e6ff3b';
  g.fillText(`F ${Math.round(40 + e * 900)} HZ   A ${Math.round(e * 300)}%`, 64, 1280);
  chapterLabel(g, CH.label, t, T0 + 0.2, T_TL + 2.0, { color: '#f3f1ea' });
  caption(g, 'Oscillo — the identity is a signal', t, T_OSC + 0.1, T_TL - 0.05, { y: 1470, color: '#f3f1ea' });
  p.bloom = 0.12; p.vig = 0.28; p.ca = 1.6; p.flash = 0.25 * Math.exp(-u * 12);
}

function drawTimeline(g, t, p) {
  const u = t - T_TL;
  const col = E.inOut(inv(T_COL, T_COL + 0.55, t));        // effondrement final
  g.fillStyle = '#0d0e10'; g.fillRect(0, 0, W, H);
  const enter = E.out(inv(0, 0.35, u));
  // la tête de lecture rembobine le film entier
  const film = lerp(0, TL.duration, E.inOut(inv(0.15, T_COL - T_TL, u)));
  // zoom de la timeline : d'abord serré autour de la tête, puis le film entier
  const zoomOut = E.inOut(inv(0.0, 1.2, u));
  const span_ = lerp(9, TL.duration, zoomOut);
  const x0 = 72, x1 = W - 72, tw = x1 - x0;
  const v0 = clamp(film - span_ / 2, 0, TL.duration - span_);
  const tx = (s) => x0 + ((s - v0) / span_) * tw;
  const squeeze = (x) => lerp(x, tx(film), col);           // tout se replie sur la tête
  const fade = 1 - inv(T_COL, T_COL + 0.35, t);
  g.globalAlpha = enter * fade;

  // moniteur : l'image du film sous la tête
  const vw = 500, vh = Math.round(vw * 16 / 9), vx = (W - vw) / 2, vy = 250;
  const curClip = CLIPS.slice().reverse().find((c) => film >= c.a) || CLIPS[0];
  g.fillStyle = '#000'; g.fillRect(vx - 6, vy - 6, vw + 12, vh + 12);
  drawThumb(g, curClip.id, film, vx, vy, vw, vh);
  g.strokeStyle = rgba(C.bone, 0.18); g.lineWidth = 2; g.strokeRect(vx - 6, vy - 6, vw + 12, vh + 12);
  font(g, { size: 22, family: 'mono', spacing: 2 });
  g.fillStyle = C.bone; g.textBaseline = 'middle';
  g.fillText(fmtTC(film), vx, vy + vh + 36);
  g.textAlign = 'right'; g.fillStyle = C.fog;
  g.fillText(curClip.label.split('·').pop().trim(), vx + vw, vy + vh + 36); g.textAlign = 'left';

  // pistes
  const TY = 1250;
  const tracks = [['V2', TY, 34], ['V1', TY + 48, 70], ['A1', TY + 132, 70], ['A2', TY + 216, 30]];
  font(g, { size: 15, family: 'mono', spacing: 1.5 });
  for (const [name, y, h] of tracks) {
    g.fillStyle = rgba(C.bone, 0.04); g.fillRect(x0, y, tw, h);
    g.fillStyle = C.fog2; g.fillText(name, 30, y + h / 2);
  }
  g.save(); g.beginPath(); g.rect(x0, TY - 40, tw, 300); g.clip();
  // règle
  g.fillStyle = C.fog; g.strokeStyle = rgba(C.bone, 0.2);
  for (let s = 0; s <= TL.duration; s += span_ > 20 ? 5 : 1) {
    const x = squeeze(tx(s));
    g.beginPath(); g.moveTo(x, TY - 22); g.lineTo(x, TY - 10); g.stroke();
    if (s % 10 === 0) g.fillText(`${s}s`, x + 4, TY - 28);
  }
  // V1 : les séquences du film (avec vignettes quand on est serré)
  for (const c of CLIPS) {
    const a = squeeze(tx(c.a)), b = squeeze(tx(c.b));
    if (b < x0 - 10 || a > x1 + 10) continue;
    const y = TY + 48, h = 70;
    g.fillStyle = c.col || CLIP_COL[c.id] || '#333';
    g.fillRect(a + 1, y, Math.max(1, b - a - 2), h);
    if (b - a > 90) drawThumb(g, c.id, (c.a + c.b) / 2, a + 3, y + 3, Math.min(54, b - a - 6), h - 6);
    if (b - a > 150) {
      const lum = ['transition', 'type', 'colour'].includes(c.id);
      g.fillStyle = lum ? C.ink : C.bone;
      font(g, { size: 13, family: 'mono', spacing: 1 });
      g.fillText(c.label.slice(0, Math.floor((b - a - 70) / 9)), a + 62, y + h / 2);
    }
  }
  // V2 : titres
  TL.chapters.filter((c) => c.label).forEach((c) => {
    const a = squeeze(tx(c.start + 0.3)), b = squeeze(tx(c.end - 0.4));
    g.fillStyle = rgba(C.accent, 0.75); g.fillRect(a, TY + 4, Math.max(1, b - a), 26);
  });
  // A1 : la vraie forme d'onde de la musique du film
  const n = Math.min(240, Math.floor(tw / 3));
  g.fillStyle = rgba('#8fb2ff', 0.85);
  for (let i = 0; i < n; i++) {
    const s = v0 + (i / n) * span_;
    const e = ENERGY[clamp(Math.round(s * FPS), 0, ENERGY.length - 1)] || 0;
    const h = Math.min(32, e * 120);
    const x = squeeze(x0 + (i / n) * tw);
    g.fillRect(x, TY + 167 - h, 2, h * 2);
  }
  // A2 : effets sonores
  g.fillStyle = rgba(C.bone, 0.55);
  for (const s of [...ev.whoosh, ...ev.impact]) { const x = squeeze(tx(s)); if (x > x0 && x < x1) g.fillRect(x - 6, TY + 222, 12, 18); }
  g.restore();
  g.globalAlpha = 1;

  // tête de lecture → elle deviendra le premier trait du monogramme
  const hx = tx(film);
  const final = finaleStroke();
  const k = E.inOut(inv(T_COL + 0.15, CH.end, t));
  const X = lerp(hx, final.x, k), Ya = lerp(TY - 40, final.y0, k), Yb = lerp(TY + 260, final.y1, k);
  g.strokeStyle = k > 0.5 ? C.bone : C.accent;
  g.lineWidth = lerp(3, final.w, k);
  g.lineCap = k > 0.5 ? 'square' : 'butt';
  g.beginPath(); g.moveTo(X, Ya); g.lineTo(X, Yb); g.stroke();
  if (k < 0.5) { g.fillStyle = C.accent; g.beginPath(); g.moveTo(X - 12, Ya - 16); g.lineTo(X + 12, Ya - 16); g.lineTo(X, Ya); g.fill(); }

  chapterLabel(g, CH.label, t, T0 + 0.2, T_TL + 2.0);
  caption(g, 'Editing — this film, scrubbed from the first frame', t, T_TL + 0.3, T_COL - 0.1, { y: 205, x: 90, size: 19, color: C.fog });
  p.bloom = 0.1; p.vig = 0.3; p.ca = 1.2;
}

/** géométrie du premier trait du monogramme final (voir finale.js) */
export function finaleStroke() { return { x: 320, y0: 700, y1: 700 + 100 * 3.667, w: 22 }; }
