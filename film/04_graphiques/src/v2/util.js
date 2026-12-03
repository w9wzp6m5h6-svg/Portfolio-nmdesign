/**
 * V2 — outils communs : grille de « Headlines » (152 BPM, demi-tempo),
 * événements de la bande-son, étiquette de piste.
 */
import ev from '../../../05_montage/build/score_v2_events.json';
import { TL, C, E, inv, clamp, font, rgba, TAU } from '../lib.js';

export const EV = ev;
export const BAR = TL.bar;                 // 3,1579 s
export const E8 = TL.beat;                 // un temps à 152 (0,3947 s)
export const S16 = TL.beat / 2;            // double-croche du demi-tempo
export const CUE = TL.cues;
export const bt = (b, s = 0) => b * BAR + s * S16;
export const chap = (id) => TL.chapters.find((c) => c.id === id);

/** enveloppe d'impulsion sur une liste d'instants (décroissance exponentielle) */
export function hit(t, list, decay = 10, window = 1.5) {
  let v = 0;
  for (const e of list) {
    const d = t - (typeof e === 'number' ? e : e.t);
    if (d >= 0 && d < window) v = Math.max(v, Math.exp(-d * decay));
  }
  return v;
}
/** dernier événement ≤ t (ou null) */
export function lastEv(t, list) {
  let r = null;
  for (const e of list) { const x = typeof e === 'number' ? e : e.t; if (x <= t) r = e; else break; }
  return r;
}
export const energyAt = (t) => EV.energy[clamp(Math.round(t * TL.fps), 0, EV.energy.length - 1)] || 0;

/** indicateur de piste, discret, façon lecteur : « 03 — NIGHT DRIVE » */
export function trackTag(g, n, name, t, tin, tout, { x = 64, y = 150, color = C.bone } = {}) {
  const a = inv(tin, tin + 0.3, t) * (1 - inv(tout - 0.3, tout, t));
  if (a <= 0) return;
  g.save();
  g.globalAlpha = a * 0.92;
  font(g, { size: 22, family: 'mono', spacing: 3 });
  g.textBaseline = 'middle';
  const label = `${String(n).padStart(2, '0')}  ${name.toUpperCase()}`;
  const w = g.measureText(label).width + 44;
  const rev = E.out(inv(tin, tin + 0.45, t));
  g.beginPath(); g.rect(x - 22, y - 30, w * rev + 34, 60); g.clip();
  g.fillStyle = 'rgba(8,8,10,0.55)'; g.beginPath(); g.roundRect(x - 18, y - 24, w + 26, 48, 24); g.fill();
  // petit triangle « lecture »
  g.fillStyle = C.accent;
  g.beginPath(); g.moveTo(x, y - 8); g.lineTo(x + 12, y); g.lineTo(x, y + 8); g.closePath(); g.fill();
  g.fillStyle = color;
  g.fillText(label, x + 28, y + 1);
  g.restore();
}

/** grain de film léger appliqué localement (en plus du grain global) */
export function lightLeak(g, W, H, t, a = 0.2, hue = '#ff7a2f') {
  if (a <= 0) return;
  g.save();
  g.globalCompositeOperation = 'lighter';
  const x = W * (0.2 + 0.6 * (0.5 + 0.5 * Math.sin(t * 1.3)));
  const gr = g.createRadialGradient(x, H * 0.15, 0, x, H * 0.15, W * 0.9);
  gr.addColorStop(0, rgba(hue, a)); gr.addColorStop(1, rgba(hue, 0));
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.restore();
}

export { TAU };
