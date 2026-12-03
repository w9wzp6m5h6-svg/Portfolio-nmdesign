/**
 * TRANSITION — on entre physiquement dans l'écran.
 *
 * La caméra est déduite du suivi de l'écran de l'iMac (homographie → caméra
 * 2D : centre, échelle, roulis) : le moodboard « vivant » se pose exactement
 * sur celui des rushes. Puis les cartes se décollent de la dalle et filent de
 * part et d'autre de la caméra (vraie parallaxe), le fond clair s'éteint, et
 * l'on plonge dans la carte noire « IDEA — 001 » jusqu'à son point orange.
 */
import quads from '../../../05_montage/build/imac_quads.json';
import { W, H, C, E, inv, clamp, lerp, rng, TAU } from '../lib.js';
import { srcFrameAt, drawSrc } from './act1.js';
import { CARDS, IDEA, BW, BH, drawCard, drawBoardBackground } from '../board.js';

export const span = [8.38, 9.6];
const T_END = 8.82;          // dernière image des rushes
const FOCAL = 1000;
const LZ = 1.25, TAU_Z = 0.62, TAU_C = 0.3, TAU_R = 0.3;

const R = rng(334);
const LIFT = CARDS.map((c) => (c === IDEA ? 0 : 0.15 + 0.85 * R()));
const SPIN = CARDS.map(() => (R() - 0.5) * 0.9);

function quadAt(f) {
  const a = Math.floor(f), k = f - a;
  let qa = quads[a], qb = quads[a + 1];
  if (!qa) { let i = a; while (i > 0 && !quads[i]) i--; qa = quads[i]; }
  if (!qb) return qa;
  return qa.map((p, i) => [lerp(p[0], qb[i][0], k), lerp(p[1], qb[i][1], k)]);
}

/** Affine (moindres carrés) qui envoie les coins du board sur le quad suivi. */
function camFromQuad(q) {
  const P = [[0, 0], [BW, 0], [BW, BH], [0, BH]];
  const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], bx = [0, 0, 0], by = [0, 0, 0];
  P.forEach(([x, y], i) => {
    const r = [x, y, 1];
    for (let a = 0; a < 3; a++) { for (let b = 0; b < 3; b++) M[a][b] += r[a] * r[b]; bx[a] += r[a] * q[i][0]; by[a] += r[a] * q[i][1]; }
  });
  const solve = (A, v) => { // Cramer 3×3
    const det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    const D = det(A);
    return [0, 1, 2].map((k) => det(A.map((row, i) => row.map((x, j) => (j === k ? v[i] : x)))) / D);
  };
  const [a, b, c] = solve(M, bx), [d, e, f] = solve(M, by);
  const s = Math.sqrt(Math.abs(a * e - b * d));
  const th = Math.atan2(d, a);
  // centre du board vu au centre de l'image
  const det = a * e - b * d;
  const X = W / 2 - c, Y = H / 2 - f;
  return { cx: (e * X - b * Y) / det, cy: (-d * X + a * Y) / det, s, th };
}

const CAM_END = camFromQuad(quadAt(srcFrameAt(T_END - 1e-4)));

export function camAt(t) {
  if (t <= T_END) return camFromQuad(quadAt(srcFrameAt(t)));
  const u = t - T_END;
  const s = CAM_END.s * Math.exp(LZ * (1 - Math.exp(-u / TAU_Z)));
  const k = Math.exp(-u / TAU_C);
  return {
    cx: IDEA.cx + (CAM_END.cx - IDEA.cx) * k,
    cy: IDEA.cy + (CAM_END.cy - IDEA.cy) * k,
    s, th: CAM_END.th * Math.exp(-u / TAU_R),
  };
}

function setBoardTransform(g, cam, z = 0) {
  const d = FOCAL / cam.s;
  if (d - z <= 1) return false;
  const k = FOCAL / (d - z);
  const cs = Math.cos(cam.th) * k, sn = Math.sin(cam.th) * k;
  g.setTransform(cs, sn, -sn, cs, W / 2 - (cs * cam.cx - sn * cam.cy), H / 2 - (sn * cam.cx + cs * cam.cy));
  return k;
}

/** Position écran du point « idée » (repris par la scène suivante). */
export function dotAt(t) {
  const cam = camAt(t);
  const cs = Math.cos(cam.th) * cam.s, sn = Math.sin(cam.th) * cam.s;
  return { x: W / 2 + cs * (IDEA.cx - cam.cx) - sn * (IDEA.cy - cam.cy), y: H / 2 + sn * (IDEA.cx - cam.cx) + cs * (IDEA.cy - cam.cy), r: 7 * cam.s };
}

export async function draw(g, t, p, frame) {
  const cam = camAt(t);
  // au-delà des rushes : la dernière image continue de s'approcher (zoom numérique)
  if (t > T_END) {
    const k = cam.s / CAM_END.s, dth = cam.th - CAM_END.th;
    const cs = Math.cos(cam.th) * cam.s, sn = Math.sin(cam.th) * cam.s;
    const ox = cs * (CAM_END.cx - cam.cx) - sn * (CAM_END.cy - cam.cy);
    const oy = sn * (CAM_END.cx - cam.cx) + cs * (CAM_END.cy - cam.cy);
    await drawSrc(g, srcFrameAt(T_END - 1e-4) / 30, 1, (gg) => {
      gg.translate(W / 2 + ox, H / 2 + oy); gg.rotate(dth); gg.scale(k, k); gg.translate(-W / 2, -H / 2);
    });
  }

  const boardA = E.inOut(inv(8.38, 8.62, t));
  const bgA = 1 - E.inOut3(inv(8.6, 9.05, t));
  const lift = 560 * E.in2(inv(8.44, 9.3, t));

  // le fond clair de la dalle s'éteint : derrière, le noir de l'esprit
  if (boardA > 0) {
    g.save();
    g.globalAlpha = boardA * (1 - bgA);
    g.fillStyle = '#030304'; g.fillRect(0, 0, W, H);
    g.restore();
    g.save();
    setBoardTransform(g, cam, 0);
    g.globalAlpha = boardA * bgA;
    g.fillStyle = '#0a0a0b'; g.fillRect(-70, -70, BW + 140, BH + 140);   // cadre noir de l'iMac
    drawBoardBackground(g);
    g.restore();
  }

  // les cartes se décollent et passent de part et d'autre de la caméra
  const d = FOCAL / cam.s;
  const order = CARDS.map((c, i) => i).sort((a, b) => LIFT[a] - LIFT[b]);
  for (const i of order) {
    const c = CARDS[i];
    if (c === IDEA) continue;
    const z = lift * LIFT[i];
    const gap = d - z;
    const a = boardA * clamp((gap - 22) / 110);
    if (a <= 0.003) continue;
    g.save();
    const k = setBoardTransform(g, cam, z);
    if (!k) { g.restore(); continue; }
    g.globalAlpha = a;
    const cx = c.x + c.w / 2, cy = c.y + c.h / 2;
    g.translate(cx, cy);
    g.rotate(SPIN[i] * (lift / 560));
    g.translate(-c.w / 2, -c.h / 2);
    if (lift > 1) { g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 30 * LIFT[i]; }
    drawCard(g, c);
    g.restore();
  }
  // la carte « idée » reste sur la dalle : c'est la destination
  if (boardA > 0) {
    g.save();
    setBoardTransform(g, cam, 0);
    g.globalAlpha = boardA;
    g.translate(IDEA.x, IDEA.y);
    drawCard(g, IDEA, { dot: 0, label: false });
    g.restore();
  }
  // le point : respiration avant l'explosion
  const dot = dotAt(t);
  const breath = E.inOut(inv(9.32, 9.58, t));
  const r = dot.r * (1 - 0.22 * breath);
  const glowR = r * (4 + 5 * breath + 2 * inv(9.0, 9.4, t));
  g.save();
  g.globalCompositeOperation = 'lighter';
  const gr = g.createRadialGradient(dot.x, dot.y, 0, dot.x, dot.y, glowR);
  gr.addColorStop(0, `rgba(255,79,43,${0.6 + 0.3 * breath})`); gr.addColorStop(0.35, 'rgba(255,79,43,0.18)'); gr.addColorStop(1, 'rgba(255,79,43,0)');
  g.fillStyle = gr; g.globalAlpha = boardA;
  g.fillRect(dot.x - glowR, dot.y - glowR, glowR * 2, glowR * 2);
  g.restore();
  g.save(); g.globalAlpha = boardA; g.fillStyle = C.accent; g.beginPath(); g.arc(dot.x, dot.y, r, 0, TAU); g.fill(); g.restore();

  // le passage de la vitre : un reflet traverse l'image
  const sweep = inv(8.44, 8.8, t);
  if (sweep > 0 && sweep < 1) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    const x = lerp(-600, W + 600, E.inOut(sweep));
    g.translate(x, H / 2); g.rotate(-0.42);
    const lg = g.createLinearGradient(-220, 0, 220, 0);
    lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, `rgba(255,248,240,${0.22 * Math.sin(Math.PI * sweep)})`); lg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = lg; g.fillRect(-220, -1600, 440, 3200);
    g.restore();
  }

  // micro-glitchs numériques (calés sur les blips du son)
  if (t > 8.86 && t < 9.25 && frame % 3 === 0) {
    const r2 = rng(frame * 7 + 3);
    for (let k = 0; k < 5; k++) {
      const y = Math.floor(r2() * H), h = 12 + Math.floor(r2() * 70), dx = (r2() - 0.5) * 70;
      g.drawImage(g.canvas, 0, y, W, h, dx, y, W, h);
    }
  }

  // optique
  const push = Math.sin(Math.PI * inv(8.62, 9.4, t));
  p.ca = 1 + 11 * push + 6 * Math.sin(Math.PI * sweep);
  p.zoom = 0.07 * push;
  p.center = [clamp(dot.x / W), clamp(dot.y / H)];
  p.bloom = 0.2 + 0.25 * push;
  p.vig = 0.36 + 0.25 * inv(9.0, 9.5, t);
  p.grain = 0.05;
}
