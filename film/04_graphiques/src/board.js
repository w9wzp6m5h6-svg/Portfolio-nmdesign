/**
 * Le moodboard affiché sur l'iMac (remplace la page Pinterest des rushes).
 * Uniquement des réalisations de Noah, ses palettes, ses typos et ses propres
 * phrases tirées des études de cas du site. Espace « board » : 1920 × 1080.
 *
 * La carte « idée » (noire, point orange) est placée là où la caméra plonge :
 * le centre de l'image des rushes tombe sur (≈ 890, ≈ 790) du board à la fin
 * de l'approche (calcul : film/05_montage/imac_track.py + homographie).
 */
import { C, F, font, cover, rrect, im, work, PALETTES, TAU } from './lib.js';

export const BW = 1920, BH = 1080;
const COLW = 250, GAP = 18, X0 = 32, Y0 = 92;
const colX = (i) => X0 + i * (COLW + GAP);

/** Chaque colonne : liste de cartes empilées. h = hauteur (en px board). */
const COLUMNS = [
  [{ k: 'img', src: 'stride/shoe_detail', h: 312 }, { k: 'quote', text: 'Light is the material.', by: 'Quiet Rooms', h: 170 }, { k: 'img', src: 'oscillo/osc_posters', h: 141 }, { k: 'palette', p: 0, h: 150 }, { k: 'img', src: 'afterimage/art_b', h: 250 }],
  [{ k: 'img', src: 'afterimage/art_a', h: 250 }, { k: 'img', src: 'vanta/car_cover', h: 156 }, { k: 'type', glyph: 'Aa', family: 'serif', label: 'Instrument Serif', h: 250 }, { k: 'img', src: 'opale/glasses_top', h: 156 }, { k: 'palette', p: 5, h: 150 }],
  [{ k: 'img', src: 'screens/ui_stride_m', res: 800, h: 541 }, { k: 'quote', text: 'One object, one stage.', by: 'Stride', h: 170 }, { k: 'img', src: 'rooms/interior_pouf', h: 156 }, { k: 'palette', p: 2, h: 150 }],
  [{ k: 'img', src: 'vanta/car_wheel', h: 312 }, { k: 'palette', p: 1, h: 150 }, { k: 'idea', h: 356 }, { k: 'img', src: 'oscillo/osc_system', h: 156 }],
  [{ k: 'img', src: 'rooms/interior_chair', h: 312 }, { k: 'img', src: 'oscillo/osc_cover', h: 156 }, { k: 'quote', text: 'Luxury is the confidence to show less.', by: 'Maison Opale', h: 200 }, { k: 'img', src: 'stride/shoe_beach', h: 156 }, { k: 'img', src: 'afterimage/art_c', h: 250 }],
  [{ k: 'img', src: 'screens/ui_opale_m', res: 800, h: 541 }, { k: 'img', src: 'opale/glasses_cover', h: 156 }, { k: 'palette', p: 3, h: 150 }, { k: 'img', src: 'vanta/car_front', h: 156 }],
  [{ k: 'img', src: 'afterimage/art_cover', h: 107 }, { k: 'type', glyph: 'Aa', family: 'display', label: 'Archivo Expanded', h: 250 }, { k: 'img', src: 'rooms/interior_cover', h: 156 }, { k: 'quote', text: 'One rule, infinite outputs.', by: 'Oscillo', h: 170 }, { k: 'img', src: 'screens/ui_vanta_m', res: 800, h: 541 }],
];

export const CARDS = [];
COLUMNS.forEach((col, i) => {
  let y = Y0;
  for (const c of col) {
    CARDS.push({ ...c, x: colX(i), y, w: COLW, col: i });
    y += c.h + GAP;
  }
});
export const IDEA = CARDS.find((c) => c.k === 'idea');
IDEA.cx = IDEA.x + IDEA.w / 2; IDEA.cy = IDEA.y + IDEA.h / 2;

export async function loadBoard() {
  await Promise.all(CARDS.filter((c) => c.k === 'img').map((c) => work(c.src, c.res || 800)));
}

/** Dessine une carte dans son repère local (0,0 = coin haut-gauche). */
export function drawCard(g, c, { light = 1, dot = 1, label = true } = {}) {
  const { w, h } = c;
  g.save();
  rrect(g, 0, 0, w, h, 10);
  g.clip();
  if (c.k === 'img') {
    cover(g, im(c.src, c.res || 800), 0, 0, w, h, { fy: 0.45 });
  } else if (c.k === 'quote') {
    g.fillStyle = '#e9e5dc'; g.fillRect(0, 0, w, h);
    font(g, { size: 30, family: 'serif', italic: true });
    g.fillStyle = '#1d1a16'; g.textBaseline = 'top';
    wrap(g, c.text, 20, 22, w - 40, 32);
    font(g, { size: 11, family: 'mono', spacing: 1.5 });
    g.fillStyle = '#7d7466';
    g.fillText(c.by.toUpperCase(), 20, h - 28);
  } else if (c.k === 'palette') {
    const pal = PALETTES[c.p];
    const bw = w / pal.colors.length;
    pal.colors.forEach(([, hex], i) => { g.fillStyle = hex; g.fillRect(i * bw, 0, bw + 1, h - 34); });
    g.fillStyle = '#f7f6f2'; g.fillRect(0, h - 34, w, 34);
    font(g, { size: 11, family: 'mono', spacing: 1.5 });
    g.fillStyle = '#2a2a2a'; g.textBaseline = 'middle';
    g.fillText(pal.project.toUpperCase(), 14, h - 17);
  } else if (c.k === 'type') {
    const dark = c.family === 'display';
    g.fillStyle = dark ? C.ink : '#edebe5'; g.fillRect(0, 0, w, h);
    g.fillStyle = dark ? C.bone : C.ink;
    g.textBaseline = 'alphabetic'; g.textAlign = 'center';
    if (c.family === 'display') font(g, { size: 120, family: 'display', weight: 800, stretch: 'expanded' });
    else font(g, { size: 150, family: 'serif', italic: true });
    g.fillText(c.glyph, w / 2, h * 0.66);
    g.textAlign = 'left';
    if (label) {
      g.save();
      g.globalAlpha *= +label;
      font(g, { size: 11, family: 'mono', spacing: 1.5 });
      g.fillStyle = dark ? C.fog : '#61656c';
      g.fillText(c.label.toUpperCase(), 16, h - 18);
      g.restore();
    }
  } else if (c.k === 'idea') {
    g.fillStyle = '#050506'; g.fillRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2;
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, 60);
    gr.addColorStop(0, `rgba(255,79,43,${0.55 * dot})`); gr.addColorStop(1, 'rgba(255,79,43,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = C.accent; g.globalAlpha = dot;
    g.beginPath(); g.arc(cx, cy, 7, 0, TAU); g.fill();
    g.globalAlpha = 1;
    if (label) {
      font(g, { size: 11, family: 'mono', spacing: 1.5 });
      g.fillStyle = C.fog2;
      g.fillText('IDEA — 001', 16, h - 18);
    }
  }
  if (light !== 1) { g.fillStyle = `rgba(255,255,255,${Math.max(0, light - 1)})`; g.fillRect(0, 0, w, h); }
  g.restore();
}

function wrap(g, text, x, y, maxW, lh) {
  const words = text.split(' ');
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (g.measureText(test).width > maxW && line) { g.fillText(line, x, y); line = word; y += lh; } else line = test;
  }
  if (line) g.fillText(line, x, y);
}

export function drawBoardBackground(g) {
  g.fillStyle = '#f3f2ee'; g.fillRect(0, 0, BW, BH);
  // barre d'outil minimale
  g.fillStyle = '#e9e8e3'; g.fillRect(0, 0, BW, 64);
  g.strokeStyle = '#111'; g.lineWidth = 3; g.lineJoin = 'miter';
  g.save(); g.translate(36, 18); g.scale(0.25, 0.28);
  g.beginPath(); [[0, 100], [0, 0], [60, 100], [60, 0], [90, 60], [120, 0], [120, 100]].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.lineWidth = 11; g.stroke(); g.restore();
  font(g, { size: 15, family: 'mono', spacing: 2 });
  g.fillStyle = '#2a2a2a'; g.textBaseline = 'middle';
  g.fillText('MOODBOARD — INSIDE THE CREATIVE MIND', 90, 33);
  g.fillStyle = '#8f949b';
  g.textAlign = 'right'; g.fillText(`${CARDS.length} ITEMS`, BW - 36, 33); g.textAlign = 'left';
}

export function drawBoard(g) {
  drawBoardBackground(g);
  for (const c of CARDS) { g.save(); g.translate(c.x, c.y); drawCard(g, c); g.restore(); }
}
