/**
 * 07 — CONCRETE. On est entré dans l'affiche : quatre compositions
 * graphiques originales, une par demi-mesure de temps, dans les palettes de
 * ses propres projets. Tout bouge sur les croches ; les coupes tombent sur
 * les temps (la 3e sur la caisse claire). La dernière est « sélectionnée »
 * comme dans un logiciel de design — raccord vers l'interface.
 */
import { W, H, C, E, inv, clamp, lerp, rgba, font, work, im, cover, PALETTES, TAU } from '../lib.js';
import { EV, E8, S16, hit, chap } from './util.js';

const CH = chap('compo');
export const span = [CH.start, CH.end];
const T0 = CH.start, Q = 2 * E8;
const OSC = Object.fromEntries(PALETTES[5].colors.map(([n, c]) => [n, c]));   // Signal Blue, Volt, Paper, Night
const VAN = Object.fromEntries(PALETTES[1].colors.map(([n, c]) => [n, c]));
const STR = Object.fromEntries(PALETTES[0].colors.map(([n, c]) => [n, c]));

let off = null;
export async function init() {
  await Promise.all([work('vanta/car_side', 2200), work('stride/shoe_detail', 1400), work('stride/shoe_profile', 2200)]);
  off = document.createElement('canvas'); off.width = W; off.height = H;
}

/** pas de 8e : renvoie la position « crantée » sur la grille, adoucie */
const step8 = (u, n = 8) => { const s = u / (E8 / 2); const i = Math.floor(s); return Math.min(n, i + E.out(clamp((s - i) * 3))); };

/* 1 — affiche suisse, palette Oscillo : on est dans le « NIGHT 01 » jaune */
function poster(g, k, u) {
  g.fillStyle = OSC.Volt; g.fillRect(0, 0, W, H);
  const st = step8(u);
  // grille de construction
  g.strokeStyle = rgba(OSC['Signal Blue'], 0.22); g.lineWidth = 1.5;
  for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo((W * i) / 6, 0); g.lineTo((W * i) / 6, H); g.stroke(); }
  for (let j = 1; j < 10; j++) { g.beginPath(); g.moveTo(0, (H * j) / 10); g.lineTo(W, (H * j) / 10); g.stroke(); }
  // le bloc bleu qui glisse cran par cran
  const bw = lerp(0, W * 0.67, clamp(st / 3));
  g.fillStyle = OSC['Signal Blue']; g.fillRect(0, H * 0.1, bw, H * 0.5);
  // cercle qui respire sur le kick
  const kr = 1 + 0.12 * hit(T0 + u, EV.kick, 10);
  g.fillStyle = OSC.Night; g.beginPath(); g.arc(W * 0.72, H * 0.62, 170 * kr * E.out(clamp(st / 2)), 0, TAU); g.fill();
  // typo : énorme, rognée par le cadre
  g.save();
  g.fillStyle = OSC.Paper; g.beginPath(); g.rect(0, H * 0.1, bw, H * 0.5); g.clip();
  font(g, { size: 420, family: 'display', weight: 800, stretch: 'expanded', spacing: -18 });
  g.textBaseline = 'alphabetic';
  g.fillText('NM', -30, H * 0.43);
  g.restore();
  g.fillStyle = OSC['Signal Blue'];
  font(g, { size: 120, family: 'display', weight: 800, stretch: 'expanded', spacing: -4 });
  const words = ['NIGHT', 'DRIVE', 'SIDE A'];
  words.forEach((w, i) => { if (st > 2 + i) g.fillText(w, 64, H * 0.7 + i * 118); });
  font(g, { size: 22, family: 'mono', spacing: 3 });
  g.fillText('VOL. 01 — 152 BPM', 66, H * 0.07);
  g.textAlign = 'right'; g.fillText('NM DESIGN', W - 66, H * 0.07); g.textAlign = 'left';
}

/* 2 — duotone carmin + annotations de dessinateur (palette Vanta) */
function duotone(g, k, u) {
  const o = off.getContext('2d');
  o.setTransform(1, 0, 0, 1, 0, 0); o.globalCompositeOperation = 'source-over'; o.globalAlpha = 1;
  o.fillStyle = '#000'; o.fillRect(0, 0, W, H);
  o.filter = 'grayscale(1) contrast(1.6) brightness(1.7)';
  const pan = lerp(0.42, 0.58, E.inOut(k));
  cover(o, im('vanta/car_side', 2200), 0, H * 0.25, W, H * 0.5, { fx: pan, fy: 0.55, zoom: lerp(1.05, 1.12, k) });
  o.filter = 'none';
  o.globalCompositeOperation = 'multiply'; o.fillStyle = '#ff3b2c'; o.fillRect(0, 0, W, H);
  g.fillStyle = VAN.Void; g.fillRect(0, 0, W, H);
  g.save(); g.globalCompositeOperation = 'lighter'; g.drawImage(off, 0, 0); g.restore();
  // annotations : lignes de cote qui se tracent sur les croches
  const st = step8(u);
  g.strokeStyle = VAN.Pearl; g.fillStyle = VAN.Pearl; g.lineWidth = 2;
  font(g, { size: 20, family: 'mono', spacing: 2.5 });
  const notes = [
    [[1010, 880], [790, 640], 'LIGHT SIGNATURE'],
    [[520, 800], [300, 580], 'SHOULDER LINE'],
    [[250, 1010], [150, 1250], 'STANCE'],
  ];
  notes.forEach(([[x1, y1], [x2, y2], txt], i) => {
    const a = clamp(st - 1 - i * 1.6, 0, 1);
    if (a <= 0) return;
    g.beginPath(); g.arc(x1, y1, 7, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(lerp(x1, x2, a), lerp(y1, y2, a)); g.stroke();
    if (a >= 1) { g.fillText(txt, x2 + 4, y2 - 14); g.fillRect(x2, y2 - 1, g.measureText(txt).width + 8, 2); }
  });
  font(g, { size: 92, family: 'serif', italic: true });
  g.fillText('Carmine', 64, 300);
  font(g, { size: 22, family: 'mono', spacing: 3 });
  g.fillText('VANTA — CONCEPT GT · 3D', 66, 350);
}

/* 3 — macro de matière (Stride) et bloc corail qui découpe l'image */
function texture(g, k, u) {
  g.fillStyle = STR.Ink; g.fillRect(0, 0, W, H);
  g.save(); g.filter = 'contrast(1.15) brightness(0.95)';
  cover(g, im('stride/shoe_detail', 1400), 0, 0, W, H, { fx: 0.5, fy: 0.5, zoom: lerp(1.35, 1.18, E.out(k)) });
  g.restore();
  const st = step8(u);
  // le bloc corail : se déplace par crans, l'image n'apparaît qu'à travers une fente
  const bx = [0, 0, 160, 160, 410, 410, 410, 410, 410][Math.min(8, Math.floor(st))];
  const by = lerp(H * 0.32, H * 0.52, E.inOut(k));
  g.fillStyle = STR.Coral;
  g.fillRect(bx, by, W * 0.62, H * 0.3);
  g.fillStyle = STR.Ink;
  font(g, { size: 118, family: 'display', weight: 800, stretch: 'expanded', spacing: -5 });
  g.save(); g.beginPath(); g.rect(bx, by, W * 0.62, H * 0.3); g.clip();
  g.fillText('FORM', bx + 30, by + 170);
  g.fillText('MATTER', bx + 30, by + 300);
  font(g, { size: 20, family: 'mono', spacing: 3 }); g.fillText('KNIT · SOLE · LACE', bx + 34, by + H * 0.3 - 40);
  g.restore();
  g.fillStyle = STR.Bone;
  font(g, { size: 22, family: 'mono', spacing: 3 });
  g.fillText('STRIDE — MATERIAL STUDY', 66, H - 420);
}

/* 4 — recadrage typographique : la phrase se compose, puis est « sélectionnée » */
function typo(g, k, u) {
  g.fillStyle = C.bone; g.fillRect(0, 0, W, H);
  const st = step8(u);
  g.fillStyle = C.ink;
  // une de ses propres phrases (étude de cas Quiet Rooms)
  const lines = [['Light', 'display'], ['is the', 'serif'], ['material.', 'display']];
  let y = 700;
  lines.forEach(([w, fam], i) => {
    const a = clamp(st - i * 1.1, 0, 1);
    if (a <= 0) return;
    if (fam === 'display') font(g, { size: 168, family: 'display', weight: 800, stretch: 'expanded', spacing: -8 });
    else font(g, { size: 210, family: 'serif', italic: true });
    g.save(); g.beginPath(); g.rect(0, y - 190, W, 230); g.clip();
    g.fillText(w, 66, y + 200 * (1 - E.out(a)));
    g.restore();
    y += 230;
  });
  g.fillStyle = C.accent; g.beginPath(); g.arc(W - 120, 1300, 26 * E.out(clamp(st - 5)), 0, TAU); g.fill();
  // sélection façon logiciel de design : cadre bleu et poignées
  const sel = E.out(inv(Q * 0.72, Q * 0.86, u));
  if (sel > 0) {
    g.save(); g.globalAlpha = sel;
    g.strokeStyle = '#2b7bff'; g.lineWidth = 3;
    const x0 = 50, y0 = 420, x1 = W - 60, y1 = 1360;
    g.strokeRect(x0, y0, x1 - x0, y1 - y0);
    g.fillStyle = '#fff';
    for (const [hx, hy] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1], [(x0 + x1) / 2, y0], [(x0 + x1) / 2, y1], [x0, (y0 + y1) / 2], [x1, (y0 + y1) / 2]]) {
      g.fillRect(hx - 9, hy - 9, 18, 18); g.strokeRect(hx - 9, hy - 9, 18, 18);
    }
    g.fillStyle = '#2b7bff'; g.fillRect(x0, y1 + 14, 230, 40);
    g.fillStyle = '#fff'; font(g, { size: 20, family: 'mono' }); g.fillText('Frame · 1080 × 1920', x0 + 12, y1 + 41);
    g.restore();
  }
}

const COMPS = [poster, duotone, texture, typo];

export async function draw(g, t, p) {
  const u = t - T0;
  const i = clamp(Math.floor(u / Q), 0, 3);
  const ui = u - i * Q, k = ui / Q;
  const cutK = Math.exp(-ui * 20);
  // entrée : on sort du zoom sur la planche contact → l'affiche jaune est déjà là
  g.save();
  if (cutK > 0.05 && i > 0) {
    // coupe « poussée » : la nouvelle composition entre par un glissement de 8 %
    const dir = [0, 1, -1, 1][i];
    g.translate(dir * W * 0.08 * cutK, 0);
  }
  COMPS[i](g, k, ui);
  g.restore();
  const kick = hit(t, EV.kick, 12);
  p.zoom = 0.05 * cutK * (i > 0 ? 1 : 0);
  p.ca = 1.2 + 5 * cutK + 1.5 * kick;
  p.flash = 0.06 * cutK;
  p.bloom = 0.14; p.bloomThr = 0.7; p.vig = 0.26; p.grain = 0.05;
  // sortie : la sélection recule → l'interface (dézoom dans digital.js)
}
