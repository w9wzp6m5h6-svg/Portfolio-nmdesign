/**
 * Accessoires du plateau, construits en géométrie simple (aucun modèle téléchargé) :
 * proportions d'après du vrai matériel (Fresnel 2 kW, pied de caméra, fauteuil de réalisateur,
 * flight case 90 × 60 × 60 cm). Unité : 1 = 1 mètre.
 */
import * as THREE from 'three';

export function materials(env) {
  const std = (o) => new THREE.MeshStandardMaterial({ envMap: env, ...o });
  return {
    matte: std({ color: 0x0e0e10, roughness: 0.78, metalness: 0.1 }),
    graphite: std({ color: 0x1d1e21, roughness: 0.42, metalness: 0.7 }),
    alu: std({ color: 0x9aa0a6, roughness: 0.28, metalness: 1 }),
    brushed: std({ color: 0x5b5f64, roughness: 0.34, metalness: 1 }),
    rubber: std({ color: 0x070707, roughness: 0.92, metalness: 0 }),
    fabric: std({ color: 0x141414, roughness: 0.95, metalness: 0 }),
    wood: std({ color: 0x2a211b, roughness: 0.6, metalness: 0 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x0a0a0c, roughness: 0.05, metalness: 0, transmission: 0, clearcoat: 1, envMap: env }),
    red: std({ color: 0x8c0a12, roughness: 0.3, metalness: 0.6 }),
  };
}

const cyl = (r, h, mat, seg = 16) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat);
const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);

/** Logo plat (relevé sur la photo), fourni par la scène une fois chargé : { light, dark } en HTMLImageElement. */
let LOGO = null;
export const setLogoImages = (imgs) => { LOGO = imgs; };

/** Étiquette dessinée (canvas) : le logo NM Agency, pour le fauteuil et les flight cases. */
export function labelTexture(text = 'NM Agency', { w = 512, h = 160, color = '#d9d6d0', bg = null, tone = 'light', font = 'italic 600 92px "Brush Script MT", cursive' } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  const img = LOGO && LOGO[tone];
  if (img) {
    const ih = h * 0.84, iw = ih * (img.naturalWidth / img.naturalHeight || 1.85);
    g.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
  } else {
    g.fillStyle = color; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 6);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Sac de lest à cheval sur une branche de pied, comme sur tout plateau : deux poches de toile et une sangle. */
function sandbag(mat, a, r, hLeg) {
  const g = new THREE.Group();
  g.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
  g.rotation.y = -(a + Math.PI / 2); // x local perpendiculaire à la branche
  const lobe = new THREE.SphereGeometry(0.1, 12, 8);
  for (const sgn of [-1, 1]) { const m = new THREE.Mesh(lobe, mat); m.scale.set(0.72, 0.55, 1.3); m.position.set(sgn * 0.078, 0.055, 0); g.add(m); }
  const strap = box(0.17, 0.018, 0.08, mat); strap.position.y = Math.max(hLeg, 0.1) + 0.014; g.add(strap);
  return g;
}

/** Trépied à trois branches + colonne ; bag : matériau d'un sac de lest posé sur une branche. */
function legs(height, spread, mat, seg, bag = null) {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const len = Math.hypot(height, spread);
    const leg = cyl(0.016, len, mat, seg);
    leg.position.set(Math.cos(a) * spread / 2, height / 2, Math.sin(a) * spread / 2);
    leg.lookAt(Math.cos(a) * spread, 0, Math.sin(a) * spread);
    leg.rotateX(Math.PI / 2);
    g.add(leg);
  }
  if (bag) g.add(sandbag(bag, Math.PI / 3, spread * 0.84, height * 0.16));
  return g;
}

/** Câble au sol : tube souple qui descend d'un appareil puis serpente vers la coulisse. pts : [[x, y, z], …] dans le repère du plateau. */
export function cable(M, pts, r = 0.011) {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, Math.max(y, r), z)), false, 'centripetal');
  return new THREE.Mesh(new THREE.TubeGeometry(curve, pts.length * 14, r, 6, false), M.rubber);
}

/** Projecteur Fresnel sur pied, coupe-flux ouverts. Renvoie aussi la position de la lentille. */
export function fresnel(M, { height = 2.6, size = 1, seg = 16 } = {}) {
  const g = new THREE.Group();
  g.add(legs(0.9, 1.1, M.graphite, seg, M.fabric));
  const pole = cyl(0.025, height, M.alu, seg); pole.position.y = height / 2 + 0.3; g.add(pole);
  const head = new THREE.Group(); head.position.y = height + 0.35; g.add(head);
  const yoke = box(0.9 * size, 0.04, 0.04, M.graphite); yoke.position.y = -0.05; head.add(yoke);
  const body = cyl(0.3 * size, 0.55 * size, M.matte, seg * 2); body.rotation.x = Math.PI / 2; head.add(body);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3 * size, 0.025, 8, seg * 2), M.brushed); rim.position.z = 0.28 * size; head.add(rim);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.27 * size, seg * 2), new THREE.MeshBasicMaterial({ color: 0xffe2b8 }));
  lens.position.z = 0.281 * size; head.add(lens);
  // coupe-flux
  const door = (w, h, x, y, rx, ry) => {
    const d = box(w, h, 0.01, M.matte); d.position.set(x, y, 0.42 * size); d.rotation.set(rx, ry, 0); head.add(d);
  };
  door(0.56 * size, 0.26 * size, 0, 0.39 * size, -0.7, 0);
  door(0.56 * size, 0.26 * size, 0, -0.39 * size, 0.7, 0);
  door(0.22 * size, 0.5 * size, 0.42 * size, 0, 0, 0.7);
  door(0.22 * size, 0.5 * size, -0.42 * size, 0, 0, -0.7);
  return { group: g, head, lens };
}

/** Boîte à lumière sur pied (face avant émissive). */
export function softbox(M, { height = 2.2, w = 1.1, h = 0.8 } = {}) {
  const g = new THREE.Group();
  g.add(legs(0.8, 1, M.graphite, 12, M.fabric));
  const pole = cyl(0.022, height, M.alu); pole.position.y = height / 2 + 0.3; g.add(pole);
  const head = new THREE.Group(); head.position.y = height + 0.3; g.add(head);
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(Math.max(w, h) * 0.72, 0.12, 0.55, 4, 1, true), M.fabric);
  shell.rotation.set(Math.PI / 2, 0, Math.PI / 4); shell.scale.set(w / h, 1, 1); shell.material.side = THREE.DoubleSide; head.add(shell);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: 0xf4efe6 }));
  face.position.z = 0.28; head.add(face);
  return { group: g, head, face };
}

/** Caméra cinéma sur tête fluide, trépied et chariot de travelling. */
export function cinemaCamera(M, monitorTexture) {
  const g = new THREE.Group();
  const dolly = box(0.9, 0.08, 0.75, M.graphite); dolly.position.y = 0.2; g.add(dolly);
  for (const [x, z] of [[-0.38, -0.3], [0.38, -0.3], [-0.38, 0.3], [0.38, 0.3]]) {
    const w = cyl(0.07, 0.05, M.rubber, 16); w.rotation.z = Math.PI / 2; w.position.set(x, 0.09, z); g.add(w);
  }
  const tri = legs(1.05, 0.7, M.alu, 12); tri.position.y = 0.24; g.add(tri);
  const col = cyl(0.045, 0.3, M.graphite); col.position.y = 1.35; g.add(col);
  const head = new THREE.Group(); head.position.y = 1.55; g.add(head);
  const plate = box(0.22, 0.06, 0.32, M.graphite); head.add(plate);
  const bodyM = box(0.2, 0.22, 0.42, M.matte); bodyM.position.set(0, 0.15, 0); head.add(bodyM);
  const top = box(0.12, 0.05, 0.3, M.graphite); top.position.set(0, 0.29, -0.02); head.add(top);
  const lens = cyl(0.065, 0.32, M.matte, 24); lens.rotation.x = Math.PI / 2; lens.position.set(0, 0.15, -0.36); head.add(lens);
  const ring = cyl(0.072, 0.03, M.brushed, 24); ring.rotation.x = Math.PI / 2; ring.position.set(0, 0.15, -0.3); head.add(ring);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.058, 24), M.glass); glass.position.set(0, 0.15, -0.521); glass.rotation.y = Math.PI; head.add(glass);
  const matte = box(0.26, 0.2, 0.14, M.matte); matte.position.set(0, 0.15, -0.58); head.add(matte);
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.14), new THREE.MeshBasicMaterial({ color: 0x000000 })); hole.position.set(0, 0.15, -0.651); hole.rotation.y = Math.PI; head.add(hole);
  const handle = box(0.03, 0.03, 0.55, M.graphite); handle.position.set(0.11, 0.34, 0.2); handle.rotation.x = -0.15; head.add(handle);
  // viseur électronique, tiges et bague de mise au point, batterie à l'arrière
  const evf = box(0.05, 0.05, 0.12, M.matte); evf.position.set(-0.14, 0.27, 0.12); head.add(evf);
  const cup = cyl(0.027, 0.045, M.rubber, 12); cup.rotation.x = Math.PI / 2; cup.position.set(-0.14, 0.27, 0.2); head.add(cup);
  for (const x of [-0.035, 0.035]) { const rod = cyl(0.0075, 0.62, M.alu, 8); rod.rotation.x = Math.PI / 2; rod.position.set(x, 0.035, -0.2); head.add(rod); }
  const gear = cyl(0.034, 0.022, M.brushed, 20); gear.rotation.z = Math.PI / 2; gear.position.set(0.085, 0.095, -0.33); head.add(gear);
  const knob = cyl(0.018, 0.05, M.rubber, 12); knob.rotation.z = Math.PI / 2; knob.position.set(0.125, 0.095, -0.33); head.add(knob);
  const batt = box(0.13, 0.11, 0.05, M.graphite); batt.position.set(0, 0.15, 0.235); head.add(batt);
  // moniteur de contrôle : affiche le logo, comme sur la photo de référence
  const mon = new THREE.Group(); mon.position.set(-0.17, 0.33, 0.08); mon.rotation.y = 0.5; head.add(mon);
  mon.add(box(0.2, 0.13, 0.03, M.matte));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.11), new THREE.MeshBasicMaterial({ map: monitorTexture, toneMapped: false }));
  screen.position.z = 0.0155; mon.add(screen);
  const tally = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff1a1a, toneMapped: false }));
  tally.position.set(0.08, 0.28, -0.1); head.add(tally);
  return { group: g, head, tally };
}

/** Rails de travelling : deux tubes et des traverses (instanciées). */
export function track(M, length = 9) {
  const g = new THREE.Group();
  for (const z of [-0.31, 0.31]) {
    const r = cyl(0.024, length, M.alu, 12); r.rotation.z = Math.PI / 2; r.position.set(0, 0.055, z); g.add(r);
  }
  const n = Math.floor(length / 0.6);
  const sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.05, 0.85), M.wood, n);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < n; i++) { m4.makeTranslation(-length / 2 + 0.3 + i * 0.6, 0.025, 0); sleepers.setMatrixAt(i, m4); }
  g.add(sleepers);
  return g;
}

/** Fauteuil de réalisateur, dossier brodé NM Agency. */
export function directorChair(M) {
  const g = new THREE.Group();
  const frame = M.wood.clone(); frame.color.set(0x0c0c0c);
  const leg = (x, z, rz) => { const l = cyl(0.016, 1.0, frame, 8); l.position.set(x, 0.42, z); l.rotation.z = rz; g.add(l); };
  leg(-0.25, 0.22, 0.38); leg(0.25, 0.22, -0.38); leg(-0.25, -0.22, -0.38); leg(0.25, -0.22, 0.38);
  for (const z of [-0.22, 0.22]) { const s = cyl(0.014, 0.5, frame, 8); s.rotation.z = Math.PI / 2; s.position.set(0, 0.8, z); g.add(s); }
  const seat = box(0.5, 0.01, 0.44, M.fabric); seat.position.y = 0.8; g.add(seat);
  for (const x of [-0.25, 0.25]) { const p = cyl(0.014, 0.55, frame, 8); p.position.set(x, 1.08, -0.22); g.add(p); }
  const backMat = new THREE.MeshStandardMaterial({ map: labelTexture('NM Agency', { bg: '#121212' }), roughness: 0.95 });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.18), backMat); back.position.set(0, 1.2, -0.21); back.rotation.y = Math.PI; g.add(back);
  const back2 = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.18), backMat); back2.position.set(0, 1.2, -0.23); g.add(back2);
  for (const x of [-0.28, 0.28]) { const a = box(0.04, 0.02, 0.42, frame); a.position.set(x, 0.98, 0); g.add(a); }
  return g;
}

/** Flight case aux coins métalliques, logo NM Agency sur la face avant. */
export function flightCase(M, { w = 0.9, h = 0.6, d = 0.6 } = {}) {
  const g = new THREE.Group();
  const body = box(w, h, d, M.matte); body.position.y = h / 2 + 0.06; g.add(body);
  const edge = (x, y, z, sx, sy, sz) => { const e = box(sx, sy, sz, M.alu); e.position.set(x, y, z); g.add(e); };
  for (const y of [0.06 + 0.01, 0.06 + h - 0.01, 0.06 + h * 0.55]) {
    edge(0, y, d / 2, w + 0.01, 0.02, 0.012); edge(0, y, -d / 2, w + 0.01, 0.02, 0.012);
    edge(w / 2, y, 0, 0.012, 0.02, d + 0.01); edge(-w / 2, y, 0, 0.012, 0.02, d + 0.01);
  }
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) edge(x, 0.06 + h / 2, z, 0.035, h + 0.01, 0.035);
  // une seule étiquette (texture + matériau) partagée par tous les flight cases du plateau
  M.caseLabel ||= new THREE.MeshStandardMaterial({ map: labelTexture('NM Agency', { color: '#bdbab5' }), transparent: true, roughness: 0.6 });
  const label = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.7, w * 0.22), M.caseLabel);
  label.position.set(0, 0.06 + h * 0.3, d / 2 + 0.007); g.add(label);
  for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) for (const z of [-d / 2 + 0.1, d / 2 - 0.1]) {
    const c = cyl(0.04, 0.04, M.rubber, 12); c.rotation.x = Math.PI / 2; c.position.set(x, 0.04, z); g.add(c);
  }
  return g;
}

/** Structure de plateau (truss) : poutres carrées en treillis simplifié, instanciées. */
export function truss(M, segments) {
  const g = new THREE.Group();
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const tubes = [];
  for (const [a, b] of segments) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const len = A.distanceTo(B);
    const dir = B.clone().sub(A).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
    for (const [oy, oz] of [[0.14, 0.14], [0.14, -0.14], [-0.14, 0.14], [-0.14, -0.14]]) {
      const off = new THREE.Vector3(0, oy, oz).applyQuaternion(q);
      tubes.push({ p: A.clone().add(B).multiplyScalar(0.5).add(off), q, s: new THREE.Vector3(len, 0.035, 0.035) });
    }
    const n = Math.max(2, Math.round(len / 0.5));
    for (let i = 0; i <= n; i++) {
      const p = A.clone().lerp(B, i / n);
      for (const [oy, oz, sy, sz] of [[0.14, 0, 0.02, 0.28], [-0.14, 0, 0.02, 0.28], [0, 0.14, 0.28, 0.02], [0, -0.14, 0.28, 0.02]]) {
        tubes.push({ p: p.clone().add(new THREE.Vector3(0, oy, oz).applyQuaternion(q)), q, s: new THREE.Vector3(0.02, sy, sz) });
      }
    }
  }
  const inst = new THREE.InstancedMesh(geo, M.alu, tubes.length);
  const m4 = new THREE.Matrix4();
  tubes.forEach((t, i) => { m4.compose(t.p, t.q, t.s); inst.setMatrixAt(i, m4); });
  g.add(inst);
  return g;
}
