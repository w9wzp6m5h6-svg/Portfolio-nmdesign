/**
 * PETIT PRINCE — cuisson des vêtements : patrons → couture → drapé sur cintre → fichiers du site.
 *
 *   node tools/petit-prince/bake.mjs [tee hoodie jacket windbreaker pants trackpants] [--out=dossier]
 *
 * Écrit pour chaque pièce <nom>.json (métadonnées, points d'accroche) et <nom>.bin
 * (positions en mètres, UV en cm de patron, n° de panneau, triangles).
 * Déterministe : mêmes patrons → même drapé.
 *
 * Mise en scène commune (« ghost mannequin ») : le vêtement est suspendu à un cintre chromé ;
 * la capuche ou le col tiennent sur une tête et un cou invisibles, comme en studio e-commerce.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  buildGarment, simulate, exportGarment, smoothGarment, segmentParticles, panelParticles, buildTethers,
} from './cloth.mjs';
import {
  topPanel, topSeams, bodyPanel, sleevePanel, setInSeams, hoodPanel, collarPanel, pantsPanel,
  TEE, HOODIE, JACKET, PANTS,
} from './patterns.mjs';

const args = process.argv.slice(2);
const OUT = resolve(args.find((a) => a.startsWith('--out='))?.slice(6) || 'public/media/works/petit-prince/garments');
const only = args.filter((a) => !a.startsWith('--'));
mkdirSync(OUT, { recursive: true });

/* ------------------------------------------------------------------ */
/* Cintre chromé : épaules en arc, crochet                             */
/* ------------------------------------------------------------------ */

const HW = 21, DROP = 5.5, ROD = 0.75, THICK = 0.35;
const rodY = (x) => -DROP * Math.pow(Math.min(1, Math.abs(x) / HW), 1.6);

/** Points de l'arc du cintre (cm). */
export function hangerPath(n = 6) {
  const pts = [];
  for (let i = -n; i <= n; i++) { const t = i / n; pts.push([t * HW, rodY(t * HW), 0]); }
  return pts;
}

function hangerCapsules() {
  const path = hangerPath();
  const caps = [];
  for (let i = 1; i < path.length; i++) caps.push({ a: path[i - 1], b: path[i], r: ROD });
  caps.push({ a: path[0], b: path[0], r: 1.6 });
  caps.push({ a: path[path.length - 1], b: path[path.length - 1], r: 1.6 });
  caps.push({ a: [0, 0, 0], b: [0, 9, 0], r: 0.55 }); // tige du crochet
  return caps;
}

/** Couture d'épaule posée sur le cintre + attaches longue portée (pas d'étirement, pas de chute). */
function hang(g, shoulderSegs, exclude = new Set()) {
  const sh = [...new Set(shoulderSegs.flatMap(([p, s]) => segmentParticles(g, p, s)))];
  const anchors = sh.filter((i) => Math.abs(g.pos[3 * i]) <= HW);
  const tethers = buildTethers(g, anchors).filter(([i]) => !exclude.has(i));
  const support = { particles: anchors, top: (x) => (Math.abs(x) <= HW + 1 ? rodY(x) + ROD + THICK : null) };
  return { tethers, support };
}

const segLen = (segs, n) => {
  const p = segs.find((x) => x.name === n).pts;
  let l = 0;
  for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  return l;
};

/** Coupe le bas d'une capuche / d'un col en deux, au prorata des encolures dos et devant. */
function splitBase(segs, lf, lb) {
  const base = segs.find((x) => x.name === 'base').pts; // de l'arrière vers l'avant
  let acc = 0, cut = 1;
  const tot = segLen(segs, 'base');
  for (let i = 1; i < base.length; i++) {
    acc += Math.hypot(base[i][0] - base[i - 1][0], base[i][1] - base[i - 1][1]);
    if (acc >= tot * lb / (lf + lb)) { cut = i; break; }
  }
  return [...segs.filter((x) => x.name !== 'base'), { name: 'baseB', pts: base.slice(0, cut + 1) }, { name: 'baseF', pts: base.slice(cut) }];
}

/* ------------------------------------------------------------------ */
/* T-shirt : coupe kimono                                              */
/* ------------------------------------------------------------------ */

function bakeKimono(name, o, { material, cell = 1.25, frames = 300, smooth = 3, zones = [] } = {}) {
  const t = 1.6, lift = -o.shoulderY - 1.2;
  const Z = () => zones.map((z) => ({ ...z }));
  const panels = [
    { name: 'front', zone: 'front', segments: topPanel(o, o.neckFront), place: (x, y) => [x, y + lift, t], zones: Z() },
    { name: 'back', zone: 'back', segments: topPanel(o, o.neckBack), place: (x, y) => [x, y + lift, -t], flip: true, zones: Z() },
  ];
  const g = buildGarment({ cell, panels, seams: topSeams('front', 'back'), layers: [['front', 'back', 1.1]], material });
  const { tethers, support } = hang(g, [['front', 'shoulderR'], ['front', 'shoulderL']]);
  const capsules = hangerCapsules();
  capsules.push({ a: [0, o.neckY + lift - 3, -1], b: [0, o.neckY + lift + 4, -1], r: 5.2 }); // cou invisible
  const t0 = Date.now();
  simulate(g, { frames, substeps: 12, capsules, tethers, support, damping: 0.997, friction: 0.7, thickness: THICK, frontIsZ: true });
  console.log(`${name} : ${g.np} particules, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  smoothGarment(g, smooth);
  return exportGarment(g, { name, extra: { kind: 'top', hanger: hangerPath().map((p) => p.map((v) => v / 100)) } });
}

/* ------------------------------------------------------------------ */
/* Sweat, coupe-vent, veste : manches montées + capuche ou col          */
/* ------------------------------------------------------------------ */

function bakeSetIn(name, o, {
  material, cell = 1.4, frames = 280, smooth = 3, neck = 'hood', cuffShrink = 0.75, hemShrink = 0.88, rib = 6.5, ribBend = 4e-5,
  repelDist = 1.4, neckZones = [],
} = {}) {
  const t = 1.6, lift = -o.shoulderY - 1.2;
  const shoulderX = o.half + (o.shoulderOut ?? 1);
  // manche : transformation rigide qui envoie le haut de tête sur la pointe d'épaule et le dessous de bras sur l'aisselle
  const sleevePlace = (side, z) => {
    const C = [0, o.sleeveLen], U = [-o.bicep * side, o.sleeveLen - o.capH];
    const S = [shoulderX * side, o.shoulderY + lift], A = [o.half * side, o.armpit + lift];
    const r = Math.atan2(A[1] - S[1], A[0] - S[0]) - Math.atan2(U[1] - C[1], U[0] - C[0]);
    const c = Math.cos(r), s = Math.sin(r);
    return (x, y) => { const dx = x - C[0], dy = y - C[1]; return [S[0] + dx * c - dy * s, S[1] + dx * s + dy * c, z]; };
  };
  const cuffZone = () => (cuffShrink ? [{ segs: ['cuff'], width: rib, bend: ribBend, shrink: cuffShrink }] : []);
  const hemZone = () => (hemShrink ? [{ segs: ['hem'], width: rib, bend: ribBend, shrink: hemShrink }] : []);
  const fr = bodyPanel(o, o.neckFront), bk = bodyPanel(o, o.neckBack);
  const panels = [
    { name: 'front', zone: 'front', segments: fr, place: (x, y) => [x, y + lift, t], zones: [...hemZone(), ...neckZones.map((z) => ({ ...z }))] },
    { name: 'back', zone: 'back', segments: bk, place: (x, y) => [x, y + lift, -t], flip: true, zones: [...hemZone(), ...neckZones.map((z) => ({ ...z }))] },
    { name: 'sleeveRf', zone: 'sleeve', segments: sleevePanel(o, 1), place: sleevePlace(1, t), zones: cuffZone() },
    { name: 'sleeveRb', zone: 'sleeve', segments: sleevePanel(o, 1), place: sleevePlace(1, -t), flip: true, zones: cuffZone() },
    { name: 'sleeveLf', zone: 'sleeve', segments: sleevePanel(o, -1), place: sleevePlace(-1, t), zones: cuffZone() },
    { name: 'sleeveLb', zone: 'sleeve', segments: sleevePanel(o, -1), place: sleevePlace(-1, -t), flip: true, zones: cuffZone() },
  ];
  const seams = setInSeams();
  const layers = [['front', 'back', 1.1], ['sleeveRf', 'sleeveRb', 1.0], ['sleeveLf', 'sleeveLb', 1.0]];
  const lf = segLen(fr, 'neckL'), lb = segLen(bk, 'neckL');
  const yN = o.neckY + lift;
  const capsules = hangerCapsules();
  // cou invisible (toujours) et tête invisible (capuche)
  capsules.push({ a: [0, yN - 2, -1], b: [0, yN + 7, -1], r: neck === 'collar' ? 7 : 5.5 });
  const top = neck === 'hood' ? 'hood' : neck === 'collar' ? 'collar' : null;
  if (neck === 'none') {
    // encolure ras-du-cou : bord-côte simple, pas de pièce rapportée
  } else if (neck === 'hood') {
    const hs = splitBase(hoodPanel(lf + lb).map((sg) => ({ ...sg, pts: sg.pts.map(([x, y]) => [x * 1.06, y * 1.06]) })), lf, lb);
    const placeHood = (side) => (u, v) => [side * 10.6, yN - 5 + v * 0.92, 7 + u * 0.95];
    panels.push({ name: 'hoodL', zone: 'hood', segments: hs, place: placeHood(-1) });
    panels.push({ name: 'hoodR', zone: 'hood', segments: hs, place: placeHood(1), flip: true });
    seams.push({ a: ['hoodL', 'crown'], b: ['hoodR', 'crown'], mode: 'stitch' });
    capsules.push({ a: [0, yN + 8, 1.2], b: [0, yN + 14.5, -2.8], r: 8.3 }); // tête : le visage remplit l'ouverture
  } else {
    const cs = splitBase(collarPanel(lf + lb), lf, lb);
    // col posé en anneau autour du cou invisible (rayon ~ 8 cm), cousu progressivement
    const len = lf + lb;
    const placeCollar = (side) => (u, v) => {
      const a = (-u / len) * Math.PI; // 0 au milieu devant → π au milieu dos
      return [side * Math.sin(a) * 8.2, yN - 1 + v, Math.cos(a) * 8.2 - 1];
    };
    const stiff = [{ segs: ['top'], width: 9, bend: 8e-6 }, { segs: ['top'], width: 2.6, bend: 8e-6, shrink: 0.8 }];
    panels.push({ name: 'collarL', zone: 'collar', segments: cs, place: placeCollar(-1), zones: stiff.map((z) => ({ ...z })) });
    panels.push({ name: 'collarR', zone: 'collar', segments: cs, place: placeCollar(1), flip: true, zones: stiff.map((z) => ({ ...z })) });
    seams.push({ a: ['collarL', 'back'], b: ['collarR', 'back'], mode: 'stitch' });
    seams.push({ a: ['collarL', 'face'], b: ['collarR', 'face'], mode: 'stitch' }); // fermeture remontée jusqu'en haut
  }
  const P = (s) => `${top}${s}`;
  if (top) {
    seams.push({ a: [P('L'), 'baseF'], b: ['front', 'neckL'], mode: 'stitch', reverse: true });
    seams.push({ a: [P('L'), 'baseB'], b: ['back', 'neckL'], mode: 'stitch', reverse: false });
    seams.push({ a: [P('R'), 'baseF'], b: ['front', 'neckR'], mode: 'stitch', reverse: false });
    seams.push({ a: [P('R'), 'baseB'], b: ['back', 'neckR'], mode: 'stitch', reverse: true });
    layers.push([P('L'), P('R'), 0.8, 'free']);
  }

  const g = buildGarment({ cell, panels, seams, layers, material });
  const topSet = top ? new Set([...panelParticles(g, P('L')), ...panelParticles(g, P('R'))]) : new Set();
  const { tethers, support } = hang(g, [['front', 'shoulderR'], ['front', 'shoulderL']], topSet);
  const body = new Set([...panelParticles(g, 'front'), ...panelParticles(g, 'back')]);
  const sl = new Set(['sleeveRf', 'sleeveRb', 'sleeveLf', 'sleeveLb'].flatMap((n) => [...panelParticles(g, n)]).filter((i) => !body.has(i)));
  let faceOpen;
  if (neck === 'hood') {
    // visage invisible : demi-largeur de l'ouverture selon la hauteur (nulle au menton et au sommet)
    const w = (y) => { const k = Math.min(1, Math.max(0, (y - yN + 3) / 30)); return 7.2 * Math.pow(Math.sin(Math.PI * k), 0.55); };
    faceOpen = { left: segmentParticles(g, 'hoodL', 'face'), right: segmentParticles(g, 'hoodR', 'face'), w };
  }
  const t0 = Date.now();
  simulate(g, {
    frames, substeps: 12, capsules, tethers, support, faceOpen, sew: top ? 90 : 0, repel: { a: sl, b: body, dist: repelDist },
    damping: 0.997, friction: 0.7, thickness: THICK, frontIsZ: true,
  });
  console.log(`${name} : ${g.np} particules, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  if (process.env.ZK_DEBUG) {
    const r = g.stitchIdx.map(([c]) => { const [i, j] = g.dists[c]; return Math.hypot(g.pos[3 * i] - g.pos[3 * j], g.pos[3 * i + 1] - g.pos[3 * j + 1], g.pos[3 * i + 2] - g.pos[3 * j + 2]); });
    console.log('coutures : moyenne', (r.reduce((a, b) => a + b, 0) / r.length).toFixed(2), 'max', Math.max(...r).toFixed(2), 'n', r.length);
    console.log(r.map((v) => v.toFixed(1)).join(' '));
    if (faceOpen) for (const side of ['left', 'right']) console.log(side, faceOpen[side].map((i) => `${g.pos[3 * i].toFixed(1)},${g.pos[3 * i + 1].toFixed(0)},${g.pos[3 * i + 2].toFixed(0)}`).join(' '));
  }
  smoothGarment(g, smooth);

  const extra = { kind: 'top', neck, hanger: hangerPath().map((p) => p.map((v) => v / 100)) };
  const at = (k) => [g.pos[3 * k] / 100, g.pos[3 * k + 1] / 100, g.pos[3 * k + 2] / 100];
  if (neck === 'hood') {
    // œillets des cordons : bas de l'ouverture de capuche, de chaque côté
    const fl = segmentParticles(g, 'hoodL', 'face'), frr = segmentParticles(g, 'hoodR', 'face');
    extra.cords = [at(fl[2]), at(frr[2])];
  }
  // milieu devant : du bas de l'encolure à l'ourlet (fermeture éclair des vestes)
  const hem = segmentParticles(g, 'front', 'hem');
  const neckF = segmentParticles(g, 'front', 'neckR');
  extra.centerFront = [at(neckF[neckF.length - 1]), at(hem[Math.floor(hem.length / 2)])];
  return exportGarment(g, { name, extra });
}

/* ------------------------------------------------------------------ */
/* Pantalon : suspendu par deux pinces à la ceinture                   */
/* ------------------------------------------------------------------ */

function bakePants(name, o, { material, cell = 1.3, frames = 300, cuffShrink = 0 } = {}) {
  const t = 1.2;
  const top = o.rise + o.inseam;
  const zones = () => [
    { segs: ['waist'], width: 4, bend: 2e-5 },
    ...(cuffShrink ? [{ segs: ['hemR'], width: 6, bend: 4e-5, shrink: cuffShrink }, { segs: ['hemL'], width: 6, bend: 4e-5, shrink: cuffShrink }] : []),
  ];
  const panels = [
    { name: 'front', zone: 'front', segments: pantsPanel(o, true), place: (x, y) => [x, y - top, t], zones: zones() },
    { name: 'back', zone: 'back', segments: pantsPanel(o, false), place: (x, y) => [x, y - top, -t], flip: true, zones: zones() },
  ];
  const seams = ['outR', 'outL', 'inR', 'inL', 'crotchR', 'crotchL'].map((s) => ({ a: ['front', s], b: ['back', s], mode: 'merge' }));
  const g = buildGarment({ cell, panels, seams, layers: [['front', 'back', 1.0]], material });
  // pince-barre : toute la ceinture serrée dans une barre droite (devant et dos)
  const wf = segmentParticles(g, 'front', 'waist'), wb = segmentParticles(g, 'back', 'waist');
  const pins = [];
  const targets = new Map();
  for (const [arr, z] of [[wf, t * 0.45], [wb, -t * 0.45]]) {
    for (const k of arr) {
      if (targets.has(k)) continue;
      pins.push(k);
      targets.set(k, [g.pos[3 * k] * 0.97, 0, z]);
    }
  }
  const tethers = buildTethers(g, pins, 1.03);
  const t0 = Date.now();
  simulate(g, { frames, substeps: 12, pins, pinTo: (i) => targets.get(i), tethers, damping: 0.997, thickness: 0.3, frontIsZ: true });
  console.log(`${name} : ${g.np} particules, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  smoothGarment(g, 3);
  const xs = pins.map((k) => g.pos[3 * k]);
  const clips = [[Math.min(...xs) / 100, 0, 0], [Math.max(...xs) / 100, 0, 0]];
  return exportGarment(g, { name, extra: { kind: 'pants', clips } });
}

/* ------------------------------------------------------------------ */

const JOBS = {
  // souplesses XPBD : plus la valeur est petite, plus le tissu est raide
  // PP-04 T-shirt Plaqué : jersey épais
  tee: () => bakeSetIn('tee', { ...TEE, hemHalf: 29, sleeveLen: 23, bicep: 20, wrist: 17.5, capH: 8.5, shoulderOut: 2.5 }, {
    material: { stretch: 1e-7, bend: 9e-4 }, cell: 1.25, neck: 'none', cuffShrink: 0, hemShrink: 0, repelDist: 1.6,
    neckZones: [{ segs: ['neckR', 'neckL'], width: 2.4, bend: 1.5e-5 }],
  }),
  // PP-01 Hoodie Coulée : molleton 480 g
  hoodie: () => bakeSetIn('hoodie', { ...HOODIE }, { material: { stretch: 1e-7, bend: 6e-4 }, neck: 'hood' }),
  // PP-05 Veste Tôle : matelassée, col montant
  jacket: () => bakeSetIn('jacket', { ...JACKET, half: 31, bicep: 19.5, wrist: 13.5 }, {
    material: { stretch: 1e-7, bend: 1.2e-4 }, neck: 'collar', cuffShrink: 0, hemShrink: 0, repelDist: 1.8,
  }),
  // PP-02 Ensemble Laminoir : coupe-vent à capuche (nylon) + pantalon de survêtement
  windbreaker: () => bakeSetIn('windbreaker', { ...JACKET, half: 31.5, sleeveLen: 62, bicep: 21, wrist: 12 }, {
    material: { stretch: 1e-7, bend: 2.5e-4 }, neck: 'hood', cuffShrink: 0.8, hemShrink: 0.92, rib: 3.5,
  }),
  // PP-03 Pantalon Étau : toile de travail
  pants: () => bakePants('pants', { ...PANTS }, { material: { stretch: 1e-7, bend: 2e-4 } }),
  trackpants: () => bakePants('trackpants', { ...PANTS, hipHalf: 27, hemHalf: 9.5 }, { material: { stretch: 1e-7, bend: 7e-4 }, cuffShrink: 0.7 }),
};

for (const [key, job] of Object.entries(JOBS)) {
  if (only.length && !only.includes(key)) continue;
  const { meta, bin } = job();
  writeFileSync(resolve(OUT, `${key}.json`), JSON.stringify(meta));
  writeFileSync(resolve(OUT, `${key}.bin`), bin);
}
