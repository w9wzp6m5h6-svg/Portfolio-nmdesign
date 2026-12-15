/**
 * PETIT PRINCE® — casquette du Drop 001 « Cap — Made With Love », modélisée d'après la planche
 * officielle tools/petit-prince/planches/planche-cap-camo-ivoire-rouge.webp :
 *   - snapback NY Plate structurée, 6 panneaux, laine rasée ivoire (300 g/m²) ;
 *   - devant : couronne (pointes boulées, bandeau à trois perles roses) et « Petit Prince® » brodés
 *     rouge en relief (point bourdon « puff ») ;
 *   - côté gauche porté : cœur « Made With Love® » brodé rouge ;
 *   - camouflage rouge / bordeaux / ivoire : visière plate et bandes le long des coutures côté-dos
 *     (vues de profil, de dos et dessins techniques de la planche) ;
 *   - bouton et œillets brodés rouges, ouverture arrière bordée, patte snapback rouge à 7 trous.
 *
 * La planche n'est pas cohérente d'une vue à l'autre (bande camouflage visible près du devant sur une
 * seule des vues de trois-quarts, côté du cœur inversé sur un dessin technique) : on suit la majorité
 * des vues photographiques et on le signale dans la documentation.
 *
 * Géométrie de la calotte et de la visière partagée avec la première casquette (./cap.js), en cm
 * (avant = +z, base de la calotte en y = 0), mise à l'échelle du mètre par le groupe renvoyé.
 * Le camouflage est un jacquard : taches seuillées dans un bruit 3D quantifié à 2 mm, d'où les bords
 * en escalier du gros plan de la planche, sans couture de texture d'un panneau à l'autre.
 */
import * as THREE from 'three';
import { normalFromHeight } from './garment.js';
import { FONTS, brandFontsReady, drawScript } from '../brand.js';
import { MOTIFS, crownRoyal } from './embroidery.js';
import {
  CAP, SEAMS, EYELETS, EYELET_PHI, baseRadius, profileExp, crownPoint, boxBlur,
  crownGeometry, displacePuff, visorOutline, visorGeometry,
} from './cap.js';

/** Couleurs relevées sur la planche (corrigées de l'éclairage du plateau). */
export const DROP_CAP = {
  ivory: '#d2b8a7',
  red: '#6c121b',
  burgundy: '#440d13',
  thread: '#74131c',
  pearl: '#c98886',
  strap: '#7d1822',
  lining: '#5d534c',
};

/** Vues du plateau pour la casquette : le trois-quarts de la planche montre le côté droit porté. */
export const CAP_VIEWS = { face: 0, 'trois-quarts': 35, profil: -90, dos: 180 };

const BANDS = [(2 * Math.PI) / 3, (-2 * Math.PI) / 3]; // coutures côté / dos : bandes camouflage
const OPEN = { hw: 3.9, h: 4.7, r: 1.9 };               // ouverture arrière (cm : demi-largeur, hauteur, congé)
const JQ = 0.15;                                        // pas du jacquard (cm)
const CROWN_RISE = 1.07;                                // calotte haute de la planche (≈ 12,7 cm) ; géométrie partagée : 11,9 cm

const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// composantes sRGB 0..255 d'une couleur hexadécimale (les canvas travaillent en sRGB)
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/* ------------------------------------------------------------------ */
/* Bruit et camouflage                                                  */
/* ------------------------------------------------------------------ */

function hash3(x, y, z, s) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440670441) ^ Math.imul(s, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, y, z, s) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let u = x - xi, v = y - yi, w = z - zi;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const L = (a, b, t) => a + (b - a) * t;
  return L(
    L(L(hash3(xi, yi, zi, s), hash3(xi + 1, yi, zi, s), u), L(hash3(xi, yi + 1, zi, s), hash3(xi + 1, yi + 1, zi, s), u), v),
    L(L(hash3(xi, yi, zi + 1, s), hash3(xi + 1, yi, zi + 1, s), u), L(hash3(xi, yi + 1, zi + 1, s), hash3(xi + 1, yi + 1, zi + 1, s), u), v),
    w,
  );
}
const fbm = (x, y, z, s) =>
  0.62 * vnoise(x, y, z, s) + 0.28 * vnoise(x * 2.07 + 5.1, y * 2.07 + 1.3, z * 2.07 + 7.7, s) + 0.1 * vnoise(x * 4.3 + 2.9, y * 4.3 + 8.4, z * 4.3 + 3.3, s);

/**
 * Camouflage au point (cm) : 0 ivoire, 1 rouge, 2 bordeaux. Mémoïsé par maille de jacquard.
 * scale : taille des taches (cm) ; t1 / t2 : seuils du rouge et du bordeaux (plus bas = plus couvrant).
 */
function camoField(seed = 11, { scale = 4.8, t1 = 0.5, t2 = 0.56 } = {}) {
  const memo = new Map();
  return (x, y, z) => {
    const ix = Math.floor(x / JQ), iy = Math.floor(y / JQ), iz = Math.floor(z / JQ);
    const key = `${ix},${iy},${iz}`;
    let v = memo.get(key);
    if (v !== undefined) return v;
    const f = JQ / scale;
    const qx = (ix + 0.5) * f, qy = (iy + 0.5) * f, qz = (iz + 0.5) * f;
    // frange de laine : chaque maille déplace un peu le seuil
    const j = (hash3(ix, iy, iz, seed + 3) - 0.5) * 0.012;
    const n1 = fbm(qx, qy, qz, seed) + j;
    const n2 = fbm(qx * 1.15 + 40, qy * 1.15, qz * 1.15, seed + 12) - j;
    v = n2 > t2 - (n1 > t1 ? 0.05 : 0) ? 2 : n1 > t1 ? 1 : 0;
    memo.set(key, v);
    return v;
  };
}

/* ------------------------------------------------------------------ */
/* Laine rasée : motif bouclé fin, raccordable                          */
/* ------------------------------------------------------------------ */

function woolTile(px = 256, seed = 5) {
  const c = canvas(px), g = c.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, px, px);
  const R = rng(seed);
  g.lineCap = 'round';
  for (let i = 0; i < (px * px) / 16; i++) {
    const x = R() * px, y = R() * px, r = 1 + R() * 2.3, a0 = R() * Math.PI * 2, sweep = 1.8 + R() * 3.2;
    const v = R() < 0.5 ? 62 + R() * 40 : 152 + R() * 52;
    g.strokeStyle = `rgba(${v | 0},${v | 0},${v | 0},0.38)`;
    g.lineWidth = 0.6 + R() * 0.9;
    for (const dx of [-px, 0, px]) for (const dy of [-px, 0, px]) {
      g.beginPath(); g.arc(x + dx, y + dy, r, a0, a0 + sweep); g.stroke();
    }
  }
  return c;
}

/** Recouvre un canvas du motif de laine (scale : taille du motif). */
function woolOver(ctx, w, h, tile, scale, { alpha = 1, op = 'source-over' } = {}) {
  const pat = ctx.createPattern(tile, 'repeat');
  pat.setTransform?.(new DOMMatrix([scale, 0, 0, scale, 0, 0]));
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = op;
  ctx.fillStyle = pat;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Calotte : couleur, relief, rugosité                                  */
/* ------------------------------------------------------------------ */

/** Rayon horizontal de la calotte (sans relief) en (θ, φ). */
const radiusAt = (th, ph) => {
  const c = Math.max(Math.cos(ph), 0), s = Math.sin(ph);
  return baseRadius(th) * Math.pow(c, profileExp(th, s));
};
/** Demi-largeur d'une bande camouflage (cm) : constante, puis effilée vers le bouton. */
const bandHalf = (rr) => 1.6 * Math.min(1, rr / 4.5);

function paintCrown(W, tile) {
  // bandes étroites (3,2 cm) : taches plus petites et plus couvrantes que sur la visière (vues de profil et de dos)
  const camo = camoField(29, { scale: 2.6, t1: 0.45, t2: 0.53 });
  const H = W / 4;
  const color = canvas(W, H), height = canvas(W, H), rough = canvas(W, H);
  const C = color.getContext('2d'), Hh = height.getContext('2d'), Rg = rough.getContext('2d');
  C.fillStyle = DROP_CAP.ivory; C.fillRect(0, 0, W, H);
  Rg.fillStyle = 'rgb(236,236,236)'; Rg.fillRect(0, 0, W, H); // laine : rugosité 0,93

  const U = (th) => ((th + Math.PI) / (2 * Math.PI)) * W;
  const V = (ph) => (1 - ph / (Math.PI / 2)) * H;
  const P = new THREE.Vector3();

  // bandes camouflage (pixel par pixel, mailles de jacquard mémoïsées)
  const img = C.getImageData(0, 0, W, H), d = img.data;
  const cols = [rgb(DROP_CAP.ivory), rgb(DROP_CAP.red), rgb(DROP_CAP.burgundy)];
  for (const ths of BANDS) {
    const x0 = Math.floor(U(ths - 0.42)), x1 = Math.ceil(U(ths + 0.42));
    for (let px = x0; px <= x1; px++) {
      const th = ((px + 0.5) / W) * 2 * Math.PI - Math.PI;
      for (let py = 0; py < H; py++) {
        const ph = (1 - (py + 0.5) / H) * (Math.PI / 2);
        const rr = radiusAt(th, ph);
        if (Math.abs(wrapPi(th - ths) * rr) > bandHalf(rr)) continue;
        crownPoint(th, ph, P, false);
        const c = cols[camo(P.x, P.y, P.z)];
        const o = 4 * (py * W + ((px + W) % W));
        d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2];
      }
    }
  }
  C.putImageData(img, 0, 0);

  // laine rasée : motif bouclé dans le relief, à peine visible dans la couleur
  const sc = W / 4096;
  woolOver(Hh, W, H, tile, sc);
  woolOver(C, W, H, tile, sc, { alpha: 0.22, op: 'soft-light' });

  // coutures des panneaux : creux + double surpiqûre ton sur ton
  const phMax = Math.PI / 2 - 0.06;
  const along = (ctx, thOf) => {
    ctx.beginPath();
    for (let ph = 0; ph <= phMax; ph += 0.01) {
      const x = U(thOf(ph)), y = V(ph);
      if (ph === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
  };
  const dash = Math.max(3, W / 900);
  const stitch = (thOf, strong = 1) => {
    Hh.setLineDash([dash, dash * 0.55]); Hh.lineWidth = W / 2600; Hh.strokeStyle = '#5a5a5a'; along(Hh, thOf); Hh.stroke();
    C.setLineDash([dash, dash * 0.55]); C.lineWidth = W / 3000; C.strokeStyle = `rgba(70,40,34,${0.32 * strong})`; along(C, thOf); C.stroke();
    Hh.setLineDash([]); C.setLineDash([]);
  };
  for (const th0 of SEAMS) {
    Hh.lineWidth = W / 1400; Hh.strokeStyle = '#3e3e3e'; along(Hh, () => th0); Hh.stroke();
    C.lineWidth = W / 1800; C.strokeStyle = 'rgba(70,46,36,0.3)'; along(C, () => th0); C.stroke();
    for (const off of [-0.32, 0.32]) stitch((ph) => th0 + off / Math.max(0.3, radiusAt(th0, ph)));
  }
  // bords des bandes : rentré cousu (léger creux + surpiqûre)
  for (const ths of BANDS) for (const sgn of [-1, 1]) {
    const thOf = (ph) => { const rr = Math.max(0.3, radiusAt(ths, ph)); return ths + (sgn * bandHalf(rr)) / rr; };
    Hh.lineWidth = W / 2200; Hh.strokeStyle = '#5c5c5c'; along(Hh, thOf); Hh.stroke();
    stitch((ph) => { const rr = Math.max(0.3, radiusAt(ths, ph)); return ths + (sgn * (bandHalf(rr) - 0.2)) / rr; }, 0.8);
  }
  // surpiqûre de la base
  Hh.setLineDash([dash, dash * 0.55]); C.setLineDash([dash, dash * 0.55]);
  Hh.lineWidth = W / 2600; Hh.strokeStyle = '#5a5a5a'; Hh.beginPath(); Hh.moveTo(0, V(0.045)); Hh.lineTo(W, V(0.045)); Hh.stroke();
  C.lineWidth = W / 3000; C.strokeStyle = 'rgba(70,40,34,0.3)'; C.beginPath(); C.moveTo(0, V(0.045)); C.lineTo(W, V(0.045)); C.stroke();
  Hh.setLineDash([]); C.setLineDash([]);

  // œillets brodés rouges
  const Q = new THREE.Vector3();
  const pxPerCmU = (th, ph) => W / (2 * Math.PI * Math.max(0.4, radiusAt(th, ph)));
  const pxPerCmV = (th, ph) => { crownPoint(th, ph - 0.01, P, false); crownPoint(th, ph + 0.01, Q, false); return ((0.02 / (Math.PI / 2)) * H) / P.distanceTo(Q); };
  const tr = rgb(DROP_CAP.thread);
  const dark = `rgb(${(tr[0] * 0.6) | 0},${(tr[1] * 0.6) | 0},${(tr[2] * 0.6) | 0})`;
  for (const th of EYELETS) {
    const kx = pxPerCmU(th, EYELET_PHI), ky = pxPerCmV(th, EYELET_PHI);
    const x = U(th), y = V(EYELET_PHI);
    const ring = (ctx, r, fill) => { ctx.beginPath(); ctx.ellipse(x, y, r * kx, r * ky, 0, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); };
    ring(C, 0.5, dark); ring(C, 0.44, DROP_CAP.thread); ring(C, 0.19, '#1a0a0b');
    ring(Hh, 0.5, '#a0a0a0'); ring(Hh, 0.44, '#cfcfcf'); ring(Hh, 0.24, '#9a9a9a'); ring(Hh, 0.18, '#202020');
    ring(Rg, 0.5, 'rgb(150,150,150)'); ring(Rg, 0.19, 'rgb(240,240,240)');
    C.strokeStyle = 'rgba(255,255,255,0.14)'; C.lineWidth = Math.max(1, kx * 0.025);
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 18) {
      C.beginPath(); C.moveTo(x + Math.cos(a) * 0.21 * kx, y + Math.sin(a) * 0.21 * ky); C.lineTo(x + Math.cos(a) * 0.45 * kx, y + Math.sin(a) * 0.45 * ky); C.stroke();
    }
  }
  return { color, height, rough, W, H };
}

/* ------------------------------------------------------------------ */
/* Broderies posées sur la calotte (coordonnées d'étoffe, en cm)        */
/* ------------------------------------------------------------------ */

/**
 * Pose un motif dessiné à plat (repère cm : origine au centre de la boîte, y vers le bas) sur la
 * calotte, centré sur le méridien θ0, à la hauteur d'étoffe tc (cm mesurés depuis la base le long
 * du méridien). Horizontalement, la distance est mesurée le long de la calotte : le motif s'enroule
 * comme un vrai point brodé au lieu d'être projeté.
 * colour : fil ; relief : coefficient du bombé ; groove : creuse au lieu de bomber.
 */
function stamp(maps, puff, { th0, tc, bw, bh, ppc, draw, colour, relief = 1, groove = false }) {
  const { color, height, rough, W, H } = maps;
  // dessin du motif
  const EW = Math.round(bw * ppc), EH = Math.round(bh * ppc);
  const art = canvas(EW, EH), a2 = art.getContext('2d');
  a2.setTransform(ppc, 0, 0, ppc, EW / 2, EH / 2);
  a2.fillStyle = a2.strokeStyle = '#fff';
  a2.lineJoin = 'round'; a2.lineCap = 'round';
  draw(a2);
  const a8 = a2.getImageData(0, 0, EW, EH).data;
  const alpha = new Float32Array(EW * EH);
  for (let i = 0; i < alpha.length; i++) alpha[i] = a8[4 * i + 3] / 255;
  const soft = boxBlur(alpha, EW, EH, Math.max(1, Math.round(ppc * 0.09)));
  const sample = (f, x, y) => {
    const x0 = Math.floor(x), y0 = Math.floor(y);
    if (x0 < 0 || y0 < 0 || x0 >= EW - 1 || y0 >= EH - 1) return 0;
    const fx = x - x0, fy = y - y0, i = y0 * EW + x0;
    return (f[i] * (1 - fx) + f[i + 1] * fx) * (1 - fy) + (f[i + EW] * (1 - fx) + f[i + EW + 1] * fx) * fy;
  };

  const cCtx = color.getContext('2d'), hCtx = height.getContext('2d'), rCtx = rough.getContext('2d');
  const cImg = cCtx.getImageData(0, 0, W, H), hImg = hCtx.getImageData(0, 0, W, H), rImg = rCtx.getImageData(0, 0, W, H);
  const cd = cImg.data, hd = hImg.data, rd = rImg.data;
  const [tr, tg, tb] = rgb(colour);

  const c0 = Math.round(((th0 + Math.PI) / (2 * Math.PI)) * W);
  const K = Math.round((1.35 / (2 * Math.PI)) * W);
  const n = 2 * K + 1;
  const prev = new Float32Array(n * 3), t = new Float32Array(n), cur = new Float32Array(n * 3), s = new Float32Array(n);
  const P = new THREE.Vector3();
  const thOf = (k) => ((c0 + k - K + 0.5) / W) * 2 * Math.PI - Math.PI;
  for (let k = 0; k < n; k++) { crownPoint(thOf(k), 0, P, false); prev.set([P.x, P.y, P.z], 3 * k); }
  const top = tc + bh / 2, bottom = tc - bh / 2;
  for (let py = H - 1; py >= 0; py--) {
    const ph = (1 - (py + 0.5) / H) * (Math.PI / 2);
    for (let k = 0; k < n; k++) {
      crownPoint(thOf(k), ph, P, false);
      cur[3 * k] = P.x; cur[3 * k + 1] = P.y; cur[3 * k + 2] = P.z;
      t[k] += Math.hypot(P.x - prev[3 * k], P.y - prev[3 * k + 1], P.z - prev[3 * k + 2]);
    }
    prev.set(cur);
    if (t[K] < bottom - 0.5) continue;
    if (t[K] > top + 0.5) break;
    // distance d'étoffe le long de la rangée, depuis le méridien central
    s[K] = 0;
    for (let k = K + 1; k < n; k++) s[k] = s[k - 1] + Math.hypot(cur[3 * k] - cur[3 * k - 3], cur[3 * k + 1] - cur[3 * k - 2], cur[3 * k + 2] - cur[3 * k - 1]);
    for (let k = K - 1; k >= 0; k--) s[k] = s[k + 1] - Math.hypot(cur[3 * k] - cur[3 * k + 3], cur[3 * k + 1] - cur[3 * k + 4], cur[3 * k + 2] - cur[3 * k + 5]);
    for (let k = 0; k < n; k++) {
      if (Math.abs(s[k]) > bw / 2) continue;
      const ex = (s[k] + bw / 2) * ppc, ey = (tc - t[k] + bh / 2) * ppc;
      const a = sample(alpha, ex, ey), b = sample(soft, ex, ey);
      if (a <= 0.002 && b <= 0.002) continue;
      const px = (c0 + k - K + W) % W, o = py * W + px, q = 4 * o;
      if (groove) {
        // filet en creux dans la broderie : plus sombre, plus bas
        cd[q] *= 1 - 0.35 * a; cd[q + 1] *= 1 - 0.35 * a; cd[q + 2] *= 1 - 0.35 * a;
        hd[q] = hd[q + 1] = hd[q + 2] = Math.max(0, hd[q] - b * 70);
        puff[o] = Math.max(0, puff[o] - 0.35 * b);
        continue;
      }
      // point de satin : fils obliques, légèrement plus clairs
      const thread = 0.5 + 0.5 * Math.sin((ex * 0.62 + ey * 0.35) * (6.2 / (ppc * 0.05)));
      const kk = 0.88 + 0.18 * thread;
      cd[q] = cd[q] * (1 - a) + Math.min(255, tr * kk) * a;
      cd[q + 1] = cd[q + 1] * (1 - a) + Math.min(255, tg * kk) * a;
      cd[q + 2] = cd[q + 2] * (1 - a) + Math.min(255, tb * kk) * a;
      rd[q + 1] = rd[q + 1] * (1 - a) + (128 + thread * 30) * a; // fil satiné, plus brillant que la laine
      let h = Math.min(1, Math.max(0, (b - 0.3) / 0.5)); h = h * h * (3 - 2 * h);
      h *= relief;
      puff[o] = Math.max(puff[o], h);
      hd[q] = hd[q + 1] = hd[q + 2] = Math.min(255, Math.max(hd[q], 128) + h * 105 + a * thread * 14);
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
}

/** Broderies de la planche : devant (couronne + « Petit Prince® ») et côté gauche porté (cœur). */
function embroider(maps, ppc) {
  const puff = new Float32Array(maps.W * maps.H);
  // largeur du lettrage : 13,8 cm d'étoffe (mesurée sur la vue de face), ® accolé en exposant
  const probe = canvas(8).getContext('2d');
  const size = (10 * 13.8) / drawScript(probe, 'Petit Prince', 10, { mode: 'stroke' });
  probe.font = `400 ${size * 1.5}px ${FONTS.script}`;
  const half = probe.measureText('Petit Prince').width / 2;
  const TEXT = { tc: 4.7, rot: -0.1 };
  const CROWN = { w: 5.0, dy: -3.15 }; // centre de la couronne relatif au lettrage (cm, y vers le bas)
  const box = { th0: 0, tc: TEXT.tc + 1.3, bw: 17, bh: 10, ppc };
  const at = (ctx, dy) => ctx.translate(0, 1.3 + dy); // y vers le bas : le lettrage est 1,3 cm sous le centre de la boîte

  stamp(maps, puff, {
    ...box, colour: DROP_CAP.thread, relief: 1,
    draw: (ctx) => {
      ctx.save(); at(ctx, 0);
      ctx.lineWidth = size * 0.05; // point bourdon épais, sans boucher l'œil du « e »
      drawScript(ctx, 'Petit Prince', size, { rotate: TEXT.rot });
      drawScript(ctx, 'Petit Prince', size, { rotate: TEXT.rot, mode: 'stroke' });
      ctx.rotate(TEXT.rot);
      ctx.font = `700 ${size * 0.5}px ${FONTS.word}`;
      ctx.textBaseline = 'middle';
      ctx.fillText('®', half - size * 0.12, -size * 0.62);
      ctx.restore();
      ctx.save(); at(ctx, CROWN.dy); crownRoyal(ctx, CROWN.w, 'body'); ctx.restore();
    },
  });
  const k = CROWN.w / 100, Pc = (x, y) => [(x - 50) * k, (y - 36) * k];
  // filet entre les pointes et le bandeau
  stamp(maps, puff, {
    ...box, colour: DROP_CAP.thread, groove: true,
    draw: (ctx) => {
      ctx.save(); at(ctx, CROWN.dy);
      ctx.lineWidth = 1.5 * k;
      ctx.beginPath(); ctx.moveTo(...Pc(15, 54.5)); ctx.quadraticCurveTo(...Pc(50, 50.5), ...Pc(85, 54.5)); ctx.stroke();
      ctx.restore();
    },
  });
  // perles roses du bandeau
  stamp(maps, puff, {
    ...box, colour: DROP_CAP.pearl, relief: 1.12,
    draw: (ctx) => {
      ctx.save(); at(ctx, CROWN.dy);
      for (const [x, r] of [[31, 3.1], [50, 3.5], [69, 3.1]]) { ctx.beginPath(); ctx.arc(...Pc(x, 60), r * k, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    },
  });
  // cœur « Made With Love® » : côté gauche porté (x > 0), au milieu du panneau latéral
  stamp(maps, puff, {
    th0: Math.PI / 2, tc: 5.5, bw: 9.6, bh: 9.6, ppc, colour: DROP_CAP.thread, relief: 0.85,
    draw: (ctx) => MOTIFS.heartLove(ctx, 7.4),
  });
  return puff;
}

/* ------------------------------------------------------------------ */
/* Ouverture arrière, bordure, patte snapback                           */
/* ------------------------------------------------------------------ */

/** (s, y) dans l'ouverture ? s : distance le long de la base depuis le milieu dos (cm). */
function inOpening(s, y) {
  const { hw, h, r } = OPEN;
  if (y > h || Math.abs(s) > hw) return false;
  const dx = Math.abs(s) - (hw - r), dy = y - (h - r);
  return !(dx > 0 && dy > 0 && dx * dx + dy * dy > r * r);
}

/** Retire les triangles de la calotte situés dans l'ouverture. */
function cutOpening(g) {
  const pos = g.attributes.position, idx = g.index.array, keep = [];
  const c = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
  for (let i = 0; i < idx.length; i += 3) {
    a.fromBufferAttribute(pos, idx[i]); b.fromBufferAttribute(pos, idx[i + 1]); d.fromBufferAttribute(pos, idx[i + 2]);
    c.copy(a).add(b).add(d).multiplyScalar(1 / 3);
    const th = Math.atan2(c.x, c.z), dth = wrapPi(th - Math.PI);
    const inside = Math.abs(dth) < 0.9 && inOpening(dth * Math.hypot(c.x, c.z), c.y);
    if (!inside) keep.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  g.setIndex(keep);
}

/** Point de la calotte au-dessus du milieu dos : abscisse s (cm le long de l'étoffe), hauteur y. */
function backPoint(s, y, inset = 0, out = new THREE.Vector3()) {
  const ph = Math.asin(Math.min(0.999, Math.max(0, y / CAP.h)));
  const rr = radiusAt(Math.PI, ph);
  crownPoint(Math.PI + s / rr, ph, out, false);
  if (inset) { const k = 1 - inset / Math.max(0.5, Math.hypot(out.x, out.z)); out.x *= k; out.z *= k; }
  return out;
}

function bindingGeometry() {
  const { hw, h, r } = OPEN, pts = [];
  const push = (s, y) => pts.push(backPoint(s, y, 0.02));
  for (let y = -0.05; y < h - r; y += 0.25) push(-hw, y);
  for (let a = Math.PI; a >= Math.PI / 2; a -= Math.PI / 24) push(-(hw - r) + Math.cos(a) * r, h - r + Math.sin(a) * r);
  for (let s = -(hw - r) + 0.25; s < hw - r; s += 0.3) push(s, h);
  for (let a = Math.PI / 2; a >= 0; a -= Math.PI / 24) push(hw - r + Math.cos(a) * r, h - r + Math.sin(a) * r);
  for (let y = h - r - 0.25; y >= -0.05; y -= 0.25) push(hw, y);
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  return new THREE.TubeGeometry(curve, 220, 0.2, 10, false);
}

/** Patte snapback : bande à bouts arrondis et 7 trous, cintrée sur l'arrière de la calotte. */
function strapGeometry({ len, y0, y1, holes, inset, hole0 = 0 }) {
  const hh = (y1 - y0) / 2, shape = new THREE.Shape();
  const L = -len / 2, R = len / 2;
  shape.moveTo(L + hh, -hh);
  shape.lineTo(R - hh, -hh);
  shape.absarc(R - hh, 0, hh, -Math.PI / 2, Math.PI / 2, false);
  shape.lineTo(L + hh, hh);
  shape.absarc(L + hh, 0, hh, Math.PI / 2, (3 * Math.PI) / 2, false);
  for (let i = 0; i < holes; i++) {
    const p = new THREE.Path();
    p.absarc(hole0 + (i - (holes - 1) / 2) * 0.78, 0, 0.17, 0, Math.PI * 2, true);
    shape.holes.push(p);
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, curveSegments: 20 });
  // cintrage : x → abscisse le long de l'arrière, y → hauteur, z → épaisseur (vers l'intérieur)
  const pos = g.attributes.position, P = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i) + (y0 + y1) / 2, z = pos.getZ(i);
    backPoint(x, y, inset + (0.14 - z), P);
    pos.setXYZ(i, P.x, P.y, P.z);
  }
  g.computeVertexNormals();
  return g;
}

/** Bande de propreté : ruban de 3,2 cm sur le pourtour intérieur de la base. */
function sweatbandGeometry(n = 160) {
  const pos = [], idx = [], P = new THREE.Vector3();
  // de bord à bord de l'ouverture arrière (θ = ±π), par l'avant
  const gap = (OPEN.hw + 0.1) / radiusAt(Math.PI, 0);
  for (let i = 0; i <= n; i++) {
    const th = -Math.PI + gap + (i / n) * (2 * Math.PI - 2 * gap);
    for (const y of [0.02, 3.2]) {
      crownPoint(th, Math.asin(y / CAP.h), P, false);
      const k = 1 - 0.22 / Math.hypot(P.x, P.z);
      pos.push(P.x * k, y, P.z * k);
    }
    if (i < n) { const a = 2 * i; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Empreinte de la base (fond dans l'ombre de la calotte), vue par l'ouverture arrière. */
function footprintGeometry(n = 96) {
  const shape = new THREE.Shape(), P = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    crownPoint((i / n) * 2 * Math.PI - Math.PI, 0, P, false);
    if (i) shape.lineTo(P.x * 0.97, -P.z * 0.97); else shape.moveTo(P.x * 0.97, -P.z * 0.97);
  }
  const g = new THREE.ShapeGeometry(shape);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0.03, 0);
  return g;
}

/* ------------------------------------------------------------------ */
/* Visière camouflage                                                   */
/* ------------------------------------------------------------------ */

function paintVisor(S, outline, tile, camo) {
  const color = canvas(S), height = canvas(S), rough = canvas(S);
  const C = color.getContext('2d'), Hh = height.getContext('2d'), Rg = rough.getContext('2d');
  const k = S / 30; // (x, z) cm → canvas : x ∈ [-15, 15], z ∈ [-7, 23]
  // jacquard : une maille de 2 mm = un aplat
  const cols = [DROP_CAP.ivory, DROP_CAP.red, DROP_CAP.burgundy];
  const n = Math.ceil(30 / JQ);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = -15 + (i + 0.5) * JQ, z = 23 - (j + 0.5) * JQ;
    C.fillStyle = cols[camo(x + 40, 0.1, z)];
    C.fillRect(Math.floor(i * JQ * k), Math.floor(j * JQ * k), Math.ceil(JQ * k) + 1, Math.ceil(JQ * k) + 1);
  }
  Rg.fillStyle = 'rgb(236,236,236)'; Rg.fillRect(0, 0, S, S);
  const sc = (S / 30) / (4096 / (2 * Math.PI * 9.5)); // même taille de boucle que sur la calotte
  woolOver(Hh, S, S, tile, sc);
  woolOver(C, S, S, tile, sc, { alpha: 0.22, op: 'soft-light' });
  // surpiqûres concentriques ton sur ton (8 rangs), parallèles au bord
  const tf = (ctx) => ctx.setTransform(k, 0, 0, -k, 15 * k, 23 * k);
  tf(C); tf(Hh);
  const { outer } = outline;
  const offset = (pts, dd) => pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let nx = -(b[1] - a[1]), nz = b[0] - a[0];
    const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    if (nx * p[0] + nz * p[1] > 0) { nx = -nx; nz = -nz; }
    return [p[0] + nx * dd, p[1] + nz * dd];
  });
  const path = (ctx, pts) => { ctx.beginPath(); pts.forEach(([x, z], i) => (i ? ctx.lineTo(x, z) : ctx.moveTo(x, z))); };
  for (let r = 0; r < 8; r++) {
    const pts = offset(outer, 0.55 + r * 0.56).slice(3 + r, outer.length - 3 - r);
    Hh.setLineDash([0.3, 0.16]); Hh.strokeStyle = '#4c4c4c'; Hh.lineWidth = 0.08; path(Hh, pts); Hh.stroke();
    C.setLineDash([0.3, 0.16]); C.strokeStyle = 'rgba(40,14,14,0.22)'; C.lineWidth = 0.06; path(C, pts); C.stroke();
  }
  Hh.setLineDash([]); C.setLineDash([]);
  Hh.strokeStyle = '#555'; Hh.lineWidth = 0.35; path(Hh, outline.inner); Hh.stroke();
  for (const ctx of [C, Hh]) ctx.setTransform(1, 0, 0, 1, 0, 0);
  return { color, height, rough, toUV: (x, z) => [(x + 15) / 30, (z + 7) / 30] };
}

/* ------------------------------------------------------------------ */
/* Matières                                                             */
/* ------------------------------------------------------------------ */

function tex(cv, { srgb = false, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = aniso;
  return t;
}

/** Laine rasée : mate, duvet (sheen teinté par la couleur locale), fil de broderie plus brillant. */
function woolMaterial(maps, { aniso = 8, relief = 2.4, side = THREE.DoubleSide } = {}) {
  const map = tex(maps.color, { srgb: true, aniso });
  const m = new THREE.MeshPhysicalMaterial({
    map,
    normalMap: tex(normalFromHeight(maps.height, relief), { aniso }),
    roughnessMap: tex(maps.rough, { aniso }),
    roughness: 1,
    metalness: 0,
    sheen: 0.35,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color('#ffffff'),
    sheenColorMap: map,
    side,
  });
  // envers (intérieur visible par l'ouverture) : toile de doublure, dans l'ombre
  const lin = new THREE.Color(DROP_CAP.lining);
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb = vec3(${lin.r.toFixed(4)}, ${lin.g.toFixed(4)}, ${lin.b.toFixed(4)});`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_SHEEN\nif (!gl_FrontFacing) material.sheenColor *= 0.0;\n#endif')
      .replace('#include <opaque_fragment>', 'outgoingLight *= gl_FrontFacing ? 1.0 : 0.5;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'pp-cap-drop-wool';
  return m;
}

/* ------------------------------------------------------------------ */
/* Assemblage                                                           */
/* ------------------------------------------------------------------ */

/**
 * Construit la casquette du Drop 001. opts = { texture: 4096|2048, aniso, lite }.
 * Renvoie { group, hotspots, update, dispose } (mètres, avant = +z, base de calotte en y = 0) :
 * même interface que buildOutfit (outfit.js), sans coloris à changer.
 */
export async function buildCapDrop(opts = {}) {
  await brandFontsReady();
  const W = opts.texture ?? (opts.lite ? 2048 : 4096);
  const aniso = opts.aniso ?? 8;
  const tile = woolTile();
  const camo = camoField(11);

  const maps = paintCrown(W, tile);
  const puff = embroider(maps, Math.max(28, W / 68));
  const geo = crownGeometry(opts.lite ? 300 : 480, opts.lite ? 100 : 160);
  displacePuff(geo, puff, maps.W, maps.H, 0.28);
  cutOpening(geo);
  const crown = new THREE.Mesh(geo, woolMaterial(maps, { aniso, relief: 2.6 }));
  crown.name = 'calotte';
  crown.castShadow = crown.receiveShadow = true;

  const outline = visorOutline(96);
  const vmaps = paintVisor(opts.lite ? 1024 : 2048, outline, tile, camo);
  const vgeo = visorGeometry(outline);
  const vp = vgeo.attributes.position, vuv = vgeo.attributes.uv;
  for (let i = 0; i < vp.count; i++) { const [u, v] = vmaps.toUV(vp.getX(i), vp.getZ(i)); vuv.setXY(i, u, v); }
  vuv.needsUpdate = true;
  vgeo.translate(0, -0.26, 0);
  const visor = new THREE.Mesh(vgeo, woolMaterial(vmaps, { aniso, relief: 2.2, side: THREE.FrontSide }));
  visor.name = 'visiere';
  visor.castShadow = visor.receiveShadow = true;

  const threadWool = new THREE.MeshPhysicalMaterial({ color: DROP_CAP.thread, roughness: 0.88, sheen: 0.3, sheenRoughness: 0.55, sheenColor: new THREE.Color('#c25560') });
  const top = crownPoint(0, Math.PI / 2, new THREE.Vector3(), false);
  const button = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2), threadWool);
  button.scale.set(1.3, 0.6, 1.3);
  button.position.set(top.x, top.y - 0.12, top.z);
  button.castShadow = true;
  button.name = 'bouton';

  // bordure de l'ouverture (rentré de laine ivoire)
  const bindMat = new THREE.MeshPhysicalMaterial({ color: DROP_CAP.ivory, roughness: 0.9, sheen: 0.3, sheenRoughness: 0.55, sheenColor: new THREE.Color('#ffffff') });
  const binding = new THREE.Mesh(bindingGeometry(), bindMat);
  binding.castShadow = binding.receiveShadow = true;
  binding.name = 'bordure';

  // patte snapback : bande à trous devant, bande à boutons derrière (visible dans les trous)
  const strapMat = new THREE.MeshPhysicalMaterial({ color: DROP_CAP.strap, roughness: 0.48, clearcoat: 0.15, clearcoatRoughness: 0.6 });
  const strapA = new THREE.Mesh(strapGeometry({ len: 11.5, y0: 0.35, y1: 1.85, holes: 7, inset: 0.06, hole0: -0.3 }), strapMat);
  const strapB = new THREE.Mesh(strapGeometry({ len: 9.5, y0: 0.4, y1: 1.8, holes: 0, inset: 0.26 }), strapMat);
  strapB.material = strapMat.clone(); strapB.material.color.multiplyScalar(0.42); // dans l'ombre de la patte avant : les trous se lisent
  for (const s of [strapA, strapB]) { s.castShadow = s.receiveShadow = true; s.name = 'snapback'; }

  // intérieur : bande de propreté (toile sombre) et fond d'ombre — sans eux, l'ouverture arrière
  // laisserait voir le fond de page à travers la calotte, ouverte en bas
  const sweat = new THREE.Mesh(sweatbandGeometry(), new THREE.MeshStandardMaterial({ color: DROP_CAP.lining, roughness: 0.95, side: THREE.DoubleSide }));
  sweat.name = 'bande-de-proprete';
  sweat.receiveShadow = true;
  const shade = new THREE.Mesh(footprintGeometry(), new THREE.MeshBasicMaterial({ color: '#1d1916' }));
  shade.name = 'ombre-interieure';

  const group = new THREE.Group();
  group.name = 'pp-cap-drop001';
  const inner = new THREE.Group();
  inner.add(crown, visor, button, binding, strapA, strapB, sweat, shade);
  inner.scale.set(0.01, 0.01 * CROWN_RISE, 0.01);
  group.add(inner);

  // points de détail (cm → m) : position, normale, direction de caméra conseillée
  const P = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3();
  const onCrown = (id, th, y) => {
    const ph = Math.asin(Math.min(0.999, y / CAP.h));
    crownPoint(th, ph, P, false);
    crownPoint(th + 0.01, ph, A, false).sub(P);
    crownPoint(th, ph + 0.01, B, false).sub(P);
    const nrm = new THREE.Vector3().crossVectors(A, B).normalize();
    if (nrm.dot(new THREE.Vector3(P.x, 0, P.z)) < 0) nrm.negate();
    const h = new THREE.Vector3(nrm.x, 0, nrm.z).normalize();
    const view = h.multiplyScalar(0.9).add(new THREE.Vector3(0, 0.42, 0)).normalize();
    return { id, position: P.clone().multiplyScalar(0.01).setY(P.y * 0.01 * CROWN_RISE + 0.0028), normal: nrm, view };
  };
  const hotspots = [
    onCrown('script', 0, 4.4),
    onCrown('crown', 0, 7.6),
    onCrown('heart', Math.PI / 2, 5.4),
    onCrown('band', (-2 * Math.PI) / 3, 5),
    onCrown('snapback', Math.PI, 1.1),
    { id: 'visor', position: new THREE.Vector3(0, 0.0005, (CAP.a + CAP.visor * 0.55) * 0.01), normal: new THREE.Vector3(0, 1, 0), view: new THREE.Vector3(0, 0.62, 0.78).normalize() },
    { id: 'button', position: new THREE.Vector3(top.x * 0.01, (top.y + 0.5) * 0.01 * CROWN_RISE, top.z * 0.01), normal: new THREE.Vector3(0, 1, 0), view: new THREE.Vector3(0, 0.75, 0.66).normalize() },
  ];

  group.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  return {
    group, hotspots,
    update: () => false,
    dispose() {
      group.traverse((o) => {
        if (!o.isMesh) return;
        o.geometry.dispose();
        for (const k of ['map', 'normalMap', 'roughnessMap']) o.material[k]?.dispose?.();
        o.material.dispose();
      });
    },
  };
}
