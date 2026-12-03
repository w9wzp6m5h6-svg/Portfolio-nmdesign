/**
 * 09 — THE DESK. Retour au réel : le moodboard recule jusqu'à se reposer
 * sur la dalle filmée, la caméra refait le chemin à l'envers (rushes lus à
 * rebours), un temps de respiration sur le bureau (la musique est étouffée,
 * comme entendue depuis la pièce)… puis on replonge, plus vite, dans le travail.
 */
import { W, H, C, E, inv, clamp, lerp, rgba } from '../lib.js';
import { drawSrc } from '../scenes/act1.js';
import { quadAt, camFromQuad } from '../screen.js';
import { IDEA, BW, BH, drawBoard } from '../board.js';
import { CUE, EV, hit, chap } from './util.js';

const CH = chap('return');
export const span = [CH.start, CH.end];
const T0 = CH.start, T1 = CH.end;
const F_IN = 334, F_OUT = 294;                     // images des rushes : écran proche → bureau
const T_A = T0 + 0.55, T_B = CUE.desk_hold, T_D = T1 - 0.42;
export const CAM0 = { cx: IDEA.cx - 140, cy: IDEA.cy - 60, s: 2.6, th: 0 };

export function boardTransform(g, cam) {
  const cs = Math.cos(cam.th) * cam.s, sn = Math.sin(cam.th) * cam.s;
  g.setTransform(cs, sn, -sn, cs, W / 2 - (cs * cam.cx - sn * cam.cy), H / 2 - (sn * cam.cx + cs * cam.cy));
}
/** le moodboard vu par une caméra 2D (partagé avec la fin de digital.js) */
export function drawBoardCam(g, cam, alpha = 1) {
  g.save(); boardTransform(g, cam); g.globalAlpha = alpha;
  g.beginPath(); g.rect(0, 0, BW, BH); g.clip();
  drawBoard(g);
  g.restore();
}
const lerpCam = (a, b, k) => {
  const ls = lerp(Math.log(a.s), Math.log(b.s), k);
  return { cx: lerp(a.cx, b.cx, k), cy: lerp(a.cy, b.cy, k), s: Math.exp(ls), th: lerp(a.th, b.th, k) };
};

export async function draw(g, t, p) {
  const camIn = camFromQuad(quadAt(F_IN));
  // A — le board recule jusqu'à la dalle, la pièce réapparaît autour
  if (t < T_A) {
    const k = E.inOut(inv(T0, T_A, t));
    const cam = lerpCam(CAM0, camIn, k);
    const room = E.inOut(inv(T0 + 0.15, T_A, t));
    if (room > 0) await drawSrc(g, F_IN / 30, room);
    drawBoardCam(g, cam, 1 - 0.85 * E.in2(inv(T_A - 0.18, T_A, t)));
  } else if (t < T_B) {
    // B — les rushes à rebours : on recule depuis l'écran jusqu'au bureau
    const k = E.out(inv(T_A, T_B, t));
    await drawSrc(g, lerp(F_IN, F_OUT, k) / 30, 1);
    if (t < T_A + 0.06) drawBoardCam(g, camIn, 0.15 * (1 - inv(T_A, T_A + 0.06, t)));
  } else {
    // C — respiration sur le bureau, poussée lente ; D — on replonge, en accélérant
    const hold = inv(T_B, T_D, t), dive = E.in3(inv(T_D, T1, t));
    const q = quadAt(F_OUT);
    const qc = q.reduce((a, b) => [a[0] + b[0] / 4, a[1] + b[1] / 4], [0, 0]);
    const s = (1 + 0.05 * E.inOut(hold)) * Math.exp(2.2 * dive);
    await drawSrc(g, F_OUT / 30, 1, (gg) => {
      gg.translate(qc[0], qc[1]); gg.scale(s, s); gg.translate(-qc[0], -qc[1]);
    });
    p.center = [clamp(qc[0] / W), clamp(qc[1] / H)];
    p.zoom = 0.22 * dive;
    p.flash = 0.6 * E.in3(inv(T1 - 0.12, T1, t));
  }
  // lumière de nuit : la pièce reste sombre, l'écran éclaire le bureau
  g.save();
  g.fillStyle = 'rgba(4,4,8,0.28)'; g.fillRect(0, 0, W, H);
  g.restore();
  const kick = hit(t, EV.kick, 10);
  p.ca = Math.max(p.ca, 1.2 + 1.5 * kick);
  p.bloom = 0.24; p.bloomThr = 0.55; p.vig = 0.42; p.grain = 0.05;
  // entrée : flash léger de sortie du glitch
  p.flash = Math.max(p.flash, 0.25 * Math.exp(-(t - T0) * 10));
}
