/**
 * 04 — CARMINE. Sortie du tunnel, éblouissement… et la voiture : les rendus
 * 3D « Vanta » de Noah, étalonnés nuit, balayés par la lumière des
 * lampadaires, quatre plans sur les temps (le dernier sur la caisse claire).
 * La roue qui tourne puis freine devient — raccord par la forme — le vinyle.
 */
import { W, H, C, E, inv, clamp, lerp, rgba, work, im, hash1 } from '../lib.js';
import { EV, E8, hit, chap } from './util.js';

const CH = chap('car');
export const span = [CH.start, CH.end];
const T0 = CH.start, Q = 2 * E8;            // un plan = deux temps (0,789 s)
export const WHEEL = { x: 540, y: 900, r: 470 };   // partagé avec le vinyle (raccord)

let off = null;
export async function init() {
  await Promise.all([work('vanta/car_cover', 2200), work('vanta/car_front', 2200), work('vanta/car_side', 2200), work('vanta/car_wheel', 1400)]);
  off = document.createElement('canvas'); off.width = W; off.height = H;
}

const GRADE = 'brightness(0.82) contrast(1.16) saturate(1.06)';

/** dessine img de sorte que le point (ix, iy) de l'image tombe en (sx, sy), à l'échelle s */
function place(g, img, ix, iy, sx, sy, s, rot = 0) {
  g.save();
  g.translate(sx, sy); if (rot) g.rotate(rot); g.scale(s, s);
  g.drawImage(img, -ix, -iy);
  g.restore();
}
/** balayage de lumière : ajoute l'image elle-même, masquée par une bande mobile */
function sweep(g, drawFn, x, ang, width, a) {
  if (a <= 0) return;
  const o = off.getContext('2d');
  o.setTransform(1, 0, 0, 1, 0, 0); o.globalCompositeOperation = 'source-over'; o.globalAlpha = 1; o.filter = 'none';
  o.fillStyle = '#000'; o.fillRect(0, 0, W, H);
  o.save(); o.translate(x, H / 2); o.rotate(ang);
  const lg = o.createLinearGradient(-width, 0, width, 0);
  lg.addColorStop(0, '#000'); lg.addColorStop(0.5, '#fff'); lg.addColorStop(1, '#000');
  o.fillStyle = lg; o.fillRect(-width, -H * 1.5, 2 * width, H * 3);
  o.restore();
  o.globalCompositeOperation = 'multiply';
  drawFn(o);
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.drawImage(off, 0, 0); g.restore();
}
/** reflet anamorphique (phare) */
function flare(g, x, y, a, len = 900) {
  if (a <= 0) return;
  g.save(); g.globalCompositeOperation = 'lighter';
  const lg = g.createLinearGradient(x - len, 0, x + len, 0);
  lg.addColorStop(0, 'rgba(120,170,255,0)'); lg.addColorStop(0.5, `rgba(200,225,255,${0.55 * a})`); lg.addColorStop(1, 'rgba(120,170,255,0)');
  g.fillStyle = lg; g.fillRect(x - len, y - 3, 2 * len, 6);
  g.fillStyle = lg; g.globalAlpha = 0.35; g.fillRect(x - len, y - 14, 2 * len, 28);
  g.globalAlpha = 1;
  const rg = g.createRadialGradient(x, y, 0, x, y, 140);
  rg.addColorStop(0, `rgba(255,255,255,${0.9 * a})`); rg.addColorStop(0.2, `rgba(190,215,255,${0.35 * a})`); rg.addColorStop(1, 'rgba(150,190,255,0)');
  g.fillStyle = rg; g.fillRect(x - 140, y - 140, 280, 280);
  g.restore();
}
/** reflet sur l'asphalte mouillé, sous la ligne de sol */
function reflect(g, fn, gy, a = 0.3) {
  g.save();
  g.beginPath(); g.rect(0, gy, W, H - gy); g.clip();
  g.globalAlpha = a;
  g.translate(0, 2 * gy); g.scale(1, -1);
  g.filter = 'blur(3px) brightness(0.8)';
  fn(g);
  g.restore();
  const fg = g.createLinearGradient(0, gy, 0, gy + 520);
  fg.addColorStop(0, 'rgba(5,4,5,0.2)'); fg.addColorStop(1, 'rgba(5,4,5,1)');
  g.fillStyle = fg; g.fillRect(0, gy, W, H - gy);
}
/** pluie fine, éclairée en contre-jour */
function rain(g, t, a = 0.16, seed = 0) {
  g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  for (let i = 0; i < 90; i++) {
    const sp = 2600 + 900 * hash1(i + seed);
    const x = ((hash1(i * 3.7 + seed) * (W + 300) + t * 380) % (W + 300)) - 150;
    const y = ((hash1(i * 7.1 + seed) * (H + 400) + t * sp) % (H + 400)) - 200;
    const l = 40 + 70 * hash1(i * 1.3);
    g.strokeStyle = `rgba(210,225,255,${a * (0.4 + 0.6 * hash1(i * 9.1))})`; g.lineWidth = 1.2 + hash1(i * 2.2);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - l * 0.13, y - l); g.stroke();
  }
  g.restore();
}
/** filé de coupe : copies décalées (flou de bougé) au début de chaque plan */
function whip(g, drawFn, k, dx, dy) {
  if (k <= 0.001) { drawFn(g); return; }
  const n = 6;
  for (let i = 0; i < n; i++) {
    g.save(); g.globalAlpha = i === 0 ? 1 : 0.42; g.translate(dx * k * (i / n - 0.5), dy * k * (i / n - 0.5)); drawFn(g); g.restore();
  }
}

export async function draw(g, t, p) {
  const u = t - T0;
  const i = clamp(Math.floor(u / Q), 0, 3);
  const k = (u - i * Q) / Q;                     // 0→1 dans le plan
  const ts = u - i * Q;
  const cutK = Math.exp(-ts * 18);               // énergie de la coupe
  const kick = hit(t, EV.kick, 12);
  g.fillStyle = '#050405'; g.fillRect(0, 0, W, H);
  g.filter = GRADE;

  if (i === 0) {
    // A — la GT sombre surgit de l'éblouissement ; travelling latéral, lampadaires
    const img = im('vanta/car_cover', 2200);
    const s = lerp(1.62, 1.72, E.out(k));
    const fn = (c) => place(c, img, lerp(760, 1040, E.inOut(k)), 690, W / 2, H * 0.52, s);
    whip(g, fn, 0, 0, 0);
    g.filter = 'none';
    reflect(g, fn, H * 0.52 + (868 - 690) * s);
    sweep(g, fn, lerp(-300, W + 400, E.inOut(inv(0.05, 0.95, k))), 0.42, 260, 1.4);
    sweep(g, fn, lerp(-900, W - 100, E.inOut(inv(0.25, 1, k))), 0.42, 160, 0.9 * kick + 0.5);
    p.flash = 0.55 * Math.exp(-ts * 9);
  } else if (i === 1) {
    // B — gros plan phare : la signature lumineuse s'allume sur le kick
    const img = im('vanta/car_front', 2200);
    const R = 2200 / 1400;
    const s = lerp(1.62, 1.82, E.out(k));
    const hx = 815 * R, hy = 320 * R;
    const fn = (c) => place(c, img, hx, hy, W * 0.36, H * 0.47, s);
    g.fillStyle = '#170909'; g.fillRect(0, 0, W, H);
    whip(g, fn, cutK, 220, 0);
    g.filter = 'none';
    const on = E.out(inv(0.12, 0.32, k)) + 0.6 * hit(t, EV.kick, 9);
    flare(g, W * 0.36 + 70 * s, H * 0.47 - 8 * s, 0.9 * on, 1100);
    flare(g, W * 0.36 - 60 * s, H * 0.47 + 4 * s, 0.5 * on, 700);
    sweep(g, fn, lerp(W + 300, -300, E.inOut(k)), -0.3, 200, 0.9);
  } else if (i === 2) {
    // C — profil carmin : filé latéral sur la caisse claire, reflets qui glissent
    const img = im('vanta/car_side', 2200);
    const s = 1.9;
    const ix = lerp(560, 1700, E.inOut3(k));
    const fn = (c) => place(c, img, ix, 820, W / 2, H * 0.5, s);
    whip(g, fn, cutK, -360, 0);
    g.filter = 'none';
    reflect(g, fn, H * 0.5 + (892 - 820) * s);
    for (let j = 0; j < 3; j++) sweep(g, fn, ((k * 1.8 + j / 3) % 1) * (W + 600) - 300, 0.12, 90, 0.7);
  } else {
    // D — la roue : elle tourne, freine… et se pose à la vitesse d'un 33 tours
    const img = im('vanta/car_wheel', 1400);
    const CX = 610, CY = 730, s = lerp(1.22, 1.27, E.inOut(k));
    g.filter = 'brightness(1.05) contrast(1.18) saturate(1.0)';
    const wx = WHEEL.x, wy = WHEEL.y;
    const fn = (c) => place(c, img, CX, CY, wx, wy, s);
    whip(g, fn, cutK, 0, 260);
    // rotation : vitesse qui tombe de 9 tr/s à 0,55 tr/s (33 tours) au raccord
    const w0 = 9 * Math.PI * 2, w1 = 0.55 * Math.PI * 2;
    const dec = E.out(inv(0.35, 1, k));
    const omega = lerp(w0, w1, dec);
    let ang = 0;                                   // intégrale de la vitesse
    for (let j = 0; j < 48; j++) ang += lerp(w0, w1, E.out(inv(0.35, 1, (k * (j + 0.5)) / 48))) * (ts / 48);
    const n = Math.round(lerp(10, 2, dec));
    const spread = omega / 60;                     // obturation 1/60 s
    g.save();
    g.beginPath(); g.arc(wx, wy, 440 * s, 0, Math.PI * 2); g.clip();
    for (let j = 0; j < n; j++) {
      g.globalAlpha = j === 0 ? 1 : 1 / (j + 1);
      const a = ang - spread * (j / Math.max(1, n - 1));
      g.save(); g.translate(wx, wy); g.rotate(a); g.translate(-wx, -wy); fn(g); g.restore();
    }
    g.restore();
    g.filter = 'none';
    sweep(g, fn, lerp(-200, W + 200, E.inOut(k)), 0.6, 240, 0.8);
    sweep(g, fn, lerp(W + 300, -300, E.inOut(inv(0.45, 1, k))), -0.5, 200, 1.2);
    // le décor s'éteint autour de la roue → il ne restera que le disque
    const iso = E.inOut(inv(0.55, 1, k));
    if (iso > 0) {
      g.save();
      const rg = g.createRadialGradient(wx, wy, 470 * s, wx, wy, 620 * s);
      rg.addColorStop(0, 'rgba(5,4,5,0)'); rg.addColorStop(1, `rgba(5,4,5,${iso})`);
      g.fillStyle = rg; g.fillRect(0, 0, W, H);
      g.restore();
    }
  }
  g.filter = 'none';

  rain(g, t, i === 3 ? 0.08 : 0.15, i * 11);
  // étalonnage nuit : ombres bleutées, hautes lumières chaudes
  g.save();
  g.globalCompositeOperation = 'soft-light';
  const gg = g.createLinearGradient(0, 0, 0, H);
  gg.addColorStop(0, 'rgba(40,70,120,0.55)'); gg.addColorStop(0.6, 'rgba(20,30,60,0.35)'); gg.addColorStop(1, 'rgba(255,120,60,0.25)');
  g.fillStyle = gg; g.fillRect(0, 0, W, H);
  g.restore();

  p.zoom = 0.08 * cutK + 0.02 * kick;
  p.ca = 1.6 + 6 * cutK + 2 * kick;
  p.flash = Math.max(p.flash, 0.1 * cutK);
  p.bloom = 0.32; p.bloomThr = 0.5; p.vig = 0.5; p.grain = 0.055;
}
