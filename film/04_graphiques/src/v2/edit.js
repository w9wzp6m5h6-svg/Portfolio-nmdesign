/**
 * 10 — CUT. Les coulisses de ce film-ci : sa propre timeline de montage.
 * Les plans, les titres des pistes, la forme d'onde réelle de la musique,
 * les effets sonores, la grille des mesures (152 BPM) et le drop.
 * La tête de lecture rembobine tout ce qu'on vient de voir (vignettes
 * tirées du film lui-même), puis tout se replie sur elle : elle devient
 * le premier jambage du N (finale.js).
 */
import { W, H, C, E, inv, clamp, lerp, rgba, font, TL, FPS, loadImage } from '../lib.js';
import { EV, BAR, CUE, hit, chap, energyAt } from './util.js';
import { MONO_N } from './finale.js';

const CH = chap('edit');
export const span = [CH.start, CH.end];
const T0 = CH.start, T1 = CH.end, T_COL = CUE.collapse;
const FILM_END = T0;                                 // on rembobine ce qui précède
const THUMB_STEP = 0.5;
const THUMBS = [];
const COL = {
  intro: '#4a3424', dive: '#3a120a', night: '#7a4a1c', car: '#9d1f17', sound: '#c23a20', photo: '#2a4a6a',
  compo: '#c9e03a', digital: '#1b2bff', return: '#5a4630', interface: '#2b2c2f', form: '#1d3a4a', edit: '#26282c', finale: '#111',
};
const SFX = [...EV.whoosh, ...EV.impact, ...EV.shutter, ...EV.needle, ...EV.pass].map((e) => (typeof e === 'number' ? e : e.t));

export async function init() {
  const n = Math.floor(FILM_END / THUMB_STEP);
  await Promise.all(Array.from({ length: n + 1 }, (_, i) =>
    loadImage(`/film/05_montage/build/v2thumbs/t${String(i).padStart(3, '0')}.jpg`).then((im) => { THUMBS[i] = im; }).catch(() => { THUMBS[i] = null; })));
}
function thumbAt(s) { const i = clamp(Math.round(s / THUMB_STEP), 0, THUMBS.length - 1); return THUMBS[i]; }
function drawThumb(g, s, x, y, w, h) {
  const im = thumbAt(s);
  if (im) {
    const sc = Math.max(w / im.width, h / im.height);
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.drawImage(im, x + (w - im.width * sc) / 2, y + (h - im.height * sc) / 2, im.width * sc, im.height * sc);
    g.restore();
  } else {
    const c = TL.chapters.find((c) => s >= c.start && s < (c.cut ?? c.end));
    g.fillStyle = (c && COL[c.id]) || '#222'; g.fillRect(x, y, w, h);
  }
}
const fmt = (s) => { const m = Math.floor(s / 60), r = s - m * 60; return `${String(m).padStart(2, '0')}:${r.toFixed(2).padStart(5, '0')}`; };
const trackAt = (s) => TL.tracks.slice().reverse().find(([, a]) => s >= a) || TL.tracks[0];

export async function draw(g, t, p) {
  const u = t - T0;
  const col = E.inOut(inv(T_COL, T_COL + 0.4, t));            // tout se replie sur la tête de lecture
  g.fillStyle = '#0d0e10'; g.fillRect(0, 0, W, H);
  const enter = E.out(inv(T0, T0 + 0.3, t));
  const film = lerp(0.5, FILM_END, E.inOut(inv(T0 + 0.2, T_COL - 0.1, t)));
  const zoomOut = E.inOut(inv(T0, T0 + 1.4, t));
  const span_ = lerp(7, FILM_END + 1, zoomOut);
  const x0 = 72, x1 = W - 72, tw = x1 - x0;
  const v0 = clamp(film - span_ / 2, 0, Math.max(0, FILM_END + 1 - span_));
  const tx = (s) => x0 + ((s - v0) / span_) * tw;
  const px = tx(film);
  const squeeze = (x) => lerp(x, px, col);
  const fade = 1 - inv(T_COL + 0.15, T_COL + 0.45, t);
  g.globalAlpha = enter * fade;

  // moniteur : l'image du film sous la tête de lecture
  const vw = 460, vh = Math.round((vw * 16) / 9), vx = (W - vw) / 2, vy = 300;
  g.fillStyle = '#000'; g.fillRect(vx - 6, vy - 6, vw + 12, vh + 12);
  drawThumb(g, film, vx, vy, vw, vh);
  g.strokeStyle = rgba(C.bone, 0.18); g.lineWidth = 2; g.strokeRect(vx - 6, vy - 6, vw + 12, vh + 12);
  font(g, { size: 22, family: 'mono', spacing: 2 }); g.textBaseline = 'middle';
  g.fillStyle = C.bone; g.fillText(fmt(film), vx, vy + vh + 36);
  const [tn, ta] = trackAt(film); const ti = TL.tracks.findIndex(([n]) => n === tn);
  g.textAlign = 'right'; g.fillStyle = C.fog;
  g.fillText(`${String(ti + 1).padStart(2, '0')} ${tn.toUpperCase()}`, vx + vw, vy + vh + 36); g.textAlign = 'left';
  font(g, { size: 18, family: 'mono', spacing: 3 }); g.fillStyle = C.fog2;
  g.fillText('NM — VOL. 01 · EDIT · 152 BPM', vx, vy - 34);

  // pistes
  const TY = 1290;
  const rows = [['T', TY, 30], ['V1', TY + 42, 74], ['A1', TY + 128, 72], ['A2', TY + 212, 28]];
  font(g, { size: 15, family: 'mono', spacing: 1.5 });
  for (const [name, y, h] of rows) {
    g.fillStyle = rgba(C.bone, 0.04); g.fillRect(x0, y, tw, h);
    g.fillStyle = C.fog2; g.fillText(name, 26, y + h / 2);
  }
  g.save(); g.beginPath(); g.rect(x0, TY - 50, tw, 300); g.clip();
  // grille des mesures + drop
  g.strokeStyle = rgba(C.bone, 0.16); g.fillStyle = C.fog; g.lineWidth = 1;
  for (let b = 0; b * BAR <= FILM_END + 1; b++) {
    const x = squeeze(tx(b * BAR));
    g.beginPath(); g.moveTo(x, TY - 24); g.lineTo(x, TY + 240); g.stroke();
    if (span_ < 30 || b % 2 === 0) g.fillText(String(b + 1), x + 4, TY - 32);
  }
  { const x = squeeze(tx(CUE.drop)); g.fillStyle = C.accent; g.fillRect(x - 1, TY - 46, 3, 286); g.fillText('DROP', x + 6, TY - 46 + 8); }
  // titres (pistes du « disque »)
  TL.tracks.forEach(([name, a], i) => {
    const b = TL.tracks[i + 1] ? TL.tracks[i + 1][1] : FILM_END;
    const xa = squeeze(tx(a)), xb = squeeze(tx(b));
    g.fillStyle = rgba(C.accent, 0.8); g.fillRect(xa + 1, TY + 3, Math.max(1, xb - xa - 2), 24);
    if (xb - xa > 120) { g.fillStyle = C.ink; font(g, { size: 13, family: 'mono', spacing: 1 }); g.fillText(`${String(i + 1).padStart(2, '0')} ${name}`.slice(0, Math.floor((xb - xa - 10) / 9)), xa + 8, TY + 16); }
  });
  // V1 : les séquences, avec vignettes
  TL.chapters.forEach((c) => {
    const b0 = Math.min(c.cut ?? c.end, FILM_END);
    if (c.start >= FILM_END) return;
    const a = squeeze(tx(c.start)), b = squeeze(tx(b0));
    if (b < x0 - 10 || a > x1 + 10) return;
    const y = TY + 42, h = 74;
    g.fillStyle = COL[c.id] || '#333'; g.fillRect(a + 1, y, Math.max(1, b - a - 2), h);
    for (let x = a + 3; x < b - 40; x += 46) drawThumb(g, c.start + ((x - a) / Math.max(1, b - a)) * (b0 - c.start), x, y + 3, 42, h - 6);
  });
  // A1 : la forme d'onde réelle de la musique
  const n = Math.min(300, Math.floor(tw / 3));
  g.fillStyle = rgba('#8fb2ff', 0.85);
  for (let i = 0; i < n; i++) {
    const s = v0 + (i / n) * span_;
    if (s > FILM_END) break;
    const e = energyAt(s), h = Math.min(34, e * 120);
    g.fillRect(squeeze(x0 + (i / n) * tw), TY + 164 - h, 2, h * 2);
  }
  // A2 : effets sonores (whoosh, impacts, obturateurs, aiguille…)
  g.fillStyle = rgba(C.bone, 0.6);
  for (const s of SFX) { if (s > FILM_END) continue; const x = squeeze(tx(s)); if (x > x0 && x < x1) g.fillRect(x - 5, TY + 217, 10, 18); }
  g.restore();
  g.globalAlpha = 1;

  // tête de lecture : elle survit au repli et devient le premier jambage du N
  const toN = E.inOut(inv(T_COL + 0.3, T1, t));
  const hx = lerp(px, MONO_N.x, toN);
  const ya = lerp(TY - 50, MONO_N.y0, toN), yb = lerp(TY + 250, MONO_N.y1, toN);
  const lw = lerp(3, MONO_N.w, toN);
  g.fillStyle = col > 0.5 ? C.bone : C.accent;
  g.fillRect(hx - lw / 2, ya, lw, yb - ya);
  if (col < 0.5) { g.beginPath(); g.moveTo(hx - 12, ya); g.lineTo(hx + 12, ya); g.lineTo(hx, ya + 16); g.closePath(); g.fill(); }

  const scrub = hit(t, EV.whoosh, 8);
  p.ca = 1.2 + 3 * col + 2 * scrub; p.zoom = 0.06 * Math.sin(Math.PI * col);
  p.center = [px / W, (TY + 100) / H];
  p.bloom = 0.16; p.vig = 0.34; p.grain = 0.045;
}
