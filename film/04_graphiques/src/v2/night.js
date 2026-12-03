/**
 * 03 — NIGHT DRIVE. Les lignes de lumière de la dalle deviennent un tunnel,
 * de nuit, vu du siège conducteur. Une lampe au sodium passe à chaque temps
 * (152 BPM), les tirets de la chaussée mouillée sur les croches, les feux
 * arrière d'une voiture devant, le capot qui reflète chaque lampe.
 * Au bout : la sortie du tunnel, l'éblouissement, et la voiture.
 */
import { W, H, C, E, inv, clamp, lerp, rgba, vnoise, hash1 } from '../lib.js';
import { CUE, EV, E8, hit, chap } from './util.js';

const CH = chap('night');
export const span = [CH.start, CH.end];
const T0 = CH.start, T1 = CH.end;

const F = 820;                     // focale (px)
const D = 12;                      // espacement des lampes (m) → une par temps
const V = D / E8;                  // vitesse (≈ 30 m/s, ≈ 110 km/h)
const CAM_Y = 1.15;                // hauteur des yeux
const XL = -2.9, XR = 6.1, YC = 3.7, YR = -CAM_Y;
const LAMP_X = [-2.35, 5.55], LAMP_Y = 3.35, LAMP_L = 1.7;
const Z_EXIT0 = V * (T1 - 0.05 - T0) + 6;          // distance de la sortie au début
const SODIUM = '#ff9a3c', TEAL = '#0f1d22';

/** distance (m) de la lampe n au temps t : la lampe n sort du champ à T0 + n·E8 */
const zLamp = (n, t) => 3.4 + V * (T0 + n * E8 - t);

export async function draw(g, t, p) {
  const u = t - T0;
  const kick = hit(t, EV.kick, 14);
  const snare = hit(t, EV.snare, 10);
  // caméra : vibrations de la route, rebond sur les kicks
  const shakeY = 5 * kick + 2.2 * vnoise(t * 9.1) + 1.2 * vnoise(t * 23.0 + 4);
  const shakeX = 1.6 * vnoise(t * 7.3 + 9);
  const roll = 0.006 * vnoise(t * 0.9 + 2) - 0.004 * Math.sin(u * 1.1);
  const cx = W / 2 + shakeX, cy = H * 0.44 + shakeY;
  const P = (x, y, z) => [cx + (F * x) / z, cy - (F * y) / z];
  const zExit = Math.max(0.8, Z_EXIT0 - V * u);

  g.save();
  g.translate(W / 2, H / 2); g.rotate(roll); g.translate(-W / 2, -H / 2);
  g.fillStyle = '#040506'; g.fillRect(-60, -60, W + 120, H + 120);

  // 1) sortie du tunnel : la ville la nuit, au point de fuite
  {
    const [x0, y0] = P(XL, YC, zExit), [x1, y1] = P(XR, YR, zExit);
    const gr = g.createLinearGradient(0, y0, 0, y1);
    gr.addColorStop(0, '#0d1a33'); gr.addColorStop(0.55, '#23365a'); gr.addColorStop(1, '#3a2a2a');
    g.fillStyle = gr; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    // la ville : silhouettes d'immeubles, fenêtres, lumières (bokeh)
    g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip();
    const sc = (x1 - x0) / (XR - XL);
    for (let i = 0; i < 14; i++) {
      const bw = (x1 - x0) * (0.06 + 0.08 * hash1(i * 3.1)), bh = (y1 - y0) * (0.25 + 0.45 * hash1(i * 7.7));
      const bxx = lerp(x0, x1, hash1(i * 1.3 + 0.2)) - bw / 2;
      g.fillStyle = '#081020'; g.fillRect(bxx, y1 - (y1 - y0) * 0.22 - bh, bw, bh + (y1 - y0) * 0.22);
    }
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 34; i++) {
      const bx = lerp(x0, x1, hash1(i * 2.17 + 5)), by = lerp(y0, y1, 0.3 + 0.5 * hash1(i * 5.31 + 1));
      const r = Math.max(1.5, sc * (0.12 + 0.18 * ((i * 0.91) % 1)));
      const col = i % 3 === 0 ? '#ffd6a0' : i % 3 === 1 ? '#9fc4ff' : '#ff8a5c';
      const b = g.createRadialGradient(bx, by, 0, bx, by, r * 3);
      b.addColorStop(0, rgba(col, 0.9)); b.addColorStop(0.3, rgba(col, 0.35)); b.addColorStop(1, rgba(col, 0));
      g.fillStyle = b; g.fillRect(bx - r * 3, by - r * 3, r * 6, r * 6);
    }
    g.restore();
  }

  // 2) tunnel : tranches de 3 m qui défilent (joints des panneaux), éclairées par les lampes
  const SEG = 3, zoff = (V * u) % SEG;
  const lampsZ = [];
  for (let n = -2; n < 40; n++) { const z = zLamp(n, t); if (z > -4 && z < zExit) lampsZ.push(z); }
  const light = (z) => { let s = 0; for (const lz of lampsZ) { const d = z - lz; s += Math.exp(-(d * d) / 30); } return Math.min(1.1, s); };
  for (let z = Math.min(zExit, 150) - ((Math.min(zExit, 150) + zoff) % SEG); z > 0.6; z -= SEG) {
    const za = Math.max(0.6, z - SEG), zb = Math.min(z, zExit);
    if (zb <= za) continue;
    const L = light((za + zb) / 2);
    const fog = Math.exp(-za / 70);
    const wall = (k) => mixRGB(TEAL, SODIUM, 0.3 * L * k);
    const quad = (pts, col, a = 1) => {
      g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
      g.fillStyle = rgbaRGB(col, a * fog); g.fill();
    };
    // murs, plafond, chaussée
    quad([P(XL, YR, za), P(XL, YC, za), P(XL, YC, zb), P(XL, YR, zb)], wall(1.0));
    quad([P(XR, YR, za), P(XR, YC, za), P(XR, YC, zb), P(XR, YR, zb)], wall(0.7));
    quad([P(XL, YC, za), P(XR, YC, za), P(XR, YC, zb), P(XL, YC, zb)], wall(0.45));
    quad([P(XL, YR, za), P(XR, YR, za), P(XR, YR, zb), P(XL, YR, zb)], mixRGB('#060709', SODIUM, 0.035 * L));
    // joint de panneau
    const [ja, jb] = [P(XL, YR, za), P(XL, YC, za)];
    g.strokeStyle = `rgba(0,0,0,${0.5 * fog})`; g.lineWidth = Math.max(1, 30 / za);
    g.beginPath(); g.moveTo(ja[0], ja[1]); g.lineTo(jb[0], jb[1]); g.stroke();
  }

  // 3) marquages : ligne continue à gauche, tirets à droite (tous les 6 m → deux par temps)
  g.save();
  const dashOff = (V * u) % 6;
  for (let z = 90 - ((90 + dashOff) % 6); z > 0.7; z -= 6) {
    const za = Math.max(0.7, z), zb = Math.min(zExit, z + 3);
    if (zb <= za) continue;
    lineQuad(g, P, 1.75, 0.13, za, zb, `rgba(236,232,222,${0.75 * Math.exp(-za / 60)})`);
  }
  lineQuad(g, P, -1.75, 0.12, 0.7, Math.min(zExit, 90), 'rgba(236,232,222,0.45)');
  g.restore();

  // 3b) asphalte mouillé : reflets ponctuels qui filent vers la caméra (vitesse)
  g.save(); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 60; i++) {
    const x = lerp(-2.6, 5.8, hash1(i * 4.13 + 0.7));
    const z = 0.9 + ((hash1(i * 9.7) * 48 - V * u) % 48 + 48) % 48;
    if (z > zExit) continue;
    const [ax, ay] = P(x, YR, z), [bx, by] = P(x, YR, z + V / 40);
    const a = 0.22 * Math.exp(-z / 30) * (0.35 + light(z));
    g.strokeStyle = rgba('#ffcf9a', a); g.lineWidth = Math.max(1, 26 / z);
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
  }
  g.restore();

  // 4) lampes au sodium (plafond) + reflets sur la chaussée mouillée
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const lz of lampsZ) {
    if (lz < 0.9) continue;
    const zf = lz + LAMP_L + V / 60;                     // + filé (obturation 1/60 s)
    for (const lx of LAMP_X) {
      const [ax, ay] = P(lx, LAMP_Y, lz), [bx, by] = P(lx, LAMP_Y, zf);
      const fog = Math.exp(-lz / 85);
      const wpx = Math.max(1.5, (F * 0.22) / lz);
      g.strokeStyle = rgba('#fff2dc', 0.95 * fog); g.lineWidth = wpx; g.lineCap = 'round';
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
      // halo
      const r = Math.max(8, (F * 1.1) / lz);
      const mx = (ax + bx) / 2, my = (ay + by) / 2;
      const hg = g.createRadialGradient(mx, my, 0, mx, my, r * 2.2);
      hg.addColorStop(0, rgba(SODIUM, 0.55 * fog)); hg.addColorStop(0.35, rgba(SODIUM, 0.16 * fog)); hg.addColorStop(1, rgba(SODIUM, 0));
      g.fillStyle = hg; g.fillRect(mx - r * 2.2, my - r * 2.2, r * 4.4, r * 4.4);
      // reflet : traînée verticale sous la lampe, sur l'asphalte mouillé
      const [rx, ry] = P(lx * 0.92, YR, lz + 2);
      const len = Math.min(H, (F * 2.6) / Math.max(lz, 1.5));
      g.save(); g.translate(rx, ry + len * 0.35); g.scale(wpx * 1.6 / 100, len / 100);
      const rg = g.createRadialGradient(0, 0, 0, 0, 0, 100);
      rg.addColorStop(0, rgba(SODIUM, 0.3 * fog)); rg.addColorStop(0.5, rgba(SODIUM, 0.1 * fog)); rg.addColorStop(1, rgba(SODIUM, 0));
      g.fillStyle = rg; g.fillRect(-100, -100, 200, 200); g.restore();
    }
  }
  g.restore();

  // 5) la voiture devant : silhouette, feux arrière (plus vifs sur la caisse claire), reflets
  {
    const zc = 19 + 3 * Math.sin(u * 0.7) - 1.2 * snare, xc = 0.3 + 0.12 * Math.sin(u * 0.45);
    const [l, top] = P(xc - 0.92, YR + 1.32, zc), [r, bot] = P(xc + 0.92, YR + 0.18, zc);
    const Lc = light(zc);
    g.fillStyle = mixRGBs('#050506', SODIUM, 0.1 * Lc);
    g.beginPath(); g.roundRect(l, top, r - l, bot - top, 6); g.fill();
    g.fillStyle = rgba(SODIUM, 0.25 * Lc); g.fillRect(l + 4, top, r - l - 8, 2);       // reflet de toit
    g.save(); g.globalCompositeOperation = 'lighter';
    const brake = 0.65 + 0.35 * snare;
    for (const sx of [-0.72, 0.72]) {
      const [tx, ty] = P(xc + sx, YR + 0.78, zc);
      const rr = (F * 0.12) / zc;
      g.fillStyle = rgba('#ff2a1a', brake); g.fillRect(tx - rr * 1.6, ty - rr * 0.45, rr * 3.2, rr * 0.9);
      const tg = g.createRadialGradient(tx, ty, 0, tx, ty, rr * 9);
      tg.addColorStop(0, rgba('#ff3b24', 0.5 * brake)); tg.addColorStop(1, 'rgba(255,40,20,0)');
      g.fillStyle = tg; g.fillRect(tx - rr * 9, ty - rr * 9, rr * 18, rr * 18);
      const ry = P(0, YR, zc - 1)[1];
      const rg = g.createLinearGradient(0, ry, 0, ry + 260);
      rg.addColorStop(0, rgba('#ff3b24', 0.3 * brake)); rg.addColorStop(1, 'rgba(255,40,20,0)');
      g.fillStyle = rg; g.fillRect(tx - rr * 1.2, ry, rr * 2.4, 260);
    }
    g.restore();
  }
  g.restore();   // roulis

  // 6) capot (premier plan) qui reflète chaque lampe qui passe
  {
    const hy = H * 0.885 + shakeY * 0.4;
    g.save();
    g.beginPath(); g.moveTo(-10, H + 10); g.lineTo(-10, hy + 60);
    g.quadraticCurveTo(W / 2, hy - 40, W + 10, hy + 60); g.lineTo(W + 10, H + 10); g.closePath();
    const hg = g.createLinearGradient(0, hy - 40, 0, H);
    hg.addColorStop(0, '#121316'); hg.addColorStop(1, '#020203');
    g.fillStyle = hg; g.fill();
    g.clip();
    g.globalCompositeOperation = 'lighter';
    for (const lz of lampsZ) {
      if (lz > 26 || lz < -3) continue;
      const k = inv(26, -3, lz);                         // la lampe approche → le reflet glisse vers le bord
      for (const side of [-1, 1]) {
        const x = W / 2 + side * lerp(30, W * 0.62, E.in2(k));
        const y = hy + lerp(-10, 70, k);
        const a = 0.5 * Math.sin(Math.PI * k);
        const rg = g.createRadialGradient(x, y, 0, x, y, 160);
        rg.addColorStop(0, rgba('#ffd9a8', a)); rg.addColorStop(1, rgba(SODIUM, 0));
        g.save(); g.translate(x, y); g.scale(2.6, 0.32); g.translate(-x, -y);
        g.fillStyle = rg; g.fillRect(x - 160, y - 160, 320, 320); g.restore();
      }
    }
    g.restore();
    // ligne de capot
    g.strokeStyle = 'rgba(255,190,140,0.10)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(-10, hy + 60); g.quadraticCurveTo(W / 2, hy - 40, W + 10, hy + 60); g.stroke();
  }

  // 7) sortie : l'éblouissement monte, flash au passage
  const glare = E.in3(inv(T1 - 0.75, T1 - 0.06, t));
  if (glare > 0) {
    const [ex, ey] = P((XL + XR) / 2, (YC + YR) / 2, zExit);
    g.save(); g.globalCompositeOperation = 'lighter';
    const R = lerp(200, 1500, glare);
    const gg = g.createRadialGradient(ex, ey, 0, ex, ey, R);
    gg.addColorStop(0, `rgba(220,232,255,${0.9 * glare})`); gg.addColorStop(0.4, `rgba(150,180,255,${0.35 * glare})`); gg.addColorStop(1, 'rgba(120,150,255,0)');
    g.fillStyle = gg; g.fillRect(0, 0, W, H);
    g.restore();
  }

  // optique
  const enter = Math.exp(-u * 7);
  p.center = [0.5, cy / H];
  p.zoom = 0.05 + 0.05 * kick + 0.12 * enter + 0.12 * glare;
  p.ca = 1.6 + 3 * kick + 5 * enter;
  p.flash = 0.42 * enter + 0.8 * E.in3(inv(T1 - 0.16, T1, t));
  p.bloom = 0.42; p.bloomThr = 0.42;
  p.vig = 0.46; p.grain = 0.055;
}

/* ---------- utilitaires ---------- */
function hexRGB(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function mixRGB(a, b, k) { const A = hexRGB(a), B = hexRGB(b); k = clamp(k); return A.map((x, i) => x + (B[i] - x) * k); }
function rgbaRGB(c, a) { return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`; }
function mixRGBs(a, b, k) { return rgbaRGB(mixRGB(a, b, k), 1); }
/** bande au sol (marquage) de largeur w centrée en x, entre za et zb */
function lineQuad(g, P, x, w, za, zb, col) {
  const q = [P(x - w / 2, YR, za), P(x + w / 2, YR, za), P(x + w / 2, YR, zb), P(x - w / 2, YR, zb)];
  g.beginPath(); q.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath();
  g.fillStyle = col; g.fill();
}
