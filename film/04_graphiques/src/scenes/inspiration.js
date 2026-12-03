/**
 * 01 — INSPIRATION. Les cartes du moodboard flottent dans l'espace : on vole
 * au milieu (perspective réelle, brouillard de profondeur), chaque coup de
 * grosse caisse fait briller une carte. La caméra se pose enfin sur la carte
 * typographique « Aa » — raccord avec le chapitre suivant.
 */
import ev from '../../../05_montage/build/score_events.json';
import { W, H, C, E, inv, clamp, rng, smooth, chapterLabel, CHAP, TAU } from '../lib.js';
import { CARDS, drawCard } from '../board.js';

const CH = CHAP.inspiration;
export const span = [CH.start - 0.15, CH.end];
const T0 = span[0], T1 = CH.end;
const FOC = 1100, SIZE = 1.5;
const TARGET = CARDS.find((c) => c.k === 'type' && c.family === 'display');
const D_END = (TARGET.h * SIZE * FOC) / (H * 1.04);
const R = rng(2026);
const FIELD = CARDS.filter((c) => c !== TARGET && c.k !== 'idea').map((c, i) => {
  const ang = i * 2.39996 + R() * 0.4;
  const rad = 430 + R() * 520;
  return { c, x: Math.cos(ang) * rad, y: Math.sin(ang) * rad * 1.7, z: 520 + i * 205 + R() * 120, spin: (R() - 0.5) * 0.5 };
});
const Z_T = FIELD[FIELD.length - 1].z + 420;
const DUST = Array.from({ length: 160 }, () => ({ x: (R() - 0.5) * 3000, y: (R() - 0.5) * 4600, z: R() * Z_T * 1.1, s: 0.6 + R() * 2 }));
const KICKS = ev.kick.filter((k) => k >= CH.start && k < T1);

function camZ(t) { return (Z_T - D_END) * E.out3(inv(T0, T1, t)); }

export function draw(g, t, p) {
  const a = E.out(inv(T0, T0 + 0.3, t));
  g.globalAlpha = a;
  const bg = g.createRadialGradient(W / 2, H * 0.48, 0, W / 2, H * 0.48, H * 0.75);
  bg.addColorStop(0, '#1a1b21'); bg.addColorStop(1, '#050506');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);

  const zc = camZ(t);
  const settle = 1 - E.inOut(inv(16.2, 17.35, t));
  const xc = 50 * Math.sin(t * 1.3) * settle, yc = 40 * Math.cos(t * 0.9) * settle;
  const roll = 0.05 * Math.sin(t * 0.8) * settle;
  g.translate(W / 2, H / 2); g.rotate(roll); g.translate(-W / 2, -H / 2);

  // poussière : donne la vitesse
  for (const d of DUST) {
    const dz = d.z - zc;
    if (dz < 30 || dz > 4200) continue;
    const k = FOC / dz;
    const al = smooth(4200, 2500, dz) * clamp((dz - 30) / 200) * 0.6;
    g.fillStyle = `rgba(237,235,229,${al})`;
    g.beginPath(); g.arc(W / 2 + (d.x - xc) * k, H / 2 + (d.y - yc) * k, d.s * k * 0.8 + 0.4, 0, TAU); g.fill();
  }

  const items = FIELD.map((f, i) => ({ ...f, i })).concat([{ c: TARGET, x: 0, y: 0, z: Z_T, spin: 0, i: -1 }]);
  items.sort((A, B) => B.z - A.z);
  const kickIdx = KICKS.filter((k) => k <= t).length;
  for (const it of items) {
    const dz = it.z - zc;
    if (dz < 40) continue;
    const k = (FOC / dz) * SIZE;
    const far = 1 - smooth(2700, 4300, dz);
    const near = it.i === -1 ? 1 : clamp((dz - 60) / 260);
    const al = far * near;
    if (al <= 0.004) continue;
    const X = W / 2 + (it.x - xc) * (FOC / dz), Y = H / 2 + (it.y - yc) * (FOC / dz);
    g.save();
    g.globalAlpha = a * al;
    g.translate(X, Y);
    g.rotate(it.spin * (1 - dz / Z_T) * 0.6);
    g.scale(k, k);
    g.translate(-it.c.w / 2, -it.c.h / 2);
    const lit = it.i >= 0 && kickIdx > 0 && (kickIdx * 7) % FIELD.length === it.i ? 1 + 0.25 * Math.exp(-(t - KICKS[kickIdx - 1]) * 6) : 1;
    g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 40;
    drawCard(g, it.c, { light: lit, label: it.i === -1 ? clamp(1 - (k - 1.6) / 1.2) : 1 });
    g.restore();
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  chapterLabel(g, CH.label, t, CH.start + 0.3, T1 - 0.4);

  p.bloom = 0.22;
  p.ca = 1.4 + 6 * Math.exp(-(t - CH.start) * 3);
  p.zoom = 0.16 * Math.exp(-Math.max(0, t - CH.start) * 4.5);
  p.vig = 0.4;
}
