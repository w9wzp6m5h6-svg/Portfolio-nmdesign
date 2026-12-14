/**
 * PETIT PRINCE — patrons de la Collection 01 « Alliage » (centimètres).
 * Origine : milieu du bas du vêtement ; y vers le haut. Côté droit du patron = x > 0.
 * Chaque pièce est décrite comme un vrai patron : devant, dos, manches d'un seul tenant
 * (coupe kimono, pour les pièces amples), coutures et ouvertures nommées.
 */
import { bezier } from './cloth.mjs';

const mirrorSeg = (pts) => pts.map(([x, y]) => [-x, y]).reverse();

/**
 * Haut coupe kimono (t-shirt, sweat, veste) : contour d'un panneau.
 * o = { half, length, armpit, sleeveLen, cuff, shoulderDrop, neckW, neckDepth, sleeveDrop }
 */
export function topPanel(o, neckDepth) {
  const { half, armpit, sleeveLen, cuff, neckW, shoulderY, neckY, sleeveDrop = 6, hemHalf = half } = o;
  const shoulderX = half + (o.shoulderOut ?? 1);
  const cuffTop = [shoulderX + sleeveLen, shoulderY - sleeveDrop];
  const ang = Math.atan2(cuffTop[1] - shoulderY, cuffTop[0] - shoulderX);
  // ouverture de manche perpendiculaire à l'axe de la manche
  const cuffBot = [cuffTop[0] + Math.sin(ang) * cuff, cuffTop[1] - Math.cos(ang) * cuff];
  const segs = [];
  segs.push({ name: 'hem', pts: [[-hemHalf, 0], [hemHalf, 0]] });
  segs.push({ name: 'sideR', pts: [[hemHalf, 0], [half, armpit * 0.55], [half, armpit]] });
  segs.push({ name: 'underR', pts: bezier([half, armpit], [half + 3, armpit + 1], [cuffBot[0] - 6, cuffBot[1] + 0.5], cuffBot, 10) });
  segs.push({ name: 'cuffR', pts: [cuffBot, cuffTop] });
  segs.push({ name: 'topR', pts: [cuffTop, [shoulderX, shoulderY]] });
  segs.push({ name: 'shoulderR', pts: [[shoulderX, shoulderY], [neckW, neckY]] });
  segs.push({ name: 'neckR', pts: bezier([neckW, neckY], [neckW * 0.55, neckY - neckDepth * 0.2], [neckW * 0.25, neckY - neckDepth], [0, neckY - neckDepth], 10) });
  // côté gauche : symétrique, parcouru dans le même sens
  const L = (name, src) => ({ name, pts: mirrorSeg(segs.find((s) => s.name === src).pts) });
  segs.push(L('neckL', 'neckR'));
  segs.push(L('shoulderL', 'shoulderR'));
  segs.push(L('topL', 'topR'));
  segs.push(L('cuffL', 'cuffR'));
  segs.push(L('underL', 'underR'));
  segs.push(L('sideL', 'sideR'));
  return segs;
}

/**
 * Haut à manches montées (sweat, veste) : corps avec emmanchures.
 * L'emmanchure va du dessous de bras à la pointe d'épaule.
 */
export function bodyPanel(o, neckDepth) {
  const { half, armpit, neckW, shoulderY, neckY, hemHalf = half } = o;
  const shoulderX = half + (o.shoulderOut ?? 1);
  const segs = [];
  segs.push({ name: 'hem', pts: [[-hemHalf, 0], [hemHalf, 0]] });
  segs.push({ name: 'sideR', pts: [[hemHalf, 0], [half, armpit * 0.55], [half, armpit]] });
  segs.push({ name: 'armR', pts: bezier([half, armpit], [half - 1.4, armpit + 8], [shoulderX - 2.2, shoulderY - 8], [shoulderX, shoulderY], 14) });
  segs.push({ name: 'shoulderR', pts: [[shoulderX, shoulderY], [neckW, neckY]] });
  segs.push({ name: 'neckR', pts: bezier([neckW, neckY], [neckW * 0.55, neckY - neckDepth * 0.2], [neckW * 0.25, neckY - neckDepth], [0, neckY - neckDepth], 10) });
  const L = (name, src) => ({ name, pts: mirrorSeg(segs.find((x) => x.name === src).pts) });
  segs.push(L('neckL', 'neckR'));
  segs.push(L('shoulderL', 'shoulderR'));
  segs.push(L('armL', 'armR'));
  segs.push(L('sideL', 'sideR'));
  return segs;
}

/**
 * Demi-manche (devant ou dos) : tête de manche en haut, poignet en bas.
 * Repère : haut de la tête en (0, len), dessous de bras en (-bicep, len - capH) (côté droit ;
 * side = -1 pour la manche gauche, en miroir sans inverser le sens des segments).
 */
export function sleevePanel(o, side = 1) {
  const { sleeveLen: L, bicep, wrist, capH } = o;
  const m = ([x, y]) => [x * side, y];
  const C = [0, L], U = [-bicep, L - capH], Ki = [-wrist, 0], K0 = [0, 0];
  return [
    { name: 'cap', pts: bezier(C, [-bicep * 0.42, L + 0.6], [-bicep * 0.86, L - capH * 0.5], U, 14).map(m) },
    { name: 'under', pts: [U, Ki].map(m) },
    { name: 'cuff', pts: [Ki, K0].map(m) },
    { name: 'over', pts: [K0, C].map(m) },
  ];
}

/** Coutures d'un haut à manches montées (corps devant/dos + 4 demi-manches). */
export function setInSeams() {
  const s = ['sideR', 'shoulderR', 'sideL', 'shoulderL'].map((n) => ({ a: ['front', n], b: ['back', n], mode: 'merge' }));
  for (const [sl, arm, rev] of [['R', 'armR', true], ['L', 'armL', false]]) {
    s.push({ a: [`sleeve${sl}f`, 'over'], b: [`sleeve${sl}b`, 'over'], mode: 'merge' });
    s.push({ a: [`sleeve${sl}f`, 'under'], b: [`sleeve${sl}b`, 'under'], mode: 'merge' });
    s.push({ a: [`sleeve${sl}f`, 'cap'], b: ['front', arm], mode: 'merge', reverse: rev });
    s.push({ a: [`sleeve${sl}b`, 'cap'], b: ['back', arm], mode: 'merge', reverse: rev });
  }
  return s;
}

/** Coutures communes devant/dos d'un haut kimono. */
export const topSeams = (front, back) => ['sideR', 'underR', 'topR', 'shoulderR', 'sideL', 'underL', 'topL', 'shoulderL']
  .map((s) => ({ a: [front, s], b: [back, s], mode: 'merge' }));

/* ------------------------------------------------------------------ */
/* Pièces                                                              */
/* ------------------------------------------------------------------ */

/** PP-04 — T-shirt graphique PLAQUÉ : coupe ample, épaules tombantes, jersey épais. */
export const TEE = {
  half: 29, armpit: 49, sleeveLen: 21, cuff: 19, neckW: 9.5, shoulderY: 72, neckY: 74.5, sleeveDrop: 7, shoulderOut: 1.5,
  neckFront: 9, neckBack: 2.5,
};

/** PP-01 — Hoodie COULÉE : molleton épais, manches longues, poignets côtes, capuche. */
export const HOODIE = {
  half: 31, armpit: 48, sleeveLen: 60, cuff: 21, neckW: 10, shoulderY: 71, neckY: 73.5, sleeveDrop: 15, shoulderOut: 3, hemHalf: 30,
  neckFront: 8, neckBack: 2.5, bicep: 21, wrist: 13.5, capH: 12,
};

/** PP-05 — Veste TÔLE : matelassée, col montant, fermeture zamak. */
export const JACKET = {
  half: 32, armpit: 47, sleeveLen: 61, cuff: 22, neckW: 9.5, shoulderY: 70, neckY: 72.5, sleeveDrop: 15, shoulderOut: 2.5,
  neckFront: 6, neckBack: 2, bicep: 22, wrist: 15, capH: 12,
};

/** Capuche : un côté (devant = x 0, arrière = x négatif) ; bas cousu à l'encolure. */
export function hoodPanel(neckHalfLen) {
  const b = neckHalfLen; // longueur du bas = demi-encolure
  return [
    { name: 'face', pts: bezier([0, 0], [1.5, 12], [1, 24], [-2, 33], 12) },
    { name: 'crown', pts: bezier([-2, 33], [-12, 37], [-27, 31], [-b + 1, 8], 16) },
    { name: 'base', pts: bezier([-b + 1, 8], [-b * 0.7, 2], [-b * 0.35, -1], [0, 0], 12) },
  ];
}

/** Col montant : une moitié (devant = x 0, milieu dos = x -len) ; bas cousu à l'encolure. */
export function collarPanel(len, h = 7.5) {
  return [
    { name: 'face', pts: [[0, 0], [0.3, h]] },
    { name: 'top', pts: [[0.3, h], [-len, h - 0.6]] },
    { name: 'back', pts: [[-len, h - 0.6], [-len, 0]] },
    { name: 'base', pts: bezier([-len, 0], [-len * 0.66, -0.4], [-len * 0.33, -0.4], [0, 0], 10) },
  ];
}

/** Pantalon : deux jambes d'un seul panneau (devant ou dos). */
export function pantsPanel(o, front) {
  const { waistHalf, hipHalf, rise, inseam, hemHalf, crotchExt } = o;
  const top = rise + inseam;
  const rise0 = inseam; // hauteur de l'entrejambe
  const segs = [
    { name: 'waist', pts: [[-waistHalf, top], [waistHalf, top]] },
    // côté droit (couture extérieure), de la taille vers le bas
    { name: 'outR', pts: bezier([waistHalf, top], [hipHalf + 1, top - rise * 0.7], [hipHalf + 1, rise0], [hemHalf * 2 + 1.5, 0], 18) },
    { name: 'hemR', pts: [[hemHalf * 2 + 1.5, 0], [1.5, 0]] },
    { name: 'inR', pts: bezier([1.5, 0], [2, rise0 * 0.5], [crotchExt * (front ? 0.55 : 0.75), rise0 - 2], [crotchExt * (front ? 0.5 : 0.7), rise0], 14) },
    { name: 'crotch', pts: bezier([crotchExt * (front ? 0.5 : 0.7), rise0], [0.2, rise0 + 1], [0, rise0 + 3], [0, rise0 + 4], 4) },
  ];
  // la fourche : on remonte au centre puis on redescend de l'autre côté
  const R = segs.slice(1);
  const mirror = (s, name) => ({ name, pts: mirrorSeg(s.pts) });
  return [
    segs[0],
    R[0], R[1], R[2],
    { name: 'crotchR', pts: R[3].pts },
    { name: 'crotchL', pts: mirrorSeg(R[3].pts) },
    mirror(R[2], 'inL'), mirror(R[1], 'hemL'), mirror(R[0], 'outL'),
  ];
}

export const PANTS = { waistHalf: 21, hipHalf: 26, rise: 30, inseam: 78, hemHalf: 10.5, crotchExt: 8 };
