/**
 * Indicateur de piste, façon lecteur : « 03  NIGHT DRIVE ». Le film est
 * construit comme un disque (Vol. 01) ; chaque chapitre est une piste.
 * Placé sous la zone de l'interface Instagram (haut d'écran).
 */
import { TL } from '../lib.js';
import { trackTag } from './util.js';

export const span = [0, TL.duration];
// [n° piste, début, fin, y]
const SHOW = [
  [1, 3.35, 6.3], [2, 8.05, 9.3], [3, 9.62, 12.1], [4, 12.75, 15.25], [5, 15.95, 18.4],
  [6, 19.1, 21.2], [7, 22.25, 24.7], [8, 25.9, 27.6], [9, 28.7, 31.0], [10, 39.6, 42.2, 196],
];

export function draw(g, t) {
  for (const [n, a, b, y = 290] of SHOW) {
    if (t < a || t > b) continue;
    trackTag(g, n, TL.tracks[n - 1][0], t, a, b, { y });
  }
}
