/**
 * 11 — SIGNATURE. La tête de lecture devient le premier jambage du N ; le
 * monogramme se trace d'un trait, le point orange de l'idée se pose.
 * NM DESIGN, « Vol. 01 », la liste des pistes qu'on vient d'entendre et de
 * voir (une ligne par tic de la bande-son)… et la suite : VOL. 02, en cours.
 * Fin : la télé s'éteint comme au début (trait, point, noir) — la boucle.
 */
import { W, H, C, E, inv, clamp, lerp, rgba, font, NM_POINTS, strokePartial, polyLength, TL, TAU } from '../lib.js';
import { EV, CUE, hit, chap } from './util.js';

const CH = chap('finale');
export const span = [CH.start, CH.end + 0.1];
const S = 2.6, SW = 15;
const OX = W / 2 - (120 * S) / 2 - 18, OY = 420;
export const MONO_N = { x: OX, y0: OY, y1: OY + 100 * S, w: SW };
const [M0, M1] = CUE.monogram;
const TICKS = EV.tick.map((e) => (typeof e === 'number' ? e : e.t));
const T_OFF = CUE.tv_off_end;

let off = null;
export async function init() { off = document.createElement('canvas'); off.width = W; off.height = H; }
const tc = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function content(g, t) {
  g.fillStyle = C.ink; g.fillRect(0, 0, W, H);
  // monogramme : les sommets vibrent sur le coup final (le logo)
  const pluck = t > CUE.logo ? Math.exp(-(t - CUE.logo) * 3.2) : 0;
  const pts = NM_POINTS.map(([x, y], i) => [OX + x * S, OY + y * S + (y === 0 || y === 60 ? Math.sin((t - CUE.logo) * 30 + i) * 3 * pluck : 0)]);
  const L = polyLength(NM_POINTS);
  const prog = lerp(100 / L, 1, E.inOut3(inv(M0 + 0.05, M1, t)));
  g.strokeStyle = C.bone; g.lineWidth = SW; g.lineJoin = 'miter'; g.lineCap = 'butt'; g.miterLimit = 10;
  strokePartial(g, pts, prog);
  const dp = E.outBack(inv(M1 - 0.05, M1 + 0.35, t));
  if (dp > 0) {
    const [ex, ey] = pts[pts.length - 1];
    const dx = ex + 34, dy = ey - 5;
    const gr = g.createRadialGradient(dx, dy, 0, dx, dy, 60);
    gr.addColorStop(0, rgba(C.accent, 0.45 * dp)); gr.addColorStop(1, rgba(C.accent, 0));
    g.fillStyle = gr; g.fillRect(dx - 60, dy - 60, 120, 120);
    g.fillStyle = C.accent; g.beginPath(); g.arc(dx, dy, 8 * dp, 0, TAU); g.fill();
  }
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  // NM DESIGN
  const la = E.out(inv(CUE.logo, CUE.logo + 1.0, t));
  if (la > 0) {
    font(g, { size: 58, family: 'display', weight: 700, stretch: 'expanded', spacing: lerp(42, 20, la) });
    g.fillStyle = rgba(C.bone, la); g.fillText('NM DESIGN', W / 2 + 10, 820);
  }
  // Vol. 01
  const va = E.out(inv(CUE.vol, CUE.vol + 0.9, t));
  if (va > 0) {
    g.save(); g.filter = `blur(${((1 - va) * 8).toFixed(1)}px)`;
    font(g, { size: 64, family: 'serif', italic: true });
    g.fillStyle = rgba(C.boneDim, va); g.fillText('Vol. 01 — Creative Universe', W / 2, 900 + (1 - va) * 8);
    g.restore();
    g.fillStyle = rgba(C.bone, 0.2 * va); g.fillRect(W / 2 - 30, 950, 60, 2);
  }
  // la liste des pistes : une ligne par tic
  g.textAlign = 'left';
  const lines = TL.tracks;
  font(g, { size: 21, family: 'mono', spacing: 1.5 }); g.textBaseline = 'middle';
  const X0 = 170, X1 = W - 170;
  lines.forEach(([name, at], i) => {
    const ti = TICKS[i] ?? CUE.tracklist[0] + i * 0.2;
    const a = E.out(inv(ti, ti + 0.25, t));
    if (a <= 0) return;
    const y = 1015 + i * 36;
    const hl = hit(t, [ti], 6);
    g.fillStyle = rgba(i === lines.length - 1 ? C.accent : C.fog, a); g.fillText(String(i + 1).padStart(2, '0'), X0, y);
    g.fillStyle = rgba(C.bone, a * (0.78 + 0.22 * hl)); g.fillText(name, X0 + 54 + (1 - a) * 14, y);
    g.textAlign = 'right'; g.fillStyle = rgba(C.fog, a); g.fillText(tc(at), X1, y); g.textAlign = 'left';
    // pointillés
    g.fillStyle = rgba(C.bone, 0.14 * a);
    const w0 = X0 + 54 + g.measureText(name).width + 16, w1 = X1 - g.measureText(tc(at)).width - 16;
    for (let x = w0; x < w1; x += 10) g.fillRect(x, y + 6, 2, 2);
  });
  // la suite
  const na = E.out(inv(CUE.next, CUE.next + 0.5, t));
  if (na > 0) {
    font(g, { size: 24, family: 'mono', spacing: 5 }); g.textAlign = 'center';
    g.fillStyle = rgba(C.bone, na); g.fillText('VOL. 02 — IN PROGRESS', W / 2 + 14, 1420);
    const blink = Math.floor((t - CUE.next) / 0.3947) % 2 === 0 ? 1 : 0.15;
    const tw = g.measureText('VOL. 02 — IN PROGRESS').width;
    g.fillStyle = rgba(C.accent, na * blink); g.beginPath(); g.arc(W / 2 + 14 - tw / 2 - 26, 1420, 7, 0, TAU); g.fill();
    g.textAlign = 'left';
  }
}

export async function draw(g, t, p) {
  const o = off.getContext('2d');
  o.setTransform(1, 0, 0, 1, 0, 0); o.globalAlpha = 1; o.globalCompositeOperation = 'source-over'; o.filter = 'none';
  content(o, t);
  // extinction façon télé cathodique : écrasement vertical → trait → point → noir
  const u = t - T_OFF;
  if (u < 0) {
    g.drawImage(off, 0, 0);
  } else {
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    const sy = Math.max(0.003, 1 - E.in3(clamp(u / 0.13)));
    const sx = u < 0.13 ? 1 : Math.max(0.004, 1 - E.inOut(clamp((u - 0.13) / 0.22)));
    const glow = u < 0.5 ? 1 : Math.max(0, 1 - (u - 0.5) / 0.9);
    g.save();
    g.translate(W / 2, H / 2); g.scale(sx, sy); g.translate(-W / 2, -H / 2);
    g.filter = `brightness(${1 + 2.5 * (1 - sy)})`;
    g.drawImage(off, 0, 0);
    g.restore();
    if (u >= 0.1) {
      const w = Math.max(6, W * sx), h = 4;
      g.fillStyle = `rgba(235,240,255,${glow})`; g.fillRect(W / 2 - w / 2, H / 2 - h / 2, w, h);
      const rg = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, 40 + 200 * sx);
      rg.addColorStop(0, `rgba(200,215,255,${0.6 * glow})`); rg.addColorStop(1, 'rgba(200,215,255,0)');
      g.fillStyle = rg; g.fillRect(0, 0, W, H);
    }
  }
  p.bloom = u >= 0 ? 0.6 : 0.14; p.bloomThr = u >= 0 ? 0.2 : 0.62;
  p.vig = 0.3; p.ca = 0.8 + 3 * hit(t, [CUE.logo], 6); p.grain = 0.045;
  p.flash = 0.1 * hit(t, [CUE.logo], 6) + (u >= 0 ? 0.12 * Math.exp(-u * 18) : 0);
  p.fade = E.inOut(inv(CUE.end - 0.4, CUE.end, t));
}
