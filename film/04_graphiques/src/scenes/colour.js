/**
 * 05 — COLOUR & DETAIL. Macro sur la maille de Stride ; la pipette prélève
 * le corail. Puis toutes les palettes des projets tombent en bandes, une
 * note par couleur, jusqu'à remplir l'image — avant de fondre dans le
 * mouvement.
 */
import { W, H, C, E, inv, clamp, lerp, chapterLabel, caption, CHAP, work, im, cover, rgba, font, PALETTES, TAU, hexToRgb } from '../lib.js';

const CH = CHAP.colour;
export const span = [CH.start, CH.end];
const T0 = CH.start;
const PICK = T0 + 0.8;               // clic de la pipette (36,4 s)
const BANDS0 = T0 + 1.4;             // premières bandes (37,0 s)
const STEP = 0.075;
const BANDS = PALETTES.flatMap((pal, pi) => pal.colors.map(([name, hex], ci) => ({ name, hex, project: pal.project, first: ci === 0, pi })));
const BH = H / BANDS.length;

export async function init() { await work('stride/shoe_detail', 1400); }

function lum(hex) { const [r, g, b] = hexToRgb(hex); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }

export function draw(g, t, p) {
  const u = t - T0;
  // 1) macro : on s'approche de la maille et de la bande corail
  const img = im('stride/shoe_detail', 1400);
  const kz = E.inOut(inv(0, 1.6, u));
  const z = lerp(1.0, 2.1, kz), fx = lerp(0.5, 0.0, E.out(inv(0, 0.7, u))), fy = lerp(0.5, 0.765, kz);
  cover(g, img, 0, 0, W, H, { fx, fy, zoom: z });
  // point de prélèvement : la pièce corail de la tige (coordonnées image), suivie pendant le zoom
  const s = Math.max(W / img.width, H / img.height) * z;
  const tx = (W - img.width * s) * fx + 58 * s, ty = (H - img.height * s) * fy + 1190 * s;
  const ra = inv(0.25, 0.5, u) * (1 - inv(1.5, 1.75, u));
  if (ra > 0) {
    const mx = lerp(W + 120, tx, E.out(inv(0.25, 0.75, u)));
    const my = lerp(700, ty, E.out(inv(0.25, 0.75, u)));
    const fill = E.out(inv(PICK - T0, PICK - T0 + 0.25, u));
    g.save();
    g.globalAlpha = ra;
    g.lineWidth = 3; g.strokeStyle = C.bone;
    g.fillStyle = rgba('#ff5a4e', fill);
    g.beginPath(); g.arc(mx, my, 58, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(mx - 84, my); g.lineTo(mx - 64, my); g.moveTo(mx + 64, my); g.lineTo(mx + 84, my);
    g.moveTo(mx, my - 84); g.lineTo(mx, my - 64); g.moveTo(mx, my + 64); g.lineTo(mx, my + 84); g.stroke();
    if (fill > 0) {
      font(g, { size: 44, family: 'display', weight: 700, stretch: 'expanded' });
      g.fillStyle = rgba(C.bone, fill); g.textBaseline = 'middle';
      g.fillText('#FF5A4E', mx + 104, my - 18);
      font(g, { size: 20, family: 'mono', spacing: 3 });
      g.fillText('CORAL — STRIDE', mx + 106, my + 30);
    }
    g.restore();
  }
  // 2) les palettes tombent : une bande par note
  let filled = 0;
  BANDS.forEach((b, i) => {
    const t0 = BANDS0 - T0 + i * STEP;
    const k = E.out(inv(t0, t0 + 0.32, u));
    if (k <= 0) return;
    filled++;
    const y = i * BH;
    const fromLeft = i % 2 === 0;
    const wave = Math.sin(u * 7 + i * 0.6) * 60 * E.in3(inv(3.3, 4.0, u));
    const x = (fromLeft ? -W : W) * (1 - k) + wave;
    g.fillStyle = b.hex;
    g.fillRect(x, y - 0.5, W, BH + 1);
    const dark = lum(b.hex) < 0.5;
    const ta = inv(t0 + 0.15, t0 + 0.4, u) * (1 - inv(3.2, 3.5, u));
    if (ta > 0) {
      g.save();
      g.globalAlpha = ta;
      g.fillStyle = dark ? 'rgba(237,235,229,0.9)' : 'rgba(11,11,12,0.85)';
      font(g, { size: 18, family: 'mono', spacing: 2 });
      g.textBaseline = 'middle';
      g.fillText(`${b.name.toUpperCase()}`, x + 64, y + BH / 2);
      g.textAlign = 'right';
      g.fillText(b.hex.toUpperCase(), x + W - 64, y + BH / 2);
      if (b.first) {
        g.textAlign = 'left';
        font(g, { size: 18, family: 'display', weight: 700, stretch: 'expanded', spacing: 2 });
        g.fillText(b.project.toUpperCase(), x + 380, y + BH / 2);
      }
      g.restore();
    }
  });
  chapterLabel(g, CH.label, t, T0 + 0.2, BANDS0 + 0.3);

  p.bloom = filled ? 0.1 : 0.16;
  p.vig = 0.35; p.ca = 1.4;
  p.flash = 0.18 * Math.exp(-Math.max(0, u - (PICK - T0)) * 10) * (u >= PICK - T0 ? 1 : 0);
}
