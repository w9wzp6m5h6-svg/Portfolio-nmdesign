/**
 * PETIT PRINCE® — broderies du Windbreaker Set (planches officielles du Drop 001).
 *
 * Chaque broderie est un « patch » haute définition posé SUR le tissu simulé : les triangles du
 * vêtement couverts par le motif (en coordonnées de patron) sont copiés, décollés de 0,4 mm et
 * reçoivent leur propre texture (40 px/cm). Le motif suit donc exactement les plis du drapé,
 * sans projection, et reste net au zoom. Le relief (point lancé satiné, bourrelet des contours)
 * vient d'une carte de hauteur convertie en normales ; la couleur du fil est un uniforme, ce qui
 * permet de changer de coloris sans repeindre.
 */
import * as THREE from 'three';
// polices des broderies (auto-hébergées) : disponibles même hors des pages de la boutique
import '@fontsource/yellowtail/400.css';
import '@fontsource-variable/archivo/wdth.css';
import { FONTS } from '../brand.js';
import { normalFromHeight } from './garment.js';

/* ------------------------------------------------------------------ */
/* Dessins (repère en cm, origine au centre, y vers le bas)            */
/* ------------------------------------------------------------------ */

/** Cœur des planches : lobes ronds, pointe un peu décalée (dessin à main levée), largeur w. */
export function heartPath(ctx, w, h = w * 0.92) {
  const x = (u) => u * w, y = (v) => v * h;
  ctx.beginPath();
  ctx.moveTo(x(0.02), y(-0.26));
  ctx.bezierCurveTo(x(0.1), y(-0.5), x(0.42), y(-0.56), x(0.48), y(-0.28));
  ctx.bezierCurveTo(x(0.54), y(0), x(0.3), y(0.22), x(0.03), y(0.5));
  ctx.bezierCurveTo(x(-0.26), y(0.24), x(-0.54), y(0.02), x(-0.48), y(-0.26));
  ctx.bezierCurveTo(x(-0.42), y(-0.55), x(-0.08), y(-0.52), x(0.02), y(-0.26));
  ctx.closePath();
}

/**
 * Nouvelle couronne des planches : cinq pointes terminées par des boules, bandeau à trois pierres.
 * Largeur w (cm) ; parts : 'body' (silhouette pleine) ou 'detail' (traits de séparation).
 */
export function crownRoyal(ctx, w, part = 'body') {
  const k = w / 100;
  const P = (x, y) => [(x - 50) * k, (y - 36) * k];
  if (part === 'body') {
    const pts = [[15, 54], [6, 20], [21, 37], [29, 12], [40, 34], [50, 4], [60, 34], [71, 12], [79, 37], [94, 20], [85, 54]].map(([a, b]) => P(a, b));
    ctx.beginPath();
    pts.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)));
    ctx.closePath();
    ctx.fill();
    // bandeau légèrement cintré
    ctx.beginPath();
    ctx.moveTo(...P(13, 53));
    ctx.quadraticCurveTo(...P(50, 49), ...P(87, 53));
    ctx.lineTo(...P(86, 67));
    ctx.quadraticCurveTo(...P(50, 63), ...P(14, 67));
    ctx.closePath();
    ctx.fill();
    for (const [a, b, r] of [[6, 15, 4.6], [29, 7, 4.6], [50, -1.5, 5.2], [71, 7, 4.6], [94, 15, 4.6]]) {
      ctx.beginPath(); ctx.arc(...P(a, b), r * k, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    // pierres du bandeau et filet de séparation (en creux dans la broderie)
    ctx.lineWidth = 1.6 * k;
    ctx.beginPath(); ctx.moveTo(...P(15, 55)); ctx.quadraticCurveTo(...P(50, 51), ...P(85, 55)); ctx.stroke();
    for (const [a, r] of [[31, 3], [50, 3.6], [69, 3]]) { ctx.beginPath(); ctx.arc(...P(a, 59.5), r * k, 0, Math.PI * 2); ctx.stroke(); }
  }
}

/** Script centré (Yellowtail), lignes en escalier, ® en exposant dans la linéale. */
function script(ctx, lines, size, { lead = 0.8, step = 0.3, rotate = -0.16, mode = 'fill', bold = 0.085 } = {}) {
  ctx.save();
  ctx.rotate(rotate);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((t, i) => {
    const font = `400 ${size * 1.5}px ${FONTS.script}`;
    ctx.font = font;
    const reg = t.endsWith('®');
    const main = reg ? t.slice(0, -1) : t;
    const y = (i - (lines.length - 1) / 2) * size * 1.5 * lead;
    const x = (i - (lines.length - 1) / 2) * size * step;
    const w = ctx.measureText(main).width;
    if (mode === 'stroke') ctx.strokeText(main, x, y);
    else {
      // broderie au point de bourdon : le trait du script est épaissi (lettrage des planches, plus gras)
      ctx.fillText(main, x, y);
      ctx.lineWidth = size * bold; ctx.lineJoin = 'round';
      ctx.strokeText(main, x, y);
    }
    if (reg) {
      ctx.font = `700 ${size * 0.5}px ${FONTS.word}`;
      ctx.textAlign = 'left';
      if (mode === 'stroke') ctx.strokeText('®', x + w / 2 + size * 0.06, y - size * 0.45);
      else ctx.fillText('®', x + w / 2 + size * 0.06, y - size * 0.45);
      ctx.textAlign = 'center';
    }
  });
  ctx.restore();
}

/**
 * Motifs : chaque fonction dessine la SILHOUETTE brodée (fill/stroke blanc) dans un repère en cm.
 * `line` : épaisseur du point de bourdon des contours.
 */
export const MOTIFS = {
  /** Cœur « Made With Love » (poitrine, bas de jambe) : contour satiné + script sur trois lignes. */
  heartLove: (ctx, w, { mode } = {}) => {
    ctx.lineWidth = w * 0.062;
    ctx.lineJoin = 'round';
    heartPath(ctx, w);
    ctx.stroke();
    script(ctx, ['Made', 'With', 'Love®'], w * 0.15, { lead: 0.74, step: 0.2, rotate: -0.2, mode });
  },
  /** Grand cœur du dos « Made With Love® ». */
  heartBack: (ctx, w, { mode } = {}) => {
    ctx.lineWidth = w * 0.036;
    ctx.lineJoin = 'round';
    heartPath(ctx, w);
    ctx.stroke();
    script(ctx, ['Made', 'With', 'Love®'], w * 0.135, { lead: 0.76, step: 0.24, rotate: -0.18, mode });
  },
  /** Cœur au trait des manches. */
  heartOutline: (ctx, w) => {
    ctx.lineWidth = w * 0.09;
    ctx.lineJoin = 'round';
    heartPath(ctx, w * 0.92);
    ctx.stroke();
  },
  /** « Petit Prince® » de poitrine. */
  scriptChest: (ctx, w, { mode } = {}) => script(ctx, ['Petit Prince®'], w * 0.138, { rotate: -0.13, mode, bold: 0.04 }),
  /** Couronne de capuche. */
  crown: (ctx, w) => crownRoyal(ctx, w, 'body'),
};

/* ------------------------------------------------------------------ */
/* Textures d'un patch                                                 */
/* ------------------------------------------------------------------ */

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/** Flou par réduction / agrandissement (compatible avec tous les navigateurs, sans ctx.filter). */
function softBlur(src, factor) {
  const w = src.width, h = src.height;
  const sw = Math.max(1, Math.round(w / factor)), sh = Math.max(1, Math.round(h / factor));
  const small = canvas(sw, sh);
  const sc = small.getContext('2d');
  sc.imageSmoothingQuality = 'high';
  sc.drawImage(src, 0, 0, sw, sh);
  const out = canvas(w, h);
  const oc = out.getContext('2d');
  oc.imageSmoothingQuality = 'high';
  oc.drawImage(small, 0, 0, w, h);
  return out;
}

/**
 * Peint un motif : couleur (blanc modulé par la brillance du fil, alpha = couverture) et normales.
 * spec = { motif, w, h (cm), px (px/cm) }
 */
export function paintPatch({ motif, w, h, px = 40, detail }) {
  const W = Math.min(1400, Math.round(w * px)), H = Math.min(1400, Math.round(h * px));
  const k = W / w;
  const shape = canvas(W, H);
  const s = shape.getContext('2d');
  s.translate(W / 2, H / 2);
  s.scale(k, k);
  s.fillStyle = s.strokeStyle = '#fff';
  MOTIFS[motif](s, w * 0.9);
  // détail en creux (couronne : pierres, filet)
  if (motif === 'crown') { s.globalCompositeOperation = 'destination-out'; s.strokeStyle = '#000'; crownRoyal(s, w * 0.9, 'detail'); }

  // relief : silhouette adoucie (bourrelet arrondi) + points lancés en oblique
  const soft = softBlur(shape, Math.max(2, k * 0.09));
  const height = canvas(W, H);
  const hc = height.getContext('2d');
  hc.fillStyle = '#000'; hc.fillRect(0, 0, W, H);
  hc.drawImage(soft, 0, 0);
  const pitch = Math.max(2, k * 0.045); // ~0,45 mm entre deux points
  const hatch = canvas(W, H);
  const xc = hatch.getContext('2d');
  xc.strokeStyle = 'rgba(0,0,0,0.38)';
  xc.lineWidth = pitch * 0.38;
  for (let t = -H; t < W + H; t += pitch) { xc.beginPath(); xc.moveTo(t, 0); xc.lineTo(t - H * 0.62, H); xc.stroke(); }
  xc.globalCompositeOperation = 'destination-in';
  xc.drawImage(shape, 0, 0);
  hc.drawImage(hatch, 0, 0);
  if (detail) detail(hc, k);

  // couleur : brillance du fil (reflets plus clairs sur les crêtes des points)
  const color = canvas(W, H);
  const cc = color.getContext('2d');
  cc.drawImage(shape, 0, 0);
  cc.globalCompositeOperation = 'source-atop';
  const shine = canvas(W, H);
  const sh = shine.getContext('2d');
  sh.fillStyle = '#d8d8d8'; sh.fillRect(0, 0, W, H);
  sh.strokeStyle = 'rgba(255,255,255,0.9)'; sh.lineWidth = pitch * 0.45;
  for (let t = -H; t < W + H; t += pitch) { sh.beginPath(); sh.moveTo(t + pitch * 0.3, 0); sh.lineTo(t + pitch * 0.3 - H * 0.62, H); sh.stroke(); }
  cc.drawImage(shine, 0, 0);
  // ombre portée du fil sur le tissu (bord de la broderie)
  const normal = normalFromHeight(height, 3.2);
  return { color, normal, size: [W, H] };
}

/* ------------------------------------------------------------------ */
/* Géométrie : triangles du vêtement sous le motif                     */
/* ------------------------------------------------------------------ */

/**
 * Repère du motif dans le patron : on ajuste une application affine patron → surface 3D sur les
 * sommets du panneau sous le motif (moindres carrés), puis on cherche les vecteurs de patron qui
 * donnent 1 cm « vers le haut » (verticale du monde projetée sur le tissu) et 1 cm « vers la droite »
 * (vu de l'extérieur). Le motif reste ainsi droit et non déformé même là où la simulation a tourné,
 * étiré ou cisaillé le tissu (poitrine tirée par les bras baissés).
 */
function uprightFrame(data, mesh, at, pi) {
  const { pattern, panel } = data;
  const pos = mesh.geometry.attributes.position, nor = mesh.geometry.attributes.normal;
  const R2 = (Math.max(at.w, at.h) * 0.5) ** 2;
  const ids = [];
  for (let i = 0; i < pos.count; i++) {
    if (panel[i] !== pi) continue;
    if ((pattern[2 * i] - at.x) ** 2 + (pattern[2 * i + 1] - at.y) ** 2 < R2) ids.push(i);
  }
  if (ids.length < 6) return null;
  const qm = [0, 0], pm = [0, 0, 0], n = new THREE.Vector3();
  for (const i of ids) {
    qm[0] += pattern[2 * i]; qm[1] += pattern[2 * i + 1];
    pm[0] += pos.getX(i); pm[1] += pos.getY(i); pm[2] += pos.getZ(i);
    n.x += nor.getX(i); n.y += nor.getY(i); n.z += nor.getZ(i);
  }
  qm[0] /= ids.length; qm[1] /= ids.length; for (let k = 0; k < 3; k++) pm[k] /= ids.length;
  n.normalize();
  // J (3×2) = (Σ ΔP Δqᵀ)(Σ Δq Δqᵀ)⁻¹
  let sxx = 0, sxy = 0, syy = 0;
  const A = [[0, 0], [0, 0], [0, 0]];
  for (const i of ids) {
    const dx = pattern[2 * i] - qm[0], dy = pattern[2 * i + 1] - qm[1];
    const dp = [pos.getX(i) - pm[0], pos.getY(i) - pm[1], pos.getZ(i) - pm[2]];
    sxx += dx * dx; sxy += dx * dy; syy += dy * dy;
    for (let k = 0; k < 3; k++) { A[k][0] += dp[k] * dx; A[k][1] += dp[k] * dy; }
  }
  const det = sxx * syy - sxy * sxy;
  if (Math.abs(det) < 1e-9) return null;
  const inv = [[syy / det, -sxy / det], [-sxy / det, sxx / det]];
  const J = A.map((r) => [r[0] * inv[0][0] + r[1] * inv[1][0], r[0] * inv[0][1] + r[1] * inv[1][1]]);
  const up = new THREE.Vector3(0, 1, 0).addScaledVector(n, -n.y);
  if (up.lengthSq() < 1e-6) return null;
  up.normalize();
  const right = new THREE.Vector3().crossVectors(up, n).normalize();
  // vecteur de patron (cm) qui produit 1 cm dans la direction v : (JᵀJ)⁻¹ Jᵀ (0,01·v)
  const g = [[0, 0], [0, 0]];
  for (let k = 0; k < 3; k++) for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) g[a][b] += J[k][a] * J[k][b];
  const gd = g[0][0] * g[1][1] - g[0][1] * g[1][0];
  const toPattern = (v) => {
    const t = [0, 0];
    for (let k = 0; k < 3; k++) { t[0] += J[k][0] * v.getComponent(k) * 0.01; t[1] += J[k][1] * v.getComponent(k) * 0.01; }
    return [(g[1][1] * t[0] - g[0][1] * t[1]) / gd, (-g[1][0] * t[0] + g[0][0] * t[1]) / gd];
  };
  const pr = toPattern(right), pu = toPattern(up);
  // local = M⁻¹ (dx, dy), M = [pr pu] (colonnes)
  const md = pr[0] * pu[1] - pu[0] * pr[1];
  return (dx, dy) => [(pu[1] * dx - pu[0] * dy) / md, (-pr[1] * dx + pr[0] * dy) / md];
}

/**
 * data : vêtement chargé (loadGarment) ; mesh : son maillage (normales calculées).
 * at : { panel, x, y, w, h } ; par défaut le motif est redressé d'après la surface 3D (uprightFrame).
 * Avec upright: false, on suit le patron : up: [ux, uy] (direction « haut » dans le patron), mirror.
 */
export function patchGeometry(data, mesh, at, lift = 0.0004) {
  const { meta, pattern, panel, index } = data;
  const pi = meta.panels.findIndex((p) => p.name === at.panel);
  const pos = mesh.geometry.attributes.position, nor = mesh.geometry.attributes.normal;
  const frame = at.upright === false ? null : uprightFrame(data, mesh, at, pi);
  const [ux, uy] = (() => { const u = at.up || [0, 1]; const l = Math.hypot(u[0], u[1]); return [u[0] / l, u[1] / l]; })();
  const rx = uy, ry = -ux; // « droite » du motif
  const local = (i) => {
    const dx = pattern[2 * i] - at.x, dy = pattern[2 * i + 1] - at.y;
    if (frame) return frame(dx, dy);
    return [(dx * rx + dy * ry) * (at.mirror ? -1 : 1), dx * ux + dy * uy];
  };
  const inRect = (i) => { const [a, b] = local(i); return Math.abs(a) < at.w / 2 + 1 && Math.abs(b) < at.h / 2 + 1; };
  const map = new Map();
  const P = [], N = [], UV = [], I = [];
  const vert = (i) => {
    if (map.has(i)) return map.get(i);
    const [a, b] = local(i);
    const n = [nor.getX(i), nor.getY(i), nor.getZ(i)];
    P.push(pos.getX(i) + n[0] * lift, pos.getY(i) + n[1] * lift, pos.getZ(i) + n[2] * lift);
    N.push(...n);
    UV.push(a / at.w + 0.5, b / at.h + 0.5);
    map.set(i, P.length / 3 - 1);
    return map.get(i);
  };
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t], b = index[t + 1], c = index[t + 2];
    if (panel[a] !== pi || panel[b] !== pi || panel[c] !== pi) continue;
    if (!inRect(a) && !inRect(b) && !inRect(c)) continue;
    I.push(vert(a), vert(b), vert(c));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  g.setIndex(I);
  return g;
}
