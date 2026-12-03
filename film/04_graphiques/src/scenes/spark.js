/**
 * L'ÉTINCELLE — le déclic. Le point orange explose ; puis chaque note de
 * l'arpège fait éclore une forme colorée (tache de lumière, anneau, ruban,
 * primitive géométrique) : on voit la musique, comme une synesthésie.
 * Les couleurs sont les accents des projets de Noah.
 */
import ev from '../../../05_montage/build/score_events.json';
import { W, H, C, E, FLAVOURS, inv, clamp, lerp, rng, TAU, pulse, rgba } from '../lib.js';
import { dotAt } from './transition.js';

export const span = [9.6, 13.75];
const T0 = 9.6, T1 = 13.6;
const ARPS = ev.arp.filter((e) => e.t >= T0 - 0.01 && e.t < T1);
const KICKS = ev.kick;

const R = rng(96);
const PARTS = Array.from({ length: 220 }, () => ({
  a: R() * TAU, v: 500 + R() * 2300, drag: 1.4 + R() * 2.6, size: 1.2 + R() * 5,
  col: FLAVOURS[Math.floor(R() * FLAVOURS.length)], life: 1.2 + R() * 1.8,
}));
const BLOOMS = ARPS.map((e, i) => {
  const r = rng(1000 + i);
  return {
    t: e.t, vel: e.vel, shape: i % 5,
    x: W / 2 + e.pan * 340 + (r() - 0.5) * 300,
    y: H / 2 - (e.midi - 76) * 34 + (r() - 0.5) * 260,
    col: FLAVOURS[(e.midi * 5 + i) % FLAVOURS.length],
    col2: FLAVOURS[(e.midi * 3 + 4) % FLAVOURS.length],
    ang: r() * TAU, curl: (r() - 0.5) * 3, len: 380 + r() * 420, rot: (r() - 0.5) * 2, sides: r() < 0.5 ? 3 : 4,
  };
});

function partPos(p, dt, cx, cy) {
  const d = p.v * (1 - Math.exp(-p.drag * dt)) / p.drag;
  return [cx + Math.cos(p.a) * d, cy + Math.sin(p.a) * d * 1.15];
}

function ribbonPoint(b, u) {
  const ang = b.ang + b.curl * u;
  const r = b.len * u;
  return [b.x + Math.cos(ang) * r + Math.sin(u * 5 + b.ang) * 30, b.y + Math.sin(ang) * r];
}

export function draw(g, t, p) {
  const dt = t - T0;
  const d0 = dotAt(T0 - 1e-3);
  const cx = d0.x, cy = d0.y;
  g.fillStyle = '#040405'; g.fillRect(0, 0, W, H);

  // zoom final : on est aspiré vers l'inspiration
  const out = E.in3(inv(13.0, 13.62, t));
  const kick = pulse(t, KICKS, 9);
  const sc = 1 + 0.022 * kick + 2.2 * out;
  g.translate(W / 2, H / 2); g.scale(sc, sc); g.translate(-W / 2, -H / 2);

  // orbites fines, très lentes : la structure derrière l'intuition
  g.save();
  g.strokeStyle = rgba(C.bone, 0.06 * clamp(dt * 2));
  g.lineWidth = 1.2;
  for (let k = 1; k <= 6; k++) {
    g.setLineDash([2, 10 + k * 3]);
    g.lineDashOffset = -t * 18 * (k % 2 ? 1 : -1);
    g.beginPath(); g.arc(cx, cy, 130 * k + 40 * Math.sin(t * 0.6 + k), 0, TAU); g.stroke();
  }
  g.restore();

  g.globalCompositeOperation = 'lighter';
  // onde de choc
  const sw = inv(T0, T0 + 0.9, t);
  if (sw < 1) {
    const r = 30 + 1500 * E.out(sw);
    g.strokeStyle = rgba(C.accent, 0.9 * (1 - sw));
    g.lineWidth = 40 * (1 - sw) + 2;
    g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.stroke();
    g.strokeStyle = rgba('#ffc98a', 0.5 * (1 - sw));
    g.lineWidth = 8 * (1 - sw) + 1;
    g.beginPath(); g.arc(cx, cy, r * 0.72, 0, TAU); g.stroke();
  }
  // gerbe de particules (avec traînées)
  for (const q of PARTS) {
    if (dt > q.life) continue;
    const a = (1 - dt / q.life) ** 1.4;
    const [x1, y1] = partPos(q, dt, cx, cy);
    const [x0, y0] = partPos(q, Math.max(0, dt - 0.06), cx, cy);
    g.strokeStyle = rgba(q.col, a);
    g.lineWidth = q.size;
    g.lineCap = 'round';
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  }
  // cœur : le point devient une petite étoile qui bat avec la batterie
  const core = (1 - inv(11.6, 12.6, t));
  if (core > 0) {
    const rr = (26 + 18 * kick) * core;
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, rr * 6);
    gr.addColorStop(0, rgba('#ffd2b8', 0.95 * core)); gr.addColorStop(0.18, rgba(C.accent, 0.5 * core)); gr.addColorStop(1, rgba(C.accent, 0));
    g.fillStyle = gr; g.fillRect(cx - rr * 6, cy - rr * 6, rr * 12, rr * 12);
  }

  // éclosions synchronisées sur les notes
  for (const b of BLOOMS) {
    const L = 1.9;
    const u = (t - b.t) / L;
    if (u < 0 || u > 1) continue;
    const a = (1 - u) ** 1.6 * (0.55 + 0.45 * b.vel);
    if (b.shape === 0 || b.shape === 4) {
      const r = (90 + 300 * E.out(u)) * (0.7 + 0.5 * b.vel);
      const gr = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, r);
      gr.addColorStop(0, rgba(b.col, 0.75 * a)); gr.addColorStop(0.45, rgba(b.col2, 0.22 * a)); gr.addColorStop(1, rgba(b.col2, 0));
      g.fillStyle = gr; g.fillRect(b.x - r, b.y - r, r * 2, r * 2);
    }
    if (b.shape === 1 || b.shape === 4) {
      g.strokeStyle = rgba(b.col, a);
      g.lineWidth = 7 * (1 - u) + 1;
      g.beginPath(); g.arc(b.x, b.y, 30 + 250 * E.out(u), 0, TAU); g.stroke();
    }
    if (b.shape === 2) {
      const head = E.out(clamp(u / 0.55)), tail = E.in2(u);
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.lineWidth = 4 + 12 * b.vel * (1 - u);
      g.strokeStyle = rgba(b.col, a);
      g.beginPath();
      for (let k = 0; k <= 36; k++) {
        const s = lerp(tail, head, k / 36);
        const [x, y] = ribbonPoint(b, s);
        if (k) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.stroke();
    }
    if (b.shape === 3) {
      const r = 40 + 130 * E.out(u);
      g.save();
      g.translate(b.x, b.y); g.rotate(b.rot * u + b.ang);
      g.strokeStyle = rgba(b.col, a); g.lineWidth = 3;
      g.beginPath();
      for (let k = 0; k <= b.sides; k++) {
        const an = (k / b.sides) * TAU - Math.PI / 2;
        if (k) g.lineTo(Math.cos(an) * r, Math.sin(an) * r); else g.moveTo(Math.cos(an) * r, Math.sin(an) * r);
      }
      g.stroke();
      g.restore();
    }
  }
  g.globalCompositeOperation = 'source-over';

  p.flash = 0.55 * Math.exp(-Math.max(0, dt) * 11);
  p.bloom = 0.42;
  p.bloomThr = 0.45;
  p.ca = 2 + 10 * Math.exp(-dt * 4) + 6 * out;
  p.zoom = 0.14 * Math.exp(-dt * 5) + 0.22 * out;
  p.center = [cx / W, cy / H];
  p.vig = 0.42;
  p.grain = 0.05;
}
