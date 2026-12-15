/**
 * PETIT PRINCE® — le lieu : l'atelier de la presse et la boutique, séparés par un rideau métallique.
 *
 *   atelier   z ∈ [4.6, 12.5] : sol béton mat, tubes fluorescents, la presse (ajoutée à part) ;
 *   rideau    z = 4.6        : rideau à lames peint au pochoir, se lève pour ouvrir la boutique ;
 *   boutique  z ∈ [-4.2, 4.6] : béton banché, sol sombre semi-réfléchissant, poutrelles en I,
 *                               rails de spots, enseigne lumineuse, portant-convoyeur central.
 *
 * Unités : mètres, sol en y = 0. Tout est procédural (géométries et textures dessinées en canvas).
 */
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { drawWordmark, drawCrown, drawScript, CROWN, FONTS } from '../brand.js';
import { steelMaterial } from './hardware.js';
import { RAIL_R } from './pieces.js';

/** Intensités nominales des projecteurs du portant (candelas). */
export const LEVEL = { main: 16, side: 6, hover: 7, present: 11 };

export const STORE = {
  wallZ: -4.2, front: 4.6, ceil: 4.6, halfW: 6,
  open: { w: 3.4, h: 2.9 },   // ouverture du rideau
  rail: { y: 1.76, z: 0, half: 2.15 },
  atelier: { z1: 12.5, halfW: 4, ceil: 4.2 },
  press: { x: 0, z: 7.7 },
};

/* ------------------------------------------------------------------ */
/* Textures procédurales                                                */
/* ------------------------------------------------------------------ */

function rng(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

/** Bruit basse fréquence : petite grille aléatoire agrandie avec lissage. */
function cloud(g, W, H, cells, alpha, rnd, light = false) {
  const c = document.createElement('canvas');
  c.width = cells; c.height = cells;
  const x = c.getContext('2d');
  const img = x.createImageData(cells, cells);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.round(rnd() * 255);
    img.data[i] = img.data[i + 1] = img.data[i + 2] = light ? 255 : v; img.data[i + 3] = light ? v : 255;
  }
  x.putImageData(img, 0, 0);
  g.save();
  g.globalAlpha = alpha;
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.globalCompositeOperation = light ? 'source-over' : 'overlay';
  g.drawImage(c, 0, 0, W, H);
  g.restore();
}

/**
 * Béton banché : voile, nuages, bullage, joints de banches et trous de tiges.
 * Renvoie { map, rough } (canvas). panel : taille d'une banche en pixels ([w, h]) ou null.
 */
export function concreteCanvas(px, { tone = 118, panel = null, ties = true, seed = 11, polish = false, clouds = 1 } = {}) {
  const rnd = rng(seed);
  const map = document.createElement('canvas');
  map.width = map.height = px;
  const g = map.getContext('2d');
  g.fillStyle = `rgb(${tone},${tone - 2},${tone - 5})`;
  g.fillRect(0, 0, px, px);
  cloud(g, px, px, 6, 0.3 * clouds, rnd);
  cloud(g, px, px, 18, 0.2 * clouds, rnd);
  cloud(g, px, px, 64, 0.12 * clouds, rnd);
  cloud(g, px, px, 256, 0.1, rnd);
  // bullage : petites alvéoles
  for (let i = 0; i < px * 0.9; i++) {
    const r = rnd() * px * 0.0016 + 0.3;
    g.fillStyle = `rgba(30,28,26,${0.25 + rnd() * 0.4})`;
    g.beginPath(); g.arc(rnd() * px, rnd() * px, r, 0, Math.PI * 2); g.fill();
  }
  if (polish) {
    // sol : rayures de ponçage et taches
    for (let i = 0; i < 120; i++) {
      g.strokeStyle = `rgba(255,255,255,${rnd() * 0.035})`;
      g.lineWidth = rnd() * 2 + 0.5;
      const x0 = rnd() * px, y0 = rnd() * px, r = rnd() * px * 0.3 + 20;
      g.beginPath(); g.arc(x0, y0, r, rnd() * 6, rnd() * 6 + 1.2); g.stroke();
    }
    for (let i = 0; i < 26; i++) {
      g.fillStyle = `rgba(10,8,6,${rnd() * 0.18})`;
      g.beginPath(); g.ellipse(rnd() * px, rnd() * px, rnd() * px * 0.08 + 8, rnd() * px * 0.05 + 6, rnd() * 3, 0, Math.PI * 2); g.fill();
    }
  }
  if (panel) {
    const [pw, ph] = panel;
    g.strokeStyle = 'rgba(20,18,16,0.55)';
    g.lineWidth = 2;
    for (let x = 0; x <= px; x += pw) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, px); g.stroke(); }
    for (let y = 0; y <= px; y += ph) { g.beginPath(); g.moveTo(0, y); g.lineTo(px, y); g.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,0.08)';
    g.lineWidth = 1;
    for (let x = 2; x <= px; x += pw) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, px); g.stroke(); }
    if (ties) {
      for (let x = pw / 4; x < px; x += pw / 2) for (let y = ph / 4; y < px; y += ph / 2) {
        const r = px * 0.0055;
        const grd = g.createRadialGradient(x, y, r * 0.2, x, y, r * 1.6);
        grd.addColorStop(0, 'rgba(8,8,8,0.95)'); grd.addColorStop(0.55, 'rgba(40,38,36,0.7)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = grd; g.beginPath(); g.arc(x, y, r * 1.6, 0, Math.PI * 2); g.fill();
      }
    }
  }
  // rugosité : clair = mat
  const rough = document.createElement('canvas');
  rough.width = rough.height = px / 2;
  const r = rough.getContext('2d');
  r.fillStyle = polish ? '#8a8a8a' : '#e0e0e0';
  r.fillRect(0, 0, px / 2, px / 2);
  cloud(r, px / 2, px / 2, 12, 0.5, rnd);
  return { map, rough };
}

const tex = (canvas, { srgb = true, repeat = [1, 1], aniso = 8 } = {}) => {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = aniso;
  return t;
};

/** Grillage soudé (alpha) pour les panneaux muraux. */
function meshCanvas(px = 256, cell = 32, wire = 3) {
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, px, px);
  g.fillStyle = '#fff';
  for (let x = 0; x < px; x += cell) g.fillRect(x, 0, wire, px);
  for (let y = 0; y < px; y += cell) g.fillRect(0, y, px, wire);
  return c;
}

/** Enseigne : logotype ivoire rétroéclairé sur caisson noir. */
function signCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#050505'; g.fillRect(0, 0, w, h);
  g.translate(w / 2, h / 2);
  g.fillStyle = '#f3e9d8';
  g.shadowColor = 'rgba(255,240,215,0.6)';
  g.shadowBlur = h * 0.08;
  drawWordmark(g, h * 0.36, { regScale: 1.5, regWeight: 700, regGlow: false });
  return c;
}

/** Néon script « Made With Love » : tube rouge et halo, sur fond transparent. */
function neonCanvas(w, h, text) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.translate(w / 2, h / 2);
  g.lineJoin = g.lineCap = 'round';
  const size = h * 0.26;
  for (const [blur, width, col] of [[h * 0.16, size * 0.16, 'rgba(255,40,60,0.55)'], [h * 0.05, size * 0.09, 'rgba(255,70,85,0.95)'], [0, size * 0.035, 'rgba(255,214,214,1)']]) {
    g.shadowColor = 'rgba(255,30,50,0.9)';
    g.shadowBlur = blur;
    g.strokeStyle = col;
    g.lineWidth = width;
    drawScript(g, text, size, { mode: 'stroke', rotate: -0.1, reg: false });
  }
  return c;
}

/** Rideau : tôle galvanisée à lames, logotype peint au pochoir. */
function shutterCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const rnd = rng(5);
  g.fillStyle = '#5d6064'; g.fillRect(0, 0, w, h);
  cloud(g, w, h, 10, 0.4, rnd);
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(20,16,12,${rnd() * 0.12})`; g.fillRect(rnd() * w, rnd() * h, rnd() * 3, rnd() * 40 + 10); } // coulures
  // pochoir
  g.save();
  g.translate(w / 2, h * 0.5);
  g.fillStyle = g.strokeStyle = 'rgba(233,223,207,0.92)';
  const ww = drawWordmark(g, h * 0.075);
  g.translate(0, -h * 0.15);
  drawCrown(g, ww * 0.16, { line: 0.09 });
  g.restore();
  g.save();
  g.fillStyle = 'rgba(148,31,43,0.95)';
  g.font = `600 ${h * 0.03}px ${FONTS.word}`;
  g.textAlign = 'center';
  g.fillText('DROP 001 — MADE WITH LOVE', w / 2, h * 0.62);
  g.restore();
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * 0.35})`; g.fillRect(rnd() * w, rnd() * h, rnd() * 4, rnd() * 2); }
  g.globalCompositeOperation = 'destination-over';
  g.fillStyle = '#5d6064'; g.fillRect(0, 0, w, h);
  return c;
}

/** Plaque d'acier gravée (mur du fond). */
function plateCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, w, h);
  grd.addColorStop(0, '#8d8f93'); grd.addColorStop(1, '#6b6d71');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  const rnd = rng(9);
  for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(255,255,255,${rnd() * 0.06})`; g.fillRect(0, rnd() * h, w, 1); }
  g.fillStyle = '#1c1c1d';
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.font = `700 ${h * 0.2}px ${FONTS.word}`;
  g.fillText('DROP 001', w * 0.07, h * 0.42);
  g.font = `500 ${h * 0.1}px ${FONTS.word}`;
  g.fillText('MADE WITH LOVE — PETIT PRINCE®', w * 0.07, h * 0.72);
  return c;
}

/* ------------------------------------------------------------------ */
/* Éléments                                                             */
/* ------------------------------------------------------------------ */

/** Poutrelle en I le long d'un axe ('x', 'y' ou 'z'), centrée en pos. */
function iBeam(len, axis, pos, mat, { h = 0.3, b = 0.16, tf = 0.016, tw = 0.01 } = {}) {
  const g = new THREE.Group();
  const geo = (w, hh, d) => new THREE.BoxGeometry(w, hh, d);
  // profil dans le plan (u = largeur, v = hauteur), longueur sur l'axe
  const parts = [[b, tf, (h - tf) / 2], [b, tf, -(h - tf) / 2], [tw, h - 2 * tf, 0]];
  for (const [w, hh, off] of parts) {
    let m;
    if (axis === 'x') { m = new THREE.Mesh(geo(len, hh, w), mat); m.position.set(0, off, 0); }
    else if (axis === 'z') { m = new THREE.Mesh(geo(w, hh, len), mat); m.position.set(0, off, 0); }
    else { m = new THREE.Mesh(geo(w, len, hh), mat); m.position.set(0, 0, off); }
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  g.position.set(...pos);
  return g;
}

/** Projecteur sur rail : corps cylindrique noir, lentille lumineuse, orienté vers une cible. */
function spotHousing(pos, target, mat, lensMat) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 0.24, 24), mat);
  body.rotation.x = Math.PI / 2;
  g.add(body);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.062, 24), lensMat);
  lens.position.z = 0.121;
  g.add(lens);
  const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.16, 0.02), mat);
  yoke.position.set(0, 0.1, 0);
  g.position.set(...pos);
  g.lookAt(...target);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 8), mat);
  stem.position.set(pos[0], pos[1] + 0.12, pos[2]);
  return [g, stem];
}

/** Cône de lumière volumétrique (additif, dégradé), de la source vers le sol. */
function lightCone(from, to, radius, color = '#fff1dc', strength = 0.06) {
  const len = new THREE.Vector3(...from).distanceTo(new THREE.Vector3(...to));
  const geo = new THREE.ConeGeometry(radius, len, 48, 1, true);
  geo.translate(0, -len / 2, 0);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(color) }, uK: { value: strength }, uLen: { value: len } },
    vertexShader: `varying float vY; varying vec3 vN; varying vec3 vV;
      void main(){ vY = -position.y; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uK; uniform float uLen; varying float vY; varying vec3 vN; varying vec3 vV;
      void main(){ float t = clamp(vY/uLen,0.0,1.0); float edge = pow(abs(dot(vN,vV)),1.6); float a = uK*edge*(1.0-t)*(1.0-t)*smoothstep(0.0,0.06,t);
      gl_FragColor = vec4(uColor*a, a); }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...from);
  const dir = new THREE.Vector3(...to).sub(new THREE.Vector3(...from)).normalize();
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
  m.renderOrder = 5;
  return m;
}

/* ------------------------------------------------------------------ */
/* Construction                                                         */
/* ------------------------------------------------------------------ */

export function buildStore({ renderer, lite = false } = {}) {
  RectAreaLightUniformsLib.init();
  const root = new THREE.Group();
  root.name = 'lieu';
  const px = lite ? 1024 : 2048;
  const steel = steelMaterial();
  const steelPaint = steelMaterial({ color: '#17181a', roughness: 0.55 });
  const black = new THREE.MeshStandardMaterial({ color: '#0a0a0b', roughness: 0.6 });
  const lensMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.96, 0.88).multiplyScalar(3) });

  // --- béton -------------------------------------------------------------
  const wallC = concreteCanvas(px, { tone: 92, panel: [px / 2, px / 4], seed: 21, clouds: 0.8 });
  const wallMat = new THREE.MeshStandardMaterial({ map: tex(wallC.map, { repeat: [1, 1] }), roughnessMap: tex(wallC.rough, { srgb: false }), roughness: 1, color: '#ffffff' });
  const darkWallMat = wallMat.clone();
  darkWallMat.color = new THREE.Color('#5a5754');
  const floorC = concreteCanvas(px, { tone: 62, polish: true, seed: 4, clouds: 0.5 });
  const atelierFloorC = concreteCanvas(px / 2, { tone: 92, seed: 8 });

  const add = (m, parent = root) => { parent.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, { cast = false, receive = true } = {}) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = receive;
    return add(m);
  };
  const wallBox = (w, h, d, x, y, z, mat = wallMat, rep = [w / 4.2, h / 4.2]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat.clone());
    m.material.map = m.material.map.clone(); m.material.map.repeat.set(...rep); m.material.map.needsUpdate = true;
    m.material.roughnessMap = m.material.roughnessMap.clone(); m.material.roughnessMap.repeat.set(...rep); m.material.roughnessMap.needsUpdate = true;
    m.position.set(x, y, z); m.receiveShadow = true;
    return add(m);
  };

  const { wallZ, front, ceil, halfW, open } = STORE;
  const depth = front - wallZ;
  // boutique : mur du fond, murs latéraux, plafond
  wallBox(halfW * 2, ceil, 0.3, 0, ceil / 2, wallZ - 0.15);
  wallBox(0.3, ceil, depth, -halfW - 0.15, ceil / 2, (front + wallZ) / 2, wallMat, [depth / 4.2, ceil / 4.2]);
  wallBox(0.3, ceil, depth, halfW + 0.15, ceil / 2, (front + wallZ) / 2, wallMat, [depth / 4.2, ceil / 4.2]);
  box(halfW * 2 + 0.6, 0.2, depth + 0.6, black, 0, ceil + 0.1, (front + wallZ) / 2);
  // cloison avec l'ouverture du rideau
  const sideW = halfW - open.w / 2;
  wallBox(sideW, ceil, 0.3, -(open.w / 2 + sideW / 2), ceil / 2, front + 0.15);
  wallBox(sideW, ceil, 0.3, open.w / 2 + sideW / 2, ceil / 2, front + 0.15);
  wallBox(open.w, ceil - open.h, 0.3, 0, open.h + (ceil - open.h) / 2, front + 0.15);

  // --- sol de la boutique : miroir + béton poli éclairé par-dessus -------------
  const floorW = halfW * 2, floorD = depth;
  const floorTex = tex(floorC.map, { repeat: [floorW / 5, floorD / 5] });
  let mirror = null;
  if (!lite) {
    mirror = new Reflector(new THREE.PlaneGeometry(floorW, floorD), {
      textureWidth: Math.round(window.innerWidth * 0.5), textureHeight: Math.round(window.innerHeight * 0.5),
      color: 0x8a8a8a, clipBias: 0.003,
    });
    mirror.rotation.x = -Math.PI / 2;
    mirror.position.set(0, -0.001, (front + wallZ) / 2);
    add(mirror);
  }
  // ordinateur : couche diffuse semi-transparente sur le miroir (les reflets viennent du miroir,
  // pas d'un lobe spéculaire qui voilerait le sol) ; mobile : béton satiné seul
  const floorMat = mirror
    ? new THREE.MeshLambertMaterial({ map: floorTex, transparent: true, opacity: 0.68 })
    : new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.62, metalness: 0, envMapIntensity: 0.15 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(floorW, floorD), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, (front + wallZ) / 2);
  floor.receiveShadow = true;
  add(floor);

  // --- atelier --------------------------------------------------------------
  const A = STORE.atelier;
  const aDepth = A.z1 - front;
  const aFloorTex = tex(atelierFloorC.map, { repeat: [A.halfW * 2 / 4, aDepth / 4] });
  const aFloor = new THREE.Mesh(new THREE.PlaneGeometry(A.halfW * 2, aDepth), new THREE.MeshStandardMaterial({ map: aFloorTex, roughness: 0.92 }));
  aFloor.rotation.x = -Math.PI / 2;
  aFloor.position.set(0, 0, front + aDepth / 2);
  aFloor.receiveShadow = true;
  add(aFloor);
  wallBox(0.3, A.ceil, aDepth, -A.halfW - 0.15, A.ceil / 2, front + aDepth / 2, darkWallMat, [aDepth / 4.2, 1]);
  wallBox(0.3, A.ceil, aDepth, A.halfW + 0.15, A.ceil / 2, front + aDepth / 2, darkWallMat, [aDepth / 4.2, 1]);
  wallBox(A.halfW * 2, A.ceil, 0.3, 0, A.ceil / 2, A.z1 + 0.15, darkWallMat, [2, 1]);
  box(A.halfW * 2 + 0.6, 0.2, aDepth + 0.6, black, 0, A.ceil + 0.1, front + aDepth / 2);
  // tubes fluorescents (allumage en clignotant) + une source surfacique au-dessus de la presse
  const tubeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0, 0, 0) });
  const tubes = [];
  for (const [x, z] of [[-0.55, STORE.press.z - 0.2], [0.55, STORE.press.z - 0.2], [0, STORE.press.z + 2.4]]) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.035, 0.06), tubeMat.clone());
    t.position.set(x, A.ceil - 0.35, z);
    add(t);
    const hous = box(1.5, 0.06, 0.16, steelPaint, x, A.ceil - 0.3, z);
    hous.castShadow = false;
    tubes.push(t);
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.3, 6), black);
    w.position.set(x, A.ceil - 0.12, z);
    add(w);
  }
  const area = new THREE.RectAreaLight('#eef2ff', 0, 2.4, 0.6);
  area.position.set(0, A.ceil - 0.4, STORE.press.z - 0.1);
  area.lookAt(0, 0, STORE.press.z - 0.1);
  add(area);
  const pressKey = new THREE.SpotLight('#fff4e6', 0, 14, 0.42, 0.65, 1.6);
  pressKey.position.set(-1.6, A.ceil - 0.2, STORE.press.z + 2.2);
  pressKey.target.position.set(0, 0.95, STORE.press.z);
  pressKey.castShadow = true;
  pressKey.shadow.mapSize.set(lite ? 1024 : 2048, lite ? 1024 : 2048);
  pressKey.shadow.bias = -0.0002;
  pressKey.shadow.normalBias = 0.02;
  add(pressKey); add(pressKey.target);
  const atelierFill = new THREE.PointLight('#9fb2c8', 0, 9, 2);
  atelierFill.position.set(2.5, 2.2, A.z1 - 1.5);
  add(atelierFill);

  // --- rideau métallique -----------------------------------------------------
  const shutterTex = new THREE.CanvasTexture(shutterCanvas(1024, 900));
  shutterTex.colorSpace = THREE.SRGBColorSpace;
  shutterTex.anisotropy = 8;
  const slatH = 0.085;
  const sGeo = new THREE.PlaneGeometry(open.w, open.h, 1, Math.round(open.h / slatH) * 4);
  const sp = sGeo.attributes.position;
  for (let i = 0; i < sp.count; i++) { const y = sp.getY(i); sp.setZ(i, Math.sin(((y + open.h / 2) / slatH) * Math.PI * 2) * 0.012); }
  sGeo.computeVertexNormals();
  sGeo.translate(0, open.h / 2, 0);
  const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), open.h);
  const shutterMat = new THREE.MeshStandardMaterial({ map: shutterTex, metalness: 0.75, roughness: 0.5, side: THREE.DoubleSide, clippingPlanes: [clip] });
  const shutter = new THREE.Mesh(sGeo, shutterMat);
  shutter.position.set(0, 0, front + 0.34); // face peinte côté atelier (+z)
  shutter.castShadow = true;
  add(shutter);
  box(open.w + 0.3, 0.5, 0.42, steelPaint, 0, open.h + 0.25, front + 0.46, { cast: true });
  for (const sx of [-1, 1]) box(0.1, open.h, 0.14, steel, sx * (open.w / 2 + 0.05), open.h / 2, front + 0.36, { cast: true });
  renderer && (renderer.localClippingEnabled = true);

  // --- structure métallique de la boutique -------------------------------------
  const R = STORE.rail;
  // portique autour du portant : deux poteaux en I et une poutre haute
  const postX = R.half + 0.23;
  for (const sx of [-1, 1]) add(iBeam(ceil, 'y', [sx * postX, ceil / 2, R.z - 0.1], steel, { h: 0.26, b: 0.2 }));
  add(iBeam(postX * 2 + 0.2, 'x', [0, ceil - 0.36, R.z - 0.1], steel, { h: 0.34, b: 0.2 }));
  // poutrelles de plafond
  for (const z of [-3, -1.2, 0.8, 2.6]) add(iBeam(halfW * 2, 'x', [0, ceil - 0.17, z], steelPaint, { h: 0.3, b: 0.15 }));
  // tringle du portant-convoyeur, suspendue à la poutre par deux tiges
  const railMat = steelMaterial({ color: '#1b1c1e', roughness: 0.32 });
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(RAIL_R, RAIL_R, R.half * 2, 24), railMat);
  rail.rotation.z = Math.PI / 2;
  rail.position.set(0, R.y, R.z);
  rail.castShadow = true;
  add(rail);
  for (const sx of [-1, 1]) {
    const rodLen = ceil - 0.53 - R.y;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, rodLen, 12), railMat);
    rod.position.set(sx * (R.half - 0.35), R.y + rodLen / 2, R.z);
    rod.castShadow = true;
    add(rod);
    const end = new THREE.Mesh(new THREE.CylinderGeometry(RAIL_R * 1.9, RAIL_R * 1.9, 0.03, 24), railMat);
    end.rotation.z = Math.PI / 2;
    end.position.set(sx * R.half, R.y, R.z);
    add(end);
    // moteur du convoyeur, boîtier en bout de tringle, fixé au poteau
    const motor = box(0.2, 0.2, 0.18, steelPaint, sx * (R.half + 0.1), R.y, R.z, { cast: true });
    motor.receiveShadow = true;
  }
  // rail de spots et projecteurs
  const trackZ = 2.1;
  box(halfW * 1.6, 0.04, 0.05, black, 0, ceil - 0.36, trackZ);
  const spotTargets = { main: [0, 1.15, R.z], left: [-1.0, 1.15, R.z], right: [1.0, 1.15, R.z] };
  const housings = {};
  for (const [k, x] of [['main', 0], ['left', -1.1], ['right', 1.1]]) {
    const [h, stem] = spotHousing([x, ceil - 0.5, trackZ], spotTargets[k], black, lensMat);
    add(h); add(stem);
    housings[k] = h;
  }
  // panneaux de grillage devant les murs latéraux
  const meshTex = new THREE.CanvasTexture(meshCanvas());
  meshTex.wrapS = meshTex.wrapT = THREE.RepeatWrapping;
  meshTex.repeat.set(10, 8);
  const grid = new THREE.MeshStandardMaterial({ color: '#2b2c2e', metalness: 0.8, roughness: 0.45, alphaMap: meshTex, alphaTest: 0.5, side: THREE.DoubleSide });
  for (const sx of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.6), grid);
    p.position.set(sx * (halfW - 0.12), 1.7, -1.6);
    p.rotation.y = -sx * Math.PI / 2;
    p.castShadow = true;
    add(p);
    for (const dz of [-1.7, 1.7]) box(0.04, 2.7, 0.04, steel, sx * (halfW - 0.12), 1.7, -1.6 + dz);
  }

  // --- enseigne, néon, plaque ------------------------------------------------------
  const signTex = new THREE.CanvasTexture(signCanvas(2048, 360));
  signTex.colorSpace = THREE.SRGBColorSpace;
  const signFace = new THREE.MeshBasicMaterial({ map: signTex, color: new THREE.Color(1, 1, 1) });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.63, 0.14), [black, black, black, black, signFace, black]);
  sign.position.set(0, 3.12, wallZ + 0.09);
  add(sign);
  // couronne en néon rouge au-dessus de l'enseigne
  const k = 0.0062;
  const crownPts = CROWN.map(([x, y]) => new THREE.Vector3((x - 50) * k, (32 - y) * k, 0));
  const path = new THREE.CurvePath();
  crownPts.forEach((p, i) => path.add(new THREE.LineCurve3(p, crownPts[(i + 1) % crownPts.length])));
  const neonRed = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff2a3d') });
  const crown = new THREE.Mesh(new THREE.TubeGeometry(path, 240, 0.011, 10, true), neonRed);
  crown.position.set(0, 3.86, wallZ + 0.09);
  add(crown);
  const neonTex = new THREE.CanvasTexture(neonCanvas(1400, 560, 'Made With Love'));
  neonTex.colorSpace = THREE.SRGBColorSpace;
  const neonMat = new THREE.MeshBasicMaterial({ map: neonTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(1, 1, 1) });
  const neon = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.88), neonMat);
  // sur le mur du fond, à gauche du portique
  neon.position.set(-3.5, 2.4, wallZ + 0.04);
  add(neon);
  const signGlow = new THREE.PointLight('#ff3045', 0, 7, 2);
  signGlow.position.set(0, 3.3, wallZ + 0.8);
  add(signGlow);
  const neonGlow = new THREE.PointLight('#ff2a3d', 0, 5, 2);
  neonGlow.position.set(-3.5, 2.35, wallZ + 0.7);
  add(neonGlow);
  // plaque d'acier gravée, sur le mur du fond à droite du portique
  const plateTex = new THREE.CanvasTexture(plateCanvas(1024, 400));
  plateTex.colorSpace = THREE.SRGBColorSpace;
  const plate = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.39, 0.012), [black, black, black, black, new THREE.MeshStandardMaterial({ map: plateTex, metalness: 0.55, roughness: 0.45 }), black]);
  plate.position.set(3.5, 1.75, wallZ + 0.02);
  add(plate);
  for (const [dx, dy] of [[-0.45, 0.15], [0.45, 0.15], [-0.45, -0.15], [0.45, -0.15]]) {
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.012, 12), steel);
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(3.5 + dx, 1.75 + dy, wallZ + 0.03);
    add(bolt);
  }

  // --- lumières de la boutique ---------------------------------------------------
  const hemi = new THREE.HemisphereLight('#a8b0bb', '#0b0b0c', 0);
  add(hemi);
  const mkSpot = (k, angle, shadow) => {
    const h = housings[k];
    const s = new THREE.SpotLight('#fff1dc', 0, 9, angle, 0.55, 1.4);
    s.position.copy(h.position);
    s.target.position.set(...spotTargets[k]);
    if (shadow) {
      s.castShadow = true;
      s.shadow.mapSize.set(lite ? 1024 : 2048, lite ? 1024 : 2048);
      s.shadow.bias = -0.00015;
      s.shadow.normalBias = 0.02;
      s.shadow.camera.near = 1; s.shadow.camera.far = 8;
    }
    add(s); add(s.target);
    return s;
  };
  const spots = { main: mkSpot('main', 0.36, true), left: mkSpot('left', 0.3, false), right: mkSpot('right', 0.3, false) };
  const washes = [];
  if (!lite) {
    for (const x of [-3.2, 3.2]) {
      const w = new THREE.SpotLight('#ffe9cf', 0, 8, 0.6, 0.9, 1.2);
      w.position.set(x, ceil - 0.25, wallZ + 1.1);
      w.target.position.set(x, 0.4, wallZ);
      add(w); add(w.target);
      washes.push(w);
    }
  }
  const hover = new THREE.SpotLight('#fff6ea', 0, 6, 0.22, 0.6, 1.2);
  hover.position.set(0, ceil - 0.6, 3.2);
  add(hover); add(hover.target);
  const cones = [
    lightCone([0, ceil - 0.5, trackZ], [0, 0, R.z + 0.2], 0.95, '#fff1dc', 0.05),
    lightCone([-1.1, ceil - 0.5, trackZ], [-1.0, 0, R.z + 0.2], 0.75, '#fff1dc', 0.03),
    lightCone([1.1, ceil - 0.5, trackZ], [1.0, 0, R.z + 0.2], 0.75, '#fff1dc', 0.03),
  ];
  cones.forEach((c) => add(c));

  // --- niveaux d'éclairage (animés par la scène) -----------------------------------
  const levels = { atelier: 0, store: 0, flicker: 1 };
  const apply = () => {
    const a = levels.atelier * levels.flicker;
    tubes.forEach((t, i) => t.material.color.setScalar(a * (i === 2 ? 2.2 : 3.2)));
    area.intensity = 9 * a;
    pressKey.intensity = 38 * a;
    atelierFill.intensity = 2.2 * levels.atelier;
    const s = levels.store;
    hemi.intensity = 0.28 * s;
    spots.main.intensity = LEVEL.main * s;
    spots.left.intensity = LEVEL.side * s;
    spots.right.intensity = LEVEL.side * s;
    washes.forEach((w) => (w.intensity = 7 * s));
    signFace.color.setScalar(0.05 + 1.95 * s);
    neonRed.color.setRGB(4 * s + 0.08, 0.35 * s + 0.02, 0.5 * s + 0.03);
    neonMat.color.setScalar(0.04 + 1.6 * s);
    signGlow.intensity = 3 * s;
    neonGlow.intensity = 1.8 * s;
    lensMat.color.setRGB(0.05 + 3 * s, 0.05 + 2.9 * s, 0.05 + 2.65 * s);
    cones.forEach((c, i) => (c.material.uniforms.uK.value = (i ? 0.03 : 0.055) * s));
  };
  apply();

  return {
    group: root,
    mirror,
    shutter,
    spots,
    hover,
    lights: { area, pressKey, atelierFill, hemi, washes, signGlow },
    /** levels : { atelier 0..1, store 0..1, flicker 0..1 } */
    setLevels(l) { Object.assign(levels, l); apply(); },
    /** k : 0 = rideau baissé, 1 = levé. */
    setShutter(k) { shutter.position.y = k * (open.h + 0.05); },
    resize(w, h) { mirror?.getRenderTarget().setSize(Math.round(w * 0.5), Math.round(h * 0.5)); },
    dispose() {
      root.traverse((o) => {
        o.geometry?.dispose();
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        mats.forEach((m) => { ['map', 'roughnessMap', 'alphaMap'].forEach((k2) => m[k2]?.dispose()); m.dispose(); });
      });
      mirror?.dispose();
    },
  };
}
