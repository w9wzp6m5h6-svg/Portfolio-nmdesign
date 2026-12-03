/**
 * 02 — TYPE & COMPOSITION. Contrepoint minimaliste : papier os, encre noire.
 * La grille se trace, le « Aa » passe par les quatre familles du site (avec
 * leurs vrais rôles), les lignes de métrique apparaissent, puis une phrase de
 * Noah (étude de cas Maison Opale) se compose sur la grille.
 * Sortie : la page s'ouvre en deux le long d'une colonne.
 */
import { W, H, C, E, inv, clamp, lerp, font, chapterLabel, CHAP, rgba } from '../lib.js';

const CH = CHAP.type;
export const span = [CH.start, CH.end];
const T0 = CH.start;
const M = 72, COLS = 12, GW = W - 2 * M;
const FACES = [
  { t: 0.0, family: 'display', weight: 800, stretch: 'expanded', size: 520, label: 'ARCHIVO EXPANDED — 800 — DISPLAY' },
  { t: 0.5, family: 'serif', weight: 400, italic: true, size: 660, label: 'INSTRUMENT SERIF — ITALIC — EDITORIAL' },
  { t: 1.0, family: 'mono', weight: 400, size: 560, label: 'GEIST MONO — 400 — METADATA' },
  { t: 1.5, family: 'sans', weight: 500, size: 600, label: 'INTER TIGHT — 500 — INTERFACE' },
];
const LINES = [
  { text: 'Luxury is', family: 'display', weight: 800, stretch: 'expanded', y: 820, at: 2.15 },
  { text: 'the confidence', family: 'serif', italic: true, y: 980, at: 2.4 },
  { text: 'to show less.', family: 'display', weight: 800, stretch: 'expanded', y: 1130, at: 2.65 },
];

function fitSize(g, line, maxW) {
  let s = 200;
  font(g, { ...line, size: s });
  const w = g.measureText(line.text).width;
  return Math.min(s * (maxW / w), line.family === 'serif' ? 190 : 170);
}

export function draw(g, t, p) {
  const u = t - T0;
  g.fillStyle = C.bone; g.fillRect(0, 0, W, H);

  // grille 12 colonnes + ligne de base
  g.save();
  for (let i = 0; i <= COLS; i++) {
    const x = M + (GW / COLS) * i;
    const k = E.out(inv(0.05 + i * 0.025, 0.65 + i * 0.025, u));
    g.strokeStyle = rgba(C.ink, i === 0 || i === COLS ? 0.22 : 0.1);
    g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H * k); g.stroke();
  }
  const bl = inv(0.3, 0.9, u) * (1 - inv(3.6, 3.9, u));
  g.strokeStyle = rgba(C.ink, 0.05 * bl);
  for (let y = 48; y < H; y += 48) { g.beginPath(); g.moveTo(M, y); g.lineTo(W - M, y); g.stroke(); }
  g.restore();

  // « Aa » : arrive de la carte précédente (plein cadre) et se pose
  const comp = E.inOut(inv(1.95, 2.45, u));            // passage à la composition
  const face = [...FACES].reverse().find((f) => u >= f.t) || FACES[0];
  const fi = FACES.indexOf(face);
  const bump = Math.exp(-(u - face.t) * 14);
  const land = E.out(inv(0, 0.45, u));
  const baseY = lerp(1280, 1010, land);
  const sz0 = face.size * lerp(1.9, 1, land) * (1 + 0.04 * bump);
  const aa = {
    x: lerp(W / 2, M + 4, comp), y: lerp(baseY, 400, comp),
    size: lerp(sz0, 150 * face.size / 520, comp),
  };
  g.save();
  font(g, { ...face, size: aa.size });
  g.textBaseline = 'alphabetic';
  g.textAlign = comp < 0.5 ? 'center' : 'left';
  const ax = comp < 0.5 ? lerp(W / 2, M + 4 + g.measureText('Aa').width / 2, comp * 2) : aa.x;
  g.fillStyle = C.ink;
  g.fillText('Aa', comp < 0.5 ? ax : aa.x, aa.y);
  // lignes de métrique
  const met = inv(0.25, 0.5, u) * (1 - comp);
  if (met > 0) {
    const mx = g.measureText('x'), mH = g.measureText('H');
    const w = g.measureText('Aa').width;
    const x0 = W / 2 - w / 2 - 40, x1 = W / 2 + w / 2 + 40;
    const rows = [[0, 'BASELINE'], [mx.actualBoundingBoxAscent, 'X-HEIGHT'], [mH.actualBoundingBoxAscent, 'CAP HEIGHT']];
    rows.forEach(([h, label], k) => {
      const kk = E.out(inv(0.25 + k * 0.06, 0.55 + k * 0.06, u)) * (1 - comp);
      g.strokeStyle = rgba(C.accent, 0.9 * kk); g.lineWidth = 2;
      g.beginPath(); g.moveTo(x0, aa.y - h); g.lineTo(lerp(x0, x1, kk), aa.y - h); g.stroke();
      font(g, { size: 18, family: 'mono', spacing: 2 });
      g.fillStyle = rgba(C.accent, kk); g.textAlign = 'left';
      g.fillText(label, x0, aa.y - h - 12);
    });
  }
  g.restore();
  // étiquette de la famille
  const la = (1 - comp) * inv(0.1, 0.25, u);
  if (la > 0) {
    font(g, { size: 22, family: 'mono', spacing: 3 });
    g.textAlign = 'center'; g.fillStyle = rgba(C.ink, la * 0.85);
    g.fillText(face.label, W / 2, 1210);
    g.fillStyle = rgba(C.ink, la * 0.4);
    g.fillText(`${String(fi + 1).padStart(2, '0')} / 04`, W / 2, 1255);
    g.textAlign = 'left';
  }

  // composition : une phrase de Noah se pose sur la grille
  for (const L of LINES) {
    const k = E.out(inv(L.at, L.at + 0.55, u));
    if (k <= 0) continue;
    const size = fitSize(g, L, GW);
    font(g, { ...L, size });
    g.save();
    g.beginPath(); g.rect(0, L.y - size * 1.05, W, size * 1.32); g.clip();
    g.fillStyle = C.ink; g.textBaseline = 'alphabetic';
    g.fillText(L.text, M, L.y + (1 - k) * size * 1.1);
    g.restore();
  }
  // annotations de composition
  const ann = inv(2.9, 3.2, u);
  if (ann > 0) {
    g.save();
    g.globalAlpha = ann;
    g.strokeStyle = C.accent; g.lineWidth = 2;
    const y = 640;
    g.beginPath(); g.moveTo(M, y); g.lineTo(M, y - 16); g.moveTo(M, y - 8); g.lineTo(W - M, y - 8); g.moveTo(W - M, y); g.lineTo(W - M, y - 16); g.stroke();
    font(g, { size: 18, family: 'mono', spacing: 2 });
    g.fillStyle = C.accent;
    g.fillText('12 COL — 936 PX', M + 8, y - 22);
    g.textAlign = 'right'; g.fillText('TRACKING −20', W - M - 8, y - 22); g.textAlign = 'left';
    g.fillStyle = rgba(C.ink, 0.65);
    g.fillText('MAISON OPALE — EDITORIAL E-COMMERCE CONCEPT', M, 1250);
    g.restore();
  }

  chapterLabel(g, CH.label, t, T0 + 0.35, CH.end - 0.55, { color: C.ink });

  // sortie : la page s'ouvre le long de la colonne centrale
  const split = E.inOut(inv(3.45, 4.0, u));
  if (split > 0) {
    const cut = M + (GW / COLS) * 6;
    const tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H;
    tmp.getContext('2d').drawImage(g.canvas, 0, 0);
    g.fillStyle = C.graphite; g.fillRect(0, 0, W, H);
    const off = split * W * 0.62;
    g.drawImage(tmp, 0, 0, cut, H, -off, 0, cut, H);
    g.drawImage(tmp, cut, 0, W - cut, H, cut + off, 0, W - cut, H);
    g.fillStyle = rgba(C.accent, 1 - split);
    g.fillRect(cut - 2, 0, 4, H);
  }

  p.bloom = 0.05; p.vig = 0.18; p.ca = 0.8; p.grain = 0.04;
  p.flash = 0.25 * Math.exp(-u * 16);
}
