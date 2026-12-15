/**
 * PETIT PRINCE® — Windbreaker Set PORTÉ (Drop 001, planches des quatre coloris).
 *
 *   node tools/petit-prince/outfit.mjs [ws-pants ws-jacket] [--out=dossier] [--fast]
 *
 * Comme dans un logiciel de stylisme 3D : les patrons (cm) sont posés autour d'un corps invisible,
 * cousus, puis drapés par la simulation de tissu (tools/petit-prince/cloth.mjs). La veste est
 * habillée bras ouverts (dans l'axe des manches du patron), puis le corps baisse les bras :
 * les plis d'aisselle, le froncé des poignets et le blouson de la taille élastique viennent
 * de la simulation, pas d'un modelage à la main.
 *
 * Mise en scène des planches : « ghost mannequin », capuche relevée, pantalon qui tombe sur des
 * baskets blanches basses. Le corps n'est jamais rendu ; seuls les vêtements sont exportés.
 *
 * Sorties (public/media/works/petit-prince/garments/) : wb-jacket.{json,bin}, wb-pants.{json,bin}
 * (positions, UV en cm de patron, panneaux, triangles, occlusion ambiante cuite par sommet).
 * Les quatre coloris partagent ces géométries : seule la matière change (« ne jamais modifier
 * la coupe, les proportions ou les détails de construction entre les coloris »).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildGarment, simulate, exportGarment, smoothGarment, segmentParticles, panelParticles, bezier } from './cloth.mjs';
import { topPanel, hoodPanel, pantsPanel } from './patterns.mjs';
import { bakeAO } from './ao.mjs';

const args = process.argv.slice(2);
const OUT = resolve(args.find((a) => a.startsWith('--out='))?.slice(6) || 'public/media/works/petit-prince/garments');
const FAST = args.includes('--fast');
const only = args.filter((a) => !a.startsWith('--'));
mkdirSync(OUT, { recursive: true });
const F = (n) => Math.round(FAST ? n * 0.45 : n);

/* ------------------------------------------------------------------ */
/* Corps invisible (cm) — taille L, 1,83 m                             */
/* ------------------------------------------------------------------ */

const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const sub3 = (a, b) => a.map((v, i) => v - b[i]);
const add3 = (a, b) => a.map((v, i) => v + b[i]);
const mul3 = (a, k) => a.map((v) => v * k);
const norm3 = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

export const BODY = {
  neckY: 152,            // base du cou (encolure de la veste)
  shoulder: [19.5, 142.5, -1],
  elbow: [27, 116.5, 1.5], // bras le long du corps, légèrement écartés (pose des planches, sans les mains)
  wrist: [30, 96.5, 10],  // avant-bras un peu avancé : poignets à hauteur de l'ourlet, comme sur les planches
  armT: -9.8,            // angle des bras pendant l'habillage (degrés sous l'horizontale = axe des manches)
};
const UPPER = Math.hypot(...sub3(BODY.elbow, BODY.shoulder));
const FORE = Math.hypot(...sub3(BODY.wrist, BODY.elbow));

/**
 * Capsules du corps. pose : 0 = bras ouverts (habillage), 1 = bras baissés.
 * pad : épaisseur ajoutée au bassin et aux cuisses (le pantalon sous la veste).
 */
export function body(pose = 1, { pad = 0, shoes = true, arms = true, head = true } = {}) {
  const caps = [];
  const C = (a, b, r, tag) => caps.push({ a, b, r, tag });
  if (head) {
    C([0, 164, 1.5], [0, 173, -0.5], 10.2, 'head');
    C([0, 145, -1], [0, 158, 0], 6.2, 'neck');
  }
  C([0, 106, 0.5], [0, 137, 0.5], 11.2, 'chest');
  for (const s of [1, -1]) {
    C([s * 5, 147.5, -1.5], [s * 17.5, 144, -1.5], 5.2, 'shoulder');
    C([s * 6.8, 106, 0], [s * 6.8, 138, 0], 11.6, 'chest');
    C([s * 5.2, 92, 0], [s * 5.2, 104, 0], 10.2 + pad * 0.6, 'waist');
    C([s * 7.6, 80, 0], [s * 7.6, 90, 0], 11 + pad, 'hips');
    C([s * 10.5, 80, 0], [s * 11.5, 48, 1], 8 + pad, 'thigh');
    C([s * 11.5, 48, 1], [s * 12.5, 14, -1], 5.8, 'calf');
    if (shoes) {
      // baskets basses : semelle du talon à la pointe, et col autour de la cheville
      C([s * 12.5, 5, -8], [s * 13.6, 4.6, 16], 5, 'shoe');
      C([s * 12.5, 6, -4], [s * 12.6, 10.5, -3], 5.8, 'shoe');
    }
    if (arms) {
      const S = [s * BODY.shoulder[0], BODY.shoulder[1], BODY.shoulder[2]];
      const a = THREE_RAD(BODY.armT);
      const dirT = [s * Math.cos(a), Math.sin(a), 0];
      const E1 = [s * BODY.elbow[0], BODY.elbow[1], BODY.elbow[2]];
      const W1 = [s * BODY.wrist[0], BODY.wrist[1], BODY.wrist[2]];
      const du = norm3(lerp3(dirT, norm3(sub3(E1, S)), pose));
      const E = add3(S, mul3(du, UPPER));
      const dfT = dirT, df1 = norm3(sub3(W1, E1));
      const df = norm3(lerp3(dfT, df1, pose));
      const W = add3(E, mul3(df, FORE));
      C(S, E, 5.3, 'arm');
      C(E, W, 3.9, 'arm');
      // moignon de main : le poignet élastique reste posé dessus (aucune main n'est rendue)
      C(W, add3(W, mul3(df, 4.5)), 3.5, 'arm');
    }
  }
  return caps;
}
function THREE_RAD(d) { return (d * Math.PI) / 180; }

/** Contour du corps à la taille (deux capsules à ± 5,2 cm) agrandi à r : point dans la direction ang (x = sin, z = cos). */
function waistRing(ang, r) {
  const dx = Math.sin(ang), dz = Math.cos(ang);
  let lo = 0, hi = 40;
  for (let it = 0; it < 30; it++) {
    const m = (lo + hi) / 2;
    if (Math.hypot(Math.max(0, Math.abs(dx * m) - 5.2), dz * m) < r) lo = m; else hi = m;
  }
  return [dx * lo, dz * lo];
}

/* ------------------------------------------------------------------ */
/* Outils de patron                                                    */
/* ------------------------------------------------------------------ */

const segPts = (segs, name) => segs.find((s) => s.name === name).pts;
const plen = (pts) => { let l = 0; for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return l; };

/** Coupe une polyligne à la longueur d'arc L : [début, fin]. */
function cutAt(pts, L) {
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (acc + d >= L) {
      const t = (L - acc) / d;
      const p = [lerp(pts[i - 1][0], pts[i][0], t), lerp(pts[i - 1][1], pts[i][1], t)];
      return [[...pts.slice(0, i), p], [p, ...pts.slice(i)]];
    }
    acc += d;
  }
  return [pts, [pts[pts.length - 1]]];
}

/** y d'une polyligne à l'abscisse x (interpolation sur le segment qui la contient). */
function yAtX(pts, x) {
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    if ((x - x0) * (x - x1) <= 0 && x0 !== x1) return lerp(y0, y1, (x - x0) / (x1 - x0));
  }
  const near = pts.reduce((b, p) => (Math.abs(p[0] - x) < Math.abs(b[0] - x) ? p : b));
  return near[1];
}
function xAtY(pts, y) {
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    if ((y - y0) * (y - y1) <= 0 && y0 !== y1) return lerp(x0, x1, (y - y0) / (y1 - y0));
  }
  const near = pts.reduce((b, p) => (Math.abs(p[1] - y) < Math.abs(b[1] - y) ? p : b));
  return near[0];
}

/** Ellipse paramétrée par longueur d'arc depuis le milieu devant : s → [X, Z]. */
function ellipseByArc(a, b) {
  const N = 400, tab = [[0, 0]];
  let acc = 0, prev = [0, b];
  for (let i = 1; i <= N; i++) {
    const th = (i / N) * Math.PI;
    const p = [a * Math.sin(th), b * Math.cos(th)];
    acc += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
    tab.push([acc, th]);
    prev = p;
  }
  return (s) => {
    const sa = Math.abs(s);
    let k = tab.findIndex(([l]) => l >= sa);
    if (k < 0) k = N;
    const [l0, t0] = tab[Math.max(0, k - 1)], [l1, t1] = tab[k];
    const th = l1 > l0 ? lerp(t0, t1, (sa - l0) / (l1 - l0)) : t1;
    return [Math.sign(s) * a * Math.sin(th), b * Math.cos(th), th];
  };
}

/* ------------------------------------------------------------------ */
/* Veste : coupe kimono (manche d'un seul tenant, couture du dessus de  */
/* l'encolure au poignet, le long de laquelle court la bande camouflage) */
/* ------------------------------------------------------------------ */

// veste courte des planches : l'élastique de l'ourlet se pose à la taille, au-dessus de la ceinture du pantalon
export const JACKET = {
  half: 34, hemHalf: 33, armpit: 33, sleeveLen: 64, cuff: 19, neckW: 10, shoulderY: 60, neckY: 62.5,
  sleeveDrop: 9.3, shoulderOut: 6, neckFront: 8, neckBack: 2.5, strip: 4.5,
  // avant-bras replié en accordéon à l'habillage : le surplus de manche se froncera au-dessus du poignet
  gatherFrom: 22, gatherTo: 47.5,
};

function jacketPatterns(o = JACKET) {
  const front = topPanel(o, o.neckFront);
  const backRaw = topPanel(o, o.neckBack);
  // dos : l'encolure est partagée entre les côtés de la capuche et sa bande centrale (± strip)
  const nR = segPts(backRaw, 'neckR'), nL = segPts(backRaw, 'neckL');
  const [nRs, nRc] = cutAt(nR, plen(nR) - o.strip);
  const [nLc, nLs] = cutAt(nL, o.strip);
  const back = [];
  for (const s of backRaw) {
    if (s.name === 'neckR') { back.push({ name: 'neckRs', pts: nRs }, { name: 'neckC', pts: [...nRc, ...nLc.slice(1)] }); }
    else if (s.name === 'neckL') back.push({ name: 'neckLs', pts: nLs });
    else back.push(s);
  }
  const lf = plen(segPts(front, 'neckR')), lbs = plen(nRs);
  // capuche trois pièces : deux côtés + bande centrale (la couronne est brodée sur la bande, au dos)
  const sideRaw = hoodPanel(lf + lbs).map((sg) => ({ ...sg, pts: sg.pts.map(([x, y]) => [x * 1.0, y * 1.07]) }));
  const base = segPts(sideRaw, 'base'); // de l'arrière vers l'avant
  const [bB, bF] = cutAt(base, plen(base) * lbs / (lf + lbs));
  const side = [...sideRaw.filter((s) => s.name !== 'base'), { name: 'baseB', pts: bB }, { name: 'baseF', pts: bF }];
  const Lc = plen(segPts(side, 'crown'));
  const w = o.strip;
  const strip = [
    { name: 'bottom', pts: [[-w, 0], [w, 0]] },
    { name: 'edgeR', pts: [[w, 0], [w, Lc]] },
    { name: 'front', pts: [[w, Lc], [-w, Lc]] },
    { name: 'edgeL', pts: [[-w, Lc], [-w, 0]] },
  ];
  return { front, back, side, strip, Lc };
}

/** Placement d'un panneau de veste autour du corps bras ouverts (habillage). */
function jacketPlacer(segs, o, zSign) {
  const lift = BODY.neckY - o.neckY;
  const wrap = ellipseByArc(27, 14.5);
  const top = [...segPts(segs, 'shoulderR')].reverse().concat(segPts(segs, 'topR').slice().reverse().slice(1)); // du cou vers le poignet
  const under = segPts(segs, 'underR');
  const a = THREE_RAD(BODY.armT);
  const dir = [Math.cos(a), Math.sin(a), 0], up = [-Math.sin(a), Math.cos(a), 0];
  const S = BODY.shoulder;
  const sideX = 27; // abscisse monde du côté du corps (fin du quart d'ellipse)
  const rootY = S[1] + (sideX - S[0]) * Math.tan(a);
  return (x, y) => {
    const sx = Math.sign(x) || 1, ax = Math.abs(x);
    // torse : enroulé sur un cylindre elliptique (le patron garde ses longueurs)
    const [X, Z] = wrap(Math.min(ax, o.half));
    const torso = [sx * X, y + lift, zSign * Z];
    if (ax <= o.half - 2 || y < o.armpit - 1) return torso;
    // manche : tube autour du bras ouvert ; φ = 0 sur la couture du dessus, π sur la couture du dessous
    const yt = yAtX(top, Math.min(ax, top[top.length - 1][0]));
    const yu = ax <= under[0][0] ? o.armpit : yAtX(under, Math.min(ax, under[under.length - 1][0]));
    const span = Math.max(4, yt - yu);
    const phi = Math.PI * Math.min(1, Math.max(0, (yt - y) / span));
    const u0 = ax - o.half;
    const uEnd = top[top.length - 1][0] - o.half;
    const u = u0 <= o.gatherFrom ? u0 : o.gatherFrom + (u0 - o.gatherFrom) * (o.gatherTo - o.gatherFrom) / (uEnd - o.gatherFrom);
    const rho = span / Math.PI + 1.2;
    const A = [sideX + u * dir[0], rootY + u * dir[1], S[2]];
    const P = [A[0] + rho * Math.cos(phi) * up[0], A[1] + rho * Math.cos(phi) * up[1], A[2] + zSign * rho * Math.sin(phi)];
    const sleeve = [sx * P[0], P[1], P[2]];
    const wgt = smooth(o.half - 4, o.half + 7, ax);
    return lerp3(torso, sleeve, wgt);
  };
}

function bakeJacket({ frames = 420 } = {}) {
  const o = JACKET;
  const { front, back, side, strip, Lc } = jacketPatterns(o);
  const cuffZone = () => [{ segs: ['cuffR', 'cuffL'], width: 5.5, bend: 3e-5, shrink: 0.52 }];
  const hemZone = () => [{ segs: ['hem'], width: 6, bend: 3e-5, shrink: 0.5 }];
  const yN = BODY.neckY;
  // capuche relevée sur une tête invisible : côtés dans des plans parallèles, bande centrale par-dessus
  const placeSide = (s) => (u, v) => [s * 10.8, yN - 4 + v * 0.93, 7.5 + u * 0.95];
  const sideCrown = segPts(side, 'crown'); // de l'avant-haut vers l'arrière-bas
  const stripPlace = (x, y) => {
    // y = 0 en bas (nuque) → Lc à l'avant : point de la couture des côtés à la même longueur d'arc
    const [, rest] = cutAt(sideCrown, Math.max(0.01, Lc - y));
    const [u, v] = rest[0];
    const p = placeSide(1)(u, v);
    // à l'extérieur de la tête : depuis le point le plus proche de l'axe de la tête, au moins 13,5 cm
    const A = [0, 164, 1.5], B = [0, 173, -0.5];
    const ab = sub3(B, A);
    const k = Math.max(0, Math.min(1, ((p[1] - A[1]) * ab[1] + (p[2] - A[2]) * ab[2]) / (ab[1] ** 2 + ab[2] ** 2)));
    const c = add3(A, mul3(ab, k));
    const d = norm3([0, p[1] - c[1], p[2] - c[2]]);
    const r = Math.max(13.5, Math.hypot(p[1] - c[1], p[2] - c[2]) + 1.5);
    return [x, c[1] + d[1] * r, c[2] + d[2] * r];
  };
  const panels = [
    { name: 'front', zone: 'front', segments: front, place: jacketPlacer(front, o, 1), zones: [...cuffZone(), ...hemZone()] },
    { name: 'back', zone: 'back', segments: back, place: jacketPlacer(back, o, -1), flip: true, zones: [...cuffZone(), ...hemZone()] },
    { name: 'hoodL', zone: 'hood', segments: side, place: placeSide(-1) },
    { name: 'hoodR', zone: 'hood', segments: side, place: placeSide(1), flip: true },
    // bande centrale : le patron monte de la nuque vers le front, d'où l'inversion des faces (endroit dehors)
    { name: 'hoodC', zone: 'hood', segments: strip, place: stripPlace, flip: true },
  ];
  const seams = ['sideR', 'underR', 'topR', 'shoulderR', 'sideL', 'underL', 'topL', 'shoulderL']
    .map((s) => ({ a: ['front', s], b: ['back', s], mode: 'merge' }));
  seams.push(
    { a: ['hoodR', 'baseF'], b: ['front', 'neckR'], mode: 'stitch', reverse: false },
    { a: ['hoodR', 'baseB'], b: ['back', 'neckRs'], mode: 'stitch', reverse: true },
    { a: ['hoodL', 'baseF'], b: ['front', 'neckL'], mode: 'stitch', reverse: true },
    { a: ['hoodL', 'baseB'], b: ['back', 'neckLs'], mode: 'stitch', reverse: false },
    { a: ['hoodC', 'bottom'], b: ['back', 'neckC'], mode: 'stitch', reverse: true },
    { a: ['hoodC', 'edgeR'], b: ['hoodR', 'crown'], mode: 'stitch', reverse: true },
    { a: ['hoodC', 'edgeL'], b: ['hoodL', 'crown'], mode: 'stitch', reverse: false },
  );
  const layers = [['hoodL', 'hoodR', 0.8, 'free']];
  // nylon ripstop : peu extensible, assez raide en flexion (plis larges et nets, pas de mollesse de jersey)
  const g = buildGarment({ cell: 1.35, panels, seams, layers, material: { stretch: 1e-7, bend: 3.5e-5 } });

  const hood = new Set(['hoodL', 'hoodR', 'hoodC'].flatMap((n) => [...panelParticles(g, n)]));
  // groupes pour la répulsion manches / corps (la simulation n'a pas d'auto-collision générale)
  const lift = BODY.neckY - o.neckY;
  const sleeveSet = [], torsoSet = [];
  for (const pn of ['front', 'back']) {
    const p = g.panels.find((x) => x.name === pn);
    p.pts.forEach(([x], i) => { const k = g.vToP[p.base + i]; (Math.abs(x) > o.half + 3 ? sleeveSet : torsoSet).push(k); });
  }
  const yF = (k) => g.pos[3 * k + 1];
  const w = (y) => { const k = Math.min(1, Math.max(0, (y - yN + 2) / 31)); return 7.4 * Math.pow(Math.sin(Math.PI * k), 0.5); };
  const faceOpen = { left: segmentParticles(g, 'hoodL', 'face'), right: segmentParticles(g, 'hoodR', 'face'), w };
  const DRESS = F(140), LOWER = F(160);
  const capsulesAt = (f) => {
    const pose = smooth(DRESS, DRESS + LOWER, f);
    return body(pose, { pad: 1.4 });
  };
  // poignets élastiques : chaque point du bord est tenu sur un anneau autour du poignet, qui se resserre
  // pendant l'habillage puis suit l'avant-bras quand le corps baisse les bras (aucune glissade)
  const armFrame = (pose, s) => {
    const caps = body(pose).filter((c) => c.tag === 'arm' && Math.sign(c.a[0]) === s);
    const fore = caps[1];
    const d = norm3(sub3(fore.b, fore.a));
    const z = [0, 0, 1];
    const up = norm3(sub3(z, mul3(d, z[2] * d[2]))); // perpendiculaire à l'avant-bras, vers l'avant
    const side = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]];
    return { o: fore.b, d, up, side };
  };
  const cuffPins = new Map();
  for (const pn of ['front', 'back']) for (const sg of ['cuffR', 'cuffL']) {
    for (const k of segmentParticles(g, pn, sg)) {
      if (cuffPins.has(k)) continue;
      const s = Math.sign(g.pos[3 * k]);
      const fr = armFrame(0, s);
      const v = sub3([g.pos[3 * k], g.pos[3 * k + 1], g.pos[3 * k + 2]], fr.o);
      const ang = Math.atan2(v[0] * fr.side[0] + v[1] * fr.side[1] + v[2] * fr.side[2], v[0] * fr.up[0] + v[1] * fr.up[1] + v[2] * fr.up[2]);
      const r0 = Math.hypot(v[0] - fr.d[0] * (v[0] * fr.d[0] + v[1] * fr.d[1] + v[2] * fr.d[2]), v[1] - fr.d[1] * (v[0] * fr.d[0] + v[1] * fr.d[1] + v[2] * fr.d[2]), v[2] - fr.d[2] * (v[0] * fr.d[0] + v[1] * fr.d[1] + v[2] * fr.d[2]));
      cuffPins.set(k, { s, ang, r0 });
    }
  }
  // ourlet élastique : posé à la taille (y = HEM_Y) sur le contour du corps + ceinture du pantalon
  const HEM_Y = 99;
  const hemPins = new Map();
  for (const pn of ['front', 'back']) for (const k of segmentParticles(g, pn, 'hem')) {
    if (!hemPins.has(k)) hemPins.set(k, { ang: Math.atan2(g.pos[3 * k], g.pos[3 * k + 2]), p0: [g.pos[3 * k], g.pos[3 * k + 1], g.pos[3 * k + 2]] });
  }
  const pinTo = (i, t) => {
    const f = t * 60;
    const H = hemPins.get(i);
    if (H) { const [x, z] = waistRing(H.ang, 10.2 + 1.4 * 0.6 + 2.2); return lerp3(H.p0, [x, HEM_Y, z], smooth(0, F(70), f)); }
    const P = cuffPins.get(i);
    const fr = armFrame(smooth(DRESS, DRESS + LOWER, f), P.s);
    const r = lerp(P.r0, 3.75, smooth(0, F(70), f));
    const c = add3(fr.o, mul3(fr.d, -0.5));
    return add3(c, add3(mul3(fr.up, Math.cos(P.ang) * r), mul3(fr.side, Math.sin(P.ang) * r)));
  };
  const t0 = Date.now();
  simulate(g, {
    frames: F(frames), substeps: 14, capsulesAt, faceOpen, sew: F(110), pins: [...cuffPins.keys(), ...hemPins.keys()], pinTo,
    repel: { a: sleeveSet, b: torsoSet, dist: 1.6, every: 2 },
    damping: 0.996, friction: 0.65, thickness: 0.32, relax: 50, compress: 4e-6,
  });
  console.log(`wb-jacket : ${g.np} particules, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  if (process.env.PP_DEBUG) {
    const cf = segmentParticles(g, 'front', 'cuffR');
    const avg = [0, 1, 2].map((a) => cf.reduce((s, k) => s + g.pos[3 * k + a], 0) / cf.length);
    const W = body(1).filter((c) => c.tag === 'arm');
    const hm = [...new Set([...segmentParticles(g, 'front', 'hem'), ...segmentParticles(g, 'back', 'hem')])];
    const ring = (ks) => { let L = 0; const ys = ks.map((k) => g.pos[3 * k + 1]); return `y ${Math.min(...ys).toFixed(0)}–${Math.max(...ys).toFixed(0)}, x ${Math.min(...ks.map((k) => g.pos[3 * k])).toFixed(0)}…${Math.max(...ks.map((k) => g.pos[3 * k])).toFixed(0)}, z ${Math.min(...ks.map((k) => g.pos[3 * k + 2])).toFixed(0)}…${Math.max(...ks.map((k) => g.pos[3 * k + 2])).toFixed(0)}`; };
    console.log('ourlet veste :', ring(hm));
    console.log('poignet (droit) :', avg.map((v) => v.toFixed(1)).join(', '), '| bras :', W.slice(0, 3).map((c) => c.b.map((v) => v.toFixed(1)).join(',')).join(' / '));
  }
  smoothGarment(g, 4);
  void hood; void yF; void lift;
  return { g, extra: { kind: 'jacket', worn: true } };
}

/* ------------------------------------------------------------------ */
/* Pantalon : jambes très amples, taille et chevilles élastiques       */
/* ------------------------------------------------------------------ */

// longueur totale 110 cm (planche noire, taille L) ; fourche un peu basse pour l’aisance du fond
export const PANTS = { waistHalf: 23, hipHalf: 33, rise: 40, inseam: 70, hemHalf: 15, crotchExt: 14 };

/** Jambe « ballon » des planches : très ample jusqu'au mollet, resserrée par l'élastique de cheville. */
function widePants(o, front) {
  const segs = pantsPanel(o, front);
  const top = o.rise + o.inseam;
  const out = bezier([o.waistHalf, top], [o.hipHalf + 1.5, top - o.rise * 0.55], [o.hipHalf + 6, o.inseam * 0.5], [o.hemHalf * 2 + 1.5, 0], 22);
  return segs.map((sg) => (sg.name === 'outR' ? { ...sg, pts: out }
    : sg.name === 'outL' ? { ...sg, pts: out.map(([x, y]) => [-x, y]).reverse() } : sg));
}

function pantsPlacer(segs, o, zSign) {
  const top = o.rise + o.inseam, crotch = o.inseam;
  const out = segPts(segs, 'outR'), inn = segPts(segs, 'inR');
  // hauteur monde : taille à 104 cm ; le bas de jambe est replié en accordéon jusqu'aux chevilles
  const y0 = 101 - top, ys = 38, yHem = 13;
  const Y = (y) => (y >= ys ? y + y0 : yHem + (y / ys) * (ys + y0 - yHem));
  const axis = (yw) => {
    // axe de la jambe : cuisse puis mollet
    if (yw >= 48) { const t = (80 - yw) / 32; return [lerp(10.5, 11.5, t), lerp(0, 1, t)]; }
    const t = Math.min(1, (48 - yw) / 34); return [lerp(11.5, 12.5, t), lerp(1, -1, t)];
  };
  return (x, y) => {
    const sx = Math.sign(x) || 1, ax = Math.abs(x);
    const yw = Y(y);
    // bassin : ellipse dont la taille suit la largeur du patron à cette hauteur
    const half = xAtY(out, Math.min(top, Math.max(crotch, y)));
    const k = half / o.hipHalf;
    const wrap = ellipseByArc(24.5 * k + 1, 13.5 * k + 1.6);
    const [X, Z] = wrap(Math.min(ax, half));
    const pelvis = [sx * X, yw, zSign * Z];
    if (y > crotch + 6) return pelvis;
    // jambe : tube autour de l'axe ; φ = 0 à l'entrejambe, π sur la couture extérieure
    const xo = xAtY(out, Math.min(crotch, y)), xi = y <= crotch ? xAtY(inn, y) : 0;
    const span = Math.max(4, xo - xi);
    const phi = Math.PI * Math.min(1, Math.max(0, (ax - xi) / span));
    const rho = span / Math.PI + 1.3;
    const [cx, cz] = axis(Math.min(80, yw));
    const leg = [sx * (cx - rho * Math.cos(phi)), yw, cz + zSign * rho * Math.sin(phi)];
    return lerp3(leg, pelvis, smooth(crotch - 6, crotch + 6, y));
  };
}

function bakePants({ frames = 360 } = {}) {
  const o = PANTS;
  const fr = widePants(o, true), bk = widePants(o, false);
  const zones = () => [
    { segs: ['waist'], width: 5, bend: 2e-5, shrink: 0.88 },
    { segs: ['hemR'], width: 5.5, bend: 3e-5, shrink: 0.47 },
    { segs: ['hemL'], width: 5.5, bend: 3e-5, shrink: 0.47 },
  ];
  const panels = [
    { name: 'front', zone: 'front', segments: fr, place: pantsPlacer(fr, o, 1), zones: zones() },
    { name: 'back', zone: 'back', segments: bk, place: pantsPlacer(bk, o, -1), flip: true, zones: zones() },
  ];
  const seams = ['outR', 'outL', 'inR', 'inL', 'crotchR', 'crotchL'].map((s) => ({ a: ['front', s], b: ['back', s], mode: 'merge' }));
  const g = buildGarment({ cell: 1.35, panels, seams, material: { stretch: 1e-7, bend: 7e-5 } });
  // jambes gauche / droite : répulsion (pas d'auto-collision générale)
  const L = [], R = [];
  for (const pn of ['front', 'back']) {
    const p = g.panels.find((x) => x.name === pn);
    p.pts.forEach(([x, y], i) => { if (y < o.inseam - 2) (x > 0 ? R : L).push(g.vToP[p.base + i]); });
  }
  // ceinture : tenue à la taille naturelle (élastique posé sur le corps, comme une épingle d'essayage)
  // — sans elle, le poids des jambes amples fait glisser la ceinture sur les hanches
  const WAIST_Y = 101; // ceinture glissée 2 cm sous l'ourlet de la veste (aucun jour entre les deux pièces)
  const waistPts = [...new Set([...segmentParticles(g, 'front', 'waist'), ...segmentParticles(g, 'back', 'waist')])];
  const stadium = (ang) => waistRing(ang, 10.2 + 1.1); // contour du corps + épaisseur de la ceinture
  const wpin = new Map(waistPts.map((k) => [k, { ang: Math.atan2(g.pos[3 * k], g.pos[3 * k + 2]), p0: [g.pos[3 * k], g.pos[3 * k + 1], g.pos[3 * k + 2]] }]));
  const pinTo = (i, t) => {
    const P = wpin.get(i);
    const [x, z] = stadium(P.ang);
    return lerp3(P.p0, [x, WAIST_Y, z], smooth(0, F(60), t * 60));
  };
  // attaches longue portée mesurées SUR LE PATRON : un point ne s'éloigne jamais de la ceinture plus que
  // la longueur de tissu qui les sépare (le nylon ne s'allonge pas sous le poids des jambes)
  const tethers = patternTethers(g, ['front', 'back'], 'waist', 1.015);
  const t0 = Date.now();
  simulate(g, {
    frames: F(frames), substeps: 14, capsulesAt: () => body(1, { arms: false, head: false }), pins: waistPts, pinTo, tethers,
    repel: { a: L, b: R, dist: 1.6, every: 2 }, floor: 0.4,
    damping: 0.996, friction: 0.7, thickness: 0.3, relax: 50, compress: 4e-6,
  });
  console.log(`wb-pants : ${g.np} particules, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  if (process.env.PP_DEBUG) {
    const r = (pn, sg) => { const ks = segmentParticles(g, pn, sg); const ys = ks.map((k) => g.pos[3 * k + 1]); const xs = ks.map((k) => g.pos[3 * k]); const zs = ks.map((k) => g.pos[3 * k + 2]); return `${sg} y ${Math.min(...ys).toFixed(0)}–${Math.max(...ys).toFixed(0)} x ${Math.min(...xs).toFixed(0)}…${Math.max(...xs).toFixed(0)} z ${Math.min(...zs).toFixed(0)}…${Math.max(...zs).toFixed(0)}`; };
    console.log('pantalon :', r('front', 'waist'), '|', r('front', 'hemR'), '|', r('back', 'hemR'));
  }
  smoothGarment(g, 2);
  return { g, extra: { kind: 'pants', worn: true } };
}

/** Attaches mesurées sur le patron : chaque point → point le plus proche du segment d'appui. */
function patternTethers(g, panelNames, segName, slack = 1.02) {
  const out = [];
  for (const pn of panelNames) {
    const p = g.panels.find((x) => x.name === pn);
    const anchors = p.segIdx[segName];
    const aSet = new Set(anchors);
    p.pts.forEach(([x, y], i) => {
      if (aSet.has(i)) return;
      let best = -1, bd = Infinity;
      for (const a of anchors) { const d = Math.hypot(p.pts[a][0] - x, p.pts[a][1] - y); if (d < bd) { bd = d; best = a; } }
      const ki = g.vToP[p.base + i], ka = g.vToP[p.base + best];
      if (ki !== ka) out.push([ki, ka, bd * slack]);
    });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Export + occlusion ambiante commune (veste, pantalon, baskets)      */
/* ------------------------------------------------------------------ */

/** Sommets de rendu (même ordre que exportGarment) : positions (cm) et triangles. */
function renderMesh(g) {
  let nv = 0;
  for (const p of g.panels) nv += p.pts.length;
  const pos = new Float64Array(nv * 3), tris = [];
  let v = 0;
  for (const p of g.panels) {
    const base = v;
    for (let i = 0; i < p.pts.length; i++) { const k = g.vToP[p.base + i]; pos[3 * v] = g.pos[3 * k]; pos[3 * v + 1] = g.pos[3 * k + 1]; pos[3 * v + 2] = g.pos[3 * k + 2]; v++; }
    for (const [a, b, c] of p.tris) tris.push(p.flip ? [base + a, base + c, base + b] : [base + a, base + b, base + c]);
  }
  return { pos, tris };
}

const jobs = { 'wb-pants': bakePants, 'wb-jacket': bakeJacket };
const done = {};
for (const [k, fn] of Object.entries(jobs)) if (!only.length || only.includes(k)) done[k] = fn();

const meshes = Object.fromEntries(Object.entries(done).map(([k, r]) => [k, renderMesh(r.g)]));
const shoeCaps = body(1, { arms: false, head: false }).filter((c) => c.tag === 'shoe');
const t0 = Date.now();
const ao = bakeAO(meshes, { capsules: shoeCaps, rays: FAST ? 16 : 40, maxDist: 22 });
console.log(`occlusion ambiante : ${((Date.now() - t0) / 1000).toFixed(1)} s`);
for (const [k, r] of Object.entries(done)) {
  const { meta, bin } = exportGarment(r.g, { name: k, extra: { ...r.extra, units: 'm' }, attrs: { ao: ao[k] } });
  writeFileSync(resolve(OUT, `${k}.json`), JSON.stringify(meta));
  writeFileSync(resolve(OUT, `${k}.bin`), bin);
  console.log(`→ ${k} : ${meta.vertices} sommets, ${meta.triangles} triangles, ${(bin.length / 1024).toFixed(0)} Ko`);
}
