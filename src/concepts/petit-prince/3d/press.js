/**
 * PETIT PRINCE® — la presse de l'ouverture.
 *
 * Presse hydraulique à quatre colonnes construite en code (unités : mètres, sol en y = 0,
 * face avant vers +z) : bâti en acier peint, colonnes et tige de vérin chromées, plateau mobile
 * à bandes rouge/noir, vérin et flexibles, manomètre dont l'aiguille suit l'effort, gyrophare,
 * pupitre à commande bimanuelle et marquage au pochoir « PETIT PRINCE® — PRESSE 001 ».
 *
 * Sur la table : le T-shirt ivoire siglé (vêtement simulé, couché et froissé). Quand le plateau
 * descend, chaque sommet est plafonné sous le plateau (minimum doux) et le tissu s'étale :
 * les plis s'écrasent progressivement, la déformation est conservée à la remontée.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { loadGarment, buildGarmentMesh } from './garment.js';
import { SPECS } from './specs.js';
import { chromeMaterial } from './hardware.js';
import { drawWordmark, drawCrown, FONTS } from '../brand.js';

export const PRESS = {
  bed: 0.92,        // dessus de la table
  top: 2.55,        // dessous de la traverse haute
  rest: 1.95,       // plateau au repos (dessous)
  colX: 0.6, colZ: 0.38,
};

const paint = (color, rough = 0.55, metal = 0.55) => new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: metal, clearcoat: 0.25, clearcoatRoughness: 0.6 });

/** Texture « acier peint, arêtes usées » + pochoir optionnel. */
function steelTexture(w, h, { base = '#1b1c1e', stencil = null, stripes = false } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  // voile et rayures fines
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(255,255,255,${rnd() * 0.025})`;
    g.fillRect(rnd() * w, rnd() * h, rnd() * w * 0.3, rnd() * 2 + 0.5);
  }
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(0,0,0,${0.05 + rnd() * 0.12})`;
    const r = rnd() * 18 + 4;
    g.beginPath(); g.ellipse(rnd() * w, rnd() * h, r * 2.5, r, rnd() * 3, 0, Math.PI * 2); g.fill();
  }
  if (stripes) {
    // bandes de sécurité rouge / noir (palette de la marque)
    const sw = h * 1.1;
    for (let x = -h; x < w + h; x += sw * 2) {
      g.fillStyle = '#7d1723';
      g.beginPath(); g.moveTo(x, h); g.lineTo(x + sw, h); g.lineTo(x + sw + h, 0); g.lineTo(x + h, 0); g.closePath(); g.fill();
    }
    g.fillStyle = 'rgba(0,0,0,0.25)';
    for (let i = 0; i < 40; i++) g.fillRect(rnd() * w, rnd() * h, rnd() * 30, 2);
  }
  if (stencil) {
    g.save();
    g.translate(w / 2, h / 2);
    g.fillStyle = g.strokeStyle = 'rgba(226,214,196,0.86)';
    const size = h * 0.2;
    const ww = drawWordmark(g, size);
    g.font = `600 ${size * 0.42}px ${FONTS.word}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(stencil, 0, size * 1.25);
    g.translate(0, -size * 1.45);
    drawCrown(g, ww * 0.12, { line: 0.08 });
    g.restore();
    // pochoir usé : petites lacunes
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * 0.5})`; g.fillRect(rnd() * w, rnd() * h, rnd() * 5, rnd() * 2); }
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = base; // le fond reste opaque
    g.globalCompositeOperation = 'destination-over'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Cadran du manomètre (0 → 400 bar graduations, zone rouge). */
function gaugeTexture() {
  const S = 512, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.translate(S / 2, S / 2);
  g.fillStyle = '#e7dfd0'; g.beginPath(); g.arc(0, 0, S * 0.48, 0, Math.PI * 2); g.fill();
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
  g.strokeStyle = '#941F2B'; g.lineWidth = S * 0.05;
  g.beginPath(); g.arc(0, 0, S * 0.36, a0 + (a1 - a0) * 0.75, a1); g.stroke();
  g.strokeStyle = '#121212';
  for (let i = 0; i <= 40; i++) {
    const a = a0 + ((a1 - a0) * i) / 40, big = i % 5 === 0;
    g.lineWidth = big ? 5 : 2;
    g.beginPath(); g.moveTo(Math.cos(a) * S * (big ? 0.31 : 0.35), Math.sin(a) * S * (big ? 0.31 : 0.35)); g.lineTo(Math.cos(a) * S * 0.4, Math.sin(a) * S * 0.4); g.stroke();
  }
  g.fillStyle = '#121212';
  g.font = `600 ${S * 0.07}px ${FONTS.word}`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i <= 4; i++) {
    const a = a0 + ((a1 - a0) * i) / 4;
    g.fillText(String(i * 100), Math.cos(a) * S * 0.23, Math.sin(a) * S * 0.23);
  }
  g.font = `500 ${S * 0.055}px ${FONTS.word}`;
  g.fillText('bar', 0, S * 0.2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ------------------------------------------------------------------ */
/* T-shirt couché, froissé, puis pressé                                 */
/* ------------------------------------------------------------------ */

function crumpleField(seed = 3) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const folds = Array.from({ length: 9 }, () => {
    const a = rnd() * Math.PI;
    return { dx: Math.cos(a), dz: Math.sin(a), k: 9 + rnd() * 16, ph: rnd() * 6.28, amp: 0.012 + rnd() * 0.02 };
  });
  return (x, z) => {
    let h = 0;
    for (const f of folds) h += f.amp * Math.pow(Math.max(0, Math.sin((x * f.dx + z * f.dz) * f.k + f.ph)), 1.6);
    // bourrelet central : le tissu a été jeté en tas
    h += 0.03 * Math.exp(-((x * x) / 0.05 + ((z - 0.02) * (z - 0.02)) / 0.07));
    return h;
  };
}

/** Prépare le T-shirt couché sur la table ; renvoie { mesh, press(yPlatenBottom) }. */
async function buildTee(base, opts) {
  const data = await loadGarment('tee', base);
  const mesh = buildGarmentMesh(data, SPECS['press-tee'](), { texture: opts.texture ?? 1024, anisotropy: opts.anisotropy ?? 4 });
  const pos = mesh.geometry.attributes.position;
  const n = pos.count;
  const flat = new Float32Array(n * 3);   // position couchée, sans plis
  const crumple = new Float32Array(n);    // hauteur des plis
  const cur = new Float32Array(n);        // hauteur actuelle des plis (ne remonte jamais)
  const field = crumpleField();
  const box = new THREE.Box3().setFromBufferAttribute(pos);
  const zmid = (box.min.z + box.max.z) / 2;
  const ymid = (box.min.y + box.max.y) / 2;
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    // couché à plat : l'encolure vers le fond (-z), le devant vers le haut
    const X = x * 0.96, Z = -(y - ymid) * 0.96;
    const layer = (z - zmid) * 0.18 + 0.012; // devant au-dessus du dos
    flat[3 * i] = X; flat[3 * i + 1] = Math.max(0.002, layer); flat[3 * i + 2] = Z;
    crumple[i] = field(X, Z);
    cur[i] = crumple[i];
  }
  const apply = (ceil) => {
    for (let i = 0; i < n; i++) {
      const fx = flat[3 * i], fy = flat[3 * i + 1], fz = flat[3 * i + 2];
      const room = Math.max(0, ceil - fy);
      // minimum doux : les sommets des plis s'aplatissent les premiers
      const c = cur[i], k = 0.008;
      const h = room <= 0 ? 0 : -k * Math.log(Math.exp(-c / k) + Math.exp(-room / k));
      cur[i] = Math.min(cur[i], Math.max(0, h));
      const crushed = 1 - cur[i] / (crumple[i] + 1e-6); // 0 = intact, 1 = écrasé
      const spread = 1 + 0.06 * crushed * Math.min(1, crumple[i] / 0.02);
      pos.setXYZ(i, fx * spread, fy + cur[i], fz * spread);
    }
    pos.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
  };
  apply(10);
  mesh.geometry.computeBoundingSphere();
  return { mesh, apply, reset: () => { cur.set(crumple); apply(10); } };
}

/* ------------------------------------------------------------------ */
/* La presse                                                            */
/* ------------------------------------------------------------------ */

export async function buildPress({ base, lite = false, chrome = chromeMaterial({ roughness: 0.16 }) } = {}) {
  const g = new THREE.Group();
  g.name = 'presse';
  const steel = paint('#ffffff', 0.62, 0.45);
  steel.map = steelTexture(512, 256);
  const steelDark = paint('#121314', 0.5, 0.6);
  const bolster = paint('#4a4c50', 0.38, 0.85);
  const rubber = new THREE.MeshStandardMaterial({ color: '#0c0c0d', roughness: 0.75 });
  const add = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const rbox = (w, h, d, r = 0.02) => new RoundedBoxGeometry(w, h, d, 2, r);

  // bâti bas et table
  add(rbox(1.5, PRESS.bed - 0.06, 1.0, 0.03), steel, 0, (PRESS.bed - 0.06) / 2, 0);
  add(rbox(1.36, 0.06, 0.9, 0.01), bolster, 0, PRESS.bed - 0.03, 0);
  // rainures en T de la table
  for (const x of [-0.42, 0, 0.42]) add(new THREE.BoxGeometry(0.03, 0.004, 0.9), steelDark, x, PRESS.bed + 0.001, 0);
  // socle et patins
  add(rbox(1.62, 0.08, 1.1, 0.02), steelDark, 0, 0.04, 0);

  // colonnes chromées
  const colH = PRESS.top - PRESS.bed;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.05, 0.05, colH, 32), chrome, sx * PRESS.colX, PRESS.bed + colH / 2, sz * PRESS.colZ);
    add(new THREE.CylinderGeometry(0.085, 0.085, 0.05, 32), steelDark, sx * PRESS.colX, PRESS.bed + 0.025, sz * PRESS.colZ);
    add(new THREE.CylinderGeometry(0.085, 0.085, 0.05, 32), steelDark, sx * PRESS.colX, PRESS.top - 0.025, sz * PRESS.colZ);
  }

  // traverse haute, marquée au pochoir
  const head = paint('#ffffff', 0.6, 0.45);
  head.map = steelTexture(1024, 288, { stencil: 'PRESSE 001 — DROP 001' });
  const headMats = [steel, steel, steel, steel, head, steel];
  add(rbox(1.5, 0.42, 1.0, 0.03), headMats, 0, PRESS.top + 0.21, 0);

  // vérin : corps, brides, tirants
  const cylTop = PRESS.top + 0.42;
  add(new THREE.CylinderGeometry(0.22, 0.22, 0.62, 40), steelDark, 0, cylTop + 0.31, 0);
  for (const y of [cylTop + 0.03, cylTop + 0.6]) add(new THREE.CylinderGeometry(0.27, 0.27, 0.06, 40), steel, 0, y, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    add(new THREE.CylinderGeometry(0.012, 0.012, 0.62, 10), chrome, Math.cos(a) * 0.245, cylTop + 0.31, Math.sin(a) * 0.245);
  }
  // flexibles hydrauliques jusqu'à la centrale (au sol, à droite)
  const hose = (pts) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 80, 0.022, 10), rubber, 0, 0, 0);
  hose([[0.18, cylTop + 0.5, 0.12], [0.45, cylTop + 0.62, 0.15], [0.95, cylTop + 0.2, 0.2], [1.15, 1.4, 0.25], [1.2, 0.85, 0.2]]);
  hose([[0.18, cylTop + 0.12, -0.12], [0.5, cylTop + 0.05, -0.2], [1.0, 2.2, -0.15], [1.28, 1.2, -0.1], [1.3, 0.85, -0.05]]);
  // centrale hydraulique + manomètre
  add(rbox(0.5, 0.8, 0.6, 0.02), steel, 1.25, 0.4, 0);
  add(new THREE.CylinderGeometry(0.14, 0.14, 0.3, 24), steelDark, 1.25, 0.95, -0.05).rotation.z = Math.PI / 2;
  const gauge = new THREE.Group();
  gauge.position.set(1.25, 0.62, 0.305);
  g.add(gauge);
  add(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 40), chrome, 0, 0, 0, gauge).rotation.x = Math.PI / 2;
  const dial = add(new THREE.CircleGeometry(0.095, 48), new THREE.MeshStandardMaterial({ map: gaugeTexture(), roughness: 0.4 }), 0, 0, 0.021, gauge);
  dial.castShadow = false;
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.08, 0.003), new THREE.MeshStandardMaterial({ color: '#941F2B', roughness: 0.4 }));
  needle.geometry.translate(0, 0.03, 0);
  needle.position.z = 0.026;
  gauge.add(needle);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.1, 48), new THREE.MeshPhysicalMaterial({ color: '#ffffff', transmission: lite ? 0 : 0.95, transparent: true, opacity: lite ? 0.12 : 1, roughness: 0.04, thickness: 0.004 }));
  glass.position.z = 0.03;
  gauge.add(glass);

  // pupitre de commande bimanuelle (à gauche)
  const desk = new THREE.Group();
  desk.position.set(-1.25, 0, 0.25);
  g.add(desk);
  add(new THREE.CylinderGeometry(0.04, 0.05, 1.0, 16), steelDark, 0, 0.5, 0, desk);
  add(rbox(0.46, 0.12, 0.26, 0.015), steel, 0, 1.04, 0, desk).rotation.x = 0.35;
  const btnMat = new THREE.MeshStandardMaterial({ color: '#941F2B', roughness: 0.35, emissive: '#3a0509', emissiveIntensity: 0.4 });
  for (const x of [-0.13, 0.13]) { const b = add(new THREE.CylinderGeometry(0.04, 0.045, 0.04, 28), btnMat, x, 1.1, 0.03, desk); b.rotation.x = 0.35; }

  // gyrophare sur la traverse
  const beaconMat = new THREE.MeshStandardMaterial({ color: '#6b0f19', emissive: '#ff1f35', emissiveIntensity: 0, roughness: 0.3, transparent: true, opacity: 0.92 });
  add(new THREE.CylinderGeometry(0.05, 0.06, 0.05, 20), steelDark, 0.55, PRESS.top + 0.445, 0.3);
  const beacon = add(new THREE.CylinderGeometry(0.045, 0.045, 0.09, 20), beaconMat, 0.55, PRESS.top + 0.515, 0.3);
  beacon.castShadow = false;
  const beaconLight = new THREE.PointLight('#ff2338', 0, 4.5, 2);
  beaconLight.position.set(0.55, PRESS.top + 0.62, 0.42);
  g.add(beaconLight);

  // plateau mobile + tige de vérin + bagues de guidage
  const platen = new THREE.Group();
  g.add(platen);
  const platenMat = paint('#ffffff', 0.55, 0.5);
  platenMat.map = steelTexture(1024, 96, { stripes: true, base: '#141516' });
  const plateFront = [steel, steel, steel, steel, platenMat, steel];
  add(rbox(1.3, 0.14, 0.86, 0.015), plateFront, 0, 0.07, 0, platen);
  add(new THREE.BoxGeometry(1.2, 0.012, 0.78), bolster, 0, -0.004, 0, platen); // semelle polie
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.CylinderGeometry(0.08, 0.08, 0.18, 28), steelDark, sx * PRESS.colX, 0.07, sz * PRESS.colZ, platen);
  const rod = add(new THREE.CylinderGeometry(0.09, 0.09, 1, 36), chrome, 0, 0, 0);

  const setPlaten = (yBottom) => {
    platen.position.y = yBottom + 0.01;
    const yTop = yBottom + 0.15;
    const len = PRESS.top + 0.04 - yTop;
    rod.scale.y = Math.max(0.01, len);
    rod.position.y = yTop + len / 2;
  };
  setPlaten(PRESS.rest);

  // T-shirt
  const tee = await buildTee(base, { texture: lite ? 1024 : 2048 });
  tee.mesh.position.set(0, PRESS.bed, 0.02);
  tee.mesh.rotation.y = 0.08;
  g.add(tee.mesh);

  return {
    group: g,
    platen,
    tee,
    /** yBottom : dessous du plateau (m). Écrase le T-shirt et met à jour le manomètre. */
    setPlaten(yBottom) {
      setPlaten(yBottom);
      tee.apply(yBottom - PRESS.bed - 0.004);
      const force = THREE.MathUtils.clamp(1 - (yBottom - PRESS.bed - 0.004) / 0.08, 0, 1);
      // 0 bar en bas à gauche, l'aiguille monte jusqu'à ~300 bar à l'écrasement
      needle.rotation.z = Math.PI * 0.75 - force * 0.78 * Math.PI * 1.5;
    },
    /** 0 = éteint, 1 = gyrophare allumé (pulsation gérée par l'appelant). */
    setBeacon(k) {
      beaconMat.emissiveIntensity = 2.6 * k;
      beaconLight.intensity = 4 * k;
    },
    reset() { tee.reset(); setPlaten(PRESS.rest); },
  };
}
