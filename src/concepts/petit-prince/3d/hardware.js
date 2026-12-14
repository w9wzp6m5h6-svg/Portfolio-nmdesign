/**
 * PETIT PRINCE — quincaillerie chromée procédurale : cintre, cordons et ferrets, œillets, tirette,
 * et les huit pièces du hero (œillet, ferret, stop-cordon, bouton-pression, tirette,
 * mousqueton, anneau brisé, chaîne à billes). Tout est construit en code, unités en mètres.
 */
import * as THREE from 'three';

export function chromeMaterial(opts = {}) {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(opts.color ?? '#eef0f3'),
    metalness: 1,
    roughness: opts.roughness ?? 0.07,
    clearcoat: opts.clearcoat ?? 0.4,
    clearcoatRoughness: 0.05,
    envMapIntensity: opts.env ?? 1.25,
  });
}

/** Zamak brut (alliage brossé, légèrement plus chaud que le chrome). */
export function zamakMaterial() {
  return new THREE.MeshPhysicalMaterial({ color: '#c9c6c0', metalness: 1, roughness: 0.32, envMapIntensity: 1.1 });
}

const curve = (pts, closed = false) => new THREE.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p))), closed, 'centripetal');

/* ------------------------------------------------------------------ */
/* Cintre                                                              */
/* ------------------------------------------------------------------ */

export function hanger(path, mat = chromeMaterial()) {
  const g = new THREE.Group();
  const arc = curve(path.map(([x, y, z]) => [x, y, z]));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(arc, 96, 0.0068, 16, false), mat));
  // embouts arrondis
  for (const p of [path[0], path[path.length - 1]]) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 24, 16), mat);
    s.position.set(...p);
    g.add(s);
  }
  // col du crochet : tige torsadée puis crochet ouvert
  const hook = [];
  hook.push([0, 0, 0], [0, 0.03, 0], [0, 0.07, 0]);
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI * (1 + (i / 24) * 1.35);
    hook.push([0.034 + Math.cos(a) * 0.034, 0.105 + Math.sin(a) * -0.034 + 0.0, 0]);
  }
  const hk = curve(hook.map(([x, y, z], i) => (i < 3 ? [x, y, z] : [x - 0.0, y, z])));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(hk, 120, 0.0042, 12, false), mat));
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 16, 12), mat);
  tip.position.copy(hk.getPoint(1));
  g.add(tip);
  return g;
}

/* ------------------------------------------------------------------ */
/* Cordons de capuche                                                  */
/* ------------------------------------------------------------------ */

export function aglet(mat = chromeMaterial(), len = 0.034, r = 0.0042) {
  const pts = [];
  pts.push(new THREE.Vector2(0, 0));
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; pts.push(new THREE.Vector2(Math.sin(a) * r * 0.9, r * 0.9 - Math.cos(a) * r * 0.9)); }
  pts.push(new THREE.Vector2(r, len * 0.2), new THREE.Vector2(r * 1.06, len * 0.55), new THREE.Vector2(r, len * 0.9), new THREE.Vector2(r * 0.86, len), new THREE.Vector2(0, len));
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 32), mat);
  return m;
}

export function eyelet(mat = chromeMaterial(), r = 0.0068) {
  const g = new THREE.Group();
  const t = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.38, 16, 40), mat);
  g.add(t);
  return g;
}

/**
 * Deux cordons qui tombent des œillets (points d'accroche du vêtement), légèrement écartés.
 */
export function hoodCords(points, { length = 0.34, color = '#1b1c1f', mat = chromeMaterial(), sway = 0 } = {}) {
  const g = new THREE.Group();
  const cordMat = new THREE.MeshStandardMaterial({ color, roughness: 0.85 });
  points.forEach((p, k) => {
    const side = k === 0 ? -1 : 1;
    const a = new THREE.Vector3(...p);
    const pts = [a.clone().add(new THREE.Vector3(0, 0.004, -0.006)), a.clone().add(new THREE.Vector3(side * 0.004, -0.03, 0.012))];
    for (let i = 1; i <= 6; i++) {
      const t = i / 6;
      pts.push(a.clone().add(new THREE.Vector3(side * (0.006 + t * 0.012) + Math.sin(t * 3 + sway) * 0.004 * side, -0.03 - t * length, 0.016 + Math.sin(t * Math.PI) * 0.01)));
    }
    const c = curve(pts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(c, 80, 0.0034, 10, false), cordMat);
    tube.castShadow = true;
    g.add(tube);
    const end = c.getPoint(1), dir = c.getTangent(1);
    const ag = aglet(mat);
    ag.position.copy(end).addScaledVector(dir, -0.004);
    ag.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().negate());
    ag.castShadow = true;
    g.add(ag);
    const ey = eyelet(mat);
    ey.position.copy(a);
    ey.lookAt(a.clone().add(new THREE.Vector3(side * 0.2, 0.15, 1)));
    g.add(ey);
  });
  return g;
}

/* ------------------------------------------------------------------ */
/* Tirette de fermeture                                                */
/* ------------------------------------------------------------------ */

function roundedSlab(w, h, d, r) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return s;
}

export function zipPuller(mat = chromeMaterial(), { slot = true } = {}) {
  const g = new THREE.Group();
  const s = roundedSlab(0.013, 0.036, 0, 0.0055);
  if (slot) {
    const hole = roundedSlab(0.005, 0.014, 0, 0.0025);
    hole.getPoints().forEach((p) => (p.y -= 0.007));
    const h = new THREE.Path(roundedSlab(0.005, 0.012, 0, 0.0024).getPoints().map((p) => new THREE.Vector2(p.x, p.y - 0.008)));
    s.holes.push(h);
  }
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.0022, bevelEnabled: true, bevelThickness: 0.0009, bevelSize: 0.0008, bevelSegments: 4, curveSegments: 16 });
  geo.translate(0, -0.018, -0.0011);
  g.add(new THREE.Mesh(geo, mat));
  const slider = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.012, 0.006), mat);
  slider.geometry.translate(0, 0.004, 0);
  g.add(slider);
  return g;
}

/* ------------------------------------------------------------------ */
/* Pièces du hero                                                      */
/* ------------------------------------------------------------------ */

function snapButton(mat) {
  const pts = [new THREE.Vector2(0, 0)];
  const R = 0.016;
  pts.push(new THREE.Vector2(R * 0.98, 0), new THREE.Vector2(R, 0.0012), new THREE.Vector2(R * 0.96, 0.0026));
  for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI / 2; pts.push(new THREE.Vector2(R * 0.9 * Math.cos(a), 0.0026 + 0.0055 * Math.sin(a))); }
  return new THREE.Mesh(new THREE.LatheGeometry(pts, 48), mat);
}

function cordLock(mat) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.016, 8, 24), mat);
  body.scale.set(1, 1, 0.62);
  g.add(body);
  const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.01, 24), mat);
  btn.position.y = 0.021;
  g.add(btn);
  const hole = new THREE.Mesh(new THREE.TorusGeometry(0.0042, 0.0013, 10, 24), mat);
  hole.position.z = 0.0072;
  g.add(hole);
  return g;
}

export function carabiner(mat, { closed = false } = {}) {
  // contour en D, tube de 3 mm, doigt légèrement entrouvert
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const x = Math.cos(a) * 0.017 * (Math.cos(a) > 0 ? 1 : 0.82);
    const y = Math.sin(a) * 0.03;
    pts.push(new THREE.Vector3(x, y, 0));
  }
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve(pts.slice(0, 34)), 120, 0.0032, 14, false), mat));
  const gate = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.0026, closed ? 0.0262 : 0.026, 14), mat);
  if (closed) {
    // doigt fermé : relie exactement les deux extrémités de l'arc
    const p0 = pts[33], p1 = pts[40];
    gate.position.set((p0.x + p1.x) / 2, (p0.y + p1.y) / 2, 0);
    gate.scale.y = p0.distanceTo(p1) / 0.0262;
    gate.rotation.z = Math.atan2(p1.y - p0.y, p1.x - p0.x) - Math.PI / 2;
    g.add(gate);
    return g;
  }
  gate.position.set(0.0142, 0.004, 0.001);
  gate.rotation.z = 0.08;
  g.add(gate);
  return g;
}

function splitRing(mat) {
  const pts = [];
  const turns = 1.9, R = 0.016;
  for (let i = 0; i <= 160; i++) { const t = i / 160; const a = t * turns * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R, (t - 0.5) * 0.0032)); }
  const geo = new THREE.TubeGeometry(curve(pts), 320, 0.0014, 8, false);
  geo.scale(1, 1, 1);
  const m = new THREE.Mesh(geo, mat);
  m.scale.set(1, 1, 1);
  // section plate : on écrase le tube
  const flat = new THREE.Group();
  m.scale.z = 0.6;
  flat.add(m);
  return flat;
}

function ballChain(mat) {
  const g = new THREE.Group();
  const n = 16;
  const ball = new THREE.SphereGeometry(0.0034, 18, 12);
  const link = new THREE.CylinderGeometry(0.0009, 0.0009, 0.004, 8);
  const pts = [];
  for (let i = 0; i < n; i++) { const t = i / (n - 1); pts.push(new THREE.Vector3((t - 0.5) * 0.09, -Math.sin(t * Math.PI) * 0.03, Math.sin(t * 6) * 0.004)); }
  const c = curve(pts);
  const N = 22;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const b = new THREE.Mesh(ball, mat);
    b.position.copy(c.getPoint(t));
    g.add(b);
    if (i < N - 1) {
      const l = new THREE.Mesh(link, mat);
      const p0 = c.getPoint(t), p1 = c.getPoint((i + 1) / (N - 1));
      l.position.copy(p0).lerp(p1, 0.5);
      l.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p1.clone().sub(p0).normalize());
      g.add(l);
    }
  }
  return g;
}

function bigEyelet(mat) {
  const pts = [];
  const r0 = 0.0085, r1 = 0.016;
  pts.push(new THREE.Vector2(r0, -0.002), new THREE.Vector2(r0, 0.0028));
  for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; pts.push(new THREE.Vector2(r0 + (r1 - r0) * (1 - Math.cos(a)) / 2, 0.0028 + Math.sin(a) * 0.0024)); }
  pts.push(new THREE.Vector2(r1, 0.0012), new THREE.Vector2(r1 * 0.96, 0));
  return new THREE.Mesh(new THREE.LatheGeometry(pts, 56), mat);
}

/** Les huit pièces du hero, chacune centrée et à l'échelle réelle (×k pour la scène). */
export const HERO_PIECES = [
  { id: 'oeillet', label: 'Œillet', make: bigEyelet },
  { id: 'ferret', label: 'Ferret', make: (m) => { const a = aglet(m, 0.05, 0.006); a.geometry.translate(0, -0.025, 0); return a; } },
  { id: 'stop-cordon', label: 'Stop-cordon', make: cordLock },
  { id: 'bouton-pression', label: 'Bouton-pression', make: snapButton },
  { id: 'tirette', label: 'Tirette', make: (m) => zipPuller(m) },
  { id: 'mousqueton', label: 'Mousqueton', make: carabiner },
  { id: 'anneau-brise', label: 'Anneau brisé', make: splitRing },
  { id: 'chaine-a-billes', label: 'Chaîne à billes', make: ballChain },
];

export function heroPiece(id, mat = chromeMaterial()) {
  const p = HERO_PIECES.find((x) => x.id === id);
  const obj = p.make(mat);
  obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  return obj;
}
