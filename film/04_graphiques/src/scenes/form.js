/**
 * 04 — FORM. 1) La chaussure Stride en 3D temps réel (le modèle et les
 * coloris du site), tour de plateau, changement de coloris par balayage
 * (le principe même du concept Stride), vue rayons X. 2) Montage rythmé des
 * rendus 3D de Noah, une coupe par temps, avec raccords de formes
 * (roue → verre de lunette → …).
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { readVariants } from '../../../../src/three/variants.js';
import { W, H, C, E, inv, clamp, lerp, chapterLabel, caption, CHAP, work, im, cover, rgba, font, BEAT as BEAT0 } from '../lib.js';

const CH = CHAP.form;
// V2 : la scène tourne en temps « virtuel » (remap ×rate) → garder le temps V1
const BEAT = CH.rate ? BEAT0 * CH.rate : BEAT0;
export const span = [CH.start, CH.end];
const T0 = CH.start;
const T3D = T0 + 4.0;               // fin de la partie 3D
const SWEEPS = [[T0 + 2.0, 'street', 'beach'], [T0 + 3.0, 'beach', 'midnight']];
const XRAY = [T0 + 3.4, T3D];

const SHOTS = [
  { src: 'vanta/car_wheel', res: 1400, fx: 0.42, fy: 0.5, z0: 1.25, z1: 1.08, cap: 'Vanta — concept GT · 3D direction' },
  { src: 'opale/glasses_front', res: 2200, fx: 0.24, fy: 0.5, z0: 1.0, z1: 1.12, cap: 'Maison Opale — Aviateur N°3' },
  { src: 'vanta/car_front', res: 2200, fx: 0.5, fy: 0.5, z0: 1.12, z1: 1.0, cap: 'Vanta — Carmine Candy' },
  { src: 'rooms/interior_chair', res: 1400, fx: 0.5, fy: 0.55, z0: 1.0, z1: 1.1, cap: 'Quiet Rooms — lounge chair' },
  { src: 'stride/shoe_beach', res: 2200, fx: 0.55, fy: 0.5, z0: 1.15, z1: 1.02, cap: 'Stride — Beach colourway' },
  { src: 'opale/glasses_top', res: 2200, fx: 0.62, fy: 0.5, z0: 1.0, z1: 1.1, cap: 'Maison Opale — hard light' },
  { src: 'vanta/car_side', res: 2200, fx: 0.15, fx1: 0.85, fy: 0.5, z0: 1.05, z1: 1.05, cap: 'Vanta — side profile' },
  { src: 'rooms/interior_cover', res: 2200, fx: 0.42, fy: 0.5, z0: 1.12, z1: 1.0, cap: 'Quiet Rooms — light is the material' },
];

let R3 = null;
export async function init() {
  for (const s of SHOTS) await work(s.src, s.res);
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, alpha: false });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  const scene = new THREE.Scene();
  // studio « softbox » (même principe que tools/render/scenes.js)
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0b0b0c);
  for (const pnl of [{ w: 6, h: 2, pos: [0, 5, 1], i: 2.2 }, { w: 1, h: 5, pos: [-4, 1.5, -1], i: 1.4 }, { w: 1, h: 5, pos: [4, 1.5, -2], i: 1.0 }, { w: 3, h: 1.5, pos: [0, 1, 5], i: 0.5 }]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(pnl.w, pnl.h), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(pnl.i), side: THREE.DoubleSide }));
    m.position.set(...pnl.pos); m.lookAt(0, 0, 0); envScene.add(m);
  }
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(envScene, 0.02).texture;
  // fond : dégradé radial graphite
  const bgc = document.createElement('canvas'); bgc.width = 540; bgc.height = 960;
  const bg = bgc.getContext('2d');
  const gr = bg.createRadialGradient(270, 420, 0, 270, 420, 700);
  gr.addColorStop(0, '#2a2b2e'); gr.addColorStop(1, '#070708');
  bg.fillStyle = gr; bg.fillRect(0, 0, 540, 960);
  const bgt = new THREE.CanvasTexture(bgc); bgt.colorSpace = THREE.SRGBColorSpace;
  scene.background = bgt;

  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync('/models/sneaker-hd.glb');
  gltf.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const variants = await readVariants(gltf);
  const shoe = gltf.scene;
  const box = new THREE.Box3().setFromObject(shoe);
  const dim = box.getSize(new THREE.Vector3());
  shoe.scale.multiplyScalar(1 / Math.max(dim.x, dim.y, dim.z));
  box.setFromObject(shoe);
  const c = box.getCenter(new THREE.Vector3());
  shoe.position.x -= c.x; shoe.position.z -= c.z; shoe.position.y -= box.min.y;
  const pivot = new THREE.Group(); pivot.add(shoe); scene.add(pivot);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.55 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(1.5, 6, 2.5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 14; key.shadow.blurSamples = 16; key.shadow.bias = -0.0004;
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.1, far: 30 });
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffffff, 1.4); rim.position.set(-3, 2, -4); scene.add(rim);
  // fil de fer pour la vue rayons X
  const wire = shoe.clone(true);
  const wmat = new THREE.MeshBasicMaterial({ color: 0xedebe5, wireframe: true, transparent: true, opacity: 0, depthWrite: false });
  wire.traverse((o) => { if (o.isMesh) { o.material = wmat; o.castShadow = false; } });
  pivot.add(wire); wire.position.copy(shoe.position); wire.scale.copy(shoe.scale);
  const camera = new THREE.PerspectiveCamera(28, W / H, 0.01, 100);
  const mats = {};
  for (const n of variants.names) mats[n] = await variants.materialsFor(n);
  R3 = { renderer, scene, camera, pivot, mats, wmat, canvas, tmp: document.createElement('canvas') };
  R3.tmp.width = W; R3.tmp.height = H;
}

function applyVariant(name) { for (const [mesh, mat] of R3.mats[name]) mesh.material = mat; }

function render3d(t, variant) {
  const { renderer, scene, camera, pivot } = R3;
  const u = inv(T0, T3D, t);
  pivot.rotation.y = lerp(-0.55, 3.4, E.inOut(u) * 0.75 + u * 0.25);
  const dist = lerp(4.0, 3.65, E.inOut(u));
  camera.position.set(0, lerp(1.25, 0.85, u), dist);
  camera.lookAt(0, 0.26, 0);
  applyVariant(variant);
  renderer.render(scene, camera);
}

function variantAt(t) {
  if (t < SWEEPS[0][0]) return 'street';
  if (t < SWEEPS[1][0]) return 'beach';
  return 'midnight';
}

export function draw(g, t, p) {
  if (t < T3D) return draw3d(g, t, p);
  return drawMontage(g, t, p);
}

function draw3d(g, t, p) {
  const { canvas, tmp } = R3;
  const sweep = SWEEPS.find(([ts]) => t >= ts - 0.05 && t < ts + 0.5);
  const xr = E.inOut(inv(XRAY[0], XRAY[0] + 0.25, t));
  R3.wmat.opacity = 0.55 * xr;
  if (sweep) {
    const [ts, from, to] = sweep;
    const k = E.inOut(inv(ts, ts + 0.45, t));
    render3d(t, from);
    tmp.getContext('2d').drawImage(canvas, 0, 0);
    render3d(t, to);
    g.drawImage(tmp, 0, 0);
    const sx = lerp(-40, W + 40, k);
    g.save(); g.beginPath(); g.rect(0, 0, sx, H); g.clip(); g.drawImage(canvas, 0, 0); g.restore();
    g.save();
    g.globalCompositeOperation = 'lighter';
    const lg = g.createLinearGradient(sx - 90, 0, sx + 8, 0);
    lg.addColorStop(0, rgba(C.accent, 0)); lg.addColorStop(1, rgba(C.accent, 0.55));
    g.fillStyle = lg; g.fillRect(sx - 90, 0, 98, H);
    g.fillStyle = rgba('#ffd2c4', 0.9); g.fillRect(sx - 1.5, 0, 3, H);
    g.restore();
  } else {
    render3d(t, variantAt(t));
    g.drawImage(canvas, 0, 0);
  }
  if (xr > 0) { g.fillStyle = `rgba(4,6,10,${0.35 * xr})`; g.globalCompositeOperation = 'multiply'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; }
  // entrée : l'image arrive du zoom précédent
  const inA = E.out(inv(T0, T0 + 0.35, t));
  if (inA < 1) { g.fillStyle = `rgba(255,255,255,${(1 - inA) * 0.5})`; g.fillRect(0, 0, W, H); }

  chapterLabel(g, CH.label, t, T0 + 0.3, T3D - 0.3);
  // nom du coloris, comme dans l'interface du concept
  const vname = variantAt(t);
  const vt = vname === 'street' ? T0 + 0.5 : SWEEPS.find(([, , to]) => to === vname)[0] + 0.2;
  const vout = vname === 'midnight' ? T3D - 0.25 : SWEEPS.find(([, from]) => from === vname)[0];
  caption(g, `Colourway — ${vname}`, t, vt, vout, { y: 1330, size: 24 });
  caption(g, xr > 0.5 ? 'Stride — X-ray view · mesh construction' : 'Stride — real-time 3D · WebGL', t, T0 + 0.6, T3D - 0.2, { y: 1375, size: 19, color: C.fog });
  p.bloom = 0.16; p.vig = 0.38; p.ca = 1.2 + (sweep ? 3 : 0);
}

function drawMontage(g, t, p) {
  const u = t - T3D;
  const i = clamp(Math.floor(u / BEAT), 0, SHOTS.length - 1);
  const s = SHOTS[i];
  const k = (u - i * BEAT) / BEAT;
  const fx = s.fx1 !== undefined ? lerp(s.fx, s.fx1, E.inOut(k)) : s.fx;
  cover(g, im(s.src, s.res), 0, 0, W, H, { fx, fy: s.fy, zoom: lerp(s.z0, s.z1, E.out(k)) });
  // coupe : flash bref + filé de mouvement
  const cut = Math.exp(-k * BEAT * 22);
  p.flash = 0.12 * cut;
  p.zoom = 0.06 * cut;
  p.ca = 1.4 + 7 * cut;
  p.bloom = 0.18; p.vig = 0.4;
  caption(g, s.cap, u, i * BEAT + 0.04, (i + 1) * BEAT, { y: 1470 });
  // fondu vers le chapitre couleur
  const out = inv(CH.end - 0.12, CH.end, t);
  if (out > 0) { g.fillStyle = `rgba(0,0,0,${out})`; g.fillRect(0, 0, W, H); }
}
