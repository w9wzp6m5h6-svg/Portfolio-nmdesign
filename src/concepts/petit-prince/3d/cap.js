/**
 * PETIT PRINCE® — NY Plate Cap (Drop 001), modélisée d'après la planche officielle :
 *   coupe fitted NY Plate, 6 panneaux structurés, visière plate surpiquée, bouton et œillets rouges,
 *   coton twill ivoire, broderies latérales en relief : « Petit Prince® » (côté droit porté)
 *   et « Made with Love » (côté gauche porté).
 *
 * Tout est construit en centimètres (avant = +z, base de la calotte en y = 0) puis mis à l'échelle
 * du mètre par le groupe renvoyé. Les textures sont peintes au chargement dans des canvas :
 *   - calotte : carte (u = angle autour de la tête, v = hauteur sur le méridien) ;
 *   - broderies : dessinées « vues de côté » puis projetées sur la calotte (lisibles de profil,
 *     raccourcies naturellement quand la casquette tourne), avec un vrai relief (déplacement).
 */
import * as THREE from 'three';
import { normalFromHeight } from './garment.js';
import { drawScript } from '../brand.js';

export const CAP = {
  a: 10.2,     // demi-axe avant-arrière de l'ouverture (cm)
  b: 8.9,      // demi-axe latéral
  n: 2.35,     // superellipse : devant un peu carré (panneaux avant entoilés)
  h: 11.9,     // hauteur de calotte
  lean: 0.7,   // le sommet avance légèrement : devant droit, arrière fuyant
  visor: 7.0,  // profondeur de visière au centre
  visorEnd: 1.24, // demi-ouverture angulaire de la visière (rad)
};
export const CAP_IVORY = '#DDD1BE';
export const CAP_RED = '#941F2B';

export const SEAMS = [-Math.PI, (-2 * Math.PI) / 3, -Math.PI / 3, 0, Math.PI / 3, (2 * Math.PI) / 3, Math.PI];
export const EYELETS = [-150, -90, -30, 30, 90, 150].map((d) => (d * Math.PI) / 180);
export const EYELET_PHI = 1.0;

/** Rayon de l'ouverture (vue de dessus) dans la direction θ (θ = 0 : devant). */
export function baseRadius(th) {
  const s = Math.abs(Math.sin(th)) / CAP.b, c = Math.abs(Math.cos(th)) / CAP.a;
  return Math.pow(Math.pow(s, CAP.n) + Math.pow(c, CAP.n), -1 / CAP.n);
}
/** Exposant du profil : flancs presque droits en bas, sommet arrondi ; devant un peu plus carré. */
export const profileExp = (th, s) => 0.33 + 0.32 * s * s - 0.06 * Math.cos(th);

/** Distance angulaire signée à la couture la plus proche, et position dans le panneau (0..1). */
export function seamInfo(th) {
  const k = (th + Math.PI) / (Math.PI / 3);
  const frac = k - Math.floor(k);
  return { frac, d: (frac < 0.5 ? frac : frac - 1) * (Math.PI / 3) };
}

/** Point de la calotte (cm) : θ autour de la tête, φ de la base (0) au sommet (π/2). */
export function crownPoint(th, ph, out = new THREE.Vector3(), relief = true) {
  const c = Math.max(Math.cos(ph), 0), s = Math.sin(ph);
  let rr = baseRadius(th) * Math.pow(c, profileExp(th, s));
  if (relief) {
    const { frac, d } = seamInfo(th);
    rr += 0.16 * Math.sin(Math.PI * frac) * c;                 // panneaux légèrement bombés
    rr -= 0.1 * Math.exp(-Math.pow((d * rr) / 0.22, 2)) * c;   // creux de couture
  }
  const y = CAP.h * s;
  out.set(Math.sin(th) * rr, y, Math.cos(th) * rr + CAP.lean * Math.pow(s, 2.2));
  return out;
}

/* ------------------------------------------------------------------ */
/* Broderies : dessinées de profil, en cm, puis projetées               */
/* ------------------------------------------------------------------ */

const EMB = { w: 22, h: 13, z0: -11, y1: 12.5 }; // fenêtre de projection (cm) : z ∈ [z0, z0+w], y ∈ [y1-h, y1]

function embroideryCanvas(text, ppc, { size, at, rotate }) {
  const W = Math.round(EMB.w * ppc), H = Math.round(EMB.h * ppc);
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  // repère : 1 unité = 1 cm, origine au centre du texte, y vers le bas
  ctx.setTransform(ppc, 0, 0, ppc, (at[0] - EMB.z0) * ppc, (EMB.y1 - at[1]) * ppc);
  ctx.fillStyle = ctx.strokeStyle = '#ffffff';
  ctx.lineJoin = 'round';
  // point bourdon épais : lettrage plus gras que la police seule, resserré comme sur la planche
  ctx.lineWidth = size * 0.085;
  const o = { rotate, condense: 0.8 };
  drawScript(ctx, text, size, o);
  drawScript(ctx, text, size, { ...o, mode: 'stroke' });
  return cv;
}

/** Flou de boîte séparable (2 passes) sur un champ Float32 — arrondi du relief « puff ». */
export function boxBlur(src, W, H, r) {
  const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
  const pass = (a, b, horiz) => {
    const n = horiz ? W : H, m = horiz ? H : W;
    for (let j = 0; j < m; j++) {
      let acc = 0;
      const at = (i) => (horiz ? j * W + i : i * W + j);
      for (let i = -r; i <= r; i++) acc += a[at(Math.min(n - 1, Math.max(0, i)))];
      for (let i = 0; i < n; i++) {
        b[at(i)] = acc / (2 * r + 1);
        acc += a[at(Math.min(n - 1, i + r + 1))] - a[at(Math.max(0, i - r))];
      }
    }
  };
  pass(src, tmp, true); pass(tmp, out, false);
  pass(out, tmp, true); pass(tmp, out, false);
  return out;
}

/* ------------------------------------------------------------------ */
/* Peinture de la calotte                                               */
/* ------------------------------------------------------------------ */

function paintCrown(W) {
  const H = W / 4;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const color = mk(W, H), height = mk(W, H);
  const C = color.getContext('2d'), Hh = height.getContext('2d');
  C.fillStyle = CAP_IVORY; C.fillRect(0, 0, W, H);
  Hh.fillStyle = '#808080'; Hh.fillRect(0, 0, W, H);

  const U = (th) => ((th + Math.PI) / (2 * Math.PI)) * W;
  const V = (ph) => (1 - ph / (Math.PI / 2)) * H;
  const P = new THREE.Vector3(), Q = new THREE.Vector3();
  const pxPerCmU = (th, ph) => W / (2 * Math.PI * Math.max(0.4, crownPoint(th, ph, P, false).setY(0).length()));
  const pxPerCmV = (th, ph) => { crownPoint(th, ph - 0.01, P, false); crownPoint(th, ph + 0.01, Q, false); return (0.02 / (Math.PI / 2)) * H / P.distanceTo(Q); };

  // twill : côtes diagonales fines (≈ 1,3 mm)
  const period = Math.max(3, Math.round(W / 560));
  Hh.lineWidth = period * 0.5; Hh.strokeStyle = '#9a9a9a';
  C.lineWidth = period * 0.45; C.strokeStyle = 'rgba(255,255,255,0.07)';
  for (let x = -H; x < W + H; x += period) {
    Hh.beginPath(); Hh.moveTo(x, H); Hh.lineTo(x + H * 0.9, 0); Hh.stroke();
    C.beginPath(); C.moveTo(x, H); C.lineTo(x + H * 0.9, 0); C.stroke();
  }
  C.lineWidth = period * 0.3; C.strokeStyle = 'rgba(90,70,50,0.05)';
  for (let x = -H + period / 2; x < W + H; x += period) { C.beginPath(); C.moveTo(x, H); C.lineTo(x + H * 0.9, 0); C.stroke(); }

  // coutures des panneaux : creux + double surpiqûre ton sur ton de part et d'autre
  const phMax = Math.PI / 2 - 0.06;
  const stitchPath = (ctx, th0, offCm) => {
    ctx.beginPath();
    for (let ph = 0; ph <= phMax; ph += 0.01) {
      const rr = Math.max(0.3, crownPoint(th0, ph, P, false).setY(0).length());
      const th = th0 + offCm / rr;
      const x = U(th), y = V(ph);
      if (ph === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
  };
  const dash = Math.max(3, W / 900);
  for (const th0 of SEAMS) {
    Hh.lineWidth = W / 1400; Hh.strokeStyle = '#3e3e3e'; stitchPath(Hh, th0, 0); Hh.stroke();
    C.lineWidth = W / 1800; C.strokeStyle = 'rgba(80,62,44,0.35)'; stitchPath(C, th0, 0); C.stroke();
    for (const off of [-0.32, 0.32]) {
      Hh.setLineDash([dash, dash * 0.55]); Hh.lineWidth = W / 2600; Hh.strokeStyle = '#5a5a5a'; stitchPath(Hh, th0, off); Hh.stroke();
      C.setLineDash([dash, dash * 0.55]); C.lineWidth = W / 3000; C.strokeStyle = 'rgba(120,100,78,0.55)'; stitchPath(C, th0, off); C.stroke();
      Hh.setLineDash([]); C.setLineDash([]);
    }
  }
  // surpiqûre de la base (bande de propreté)
  const phBand = 0.045;
  Hh.setLineDash([dash, dash * 0.55]); C.setLineDash([dash, dash * 0.55]);
  Hh.lineWidth = W / 2600; Hh.strokeStyle = '#5a5a5a'; Hh.beginPath(); Hh.moveTo(0, V(phBand)); Hh.lineTo(W, V(phBand)); Hh.stroke();
  C.lineWidth = W / 3000; C.strokeStyle = 'rgba(120,100,78,0.5)'; C.beginPath(); C.moveTo(0, V(phBand)); C.lineTo(W, V(phBand)); C.stroke();
  Hh.setLineDash([]); C.setLineDash([]);

  // œillets brodés rouges (anneau en relief, trou sombre)
  for (const th of EYELETS) {
    const kx = pxPerCmU(th, EYELET_PHI), ky = pxPerCmV(th, EYELET_PHI);
    const x = U(th), y = V(EYELET_PHI);
    const ring = (ctx, r, fill) => { ctx.beginPath(); ctx.ellipse(x, y, r * kx, r * ky, 0, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); };
    ring(C, 0.52, '#4a0d14'); ring(C, 0.46, '#6c121d'); ring(C, 0.2, '#140809');
    ring(Hh, 0.52, '#a0a0a0'); ring(Hh, 0.46, '#cdcdcd'); ring(Hh, 0.25, '#9a9a9a'); ring(Hh, 0.19, '#202020');
    // fils du point de bourdon : rayons fins
    C.strokeStyle = 'rgba(255,255,255,0.12)'; C.lineWidth = Math.max(1, kx * 0.025);
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 18) {
      C.beginPath(); C.moveTo(x + Math.cos(a) * 0.22 * kx, y + Math.sin(a) * 0.22 * ky); C.lineTo(x + Math.cos(a) * 0.47 * kx, y + Math.sin(a) * 0.47 * ky); C.stroke();
    }
  }
  return { color, height, W, H };
}

/** Projette les broderies latérales sur la carte de la calotte. Renvoie le champ de relief (0..1). */
function projectEmbroideries(maps, ppc) {
  const { color, height, W, H } = maps;
  const sides = [
    // côté droit porté (x < 0) : vu depuis -x, l'avant est à droite → abscisse = z
    { sign: -1, text: 'Petit Prince®', at: [0.3, 5.0], size: 2.1, rotate: -0.12 },
    // côté gauche porté (x > 0) : vu depuis +x, l'avant est à gauche → abscisse = -z
    { sign: 1, text: 'Made with Love', at: [0.3, 5.0], size: 2.0, rotate: -0.12 },
  ];
  const cImg = color.getContext('2d').getImageData(0, 0, W, H);
  const hImg = height.getContext('2d').getImageData(0, 0, W, H);
  const cd = cImg.data, hd = hImg.data;
  const puff = new Float32Array(W * H);
  const P = new THREE.Vector3();
  const red = new THREE.Color(CAP_RED);
  const rr = Math.round(red.r * 255), rg = Math.round(red.g * 255), rb = Math.round(red.b * 255);

  for (const s of sides) {
    const cv = embroideryCanvas(s.text, ppc, s);
    const EW = cv.width, EH = cv.height;
    const a8 = cv.getContext('2d').getImageData(0, 0, EW, EH).data;
    const alpha = new Float32Array(EW * EH);
    for (let i = 0; i < alpha.length; i++) alpha[i] = a8[4 * i + 3] / 255;
    const soft = boxBlur(alpha, EW, EH, Math.max(1, Math.round(ppc * 0.09)));
    const sample = (f, x, y) => {
      const x0 = Math.floor(x), y0 = Math.floor(y);
      if (x0 < 0 || y0 < 0 || x0 >= EW - 1 || y0 >= EH - 1) return 0;
      const fx = x - x0, fy = y - y0, i = y0 * EW + x0;
      return (f[i] * (1 - fx) + f[i + 1] * fx) * (1 - fy) + (f[i + EW] * (1 - fx) + f[i + EW + 1] * fx) * fy;
    };
    // zone de la carte concernée : flanc du côté s.sign
    const thA = s.sign < 0 ? -Math.PI + 0.05 : 0.05, thB = s.sign < 0 ? -0.05 : Math.PI - 0.05;
    const x0 = Math.floor(((thA + Math.PI) / (2 * Math.PI)) * W), x1 = Math.ceil(((thB + Math.PI) / (2 * Math.PI)) * W);
    const yTop = Math.floor((1 - 1.25 / (Math.PI / 2)) * H);
    for (let px = x0; px < x1; px++) {
      const th = ((px + 0.5) / W) * 2 * Math.PI - Math.PI;
      const facing = Math.abs(Math.sin(th));
      if (facing < 0.6) continue;
      let fade = Math.min(1, Math.max(0, (facing - 0.6) / 0.2)); fade = fade * fade * (3 - 2 * fade);
      for (let py = yTop; py < H; py++) {
        const ph = (1 - (py + 0.5) / H) * (Math.PI / 2);
        crownPoint(th, ph, P, false);
        const hz = s.sign < 0 ? P.z : -P.z;
        const ex = (hz - EMB.z0) * ppc, ey = (EMB.y1 - P.y) * ppc;
        const a = sample(alpha, ex, ey) * fade;
        const b = sample(soft, ex, ey) * fade;
        if (a <= 0.002 && b <= 0.002) continue;
        const o = py * W + px, q = 4 * o;
        // point de satin : fils obliques, légèrement plus clairs
        const thread = 0.5 + 0.5 * Math.sin((ex * 0.62 + ey * 0.35) * (6.2 / (ppc * 0.05)));
        const k = 0.9 + 0.16 * thread;
        cd[q] = cd[q] * (1 - a) + Math.min(255, rr * k) * a;
        cd[q + 1] = cd[q + 1] * (1 - a) + Math.min(255, rg * k) * a;
        cd[q + 2] = cd[q + 2] * (1 - a) + Math.min(255, rb * k) * a;
        let h = Math.min(1, Math.max(0, (b - 0.3) / 0.5)); h = h * h * (3 - 2 * h);
        puff[o] = Math.max(puff[o], h);
        hd[q] = hd[q + 1] = hd[q + 2] = Math.min(255, hd[q] + h * 110 + a * thread * 14);
      }
    }
  }
  color.getContext('2d').putImageData(cImg, 0, 0);
  height.getContext('2d').putImageData(hImg, 0, 0);
  return puff;
}

/* ------------------------------------------------------------------ */
/* Géométries                                                           */
/* ------------------------------------------------------------------ */

export function crownGeometry(segU, segV) {
  const nU = segU + 1, nV = segV + 1;
  const pos = new Float32Array(nU * nV * 3), uv = new Float32Array(nU * nV * 2);
  const P = new THREE.Vector3();
  for (let j = 0; j < nV; j++) {
    const ph = (j / segV) * (Math.PI / 2);
    for (let i = 0; i < nU; i++) {
      const th = (i / segU) * 2 * Math.PI - Math.PI;
      crownPoint(th, ph, P);
      const k = j * nU + i;
      pos.set([P.x, P.y, P.z], 3 * k);
      uv[2 * k] = i / segU; uv[2 * k + 1] = j / segV;
    }
  }
  const idx = [];
  for (let j = 0; j < segV; j++) for (let i = 0; i < segU; i++) {
    const a = j * nU + i, b = a + 1, c = a + nU, d = c + 1;
    idx.push(a, b, d, a, d, c); // normales vers l'extérieur
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // couture du maillage (dos) : normales moyennées entre la première et la dernière colonne
  const n = g.attributes.normal;
  for (let j = 0; j < nV; j++) {
    const a = j * nU, b = a + segU;
    const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b);
    const l = Math.hypot(x, y, z) || 1;
    n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l);
  }
  // sommet : normale verticale
  for (let i = 0; i < nU; i++) n.setXYZ(segV * nU + i, 0, 1, 0);
  return g;
}

/** Relief des broderies : déplace les sommets le long de la normale (silhouette en relief). */
export function displacePuff(g, puff, W, H, amount) {
  const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = Math.min(W - 1, Math.round(uv.getX(i) * (W - 1))), y = Math.min(H - 1, Math.round((1 - uv.getY(i)) * (H - 1)));
    const h = puff[y * W + x];
    if (!h) continue;
    const d = h * amount;
    pos.setXYZ(i, pos.getX(i) + nor.getX(i) * d, pos.getY(i) + nor.getY(i) * d, pos.getZ(i) + nor.getZ(i) * d);
  }
  pos.needsUpdate = true;
}

/** Contour de la visière (cm, vue de dessus) : bord intérieur cousu à la calotte, bord extérieur. */
export function visorOutline(n = 64) {
  const inner = [], outer = [];
  const P = new THREE.Vector3(), Q = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const t = -1 + (2 * i) / n, th = t * CAP.visorEnd;
    crownPoint(th, 0, P, false);
    crownPoint(th + 0.002, 0, Q, false);
    const tx = Q.x - P.x, tz = Q.z - P.z, l = Math.hypot(tx, tz);
    const nx = -tz / l, nz = tx / l; // normale extérieure (θ croissant : de droite à gauche vu de dessus)
    inner.push([P.x * 0.975, P.z * 0.975]);
    const D = CAP.visor * Math.pow(Math.max(0, 1 - t * t), 0.72);
    outer.push([P.x + nx * D, P.z + nz * D]);
  }
  return { inner, outer };
}

function paintVisor(S, outline) {
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
  const color = mk(), height = mk();
  const C = color.getContext('2d'), Hh = height.getContext('2d');
  const k = S / 30;
  const tf = (ctx) => ctx.setTransform(k, 0, 0, -k, 15 * k, 23 * k); // (x, z) cm → canvas ; z ∈ [-7, 23]
  C.fillStyle = CAP_IVORY; C.fillRect(0, 0, S, S);
  Hh.fillStyle = '#808080'; Hh.fillRect(0, 0, S, S);
  tf(C); tf(Hh);
  // twill
  Hh.strokeStyle = '#9a9a9a'; Hh.lineWidth = 0.07;
  C.strokeStyle = 'rgba(255,255,255,0.06)'; C.lineWidth = 0.06;
  for (let x = -40; x < 40; x += 0.14) {
    Hh.beginPath(); Hh.moveTo(x, -7); Hh.lineTo(x + 18, 23); Hh.stroke();
    C.beginPath(); C.moveTo(x, -7); C.lineTo(x + 18, 23); C.stroke();
  }
  // rangées de surpiqûres concentriques (8), parallèles au bord extérieur
  const { outer } = outline;
  const offset = (pts, d) => pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let nx = -(b[1] - a[1]), nz = b[0] - a[0];
    const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    // vers l'intérieur de la visière (vers l'ouverture)
    if (nx * p[0] + nz * p[1] > 0) { nx = -nx; nz = -nz; }
    return [p[0] + nx * d, p[1] + nz * d];
  });
  const path = (ctx, pts) => { ctx.beginPath(); pts.forEach(([x, z], i) => (i ? ctx.lineTo(x, z) : ctx.moveTo(x, z))); };
  for (let r = 0; r < 8; r++) {
    const pts = offset(outer, 0.55 + r * 0.56).slice(3 + r, outer.length - 3 - r);
    Hh.setLineDash([0.3, 0.16]); Hh.strokeStyle = '#4c4c4c'; Hh.lineWidth = 0.08; path(Hh, pts); Hh.stroke();
    C.setLineDash([0.3, 0.16]); C.strokeStyle = 'rgba(112,92,70,0.6)'; C.lineWidth = 0.065; path(C, pts); C.stroke();
  }
  Hh.setLineDash([]); C.setLineDash([]);
  // léger creux à la jonction avec la calotte
  Hh.strokeStyle = '#555'; Hh.lineWidth = 0.35; path(Hh, outline.inner); Hh.stroke();
  for (const ctx of [C, Hh]) ctx.setTransform(1, 0, 0, 1, 0, 0);
  return { color, height, toUV: (x, z) => [(x + 15) / 30, (z + 7) / 30] };
}

export function visorGeometry(outline) {
  const shape = new THREE.Shape();
  const pts = [...outline.outer, ...outline.inner.slice().reverse()];
  // repère de la forme : (x, -z) ; l'extrusion devient verticale après rotation
  pts.forEach(([x, z], i) => (i ? shape.lineTo(x, -z) : shape.moveTo(x, -z)));
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.26, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.12, bevelSegments: 3, curveSegments: 1 });
  g.rotateX(-Math.PI / 2);
  return g;
}

/* ------------------------------------------------------------------ */
/* Matériaux et assemblage                                              */
/* ------------------------------------------------------------------ */

function cottonMaterial(colorCanvas, heightCanvas, { anisotropy = 4, relief = 2.4, sheen = 0.3 } = {}) {
  const tex = (cv, srgb) => {
    const t = new THREE.CanvasTexture(cv);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = anisotropy;
    return t;
  };
  const m = new THREE.MeshPhysicalMaterial({
    map: tex(colorCanvas, true),
    normalMap: tex(normalFromHeight(heightCanvas, relief), false),
    roughness: 0.88,
    metalness: 0,
    sheen,
    sheenColor: new THREE.Color('#e8dccb'),
    sheenRoughness: 0.6,
    side: THREE.DoubleSide,
  });
  // intérieur dans l'ombre (doublure, bande de propreté)
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight *= gl_FrontFacing ? 1.0 : 0.42;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'pp-cap-cotton';
  return m;
}

/**
 * Construit la casquette. opts = { texture: 4096|2048, anisotropy, lite }.
 * Attendre brandFontsReady() avant l'appel (broderies en Yellowtail).
 * Renvoie un THREE.Group (mètres, avant = +z, base de calotte en y = 0).
 */
export function buildCap(opts = {}) {
  const W = opts.texture ?? (opts.lite ? 2048 : 4096);
  const ppc = W / 68; // pixels par cm des broderies, proche de la carte de calotte
  const maps = paintCrown(W);
  const puff = projectEmbroideries(maps, ppc);

  const geo = crownGeometry(opts.lite ? 240 : 360, opts.lite ? 80 : 120);
  displacePuff(geo, puff, maps.W, maps.H, 0.24);
  const crown = new THREE.Mesh(geo, cottonMaterial(maps.color, maps.height, { anisotropy: opts.anisotropy, relief: 2.6 }));
  crown.castShadow = crown.receiveShadow = true;

  const outline = visorOutline();
  const vmaps = paintVisor(opts.lite ? 1024 : 2048, outline);
  const vgeo = visorGeometry(outline);
  // UV de la visière depuis la position (x, z) en cm
  const vp = vgeo.attributes.position, vuv = vgeo.attributes.uv;
  for (let i = 0; i < vp.count; i++) { const [u, v] = vmaps.toUV(vp.getX(i), vp.getZ(i)); vuv.setXY(i, u, v); }
  vuv.needsUpdate = true;
  vgeo.translate(0, -0.26, 0);
  const visor = new THREE.Mesh(vgeo, cottonMaterial(vmaps.color, vmaps.height, { anisotropy: opts.anisotropy, relief: 2.2, sheen: 0.25 }));
  visor.castShadow = visor.receiveShadow = true;

  // bouton du sommet, gainé de twill rouge
  const top = crownPoint(0, Math.PI / 2, new THREE.Vector3(), false);
  const button = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#701620', roughness: 0.78 }),
  );
  button.scale.set(1.3, 0.55, 1.3);
  button.position.set(top.x, top.y - 0.12, top.z);
  button.castShadow = true;

  const group = new THREE.Group();
  group.name = 'ny-plate-cap';
  const inner = new THREE.Group();
  inner.add(crown, visor, button);
  inner.scale.setScalar(0.01);
  group.add(inner);
  group.userData = { crown, visor, button, height: CAP.h / 100 };
  return group;
}
