/**
 * PP-06 — Sac Poinçon : sacoche bandoulière en nylon ripstop, construite en code.
 * Corps en super-ellipsoïde légèrement rembourré, passepoils, poche avant zippée,
 * plaque chromée « poinçonnée » PETIT PRINCE, anneaux en D, sangle sur crochet, mousquetons.
 * Unités en mètres ; le haut de la sangle (point d'accroche) est à y = 0.
 */
import * as THREE from 'three';
import { ParametricGeometry } from 'three/examples/jsm/geometries/ParametricGeometry.js';
import { normalFromHeight } from './garment.js';
import { chromeMaterial, carabiner } from './hardware.js';
import { drawWordmark, wordmark } from '../brand.js';

const W = 0.25, H = 0.165, D = 0.075; // 25 × 16,5 × 7,5 cm
const a = W / 2, b = H / 2, c = D / 2;
const E1 = 0.14, E2 = 0.2; // exposants : profondeur très plate, angles arrondis
const sgnPow = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
const DROP = 0.25; // hauteur de sangle au-dessus du sac
const Y0 = -(DROP + b); // centre du corps

/* ---------- textures ---------- */

function ripstop(px = 1024, cells = 16, base = '#111214') {
  const col = document.createElement('canvas'); col.width = col.height = px;
  const hei = document.createElement('canvas'); hei.width = hei.height = px;
  const C = col.getContext('2d'), Hh = hei.getContext('2d');
  C.fillStyle = base; C.fillRect(0, 0, px, px);
  Hh.fillStyle = '#7a7a7a'; Hh.fillRect(0, 0, px, px);
  const step = px / cells;
  // trame fine
  for (let i = 0; i < px; i += 2) {
    Hh.fillStyle = i % 4 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
    Hh.fillRect(0, i, px, 1);
    Hh.fillRect(i, 0, 1, px);
  }
  // fils de renfort (le quadrillage ripstop)
  for (let i = 0; i < cells; i++) {
    const p = i * step;
    Hh.fillStyle = '#a6a6a6'; Hh.fillRect(0, p, px, 1.6); Hh.fillRect(p, 0, 1.6, px);
    C.fillStyle = 'rgba(255,255,255,0.02)'; C.fillRect(0, p, px, 1.5); C.fillRect(p, 0, 1.5, px);
  }
  const map = new THREE.CanvasTexture(col);
  map.colorSpace = THREE.SRGBColorSpace;
  const normal = new THREE.CanvasTexture(normalFromHeight(hei, 3));
  for (const t of [map, normal]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
  return { map, normal };
}

function plateTextures(px = 1024) {
  // plaque brossée, lettres poinçonnées (en creux, plus mates)
  const w = px, h = Math.round(px * 0.36);
  const col = document.createElement('canvas'); col.width = w; col.height = h;
  const rgh = document.createElement('canvas'); rgh.width = w; rgh.height = h;
  const hei = document.createElement('canvas'); hei.width = w; hei.height = h;
  const C = col.getContext('2d'), R = rgh.getContext('2d'), Hh = hei.getContext('2d');
  C.fillStyle = '#ffffff'; C.fillRect(0, 0, w, h);
  R.fillStyle = 'rgb(0,30,0)'; R.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y++) { // brossage horizontal, déterministe
    const v = 70 + ((Math.sin(y * 12.9898) * 43758.5453) % 1 + 1) % 1 * 40;
    R.fillStyle = `rgb(0,${v | 0},0)`; R.fillRect(0, y, w, 1);
  }
  Hh.fillStyle = '#ffffff'; Hh.fillRect(0, 0, w, h);
  const stamp = (ctx, style) => {
    ctx.save(); ctx.translate(w / 2, h / 2);
    ctx.strokeStyle = style; ctx.fillStyle = style;
    drawWordmark(ctx, { size: Math.min(h * 0.42, (w * 0.8) / wordmark().width), cut: 0.09 });
    ctx.restore();
  };
  stamp(C, '#55585e');
  stamp(R, 'rgb(0,200,0)');
  stamp(Hh, '#202020');
  // filet gravé en bordure
  for (const [ctx, st] of [[C, '#7d8086'], [Hh, '#404040']]) {
    ctx.strokeStyle = st; ctx.lineWidth = h * 0.025;
    ctx.strokeRect(h * 0.09, h * 0.09, w - h * 0.18, h - h * 0.18);
  }
  const map = new THREE.CanvasTexture(col); map.colorSpace = THREE.SRGBColorSpace;
  const roughnessMap = new THREE.CanvasTexture(rgh);
  const normalMap = new THREE.CanvasTexture(normalFromHeight(hei, 4));
  return { map, roughnessMap, normalMap };
}

/* ---------- géométries ---------- */

// corps : anneaux de latitude = super-ellipses dans le plan de face
function surface(u, v, target) {
  const eta = (v - 0.5) * Math.PI; // de l'arrière (-π/2) à l'avant (+π/2)
  const om = (u - 0.5) * Math.PI * 2;
  const ce = sgnPow(Math.cos(eta), E1), se = sgnPow(Math.sin(eta), E1);
  let x = a * ce * sgnPow(Math.cos(om), E2);
  let y = b * ce * sgnPow(Math.sin(om), E2);
  let z = c * se;
  // rembourrage des faces avant et arrière
  const k = THREE.MathUtils.smoothstep(Math.abs(z) / c, 0.82, 1);
  z += Math.sign(z) * k * 0.011 * (1 - Math.pow(x / a, 4)) * (1 - Math.pow(y / b, 4));
  // haut légèrement creusé par la traction de la sangle
  if (y > 0) y -= 0.006 * Math.pow(y / b, 6) * (1 - Math.pow(x / a, 2));
  target.set(x, y, z);
}

function bodyGeometry() {
  const geo = new ParametricGeometry(surface, 220, 120);
  // UV en projection boîte (mètres) : faces en (x, y), soufflet en (abscisse curviligne, z)
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  const ring = []; let L = 0; const N = 720; let prev = null;
  for (let i = 0; i <= N; i++) {
    const om = (i / N - 0.5) * Math.PI * 2;
    const p = [a * sgnPow(Math.cos(om), E2), b * sgnPow(Math.sin(om), E2)];
    if (prev) L += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
    ring.push(L); prev = p;
  }
  const S = 9; // répétitions par mètre de la texture ripstop (carreaux de 7 mm)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (Math.abs(z) > c * 0.86) uv.setXY(i, (z > 0 ? x : -x) * S, y * S);
    else {
      const om = Math.atan2(sgnPow(y / b, 1 / E2), sgnPow(x / a, 1 / E2));
      const t = Math.round(((om / (Math.PI * 2)) + 0.5) * N);
      uv.setXY(i, ring[Math.min(N, Math.max(0, t))] * S, z * S);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

// courbe d'une super-ellipse (anneau) à une profondeur donnée
function ringCurve(k, z, n = 160) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const om = (i / n) * Math.PI * 2;
    pts.push(new THREE.Vector3(a * k * sgnPow(Math.cos(om), E2), b * k * sgnPow(Math.sin(om), E2), z));
  }
  return new THREE.CatmullRomCurve3(pts, true, 'centripetal');
}

// panneau bombé en forme de rectangle arrondi (poche avant)
function pillow(w, h, depth, n = 48, m = 24) {
  const geo = new THREE.BufferGeometry();
  const P = [], U = [], I = [];
  for (let j = 0; j <= m; j++) {
    const r = j / m;
    for (let i = 0; i <= n; i++) {
      const om = (i / n) * Math.PI * 2;
      const x = (w / 2) * r * sgnPow(Math.cos(om), 0.18), y = (h / 2) * r * sgnPow(Math.sin(om), 0.18);
      const z = depth * Math.sqrt(Math.max(0, 1 - Math.pow(r, 6)));
      P.push(x, y, z); U.push(x * 9, y * 9);
    }
  }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const p = j * (n + 1) + i, q = p + n + 1;
    I.push(p, q, p + 1, p + 1, q, q + 1);
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  geo.setIndex(I);
  geo.computeVertexNormals();
  return geo;
}

// fermeture éclair : ruban + dents chromées (instanciées)
function zipper(len, chrome, { tape = '#0b0b0c', pitch = 0.0034 } = {}) {
  const g = new THREE.Group();
  const t = new THREE.Mesh(new THREE.BoxGeometry(len, 0.0012, 0.011), new THREE.MeshStandardMaterial({ color: tape, roughness: 0.8 }));
  g.add(t);
  const n = Math.floor(len / pitch);
  const teeth = new THREE.InstancedMesh(new THREE.BoxGeometry(pitch * 0.62, 0.0018, 0.0042), chrome, n);
  const m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    m.makeTranslation(-len / 2 + (i + 0.5) * pitch, 0.0009, (i % 2 ? 1 : -1) * 0.0011);
    teeth.setMatrixAt(i, m);
  }
  g.add(teeth);
  return g;
}

function puller(chrome) {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  const w = 0.012, h = 0.034, r = 0.005;
  s.moveTo(-w / 2 + r, 0); s.lineTo(w / 2 - r, 0); s.quadraticCurveTo(w / 2, 0, w / 2, -r);
  s.lineTo(w / 2, -h + r); s.quadraticCurveTo(w / 2, -h, w / 2 - r, -h); s.lineTo(-w / 2 + r, -h);
  s.quadraticCurveTo(-w / 2, -h, -w / 2, -h + r); s.lineTo(-w / 2, -r); s.quadraticCurveTo(-w / 2, 0, -w / 2 + r, 0);
  const hole = new THREE.Path(); hole.absellipse(0, -0.007, 0.0028, 0.0028, 0, Math.PI * 2, false);
  s.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.002, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0007, bevelSegments: 3, curveSegments: 18 });
  g.add(new THREE.Mesh(geo, chrome));
  return g;
}

function dRing(chrome) {
  const pts = [];
  for (let i = 0; i <= 32; i++) { const t = Math.PI * (i / 32); pts.push(new THREE.Vector3(Math.cos(t) * 0.014, Math.sin(t) * 0.012, 0)); }
  pts.push(new THREE.Vector3(-0.014, 0, 0));
  const path = new THREE.CatmullRomCurve3([...pts, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.014, 0, 0)], true, 'catmullrom', 0.1);
  return new THREE.Mesh(new THREE.TubeGeometry(path, 80, 0.0022, 10, true), chrome);
}

// sangle tissée : ruban à section rectangulaire, UV le long de la sangle
function webbingTextures(px = 256) {
  const col = document.createElement('canvas'); col.width = col.height = px;
  const hei = document.createElement('canvas'); hei.width = hei.height = px;
  const C = col.getContext('2d'), Hh = hei.getContext('2d');
  C.fillStyle = '#ffffff'; C.fillRect(0, 0, px, px);
  Hh.fillStyle = '#808080'; Hh.fillRect(0, 0, px, px);
  const n = 22; // côtes longitudinales
  for (let i = 0; i < n; i++) {
    const x = (i / n) * px;
    const g = Hh.createLinearGradient(x, 0, x + px / n, 0);
    g.addColorStop(0, '#505050'); g.addColorStop(0.5, '#c0c0c0'); g.addColorStop(1, '#505050');
    Hh.fillStyle = g; Hh.fillRect(x, 0, px / n, px);
  }
  for (let y = 0; y < px; y += 4) { Hh.fillStyle = 'rgba(0,0,0,0.12)'; Hh.fillRect(0, y, px, 1); }
  // lisières plus denses
  for (const x of [0, px - 10]) { C.fillStyle = 'rgba(0,0,0,0.25)'; C.fillRect(x, 0, 10, px); }
  const map = new THREE.CanvasTexture(col); map.colorSpace = THREE.SRGBColorSpace;
  const normal = new THREE.CanvasTexture(normalFromHeight(hei, 2.5));
  for (const t of [map, normal]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
  return { map, normal };
}

function ribbon(curve, width, thick, mat, n = 240) {
  const Z = new THREE.Vector3(0, 0, 1);
  const P = [], N = [], U = [], I = [];
  const len = curve.getLength();
  const quad = (i0) => { I.push(i0, i0 + 2, i0 + 1, i0 + 1, i0 + 2, i0 + 3); };
  // faces : avant (+z), arrière (−z), deux chants
  const faces = [
    { off: (p, s) => [p.clone().addScaledVector(s, -width / 2).addScaledVector(Z, thick / 2), p.clone().addScaledVector(s, width / 2).addScaledVector(Z, thick / 2)], nrm: () => Z },
    { off: (p, s) => [p.clone().addScaledVector(s, width / 2).addScaledVector(Z, -thick / 2), p.clone().addScaledVector(s, -width / 2).addScaledVector(Z, -thick / 2)], nrm: () => Z.clone().negate() },
    { off: (p, s) => [p.clone().addScaledVector(s, width / 2).addScaledVector(Z, thick / 2), p.clone().addScaledVector(s, width / 2).addScaledVector(Z, -thick / 2)], nrm: (s) => s },
    { off: (p, s) => [p.clone().addScaledVector(s, -width / 2).addScaledVector(Z, -thick / 2), p.clone().addScaledVector(s, -width / 2).addScaledVector(Z, thick / 2)], nrm: (s) => s.clone().negate() },
  ];
  for (const f of faces) {
    const base = P.length / 3;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const p = curve.getPointAt(t), tan = curve.getTangentAt(t);
      const side = new THREE.Vector3().crossVectors(Z, tan).normalize();
      const [l, r] = f.off(p, side);
      const nr = f.nrm(side);
      P.push(l.x, l.y, l.z, r.x, r.y, r.z);
      N.push(nr.x, nr.y, nr.z, nr.x, nr.y, nr.z);
      const v = (t * len) / width;
      U.push(0, v, 1, v);
      if (i < n) quad(base + i * 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  geo.setIndex(I);
  return new THREE.Mesh(geo, mat);
}

function strap(points, width = 0.032, thick = 0.0022, mat) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  return { mesh: ribbon(curve, width, thick, mat), curve };
}

function slider(chrome) {
  const ow = 0.04, oh = 0.012, iw = 0.034, ih = 0.0075;
  const rr = (w, h, r) => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); s.lineTo(-w / 2 + r, h / 2);
    s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    return s;
  };
  const s = rr(ow, oh, 0.003);
  const hole = rr(iw, ih, 0.0015);
  s.holes.push(new THREE.Path(hole.getPoints(12)));
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.0018, bevelEnabled: true, bevelThickness: 0.0007, bevelSize: 0.0006, bevelSegments: 3, curveSegments: 10 });
  geo.translate(0, 0, -0.0009);
  const g = new THREE.Group();
  g.add(new THREE.Mesh(geo, chrome));
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.0014, 0.0014, iw, 12), chrome);
  bar.rotation.z = Math.PI / 2;
  bar.position.z = 0.0028;
  g.add(bar);
  return g;
}

/* ---------- assemblage ---------- */

export function buildBag({ color = '#111214', chrome = chromeMaterial(), texture = 1024 } = {}) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = Y0;
  root.add(body);
  const rs = ripstop(texture, 16, color);
  const nylon = new THREE.MeshPhysicalMaterial({
    color: '#ffffff', map: rs.map, normalMap: rs.normal, normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.6, sheen: 0.35, sheenColor: new THREE.Color('#8d939b'), sheenRoughness: 0.5, clearcoat: 0.08, clearcoatRoughness: 0.6,
  });
  const shell = new THREE.Mesh(bodyGeometry(), nylon);
  body.add(shell);

  // passepoils avant et arrière
  const pip = new THREE.MeshPhysicalMaterial({ color: '#0d0e10', roughness: 0.45, sheen: 0.4, sheenColor: new THREE.Color('#7b8088') });
  for (const z of [c * 0.9, -c * 0.9]) {
    const k = 1.0;
    body.add(new THREE.Mesh(new THREE.TubeGeometry(ringCurve(k, z), 320, 0.0021, 8, true), pip));
  }

  // fermeture principale sur le dessus
  const zMain = zipper(W * 0.84, chrome);
  zMain.position.set(0, b - 0.0035, 0);
  body.add(zMain);
  const pMain = puller(chrome);
  pMain.position.set(W * 0.3, b + 0.0015, 0.0075);
  pMain.rotation.x = -1.32;
  body.add(pMain);

  // poche avant bombée + fermeture horizontale
  const pw = W * 0.8, ph = H * 0.5;
  const pocket = new THREE.Mesh(pillow(pw, ph, 0.006), nylon);
  pocket.position.set(0, -H * 0.17, c + 0.0105);
  body.add(pocket);
  const pocketEdge = [];
  for (let i = 0; i < 128; i++) {
    const om = (i / 128) * Math.PI * 2;
    pocketEdge.push(new THREE.Vector3((pw / 2) * sgnPow(Math.cos(om), 0.18), (ph / 2) * sgnPow(Math.sin(om), 0.18), 0.0004));
  }
  const pe = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pocketEdge, true, 'centripetal'), 256, 0.0017, 8, true), pip);
  pe.position.copy(pocket.position);
  body.add(pe);
  const zPocket = zipper(pw * 0.86, chrome);
  zPocket.rotation.x = Math.PI / 2;
  zPocket.position.set(0, pocket.position.y + ph / 2 - 0.009, c + 0.0168);
  body.add(zPocket);
  const pPocket = puller(chrome);
  pPocket.position.set(-pw * 0.36, pocket.position.y + ph / 2 - 0.009, c + 0.0185);
  pPocket.rotation.z = 0.05;
  body.add(pPocket);

  // plaque poinçonnée
  const pt = plateTextures(1024);
  const plW = 0.084, plH = plW * 0.36, r = 0.0035;
  const s = new THREE.Shape();
  s.moveTo(-plW / 2 + r, -plH / 2); s.lineTo(plW / 2 - r, -plH / 2); s.quadraticCurveTo(plW / 2, -plH / 2, plW / 2, -plH / 2 + r);
  s.lineTo(plW / 2, plH / 2 - r); s.quadraticCurveTo(plW / 2, plH / 2, plW / 2 - r, plH / 2); s.lineTo(-plW / 2 + r, plH / 2);
  s.quadraticCurveTo(-plW / 2, plH / 2, -plW / 2, plH / 2 - r); s.lineTo(-plW / 2, -plH / 2 + r); s.quadraticCurveTo(-plW / 2, -plH / 2, -plW / 2 + r, -plH / 2);
  const plGeo = new THREE.ExtrudeGeometry(s, { depth: 0.0016, bevelEnabled: true, bevelThickness: 0.0006, bevelSize: 0.0006, bevelSegments: 4, curveSegments: 10 });
  const puv = plGeo.attributes.uv, ppos = plGeo.attributes.position;
  for (let i = 0; i < ppos.count; i++) puv.setXY(i, (ppos.getX(i) + plW / 2) / plW, (ppos.getY(i) + plH / 2) / plH);
  const plate = new THREE.Mesh(plGeo, new THREE.MeshPhysicalMaterial({
    color: '#e9ebee', metalness: 1, roughness: 1, map: pt.map, roughnessMap: pt.roughnessMap, normalMap: pt.normalMap,
    normalScale: new THREE.Vector2(0.8, 0.8), envMapIntensity: 1.2, clearcoat: 0.25,
  }));
  plate.position.set(0, H * 0.24, c + 0.0098);
  body.add(plate);

  // pattes et anneaux en D
  const tabMat = new THREE.MeshPhysicalMaterial({ color: '#0f1012', roughness: 0.55, sheen: 0.3, sheenColor: new THREE.Color('#7b8088') });
  const rings = [];
  for (const sx of [-1, 1]) {
    const x = sx * (a - 0.016);
    const tab = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.03, 0.004), tabMat);
    tab.position.set(x, b - 0.004, 0);
    tab.rotation.x = Math.PI / 2;
    body.add(tab);
    const ring = dRing(chrome);
    ring.position.set(x, b + 0.004, 0);
    body.add(ring);
    rings.push(new THREE.Vector3(x, Y0 + b + 0.016, 0));
  }

  // mousquetons + sangle jusqu'au crochet
  const wt = webbingTextures();
  const webbing = new THREE.MeshPhysicalMaterial({
    color: '#141518', map: wt.map, normalMap: wt.normal, normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.7, sheen: 0.22, sheenColor: new THREE.Color('#50545b'), sheenRoughness: 0.5,
  });
  const clipLen = 0.06;
  const ends = rings.map((p, i) => {
    const cb = carabiner(chrome, { closed: true });
    cb.scale.setScalar(0.72);
    const dir = new THREE.Vector3(-p.x * 0.18, DROP, 0).normalize();
    cb.position.copy(p).addScaledVector(dir, clipLen * 0.42);
    cb.rotation.z = Math.atan2(dir.y, dir.x) - Math.PI / 2;
    cb.rotation.y = i ? 0.35 : -0.35;
    root.add(cb);
    return p.clone().addScaledVector(dir, clipLen * 0.86);
  });
  const apex = 0.0;
  const [L, R] = ends;
  const pts = [
    [L.x, L.y, 0], [L.x * 0.55, (L.y + apex) * 0.45, 0.002], [-0.03, apex - 0.016, 0.004], [-0.012, apex - 0.0015, 0.004],
    [0, apex + 0.0015, 0.004],
    [0.012, apex - 0.0015, 0.004], [0.03, apex - 0.016, 0.004], [R.x * 0.55, (R.y + apex) * 0.45, 0.002], [R.x, R.y, 0],
  ];
  const st = strap(pts, 0.026, 0.0024, webbing);
  root.add(st.mesh);
  // boucle de réglage chromée sur le brin gauche (cadre + barrette)
  const at = st.curve.getPointAt(0.22), tan = st.curve.getTangentAt(0.22);
  const buckle = slider(chrome);
  buckle.position.copy(at);
  buckle.rotation.z = Math.atan2(tan.x, -tan.y);
  root.add(buckle);
  // patère chromée : la sangle repose dessus
  const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.07, 24), chrome);
  peg.rotation.x = Math.PI / 2;
  peg.position.set(0, apex - 0.0085, -0.023);
  root.add(peg);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.009, 32, 20), chrome);
  knob.position.set(0, apex - 0.0085, 0.012);
  root.add(knob);

  root.traverse((o) => { if (o.isMesh || o.isInstancedMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { group: root, hook: new THREE.Vector3(0, apex + 0.004, 0), body };
}
