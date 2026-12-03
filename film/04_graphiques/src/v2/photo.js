/**
 * 06 — FRAMES. Le regard du photographe : un viseur, la nuit en bokeh, la
 * mise au point qui trouve le sujet (ses propres rendus), trois
 * déclenchements calés sur les obturateurs de la bande-son. Chaque vue file
 * en vignette, puis la planche contact : un trait de crayon gras entoure
 * une image… et l'on entre dedans (raccord vers les compositions).
 */
import { W, H, C, E, inv, clamp, lerp, rgba, font, work, im, cover, hash1, TAU } from '../lib.js';
import { EV, hit, chap } from './util.js';

const CH = chap('photo');
export const span = [CH.start, CH.end];
const T0 = CH.start, T1 = CH.end;
const SH = EV.shutter.map((e) => (typeof e === 'number' ? e : e.t));        // 19.737, 20.526, 21.316

const SHOTS = [
  { src: 'stride/shoe_midnight', fx: 0.48, fy: 0.5, z0: 1.18, z1: 1.1, af: [0.5, 0.52], iso: 1600, f: '1.8', s: '1/125' },
  { src: 'opale/glasses_front', fx: 0.3, fy: 0.5, z0: 1.12, z1: 1.04, af: [0.42, 0.5], iso: 400, f: '2.8', s: '1/250' },
  { src: 'afterimage/art_cover', fx: 0.8, fy: 0.5, z0: 1.0, z1: 1.08, af: [0.5, 0.5], iso: 3200, f: '1.4', s: '1/60' },
];
const SHEET = ['vanta/car_side', 'stride/shoe_midnight', 'rooms/interior_cover', 'opale/glasses_front',
  'afterimage/art_cover', 'oscillo/osc_posters', 'vanta/car_front', 'stride/shoe_profile',
  'opale/glasses_top', 'oscillo/osc_cover', 'rooms/interior_pouf', 'stride/shoe_beach'];
export const CIRCLED = 5;                         // osc_posters : on entre dedans

export async function init() {
  await Promise.all([...new Set([...SHOTS.map((s) => s.src), ...SHEET])].map((k) => work(k, 800).then(() => work(k, 2200)).catch(() => work(k, 800))));
}
const img = (k, big = true) => (big && im(k, 2200)) || im(k, 800);

/* ---------------- viseur ---------------- */
function viewfinder(g, t, shot, lock, n) {
  g.save();
  const m = 70, Lc = 46;
  g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 2.5;
  // coins
  for (const [x, y, sx, sy] of [[m, m + 90, 1, 1], [W - m, m + 90, -1, 1], [m, H - m - 150, 1, -1], [W - m, H - m - 150, -1, -1]]) {
    g.beginPath(); g.moveTo(x, y + sy * Lc); g.lineTo(x, y); g.lineTo(x + sx * Lc, y); g.stroke();
  }
  // collimateur AF : cherche (clignote) puis verrouille (orange)
  const [ax, ay] = [shot.af[0] * W, shot.af[1] * H];
  const blink = lock < 1 ? (Math.floor(t * 16) % 2 ? 0.9 : 0.35) : 1;
  const sz = lerp(150, 96, E.out(lock));
  g.strokeStyle = lock >= 1 ? rgba(C.accent, 1) : `rgba(255,255,255,${blink})`; g.lineWidth = 3;
  const b = 22;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const cx = ax + (sx * sz) / 2, cy = ay + (sy * sz) / 2;
    g.beginPath(); g.moveTo(cx, cy - sy * b); g.lineTo(cx, cy); g.lineTo(cx - sx * b, cy); g.stroke();
  }
  if (lock >= 1) { g.fillStyle = C.accent; g.beginPath(); g.arc(ax, ay, 4, 0, TAU); g.fill(); }
  // grille des tiers, très discrète
  g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 1;
  for (const k of [1 / 3, 2 / 3]) {
    g.beginPath(); g.moveTo(W * k, m + 90); g.lineTo(W * k, H - m - 150); g.stroke();
    g.beginPath(); g.moveTo(m, lerp(m + 90, H - m - 150, k)); g.lineTo(W - m, lerp(m + 90, H - m - 150, k)); g.stroke();
  }
  // bandeau d'informations
  const y = H - m - 92;
  g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(0, y - 30, W, 76);
  font(g, { size: 24, family: 'mono', spacing: 2 }); g.textBaseline = 'middle'; g.fillStyle = 'rgba(255,255,255,0.92)';
  const ev = (0.3 * Math.sin(t * 3)).toFixed(1);
  g.fillText(`ISO ${shot.iso}`, m, y + 8);
  g.fillText(`f/${shot.f}`, m + 230, y + 8);
  g.fillText(shot.s, m + 370, y + 8);
  g.fillText(`${ev >= 0 ? '+' : ''}${ev} EV`, m + 540, y + 8);
  g.fillStyle = lock >= 1 ? C.accent : 'rgba(255,255,255,0.6)';
  g.fillText(`[${String(36 - n).padStart(2, '0')}]`, W - m - 90, y + 8);
  // niveau
  const lv = 0.02 * Math.sin(t * 1.7);
  g.save(); g.translate(W / 2, m + 50); g.rotate(lv);
  g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(-90, 0); g.lineTo(-20, 0); g.moveTo(20, 0); g.lineTo(90, 0); g.stroke();
  g.restore();
  g.restore();
}

/** nuit en bokeh (avant la mise au point) */
function bokeh(g, t, a) {
  if (a <= 0) return;
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a;
  for (let i = 0; i < 40; i++) {
    const x = hash1(i * 5.1) * W + 20 * Math.sin(t + i), y = hash1(i * 2.9 + 1) * H;
    const r = 50 + 120 * hash1(i * 8.3);
    const c = ['#ff9a3c', '#9fc4ff', '#ff4f2b', '#ffe6c0'][i % 4];
    g.fillStyle = rgba(c, 0.12); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.strokeStyle = rgba(c, 0.18); g.lineWidth = 3; g.stroke();
  }
  g.restore();
}

/* ---------------- planche contact ---------------- */
function contactSheet(g, t) {
  const u = t - SH[2];
  // la planche, posée sur la table lumineuse sombre
  const zoomIn = E.in3(inv(0.42, 0.79, u));
  const cols = 3, rows = 4, tw = 300, th = 380, gx = 22, gy = 30;
  const SW = cols * tw + (cols - 1) * gx, SHh = rows * th + (rows - 1) * gy;
  const x0 = (W - SW) / 2, y0 = (H - SHh) / 2 + 20;
  const ci = CIRCLED % cols, cj = Math.floor(CIRCLED / cols);
  const tcx = x0 + ci * (tw + gx) + tw / 2, tcy = y0 + cj * (th + gy) + th / 2;
  const S = lerp(1, Math.max(W / tw, H / th) * 1.02, zoomIn);
  g.fillStyle = '#0f0f10'; g.fillRect(0, 0, W, H);
  g.save();
  g.translate(lerp(W / 2, W / 2, zoomIn), H / 2); g.scale(S, S);
  g.translate(-lerp(W / 2, tcx, Math.min(1, zoomIn * 1.4)), -lerp(H / 2, tcy, Math.min(1, zoomIn * 1.4)));
  g.fillStyle = '#e9e6df'; g.fillRect(x0 - 40, y0 - 90, SW + 80, SHh + 150);
  font(g, { size: 15, family: 'mono', spacing: 3 }); g.fillStyle = '#5c574f'; g.textBaseline = 'top';
  g.fillText('NM DESIGN — ROLL 01 — 2026', x0, y0 - 60);
  for (let n = 0; n < SHEET.length; n++) {
    const i = n % cols, j = Math.floor(n / cols);
    const x = x0 + i * (tw + gx), y = y0 + j * (th + gy);
    const app = E.out(inv(0.02 * n, 0.02 * n + 0.18, u));
    g.globalAlpha = app;
    g.fillStyle = '#111'; g.fillRect(x, y, tw, th);
    cover(g, img(SHEET[n], false), x + 6, y + 6, tw - 12, th - 12, { fx: 0.5 });
    g.fillStyle = '#5c574f'; font(g, { size: 13, family: 'mono', spacing: 2 });
    g.fillText(`${String(n + 1).padStart(2, '0')}A`, x, y + th + 6);
    g.globalAlpha = 1;
  }
  // trait de crayon gras qui entoure la vue choisie
  const draw = E.inOut(inv(0.08, 0.36, u));
  if (draw > 0) {
    g.save();
    g.strokeStyle = 'rgba(255,79,43,0.92)'; g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath();
    const N = 90, turns = 1.15;
    for (let k = 0; k <= N * draw; k++) {
      const a = -2.2 + (k / N) * TAU * turns;
      const rr = 1 + 0.06 * Math.sin(a * 3 + 1) + 0.03 * Math.sin(a * 7);
      const px = tcx + Math.cos(a) * (tw * 0.66) * rr, py = tcy + Math.sin(a) * (th * 0.62) * rr;
      k ? g.lineTo(px, py) : g.moveTo(px, py);
    }
    g.stroke();
    g.restore();
  }
  g.restore();
  return zoomIn;
}

export async function draw(g, t, p) {
  const kick = hit(t, EV.kick, 12);
  if (t >= SH[2]) {
    const z = contactSheet(g, t);
    p.ca = 1.2 + 4 * z; p.zoom = 0.1 * E.in3(z); p.center = [0.5, 0.5];
    p.flash = 0.3 * Math.exp(-(t - SH[2]) * 14);
    p.bloom = 0.2; p.vig = 0.4; p.grain = 0.05;
    return;
  }
  const n = SH.findIndex((s) => t < s);                 // vue en cours
  const st = n === 0 ? T0 : SH[n - 1], en = SH[n];
  const k = inv(st, en, t);
  const shot = SHOTS[n];
  const focus = n === 0 ? E.inOut(inv(T0 + 0.18, T0 + 0.62, t)) : E.inOut(inv(st + 0.06, st + 0.36, t));
  const lock = inv(en - 0.32, en - 0.3, t);

  // l'image dans le viseur : flou de mise au point → net
  g.fillStyle = '#030304'; g.fillRect(0, 0, W, H);
  g.save();
  const blur = (1 - focus) * 26;
  if (blur > 0.4) g.filter = `blur(${blur.toFixed(1)}px)`;
  const drift = 10 * Math.sin(t * 2.1);
  cover(g, img(shot.src), drift, 0, W, H, { fx: shot.fx, fy: shot.fy, zoom: lerp(shot.z0, shot.z1, E.out(k)) });
  g.restore();
  if (n === 0) bokeh(g, t, 1 - focus * 0.85);
  // assombrissement du viseur hors cadre
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, 0, W, H);
  viewfinder(g, t, shot, lock, n);

  // les vues déjà prises filent en vignette en bas à gauche
  for (let i = 0; i < n; i++) {
    const a = E.inOut(inv(SH[i] + 0.02, SH[i] + 0.3, t));
    const x = lerp(0, 74 + i * 18, a), y = lerp(0, H - 520 - i * 12, a), w = lerp(W, 150, a), h = lerp(H, 230, a);
    g.save();
    g.fillStyle = '#f2efe8'; g.fillRect(x - 5, y - 5, w + 10, h + 10);
    cover(g, img(SHOTS[i].src), x, y, w, h, { fx: SHOTS[i].fx, fy: SHOTS[i].fy, zoom: SHOTS[i].z1 });
    g.restore();
  }
  // obturateur : rideau noir de deux images + flash
  const since = t - (n === 0 ? -9 : SH[n - 1]);
  if (since >= 0 && since < 0.07) { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); }
  p.flash = (since < 0.07 ? 0 : 0.25 * Math.exp(-(since - 0.07) * 16) * (n > 0 ? 1 : 0)) + 0.12 * Math.exp(-(t - T0) * 12);
  p.zoom = 0.015 * kick; p.ca = 1.4 + 1.5 * kick;
  p.bloom = 0.26; p.bloomThr = 0.55; p.vig = 0.5; p.grain = 0.06;
}
