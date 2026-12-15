/**
 * PETIT PRINCE® — Windbreaker Set porté (ghost mannequin), quatre coloris.
 *
 * Géométrie : veste et pantalon cousus et drapés en simulation (tools/petit-prince/outfit.mjs),
 * identiques pour les quatre coloris (« ne jamais modifier la coupe entre les coloris »).
 *
 * Matières (calculées dans le navigateur, aucune image téléchargée) :
 *   - masques communs peints dans l'atlas des patrons : bandes camouflage, passepoils, ruban de zip,
 *     bords-côtes, coutures et surpiqûres (relief → carte de normales), métal (dents, œillets) ;
 *   - camouflage PROPRE À CHAQUE COLORIS : deux champs continus (taches) seuillés dans le shader,
 *     nets à tout niveau de zoom ; taches organiques ou fleurs (coloris noir), comme sur les planches ;
 *   - ripstop : carte de normales de détail répétée (quadrillage de renfort + armure toile) ;
 *   - broderies en relief : patchs haute définition (embroidery.js) ;
 *   - occlusion ambiante cuite par sommet (lancer de rayons à la cuisson).
 * Le changement de coloris est un balayage vertical : les deux coloris sont calculés dans le même
 * shader et mélangés le long de la hauteur (uSweep), sans recharger aucune géométrie.
 */
import * as THREE from 'three';
import { loadGarment, packAtlas, polyPath, outline, inside, normalFromHeight } from './garment.js';
import { paintPatch, patchGeometry } from './embroidery.js';
import { nickelMaterial, crownPuller } from './hardware.js';
import { buildSneaker } from './sneaker.js';
import { brandFontsReady } from '../brand.js';
import { COLORWAYS, colorway } from '../data.js';

const HEIGHT = 1.9; // m — normalisation du balayage

/* ------------------------------------------------------------------ */
/* Implantation des détails (cm, repère des patrons de outfit.mjs)     */
/* ------------------------------------------------------------------ */

const J = { neckY: 62.5, neckFront: 8, half: 34 };
const ZIP_TOP = J.neckY - J.neckFront; // haut du zip (encolure devant)

/** Broderies : panneau, centre et taille (cm) dans le patron ; l'orientation est déduite de la surface portée. */
const PATCHES = {
  'wb-jacket': [
    { id: 'chest-heart', motif: 'heartLove', panel: 'front', x: -12, y: 43, w: 12.5, h: 11.5 },
    { id: 'chest-script', motif: 'scriptChest', panel: 'front', x: 12.8, y: 44.5, w: 17.5, h: 7 },
    { id: 'back-heart', motif: 'heartBack', panel: 'back', x: 0, y: 32, w: 33, h: 30.5 },
    { id: 'sleeve-heart-r', motif: 'heartOutline', panel: 'front', x: 49, y: 52.5, w: 11, h: 10.5 },
    { id: 'sleeve-heart-l', motif: 'heartOutline', panel: 'front', x: -49, y: 52.5, w: 11, h: 10.5 },
    { id: 'hood-crown', motif: 'crown', panel: 'hoodC', x: 0, y: 22, w: 8.6, h: 6.8 },
  ],
  'wb-pants': [
    { id: 'leg-heart', motif: 'heartLove', panel: 'front', x: -20.5, y: 47, w: 14, h: 13 },
  ],
};

/* ------------------------------------------------------------------ */
/* Atlas commun : masques, relief, ORM                                 */
/* ------------------------------------------------------------------ */

function mkCanvas(px) { const c = document.createElement('canvas'); c.width = c.height = px; return c; }

/**
 * Décalage d'une polyligne vers l'intérieur du panneau, à largeur d(p) éventuellement variable.
 * Le côté « intérieur » est choisi une fois pour toute la ligne (au point médian) : pas de
 * retournement aux extrémités, qui touchent souvent un coin du panneau.
 */
function insetVar(pts, dOf, poly) {
  const nrm = (k) => {
    const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)];
    const nx = -(b[1] - a[1]), ny = b[0] - a[0], l = Math.hypot(nx, ny) || 1;
    return [nx / l, ny / l];
  };
  const m = pts.length >> 1, [mx, my] = nrm(m);
  const side = inside([pts[m][0] + mx * 0.4, pts[m][1] + my * 0.4], poly) ? 1 : -1;
  return pts.map((p, k) => { const [nx, ny] = nrm(k), d = dOf(p) * side; return [p[0] + nx * d, p[1] + ny * d]; });
}
const insetIn = (pts, d, poly) => insetVar(pts, () => d, poly);

/** Rééchantillonne une polyligne tous les `step` cm (bandes et passepoils réguliers). */
function resample(pts, step = 1) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let k = 1; k <= n; k++) out.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n]);
  }
  return out;
}

/**
 * Peint les cartes communes d'un vêtement.
 * mask (RVB) : R bande camouflage, G passepoil / fil, B ruban de fermeture ;
 * height : relief (coutures, côtes, passepoils, zip) ; orm : R occlusion, G rugosité, B métal.
 */
function paintMaps(kind, meta, atlas, px) {
  const S = atlas.size, k = px / S;
  const mask = mkCanvas(px), height = mkCanvas(px), orm = mkCanvas(px);
  const M = mask.getContext('2d'), H = height.getContext('2d'), O = orm.getContext('2d');
  M.fillStyle = '#000'; M.fillRect(0, 0, px, px);
  M.globalCompositeOperation = 'lighter';
  H.fillStyle = '#808080'; H.fillRect(0, 0, px, px);
  O.fillStyle = 'rgb(255,222,0)'; O.fillRect(0, 0, px, px); // rugosité 0,87 : coton technique mat
  const RED = 'rgb(255,0,0)', GREEN = 'rgb(0,255,0)', BLUE = 'rgb(0,0,255)';

  // outils
  const stroke = (ctx, pts, w, style, close = false) => { ctx.lineWidth = w; ctx.strokeStyle = style; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; polyPath(ctx, pts, close); ctx.stroke(); };
  const fill = (ctx, pts, style) => { ctx.fillStyle = style; polyPath(ctx, pts, true); ctx.fill(); };
  /** Passepoil : cordon rond (relief bombé), couleur du fil, un peu plus satiné. */
  const piping = (pts, w = 0.6) => {
    stroke(M, pts, w, GREEN);
    for (const [lw, v] of [[w * 1.6, 92], [w, 170], [w * 0.62, 212], [w * 0.3, 238]]) stroke(H, pts, lw, `rgb(${v},${v},${v})`);
    stroke(O, pts, w * 1.7, 'rgba(150,222,0,0.6)');
    stroke(O, pts, w, 'rgb(255,150,0)');
  };
  /** Couture : creux le long de la ligne + surpiqûre à `d` cm. */
  const seam = (pts, poly, d = 0.7, double = false) => {
    stroke(H, pts, 0.5, 'rgba(84,84,84,0.75)');
    stroke(O, pts, 1.2, 'rgba(185,222,0,0.8)');
    for (const dd of double ? [d, d + 0.6] : [d]) {
      const path = insetIn(pts, dd, poly);
      H.setLineDash([0.34, 0.2]); stroke(H, path, 0.1, 'rgba(92,92,92,0.7)'); H.setLineDash([]);
    }
  };
  /** Bord-côte élastique : nervures perpendiculaires au bord, sur `w` cm. */
  const rib = (seg, poly, w, pitch = 0.5) => {
    const pts = resample(seg, 0.5);
    const inner = insetIn(pts, w, poly);
    for (let i = 0; i < pts.length; i++) {
      // nervures tous les `pitch` cm
      const [x, y] = pts[i], [ix, iy] = inner[i];
      if (i % Math.max(1, Math.round(pitch / 0.5)) === 0) stroke(H, [[x, y], [ix, iy]], pitch * 0.42, 'rgba(176,176,176,0.95)');
    }
    stroke(H, inner, 0.5, 'rgba(60,60,60,0.9)');
    const band = [...pts, ...inner.slice().reverse()];
    fill(O, band, 'rgba(200,230,0,0.55)');
  };
  /** Fermeture : ruban (B), dents métal (ORM bleu), relief. scale < 1 : zip de poche. */
  const zip = (a, b, s = 1) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, nx = -uy, ny = ux;
    const tape = (w) => [[a[0] + nx * w, a[1] + ny * w], [b[0] + nx * w, b[1] + ny * w], [b[0] - nx * w, b[1] - ny * w], [a[0] - nx * w, a[1] - ny * w]];
    fill(M, tape(1.25 * s), BLUE);
    fill(H, tape(1.25 * s), '#707070');
    fill(O, tape(1.25 * s), 'rgb(255,190,0)');
    // fermeture métal n° 5 : dents de 3 mm au pas, 6 mm de large au total
    const pitch = 0.3 * Math.max(0.65, s);
    for (let t = 0; t < len; t += pitch) {
      const cx = a[0] + ux * t, cy = a[1] + uy * t;
      const off = (Math.round(t / pitch) % 2 ? 1 : -1) * 0.1 * s, tw = 0.24 * s, th = 0.1 * Math.max(0.65, s);
      const tooth = [[cx + nx * (off - tw) - ux * th, cy + ny * (off - tw) - uy * th], [cx + nx * (off + tw) - ux * th, cy + ny * (off + tw) - uy * th], [cx + nx * (off + tw) + ux * th, cy + ny * (off + tw) + uy * th], [cx + nx * (off - tw) + ux * th, cy + ny * (off - tw) + uy * th]];
      fill(O, tooth, 'rgb(255,70,255)');
      fill(H, tooth, '#a8a8a8');
    }
  };
  /** Œillet métal (anneau) + trou sombre. */
  const eyeletAt = ([x, y], r = 0.6) => {
    const ring = []; for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI * 2; ring.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
    fill(O, ring, 'rgb(255,80,255)');
    for (const [rr, v] of [[r * 1.15, 120], [r, 215], [r * 0.55, 40]]) {
      const c = []; for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI * 2; c.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]); }
      fill(H, c, `rgb(${v},${v},${v})`);
    }
    const hole = []; for (let i = 0; i <= 18; i++) { const a = (i / 18) * Math.PI * 2; hole.push([x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5]); }
    fill(O, hole, 'rgb(40,255,0)');
  };
  /** Poche passepoilée (fente) : contour en passepoil + fermeture fine dans la fente. */
  const welt = (a, b, w = 1.3, withZip = true) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, nx = -uy, ny = ux;
    const r = [[a[0] + nx * w / 2, a[1] + ny * w / 2], [b[0] + nx * w / 2, b[1] + ny * w / 2], [b[0] - nx * w / 2, b[1] - ny * w / 2], [a[0] - nx * w / 2, a[1] - ny * w / 2]];
    if (withZip) zip([a[0] + ux * 0.4, a[1] + uy * 0.4], [b[0] - ux * 0.4, b[1] - uy * 0.4], 0.34);
    else { fill(H, r, '#3a3a3a'); fill(O, r, 'rgb(90,240,0)'); }
    piping([...r, r[0]], 0.5);
  };

  for (const rect of atlas.rects) {
    const p = meta.panels[rect.i];
    const poly = outline(p);
    for (const ctx of [M, H, O]) {
      ctx.save();
      ctx.setTransform(k, 0, 0, -k, rect.ox * k, rect.oy * k);
      polyPath(ctx, poly, true);
      ctx.clip();
    }
    const seg = (n) => p.segs[n];

    if (kind === 'wb-jacket' && (p.name === 'front' || p.name === 'back')) {
      // coutures du corps et des manches
      for (const n of ['sideR', 'sideL', 'underR', 'underL']) seam(resample(seg(n), 1), poly, 0.7);
      for (const [sh, tp] of [['shoulderR', 'topR'], ['shoulderL', 'topL']]) {
        // bande camouflage : de l'encolure au poignet, le long de la couture du dessus (moitié sur chaque panneau)
        const raw = sh === 'shoulderR'
          ? [...seg(sh).slice().reverse(), ...seg(tp).slice().reverse().slice(1)]
          : [...seg(sh), ...seg(tp).slice(1)];
        const path = resample(raw, 0.8);
        const inner = insetIn(path, 3.6, poly);
        fill(M, [...path, ...inner.slice().reverse()], RED);
        piping(inner, 0.6);
        seam(path, poly, 0.5);
      }
      rib(seg('hem'), poly, 6);
      rib(seg('cuffR'), poly, 5.5, 0.5);
      rib(seg('cuffL'), poly, 5.5, 0.5);
      for (const n of ['neckR', 'neckL', 'neckRs', 'neckLs', 'neckC']) if (seg(n)) seam(resample(seg(n), 0.8), poly, 0.6);
      if (p.name === 'front') {
        // zip central métal, surpiqûres de parementure
        zip([0, -1], [0, ZIP_TOP + 0.5]);
        for (const s of [-1, 1]) { H.setLineDash([0.34, 0.2]); stroke(H, [[s * 1.9, 6], [s * 1.9, ZIP_TOP]], 0.12, 'rgba(50,50,50,0.85)'); H.setLineDash([]); }
        // poches zippées verticales, haut incliné vers les côtés (planches)
        for (const s of [-1, 1]) welt([s * 20.5, 9.5], [s * 22, 25], 1.35);
        // œillets des cordons de capuche, de part et d'autre du zip
        for (const s of [-1, 1]) eyeletAt([s * 4.6, ZIP_TOP - 2.6], 0.62);
      }
    }
    if (kind === 'wb-jacket' && p.zone === 'hood') {
      if (p.name === 'hoodC') {
        // bande centrale : camouflage sur l'avant (bordure du visage), coutures latérales
        const Lc = seg('front')[0][1];
        fill(M, [[-6, Lc - 5.5], [6, Lc - 5.5], [6, Lc + 1], [-6, Lc + 1]], RED);
        piping([[-6, Lc - 5.5], [6, Lc - 5.5]], 0.55);
        for (const n of ['edgeR', 'edgeL']) seam(resample(seg(n), 1), poly, 0.6);
      } else {
        // bordure camouflage autour du visage (vue de l'extérieur et dans l'ouverture)
        const face = resample(seg('face'), 0.8);
        const inner = insetIn(face, 5.5, poly);
        fill(M, [...face, ...inner.slice().reverse()], RED);
        piping(inner, 0.55);
        seam(resample(seg('crown'), 1), poly, 0.6);
      }
    }

    if (kind === 'wb-pants' && (p.name === 'front' || p.name === 'back')) {
      const top = seg('waist')[0][1];
      for (const n of ['inR', 'inL', 'crotchR', 'crotchL']) seam(resample(seg(n), 1), poly, 0.7);
      // bande latérale camouflage en S, à cheval sur la couture extérieure (≈ 8,5 cm au total)
      const wf = (y) => 4.25 + 2.1 * Math.sin((y / top) * Math.PI * 1.8 + 0.4);
      for (const n of ['outR', 'outL']) {
        const path = resample(seg(n), 0.8);
        const inner = insetVar(path, ([, y]) => (p.name === 'front' ? wf(y) : 8.5 - wf(y)), poly);
        fill(M, [...path, ...inner.slice().reverse()], RED);
        piping(inner, 0.6);
        seam(path, poly, 0.5);
      }
      rib(seg('waist'), poly, 5, 0.5);
      rib(seg('hemR'), poly, 5.5, 0.5);
      rib(seg('hemL'), poly, 5.5, 0.5);
      if (p.name === 'front') for (const s of [-1, 1]) eyeletAt([s * 2.6, top - 2.6], 0.55);
      // poche passepoilée au dos, côté droit du porteur (x < 0)
      if (p.name === 'back') welt([-20.5, top - 10.5], [-6.5, top - 10.5], 1.3, false);
    }
    for (const ctx of [M, H, O]) ctx.restore();
  }
  M.globalCompositeOperation = 'source-over';
  return { mask, height, orm };
}

/* ------------------------------------------------------------------ */
/* Camouflage propre à chaque coloris : deux champs continus            */
/* ------------------------------------------------------------------ */

function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/**
 * R = taches de la couleur 1, G = taches de la couleur 2 (par-dessus). Les champs sont des sommes de
 * gaussiennes (métaballes) : le shader les seuille, d'où des bords nets et organiques à tout zoom.
 */
function paintCamo(cw, atlasSize, px = 512) {
  const c = mkCanvas(px);
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, px, px);
  g.globalCompositeOperation = 'lighter';
  const k = px / atlasSize; // px par cm
  const R = rng(cw.camo.seed * 7919 + Math.round(atlasSize));
  const blob = (x, y, r, chan) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    const col = chan ? '0,255,0' : '255,0,0';
    gr.addColorStop(0, `rgba(${col},0.75)`);
    gr.addColorStop(0.45, `rgba(${col},0.52)`);
    gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const area = atlasSize * atlasSize;
  for (const chan of [0, 1]) {
    // taches organiques : grappes de disques de 2 à 4 cm, allongées (le camouflage fleuri est dans le shader)
    const n = Math.round((area / 70) * (chan ? 0.85 : 1));
    for (let i = 0; i < n; i++) {
      let x = R() * px, y = R() * px;
      const ang = R() * Math.PI, m = 2 + Math.floor(R() * 4);
      for (let j = 0; j < m; j++) {
        blob(x, y, (2.4 + R() * 2.6) * k, chan);
        x += Math.cos(ang + (R() - 0.5) * 1.6) * 2.6 * k; y += Math.sin(ang + (R() - 0.5) * 1.6) * 2.6 * k;
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

function emptyField() {
  const t = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat);
  t.needsUpdate = true;
  return t;
}

/* ------------------------------------------------------------------ */
/* Ripstop : normales de détail répétées (0,8 cm)                      */
/* ------------------------------------------------------------------ */

let detailTex = null;
function ripstopDetail() {
  if (detailTex) return detailTex;
  const N = 128; // 0,8 cm → 160 px/cm
  const h = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    // armure toile : fils de 0,25 mm (4 px), bosses alternées ; quadrillage de renfort tous les 0,8 cm
    const wx = Math.sin((x / 4) * Math.PI) * (Math.floor(y / 4) % 2 ? 1 : -1);
    const wy = Math.sin((y / 4) * Math.PI) * (Math.floor(x / 4) % 2 ? -1 : 1);
    const gx = Math.exp(-((Math.min(x, N - x) / 2.6) ** 2)), gy = Math.exp(-((Math.min(y, N - y) / 2.6) ** 2));
    h[y * N + x] = 0.18 * (wx + wy) + 1.0 * Math.max(gx, gy);
  }
  const d = new Uint8Array(N * N * 4);
  const H = (x, y) => h[((y + N) % N) * N + ((x + N) % N)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = H(x + 1, y) - H(x - 1, y), dy = H(x, y + 1) - H(x, y - 1);
    let nx = -dx * 0.9, ny = -dy * 0.9, nz = 1;
    const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const o = 4 * (y * N + x);
    d[o] = (nx * 0.5 + 0.5) * 255; d[o + 1] = (ny * 0.5 + 0.5) * 255; d[o + 2] = (nz * 0.5 + 0.5) * 255; d[o + 3] = 255;
  }
  detailTex = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  detailTex.wrapS = detailTex.wrapT = THREE.RepeatWrapping;
  detailTex.magFilter = THREE.LinearFilter;
  detailTex.minFilter = THREE.LinearMipmapLinearFilter;
  detailTex.generateMipmaps = true;
  detailTex.anisotropy = 8;
  detailTex.needsUpdate = true;
  return detailTex;
}

/* ------------------------------------------------------------------ */
/* Uniformes de coloris (deux jeux : départ / arrivée du balayage)      */
/* ------------------------------------------------------------------ */

const PAL_KEYS = ['base', 'lining', 'thread', 'tape', 'bg', 'c1', 'c2'];
function paletteColors(cw) {
  const p = cw.palette;
  return { base: p.base, lining: p.lining, thread: p.thread, tape: p.tape, bg: p.camo.bg, c1: p.camo.c1, c2: p.camo.c2 };
}

function makeUniforms() {
  const u = { uSweep: { value: 2 }, uDetail: { value: ripstopDetail() }, uDetailScale: { value: 1 }, uDetailStrength: { value: 0.6 },
    // camouflage fleuri procédural (coloris Noir / Ivoire) : 1 = actif, graine par coloris
    uFlower: { value: [0, 0] }, uSeed: { value: [0, 0] } };
  for (const key of PAL_KEYS) u[`u_${key}`] = { value: [new THREE.Color(), new THREE.Color()] };
  return u;
}

/** Shader commun : couleur composée par coloris (A = départ, B = arrivée), balayage vertical. */
function patchGarmentShader(material, U, maps) {
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, { uMask: { value: maps.mask }, uCamoA: maps.camoA, uCamoB: maps.camoB, uAtlas: { value: maps.atlasSize } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', 'attribute float aHood;\nattribute float aAo;\nvarying float vHood;\nvarying float vAo;\nvarying float vPPh;\n#include <common>')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHood = aHood;\nvAo = aAo;\nvPPh = position.y / ' + HEIGHT.toFixed(2) + ';');
    const pal = PAL_KEYS.map((k) => `uniform vec3 u_${k}[2];`).join('\n');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying float vHood; varying float vAo; varying float vPPh;
uniform sampler2D uMask; uniform sampler2D uCamoA; uniform sampler2D uCamoB; uniform sampler2D uDetail;
uniform float uSweep; uniform float uAtlas; uniform float uDetailScale; uniform float uDetailStrength;
uniform float uFlower[2]; uniform float uSeed[2];
${pal}
vec2 ppH2(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
// fleurs à cinq pétales arrondis, ~2,5 cm (planche Noir / Ivoire) : distance signée en cm,
// une grille de cellules jittérée, certaines fleurs avec un cœur ivoire
float ppFlowerD(vec2 p, float cell, float fill, float seed) {
  vec2 g = floor(p / cell);
  float d = 1e3;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 c = g + vec2(float(i), float(j));
    vec2 h = ppH2(c + seed), k = ppH2(c + seed + 31.7);
    if (k.x > fill) continue;
    vec2 q = p - (c + 0.15 + 0.7 * h) * cell;
    float r = cell * (0.38 + 0.12 * k.y);
    float a = atan(q.y, q.x) + h.x * 6.2832;
    float df = length(q) - r * (0.6 + 0.4 * pow(abs(cos(2.5 * a)), 0.7));
    if (k.y > 0.6) df = max(df, r * 0.2 - length(q));
    d = min(d, df);
  }
  return d;
}
vec2 ppFlowers(vec2 p, float seed) {
  // couche 1 : fleurs gris foncé, plus grandes et éparses ; couche 2 : fleurs noires par-dessus
  float d1 = ppFlowerD(p + vec2(1.3, 0.7), 3.6, 0.72, seed + 5.0);
  float d2 = ppFlowerD(p, 3.1, 0.88, seed);
  return 0.5 - vec2(d1, d2) / 1.2;
}
vec3 ppCamo(int i, vec2 f) {
  vec2 w = fwidth(f) * 0.9 + 0.002;
  float a1 = smoothstep(0.5 - w.x, 0.5 + w.x, f.x);
  float a2 = smoothstep(0.5 - w.y, 0.5 + w.y, f.y);
  return mix(mix(u_bg[i], u_c1[i], a1), u_c2[i], a2);
}
vec3 ppShade(int i, vec2 f, vec3 m, float metal) {
  vec3 camo = ppCamo(i, f);
  if (gl_FrontFacing) {
    vec3 col = mix(u_base[i], camo, m.r);
    col = mix(col, u_thread[i], m.g);
    col = mix(col, u_tape[i], m.b);
    return mix(col, vec3(0.80, 0.79, 0.77), metal);
  }
  // envers : doublure de capuche (avec la bordure camouflage), intérieur du corps dans l'ombre
  return vHood > 0.5 ? mix(u_lining[i], camo, m.r) : u_base[i] * 0.62;
}`)
      .replace('#include <map_fragment>', `
  vec3 ppM = texture2D(uMask, vNormalMapUv).rgb;
  float ppMetal = texture2D(metalnessMap, vNormalMapUv).b;
  vec2 ppFA = texture2D(uCamoA, vNormalMapUv).rg;
  vec2 ppFB = texture2D(uCamoB, vNormalMapUv).rg;
  if (ppM.r > 0.002) {
    vec2 ppP = vNormalMapUv * uAtlas;
    if (uFlower[0] > 0.5) ppFA = ppFlowers(ppP, uSeed[0]);
    if (uFlower[1] > 0.5) ppFB = ppFlowers(ppP, uSeed[1]);
  }
  float ppS = clamp((uSweep - vPPh) / 0.07 + 0.5, 0.0, 1.0);
  vec3 ppD = texture2D(uDetail, vNormalMapUv * uAtlas / 0.8 * uDetailScale).xyz * 2.0 - 1.0;
  // armure du tissu : fils en relief un peu plus clairs, creux plus sombres (pas d'aplat « plastique »)
  float ppWeave = mix(0.9, 1.04, smoothstep(0.75, 1.0, ppD.z)) * (1.0 - 0.06 * smoothstep(0.2, 0.9, length(ppD.xy)));
  diffuseColor.rgb *= mix(ppShade(0, ppFA, ppM, ppMetal), ppShade(1, ppFB, ppM, ppMetal), ppS) * mix(ppWeave, 1.0, max(ppM.g, ppMetal));`)
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', `mapN.xy *= normalScale;
  mapN.xy += ppD.xy * uDetailStrength * (1.0 - ppM.g) * (1.0 - ppMetal);`))
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
  float ppAo = vAo * (0.35 + 0.65 * texture2D(roughnessMap, vNormalMapUv).r);
  reflectedLight.indirectDiffuse *= ppAo;
  reflectedLight.indirectSpecular *= ppAo;
  reflectedLight.directDiffuse *= mix(1.0, ppAo, 0.6);
  reflectedLight.directSpecular *= mix(1.0, ppAo, 0.6);`);
  };
  material.customProgramCacheKey = () => 'pp-outfit-v3';
}

/* ------------------------------------------------------------------ */
/* Construction                                                        */
/* ------------------------------------------------------------------ */

function canvasTex(canvas, { srgb = false, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = aniso;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

function garmentMesh(name, data, U, opts) {
  const { meta, position, pattern, panel, index, ao } = data;
  const atlas = packAtlas(meta);
  const n = meta.vertices;
  const uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const r = atlas.rects[panel[i]];
    uv[2 * i] = (r.ox + pattern[2 * i]) / atlas.size;
    uv[2 * i + 1] = 1 - (r.oy - pattern[2 * i + 1]) / atlas.size;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const hood = new Float32Array(n), aoA = new Float32Array(n);
  for (let i = 0; i < n; i++) { hood[i] = meta.panels[panel[i]].zone === 'hood' ? 1 : 0; aoA[i] = ao ? 0.18 + 0.82 * (ao[i] / 255) : 1; }
  geo.setAttribute('aHood', new THREE.BufferAttribute(hood, 1));
  geo.setAttribute('aAo', new THREE.BufferAttribute(aoA, 1));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();

  const px = opts.texture;
  const maps = paintMaps(name, meta, atlas, px);
  const ormTex = canvasTex(maps.orm, { aniso: opts.aniso });
  const tex = { mask: canvasTex(maps.mask, { aniso: opts.aniso }), atlasSize: atlas.size, camoA: { value: null }, camoB: { value: null } };
  const material = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    normalMap: canvasTex(normalFromHeight(maps.height, 2.6), { aniso: opts.aniso }),
    roughnessMap: ormTex, metalnessMap: ormTex,
    roughness: 1, metalness: 1,
    // coton technique : reflet spéculaire faible et diffus, duvet en lisière (sheen) — aucun aspect plastique
    specularIntensity: 0.32, sheen: 0.75, sheenRoughness: 0.82, sheenColor: new THREE.Color('#ffffff'),
    side: THREE.DoubleSide,
  });
  patchGarmentShader(material, U, tex);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = name;
  mesh.userData = { meta, atlas, pattern, panel, camo: tex };
  return mesh;
}

/**
 * Bords roulés : chaque ouverture (ourlet, poignets, chevilles, ceinture, visage) reçoit un bourrelet
 * tubulaire de quelques millimètres au lieu d'une arête de l'épaisseur d'un triangle. Le tube reprend
 * le matériau du vêtement (couleur, côtes, camouflage, balayage de coloris) : ses UV partent du bord
 * et rentrent de 0,6 cm dans le tissu, comme une étoffe repliée.
 * Les coutures sont soudées à l'export (positions identiques) : une arête libre dont les deux
 * extrémités ont un jumeau dans un autre panneau est une couture, pas une ouverture.
 */
function edgeRolls(mesh, r = 0.0032, ring = 10) {
  const geo = mesh.geometry;
  const P = geo.attributes.position.array, NA = geo.attributes.normal.array, UVA = geo.attributes.uv.array;
  const HA = geo.attributes.aHood.array, AA = geo.attributes.aAo.array;
  const index = geo.index.array, panel = mesh.userData.panel;
  const n = P.length / 3;
  const edges = new Map();
  for (let t = 0; t < index.length; t += 3) for (let e = 0; e < 3; e++) {
    const a = index[t + e], c = index[t + ((e + 1) % 3)], o = index[t + ((e + 2) % 3)];
    const k = a < c ? a * n + c : c * n + a;
    const v = edges.get(k);
    if (v) v.count++; else edges.set(k, { a, c, o, count: 1 });
  }
  const free = [...edges.values()].filter((e) => e.count === 1);
  const bv = [...new Set(free.flatMap((e) => [e.a, e.c]))];
  const sewn = new Set();
  for (const i of bv) for (const j of bv) {
    if (panel[i] === panel[j] || sewn.has(i)) continue;
    if (Math.abs(P[3 * i] - P[3 * j]) + Math.abs(P[3 * i + 1] - P[3 * j + 1]) + Math.abs(P[3 * i + 2] - P[3 * j + 2]) < 0.001) sewn.add(i);
  }
  const open = free.filter((e) => !(sewn.has(e.a) && sewn.has(e.c)));
  // chaînage des arêtes en polylignes (ouvertes ou fermées)
  const adj = new Map();
  for (const e of open) {
    for (const [u, w] of [[e.a, e.c], [e.c, e.a]]) { if (!adj.has(u)) adj.set(u, []); adj.get(u).push({ w, o: e.o }); }
  }
  const used = new Set();
  const ek = (u, w) => (u < w ? u * n + w : w * n + u);
  const chains = [];
  const walk = (start) => {
    const pts = [start], opp = [];
    let cur = start;
    for (;;) {
      const nx = (adj.get(cur) || []).find((x) => !used.has(ek(cur, x.w)));
      if (!nx) break;
      used.add(ek(cur, nx.w)); opp.push(nx.o);
      if (nx.w === start) return { pts, opp, closed: true };
      pts.push(nx.w); cur = nx.w;
    }
    return { pts, opp, closed: false };
  };
  for (const [u, l] of adj) if (l.length === 1 && l.some((x) => !used.has(ek(u, x.w)))) chains.push(walk(u));
  for (const [u, l] of adj) if (l.some((x) => !used.has(ek(u, x.w)))) chains.push(walk(u));

  const pos = [], nor = [], uv = [], hood = [], aoA = [], idx = [];
  const V = (i) => new THREE.Vector3(P[3 * i], P[3 * i + 1], P[3 * i + 2]);
  const atlas = mesh.userData.atlas.size;
  for (const ch of chains) {
    const m = ch.pts.length;
    if (m < 3) continue;
    const base = pos.length / 3;
    for (let k = 0; k < m; k++) {
      const i = ch.pts[k];
      const prev = ch.pts[ch.closed ? (k - 1 + m) % m : Math.max(0, k - 1)];
      const next = ch.pts[ch.closed ? (k + 1) % m : Math.min(m - 1, k + 1)];
      const p = V(i);
      const N = new THREE.Vector3(NA[3 * i], NA[3 * i + 1], NA[3 * i + 2]).normalize();
      const T = V(next).sub(V(prev)).normalize();
      const B = new THREE.Vector3().crossVectors(T, N).normalize();
      const o = ch.opp[Math.min(k, ch.opp.length - 1)];
      const inward = V(o).sub(p);
      if (B.dot(inward) > 0) B.negate();
      // direction « vers l'intérieur du tissu » dans l'atlas (UV), ramenée à 0,6 cm
      let du = UVA[2 * o] - UVA[2 * i], dv = UVA[2 * o + 1] - UVA[2 * i + 1];
      const dl = Math.hypot(du, dv) || 1;
      du = (du / dl) * (0.6 / atlas); dv = (dv / dl) * (0.6 / atlas);
      const c = p.clone().addScaledVector(B, -r * 0.55);
      for (let j = 0; j < ring; j++) {
        const th = (j / ring) * Math.PI * 2;
        const rad = N.clone().multiplyScalar(Math.cos(th)).addScaledVector(B, Math.sin(th));
        const q = c.clone().addScaledVector(rad, r);
        pos.push(q.x, q.y, q.z); nor.push(rad.x, rad.y, rad.z);
        const s = 0.5 - 0.5 * Math.sin(th);
        uv.push(UVA[2 * i] + du * s, UVA[2 * i + 1] + dv * s);
        hood.push(HA[i]); aoA.push(Math.min(1, AA[i] * 1.05));
      }
    }
    const segs = ch.closed ? m : m - 1;
    for (let k = 0; k < segs; k++) {
      const k2 = (k + 1) % m;
      for (let j = 0; j < ring; j++) {
        const j2 = (j + 1) % ring;
        const a = base + k * ring + j, b = base + k * ring + j2, c2 = base + k2 * ring + j, d = base + k2 * ring + j2;
        // sens de rotation choisi pour que la face avant regarde vers l'extérieur du tube
        const A = new THREE.Vector3(pos[3 * a], pos[3 * a + 1], pos[3 * a + 2]);
        const e1 = new THREE.Vector3(pos[3 * b], pos[3 * b + 1], pos[3 * b + 2]).sub(A);
        const e2 = new THREE.Vector3(pos[3 * c2], pos[3 * c2 + 1], pos[3 * c2 + 2]).sub(A);
        const out = new THREE.Vector3(nor[3 * a], nor[3 * a + 1], nor[3 * a + 2]);
        if (e1.cross(e2).dot(out) > 0) idx.push(a, b, c2, b, d, c2);
        else idx.push(a, c2, b, b, c2, d);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aHood', new THREE.Float32BufferAttribute(hood, 1));
  g.setAttribute('aAo', new THREE.Float32BufferAttribute(aoA, 1));
  g.setIndex(idx);
  g.computeBoundingSphere();
  const roll = new THREE.Mesh(g, mesh.material);
  roll.name = `${mesh.name}-edges`;
  roll.castShadow = roll.receiveShadow = true;
  roll.userData.chains = chains.map((c) => ({ length: c.pts.length, closed: c.closed }));
  return roll;
}

/** Shader des broderies : couleur du fil des deux coloris, même balayage. */
function patchThreadShader(material, U) {
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uSweep: U.uSweep, u_thread: U.u_thread });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', 'varying float vPPh;\n#include <common>')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPPh = position.y / ' + HEIGHT.toFixed(2) + ';');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vPPh;\nuniform float uSweep;\nuniform vec3 u_thread[2];')
      .replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.rgb *= mix(u_thread[0], u_thread[1], clamp((uSweep - vPPh) / 0.07 + 0.5, 0.0, 1.0));');
  };
  material.customProgramCacheKey = () => 'pp-thread-v1';
}

/** Point de la surface d'un vêtement en coordonnées de patron : position, normale. */
function surfaceAt(mesh, panelName, x, y) {
  const { meta, pattern, panel } = mesh.userData;
  const pi = meta.panels.findIndex((p) => p.name === panelName);
  const pos = mesh.geometry.attributes.position, nor = mesh.geometry.attributes.normal;
  let best = -1, bd = Infinity;
  for (let i = 0; i < pos.count; i++) {
    if (panel[i] !== pi) continue;
    const d = (pattern[2 * i] - x) ** 2 + (pattern[2 * i + 1] - y) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  return { p: new THREE.Vector3().fromBufferAttribute(pos, best), n: new THREE.Vector3().fromBufferAttribute(nor, best).normalize() };
}

/**
 * Cordon blanc qui sort d'un œillet, suit le vêtement, traverse un bloqueur métal et finit en boucle.
 * path : points de patron descendants (cm) sur `panel` ; hang : longueur libre sous le dernier point (m).
 */
function cordWithStopper(mesh, panel, path, { hang = 0.07, loop = 0.055, sway = 0 } = {}) {
  const g = new THREE.Group();
  const cordMat = new THREE.MeshPhysicalMaterial({ color: '#f1ede4', roughness: 0.78, sheen: 0.6, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.6 });
  const metal = nickelMaterial();
  const pts = path.map(([x, y], i) => { const s = surfaceAt(mesh, panel, x, y); return s.p.addScaledVector(s.n, i === 0 ? 0.002 : 0.009); });
  const last = pts[pts.length - 1];
  const stop = last.clone().add(new THREE.Vector3(sway * 0.01, -hang, 0.012));
  pts.push(last.clone().lerp(stop, 0.5).add(new THREE.Vector3(0, 0, 0.004)), stop);
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const cord = new THREE.Mesh(new THREE.TubeGeometry(curve, 96, 0.0026, 10, false), cordMat);
  g.add(cord);
  // bloqueur cylindrique (corps strié + bouton poussoir)
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.0062, 0.0058, 0.02, 28), metal);
  body.position.copy(stop).add(new THREE.Vector3(0, -0.009, 0));
  g.add(body);
  for (const dy of [-0.006, 0, 0.006]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0062, 0.0006, 6, 28), metal);
    ring.rotation.x = Math.PI / 2;
    ring.position.copy(body.position).add(new THREE.Vector3(0, dy, 0));
    g.add(ring);
  }
  const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.0034, 0.0034, 0.004, 18), metal);
  btn.position.copy(body.position).add(new THREE.Vector3(0, 0.012, 0));
  g.add(btn);
  // boucle sous le bloqueur
  const b0 = body.position.clone().add(new THREE.Vector3(-0.0022, -0.01, 0)), b1 = body.position.clone().add(new THREE.Vector3(0.0022, -0.01, 0));
  const lp = [];
  for (let i = 0; i <= 20; i++) {
    const a = (i / 20) * Math.PI;
    lp.push(new THREE.Vector3(body.position.x - Math.cos(a) * 0.009 + sway * 0.002 * Math.sin(a), b0.y - Math.sin(a) * loop, body.position.z + Math.sin(a) * 0.004));
  }
  lp[0].copy(b0); lp[lp.length - 1].copy(b1);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lp, false, 'centripetal'), 64, 0.0026, 10, false), cordMat));
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

/**
 * Construit l'ensemble porté. opts = { base (URL des vêtements), texture (1024|2048), aniso,
 * colorway (id), patchPx (px/cm des broderies), onProgress(étape) }.
 * Renvoie { group, setColorway(id, { duration }), hotspots, update(dt), dispose() }.
 */
export async function buildOutfit(opts = {}) {
  const o = { texture: 2048, aniso: 8, patchPx: 40, colorway: COLORWAYS[0].id, ...opts };
  const step = (s) => o.onProgress?.(s);
  await brandFontsReady();
  step('vêtements');
  const [jacketData, pantsData] = await Promise.all([loadGarment('wb-jacket', o.base), loadGarment('wb-pants', o.base)]);
  const U = makeUniforms();
  const group = new THREE.Group();
  group.name = 'pp-windbreaker-set';

  step('matières');
  const meshes = {};
  for (const [name, data] of [['wb-jacket', jacketData], ['wb-pants', pantsData]]) {
    meshes[name] = garmentMesh(name, data, U, o);
    meshes[name].userData.data = data;
    group.add(meshes[name]);
    group.add(edgeRolls(meshes[name]));
  }

  // camouflages : une paire de champs par coloris et par vêtement (créés à la demande)
  const camo = new Map();
  const camoFor = (cwId, name) => {
    const key = `${cwId}:${name}`;
    if (!camo.has(key)) {
      const pal = colorway(cwId).palette;
      // le camouflage fleuri est calculé dans le shader : texture vide d'1 px
      camo.set(key, pal.camo.style === 'flower' ? emptyField() : paintCamo(pal, meshes[name].userData.atlas.size, o.texture >= 2048 ? 512 : 384));
    }
    return camo.get(key);
  };

  step('broderies');
  const threadMat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.52, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color('#ffffff'), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.FrontSide });
  const patches = [];
  for (const [name, list] of Object.entries(PATCHES)) {
    const mesh = meshes[name];
    for (const at of list) {
      const art = paintPatch({ motif: at.motif, w: at.w, h: at.h, px: o.patchPx });
      const mat = threadMat.clone();
      mat.map = canvasTex(art.color, { srgb: true, aniso: o.aniso });
      mat.normalMap = canvasTex(art.normal, { aniso: o.aniso });
      mat.normalScale = new THREE.Vector2(1.4, 1.4);
      patchThreadShader(mat, U);
      const pm = new THREE.Mesh(patchGeometry(mesh.userData.data, mesh, at), mat);
      pm.renderOrder = 2;
      pm.castShadow = false;
      pm.receiveShadow = true;
      pm.name = at.id;
      group.add(pm);
      patches.push(pm);
    }
  }

  step('finitions');
  const J0 = meshes['wb-jacket'], P0 = meshes['wb-pants'];
  // tirette couronne en haut du zip
  // repère local du zip : -y le long du zip (vers le bas), +z hors du tissu → la couronne reste à plat sur la poitrine
  const top = surfaceAt(J0, 'front', 0, ZIP_TOP - 3), low = surfaceAt(J0, 'front', 0, ZIP_TOP - 8);
  const down = low.p.clone().sub(top.p).normalize();
  const zAx = top.n.clone().addScaledVector(down, -top.n.dot(down)).normalize();
  const yAx = down.clone().negate(), xAx = new THREE.Vector3().crossVectors(yAx, zAx).normalize();
  const puller = crownPuller(nickelMaterial(), 0.03);
  puller.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAx, yAx, zAx));
  puller.position.copy(top.p).addScaledVector(top.n, 0.0045);
  group.add(puller);
  // cordons de capuche : œillets de part et d'autre du zip, bloqueurs, boucles
  for (const s of [-1, 1]) {
    const x = s * 4.6;
    group.add(cordWithStopper(J0, 'front', [[x, ZIP_TOP - 2.6], [x + s * 0.4, ZIP_TOP - 7], [x + s * 0.7, ZIP_TOP - 12], [x + s * 0.9, ZIP_TOP - 16]], { hang: 0.03, loop: 0.045, sway: s }));
  }
  // cordon de ceinture du pantalon : bloqueur au milieu devant et boucle
  const waistTop = P0.userData.meta.panels.find((p) => p.name === 'front').segs.waist[0][1];
  for (const s of [-1, 1]) {
    group.add(cordWithStopper(P0, 'front', [[s * 2.6, waistTop - 2.6], [s * 2.2, waistTop - 7], [s * 1.6, waistTop - 11]], { hang: 0.04, loop: 0.07 + (s > 0 ? 0.012 : 0), sway: s * 0.5 }));
  }
  // baskets
  for (const s of [-1, 1]) {
    const sk = buildSneaker({ side: s });
    sk.position.set(s * 0.131, 0, 0.035);
    sk.rotation.y = s * 0.05;
    group.add(sk);
  }

  // points de détail (fiche produit) : position et normale, pour les étiquettes et la caméra
  // view : direction de caméra conseillée (normale ramenée à l'horizontale, légère plongée), robuste
  // là où la normale pointe vers le sol (ourlets, chevilles) ou vers le ciel (épaules, capuche)
  const hp = (id, mesh, panel, x, y) => {
    const s = surfaceAt(mesh, panel, x, y);
    const h = new THREE.Vector3(s.n.x, 0, s.n.z);
    if (h.lengthSq() < 0.04) h.set(s.p.x, 0, s.p.z);
    const view = h.normalize().multiplyScalar(0.94).add(new THREE.Vector3(0, 0.34, 0)).normalize();
    return { id, position: s.p, normal: s.n, view };
  };
  const hotspots = [
    hp('chest', J0, 'front', -12, 43),
    hp('script', J0, 'front', 12.5, 44.5),
    hp('zip', J0, 'front', 0, ZIP_TOP - 6),
    hp('pocket', J0, 'front', 21.5, 18),
    hp('sleeve', J0, 'front', 49, 53),
    hp('cuff', J0, 'front', -95, 40),
    hp('back', J0, 'back', 0, 32),
    hp('crown', J0, 'hoodC', 0, 22),
    hp('hood', J0, 'hoodR', -3, 20),
    hp('waist', P0, 'front', 0, waistTop - 3),
    hp('leg', P0, 'front', -20.5, 47),
    hp('band', P0, 'front', 33, 70),
    hp('ankle', P0, 'front', 20, 5),
    hp('backpocket', P0, 'back', -13.5, waistTop - 10.5),
  ];

  // coloris
  let current = colorway(o.colorway).id;
  const apply = (slot, cwId) => {
    const pal = paletteColors(colorway(cwId));
    for (const key of PAL_KEYS) U[`u_${key}`].value[slot].set(pal[key]);
    for (const name of Object.keys(meshes)) meshes[name].userData.camo[slot ? 'camoB' : 'camoA'].value = camoFor(cwId, name);
    const cm = colorway(cwId).palette.camo;
    U.uFlower.value[slot] = cm.style === 'flower' ? 1 : 0;
    U.uSeed.value[slot] = (cm.seed % 97) * 1.37;
  };
  apply(0, current); apply(1, current);
  U.uSweep.value = 2;
  const sheenOf = (id) => new THREE.Color(colorway(id).palette.sheen);
  for (const m of Object.values(meshes)) m.material.sheenColor.copy(sheenOf(current));

  let anim = null;
  /** Balayage vertical vers un autre coloris (duration en s ; 0 = instantané). */
  function setColorway(id, { duration = 0.9 } = {}) {
    const next = colorway(id).id;
    if (next === current && !anim) return;
    if (anim) { apply(0, anim.to); anim = null; }
    else apply(0, current);
    apply(1, next);
    const from = sheenOf(current), to = sheenOf(next);
    current = next;
    if (!duration) { U.uSweep.value = 2; apply(0, next); for (const m of Object.values(meshes)) m.material.sheenColor.copy(to); return; }
    U.uSweep.value = -0.1;
    anim = { t: 0, duration, to: next, from, toSheen: to };
  }
  function update(dt) {
    if (!anim) return false;
    anim.t = Math.min(1, anim.t + dt / anim.duration);
    const e = anim.t < 0.5 ? 4 * anim.t ** 3 : 1 - (-2 * anim.t + 2) ** 3 / 2;
    U.uSweep.value = -0.1 + e * 1.25;
    for (const m of Object.values(meshes)) m.material.sheenColor.copy(anim.from).lerp(anim.toSheen, e);
    if (anim.t >= 1) { apply(0, anim.to); U.uSweep.value = 2; anim = null; }
    return true;
  }
  // précalcule les camouflages des autres coloris pendant les temps morts
  const warm = () => { for (const cw of COLORWAYS) for (const name of Object.keys(meshes)) camoFor(cw.id, name); };
  (window.requestIdleCallback || ((f) => setTimeout(f, 400)))(warm);

  group.traverse((obj) => { if (obj.isMesh) obj.frustumCulled = false; });
  return {
    group, meshes, patches, hotspots, setColorway, update,
    get colorway() { return current; },
    dispose() {
      group.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.geometry.dispose();
        for (const k of ['map', 'normalMap', 'roughnessMap', 'bumpMap']) obj.material[k]?.dispose?.();
        obj.material.dispose();
      });
      for (const t of camo.values()) t.dispose();
    },
  };
}

export { COLORWAYS };
