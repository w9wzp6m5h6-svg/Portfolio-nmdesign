/**
 * PETIT PRINCE® — métal et accessoires procéduraux du Drop 001 (unités : mètres) :
 * cintres de portant, cintre à pinces, support de casquette, cordons et ferrets, œillets,
 * et la tirette « couronne » de la veste (détail de la planche : cadre en nickel brossé biseauté).
 */
import * as THREE from 'three';
import { CROWN } from '../brand.js';

export function chromeMaterial(opts = {}) {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(opts.color ?? '#eceef1'),
    metalness: 1,
    roughness: opts.roughness ?? 0.12,
    clearcoat: opts.clearcoat ?? 0.3,
    clearcoatRoughness: 0.08,
    envMapIntensity: opts.env ?? 1.2,
  });
}

/** Nickel brossé, un peu patiné (tirette, ferrets, dents de fermeture). */
export function nickelMaterial() {
  return new THREE.MeshPhysicalMaterial({ color: '#c4c2bd', metalness: 1, roughness: 0.34, envMapIntensity: 1.15 });
}

/** Acier noirci (structures, tringle) */
export function steelMaterial(opts = {}) {
  return new THREE.MeshPhysicalMaterial({ color: opts.color ?? '#2a2b2d', metalness: 0.9, roughness: opts.roughness ?? 0.42, envMapIntensity: 0.9 });
}

const curve = (pts, closed = false) => new THREE.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p))), closed, 'centripetal');

/* ------------------------------------------------------------------ */
/* Cintres                                                             */
/* ------------------------------------------------------------------ */

/** Le crochet est dans le plan YZ : il enserre une tringle parallèle aux épaules (vêtement de face). */
export const HOOK = { top: 0.1348, z: -0.034 };

// `neck` allonge la tige (crochet de boutique à col haut) : utile quand la capuche dépasse le cintre
function hook(mat, neck = 0) {
  const pts = [[0, 0, 0], [0, 0.03, 0], [0, 0.07 + neck, 0]];
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI * (1 + (i / 24) * 1.35);
    pts.push([0, 0.105 + neck + Math.sin(a) * -0.034, -(0.034 + Math.cos(a) * 0.034)]);
  }
  const hk = curve(pts);
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.TubeGeometry(hk, 120, 0.0042, 12, false), mat));
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 16, 12), mat);
  tip.position.copy(hk.getPoint(1));
  g.add(tip);
  return g;
}

/** Cintre d'épaules (chemin issu de la cuisson du vêtement), crochet face. */
export function hanger(path, mat = chromeMaterial(), neck = 0) {
  const g = new THREE.Group();
  const arc = curve(path);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(arc, 96, 0.0068, 16, false), mat));
  for (const p of [path[0], path[path.length - 1]]) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 24, 16), mat);
    s.position.set(...p);
    g.add(s);
  }
  g.add(hook(mat, neck));
  return g;
}

/** Cintre à pinces pour le pantalon : barre droite, deux pinces aux points d'attache. */
export function clipHanger(clips, mat = chromeMaterial()) {
  const g = new THREE.Group();
  const y = 0.03;
  const xs = clips.map((c) => c[0]);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, Math.max(...xs) - Math.min(...xs) + 0.05, 20), mat);
  bar.rotation.z = Math.PI / 2;
  bar.position.y = y;
  g.add(bar);
  for (const [x] of clips) {
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.05, 0.012, 1, 1, 1), mat);
    clip.position.set(x, y - 0.012, 0);
    g.add(clip);
    const spring = new THREE.Mesh(new THREE.TorusGeometry(0.007, 0.0018, 8, 20), mat);
    spring.position.set(x, y + 0.002, 0);
    spring.rotation.y = Math.PI / 2;
    g.add(spring);
  }
  const hk = hook(mat);
  hk.position.y = y;
  g.add(hk);
  g.userData.hookTop = HOOK.top + y;
  return g;
}

/**
 * Support de casquette suspendu : crochet, tige, calotte d'appui (la casquette s'y pose
 * comme sur une tête). La base de la casquette est en y = -drop.
 */
export function capHanger(mat = chromeMaterial(), drop = 0.2) {
  const g = new THREE.Group();
  g.add(hook(mat));
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, drop - 0.1, 12), mat);
  rod.position.y = -(drop - 0.1) / 2;
  g.add(rod);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.075, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.6 }));
  dome.scale.set(1.05, 1.25, 1.2);
  dome.position.y = -drop + 0.025;
  g.add(dome);
  return g;
}

/* ------------------------------------------------------------------ */
/* Cordons                                                             */
/* ------------------------------------------------------------------ */

export function aglet(mat = nickelMaterial(), len = 0.03, r = 0.0042) {
  const pts = [new THREE.Vector2(0, 0)];
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; pts.push(new THREE.Vector2(Math.sin(a) * r * 0.9, r * 0.9 - Math.cos(a) * r * 0.9)); }
  pts.push(new THREE.Vector2(r, len * 0.2), new THREE.Vector2(r * 1.06, len * 0.55), new THREE.Vector2(r, len * 0.9), new THREE.Vector2(r * 0.86, len), new THREE.Vector2(0, len));
  return new THREE.Mesh(new THREE.LatheGeometry(pts, 24), mat);
}

export function eyelet(mat = nickelMaterial(), r = 0.0062) {
  return new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.38, 12, 32), mat);
}

/**
 * Deux cordons qui tombent de leurs œillets (points d'accroche du vêtement), légèrement écartés.
 * opts.out : direction « vers l'extérieur » du vêtement au point d'accroche (z par défaut).
 */
export function cords(points, { length = 0.32, color = '#d9d1c3', mat = nickelMaterial(), radius = 0.0034, eyelets = true, spread = 1 } = {}) {
  const g = new THREE.Group();
  const cordMat = new THREE.MeshStandardMaterial({ color, roughness: 0.82 });
  points.forEach((p, k) => {
    const side = k === 0 ? -1 : 1;
    const a = new THREE.Vector3(...p);
    const pts = [a.clone().add(new THREE.Vector3(0, 0.004, -0.006)), a.clone().add(new THREE.Vector3(side * 0.004 * spread, -0.03, 0.012))];
    for (let i = 1; i <= 6; i++) {
      const t = i / 6;
      pts.push(a.clone().add(new THREE.Vector3(side * (0.006 + t * 0.012) * spread + Math.sin(t * 3) * 0.004 * side, -0.03 - t * length, 0.016 + Math.sin(t * Math.PI) * 0.01)));
    }
    const c = curve(pts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(c, 64, radius, 10, false), cordMat);
    tube.castShadow = true;
    g.add(tube);
    const end = c.getPoint(1), dir = c.getTangent(1);
    const ag = aglet(mat);
    ag.position.copy(end).addScaledVector(dir, -0.004);
    ag.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().negate());
    ag.castShadow = true;
    g.add(ag);
    if (eyelets) {
      const ey = eyelet(mat);
      ey.position.copy(a);
      ey.lookAt(a.clone().add(new THREE.Vector3(side * 0.2, 0.15, 1)));
      g.add(ey);
    }
  });
  return g;
}

/* ------------------------------------------------------------------ */
/* Tirette couronne                                                    */
/* ------------------------------------------------------------------ */

/** Décalage d'un polygone vers l'intérieur (intersection des côtés décalés). */
function insetPolygon(pts, d) {
  const n = pts.length;
  // orientation : aire signée
  let area = 0;
  for (let i = 0; i < n; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % n]; area += x0 * y1 - x1 * y0; }
  const s = area > 0 ? 1 : -1;
  const lines = pts.map((p, i) => {
    const q = pts[(i + 1) % n];
    const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy);
    const nx = (-dy / l) * s, ny = (dx / l) * s; // normale intérieure
    return { p: [p[0] + nx * d, p[1] + ny * d], d: [dx, dy] };
  });
  return lines.map((L1, i) => {
    const L0 = lines[(i - 1 + n) % n];
    const den = L0.d[0] * L1.d[1] - L0.d[1] * L1.d[0];
    const t = ((L1.p[0] - L0.p[0]) * L1.d[1] - (L1.p[1] - L0.p[1]) * L1.d[0]) / den;
    return [L0.p[0] + L0.d[0] * t, L0.p[1] + L0.d[1] * t];
  });
}

/**
 * Tirette : curseur à anse + couronne ajourée (cadre biseauté) suspendue par la pointe centrale.
 * Origine : haut du curseur ; la tirette pend vers -y, face vers +z.
 */
export function crownPuller(mat = nickelMaterial(), width = 0.028) {
  const g = new THREE.Group();
  const k = width / 94;
  // repère couronne : y vers le haut, pointe centrale en haut
  const outer = CROWN.map(([x, y]) => [(x - 50) * k, (32 - y) * k]);
  const inner = insetPolygon(outer, 0.0024);
  const shape = new THREE.Shape(outer.map(([x, y]) => new THREE.Vector2(x, y)));
  shape.holes.push(new THREE.Path(inner.map(([x, y]) => new THREE.Vector2(x, y))));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.0018, bevelEnabled: true, bevelThickness: 0.0007, bevelSize: 0.0006, bevelSegments: 2 });
  geo.translate(0, 0, -0.0009);
  const crown = new THREE.Mesh(geo, mat);
  // suspendue par la pointe centrale : la pointe (y = 26k) sous l'anse du curseur
  crown.position.y = -0.016 - 26 * k;
  crown.rotation.x = -0.12;
  g.add(crown);
  // curseur et anse
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.014, 0.006), mat);
  body.position.y = -0.006;
  g.add(body);
  const bail = new THREE.Mesh(new THREE.TorusGeometry(0.0042, 0.0012, 10, 24, Math.PI * 1.3), mat);
  bail.position.set(0, -0.014, 0.003);
  bail.rotation.set(0, Math.PI / 2, -Math.PI * 0.15);
  g.add(bail);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
