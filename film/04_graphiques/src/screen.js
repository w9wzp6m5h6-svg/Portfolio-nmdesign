/**
 * Écran de l'iMac suivi dans les rushes (imac_track.py) : quad par image et
 * « caméra » 2D équivalente (centre, échelle, roulis) qui pose le moodboard
 * exactement sur la dalle filmée. Partagé par la transition V1 et la V2.
 */
import quads from '../../05_montage/build/imac_quads.json';
import { W, H, lerp } from './lib.js';
import { BW, BH } from './board.js';

export function quadAt(f) {
  const a = Math.floor(f), k = f - a;
  let qa = quads[a], qb = quads[a + 1];
  if (!qa) { let i = a; while (i > 0 && !quads[i]) i--; qa = quads[i]; }
  if (!qb) return qa;
  return qa.map((p, i) => [lerp(p[0], qb[i][0], k), lerp(p[1], qb[i][1], k)]);
}

/** Affine (moindres carrés) qui envoie les coins du board sur le quad suivi. */
export function camFromQuad(q) {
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
