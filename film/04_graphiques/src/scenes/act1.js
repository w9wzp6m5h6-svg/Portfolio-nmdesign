/**
 * ACTE 1 — le monde réel. Le plan POV (TV masquée, écran de l'iMac remplacé,
 * étalonné) monté selon timeline.json : ralentis par fondu d'images,
 * fondu enchaîné, rampe de vitesse au lever, titre discret.
 */
import { TL, W, H, CUE, C, E, inv, font, clamp, lerp } from '../lib.js';

export const span = [0, TL.act1.end ?? 8.82];
const SEG = TL.act1.segments;
const [DIS0, DIS1] = TL.act1.dissolve;
const N_SRC = 384;

/** temps des rushes (s) pour un segment donné à l'instant t du film */
function srcTime(seg, t) {
  const k = (t - seg.out[0]) / (seg.out[1] - seg.out[0]);
  return lerp(seg.src[0], seg.src[1], k);
}
/** Images de rushes à l'instant t : [{src, alpha}] (2 pendant le fondu enchaîné). */
export function sourcesAt(t) {
  const out = [];
  for (const s of SEG) {
    if (t >= s.out[0] && t < s.out[1]) out.push({ seg: s.id, src: srcTime(s, t) });
  }
  if (out.length === 2) { // fondu enchaîné A → B
    const k = E.inOut(inv(DIS0, DIS1, t));
    out[0].alpha = 1; out[1].alpha = k;
  } else if (out.length === 1) out[0].alpha = 1;
  if (!out.length && t >= SEG[SEG.length - 1].out[1]) {
    const last = SEG[SEG.length - 1];
    out.push({ seg: last.id, src: last.src[1], alpha: 1 });
  }
  return out;
}
/** Image (fractionnaire) des rushes visible à t — utilisée par la transition. */
export function srcFrameAt(t) {
  const s = sourcesAt(t);
  return s[s.length - 1].src * 30;
}

const lru = new Map();
function frameImage(i) {
  i = clamp(i, 0, N_SRC - 1);
  const key = i;
  if (lru.has(key)) { const v = lru.get(key); lru.delete(key); lru.set(key, v); return v; }
  const p = new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im); im.onerror = () => rej(new Error('act1 frame ' + i));
    im.src = `/film/05_montage/build/act1/${String(i + 1).padStart(4, '0')}.jpg`;
  });
  lru.set(key, p);
  while (lru.size > 10) lru.delete(lru.keys().next().value);
  return p;
}

/** Dessine l'image des rushes au temps src (avec fondu entre images voisines). */
export async function drawSrc(g, src, alpha = 1, transform = null) {
  const f = src * 30;
  const i0 = Math.floor(f), k = f - i0;
  const a = await frameImage(i0);
  const b = k > 0.02 ? await frameImage(i0 + 1) : null;
  g.save();
  if (transform) transform(g);
  g.globalAlpha = alpha;
  g.drawImage(a, 0, 0, W, H);
  if (b) { g.globalAlpha = alpha * k; g.drawImage(b, 0, 0, W, H); }
  g.restore();
}

export async function draw(g, t, p) {
  const srcs = sourcesAt(t);
  for (const s of srcs) await drawSrc(g, s.src, s.alpha);

  // atmosphère : le salon reste sombre, le coin bureau s'éclaire à l'approche
  const dark = 0.18 * (1 - inv(5.0, 7.0, t));
  if (dark > 0) { g.fillStyle = `rgba(5,4,8,${dark})`; g.fillRect(0, 0, W, H); }

  // titre discret
  const a = inv(CUE.title_in, CUE.title_in + 0.8, t) * (1 - inv(CUE.title_out - 0.6, CUE.title_out, t));
  if (a > 0) {
    g.save();
    const grad = g.createLinearGradient(0, 1150, 0, 1600);
    grad.addColorStop(0, 'rgba(0,0,0,0)'); grad.addColorStop(0.5, `rgba(0,0,0,${0.35 * a})`); grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad; g.fillRect(0, 1150, W, 450);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const rise = (1 - E.out(inv(CUE.title_in, CUE.title_in + 1.2, t))) * 14;
    g.globalAlpha = a;
    font(g, { size: 28, family: 'display', weight: 700, stretch: 'expanded', spacing: 12 });
    g.fillStyle = C.bone;
    const [L1, L2] = TL.title_lines || ['NM DESIGN', 'Inside the creative mind'];
    g.fillText(L1, W / 2 + 6, 1330 + rise);
    font(g, { size: 44, family: 'serif', italic: true });
    g.fillStyle = C.boneDim;
    g.fillText(L2, W / 2, 1392 + rise * 1.4);
    g.restore();
  }

  // optique : ouverture au noir, vignettage plus dense dans le salon
  p.fade = 1 - E.out(inv(0, 1.4, t));
  p.vig = lerp(0.5, 0.36, inv(4, 7.5, t));
  p.grain = 0.055;
  p.bloom = 0.16;
  p.ca = 0.9;
}
