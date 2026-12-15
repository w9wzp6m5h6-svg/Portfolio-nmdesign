/**
 * PETIT PRINCE® — visionneuse 3D de la fiche produit : la pièce sur sa tringle, sous les spots
 * de la boutique (mêmes modèles, mêmes lumières que les rendus), qu'on fait tourner au doigt ou à la souris.
 * Inertie au lâcher, rotation lente au repos (sauf mouvement réduit), boutons ± 45° pour le clavier.
 * Le canvas est transparent : le fond est celui de la page.
 */
import * as THREE from 'three';
import { buildPiece, RAIL_R } from './3d/pieces.js';
import { studioEnvironment } from './3d/studio.js';
import { chromeMaterial, nickelMaterial, steelMaterial } from './3d/hardware.js';
import { LEVEL } from './3d/store.js';
import { brandFontsReady } from './brand.js';

export async function createViewer(canvas, { model, base, lite = false, dpr = 1.5, reduced = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lite, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = !lite;

  const scene = new THREE.Scene();
  scene.environment = studioEnvironment(renderer, 'fonderie');
  scene.environmentIntensity = 0.4;
  const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 30);

  const key = new THREE.SpotLight('#fff1dc', LEVEL.main * 0.9, 9, 0.55, 0.55, 1.4);
  const rim = new THREE.SpotLight('#ffe9cf', LEVEL.side, 8, 0.6, 0.8, 1.3);
  const glow = new THREE.PointLight('#ff2a3d', 1.4, 3, 2);
  scene.add(key, key.target, rim, rim.target, glow, new THREE.HemisphereLight('#a8b0bb', '#0b0b0c', 0.35));

  const railMat = steelMaterial({ color: '#1b1c1e', roughness: 0.32 });
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(RAIL_R, RAIL_R, 0.9, 20), railMat);
  rail.rotation.z = Math.PI / 2;
  scene.add(rail);

  const chrome = chromeMaterial(), nickel = nickelMaterial();
  const holder = new THREE.Group();
  scene.add(holder);
  const frame = { cy: 0, dist: 2, top: 0, bottom: -1, width: 0.6 };
  const spin = { a: 0.35, v: 0, idle: 0, dragging: false };
  let current = null, raf = 0, running = false, last = 0, disposed = false;

  await brandFontsReady();

  function fit() {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const hh = frame.top - frame.bottom;
    frame.dist = Math.max(hh / frame.frac / (2 * t), frame.width / 0.7 / (2 * t * camera.aspect));
    camera.position.set(0, frame.cy + 0.04, frame.dist);
    camera.lookAt(0, frame.cy, 0);
    camera.updateProjectionMatrix();
  }

  async function setModel(name) {
    const p = await buildPiece(name, { base, lite, chrome, nickel, texture: lite ? 1024 : 2048, anisotropy: lite ? 4 : 8 });
    if (disposed) return;
    if (current) {
      holder.remove(current.group);
      current.group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); [].concat(o.material).forEach((m) => { if (m !== chrome && m !== nickel) { Object.values(m).forEach((v) => v?.isTexture && v.dispose()); m.dispose(); } }); } });
    }
    p.group.position.set(0, -p.railY, -p.railZ);
    p.group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    holder.add(p.group);
    current = p;
    const box = new THREE.Box3().setFromObject(p.group);
    const c = box.getCenter(new THREE.Vector3());
    frame.top = Math.max(box.max.y, RAIL_R) + 0.03;
    frame.bottom = box.min.y - 0.02;
    frame.frac = 0.84;
    frame.width = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
    if (name === 'cap') {
      // la casquette elle-même remplit le cadre ; la tige du support sort par le haut (crochet hors champ)
      const cb = new THREE.Box3().setFromObject(p.mesh);
      frame.top = cb.max.y + 0.05; frame.bottom = cb.min.y - 0.02; frame.frac = 0.6;
      frame.width = Math.max(cb.max.x - cb.min.x, cb.max.z - cb.min.z);
    }
    frame.cy = (frame.top + frame.bottom) / 2;
    // casquette cadrée de près : la tringle, hors d'échelle, barrerait l'image
    rail.visible = name !== 'cap';
    key.position.set(0.5, c.y + 2.2, 2.4); key.target.position.copy(c);
    rim.position.set(-1.6, c.y + 1.6, -0.6); rim.target.position.copy(c);
    glow.position.set(0, c.y + 0.3, -0.7);
    key.castShadow = !lite;
    fit();
    render();
  }

  function render() { renderer.render(scene, camera); }

  function update(dt) {
    if (!spin.dragging) {
      spin.idle += dt;
      spin.a += spin.v * dt;
      spin.v *= Math.exp(-dt * 2.4);
      if (!reduced && spin.idle > 2.5) spin.a += dt * 0.28;
    }
    holder.rotation.y = spin.a;
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    update(dt);
    render();
  }

  await setModel(model);

  return {
    canvas,
    setModel,
    resize() { fit(); render(); },
    start() { if (running || disposed) return; running = true; last = 0; raf = requestAnimationFrame(loop); },
    stop() { running = false; cancelAnimationFrame(raf); },
    drag(dx) { spin.a += dx * 0.012; spin.v = dx * 0.012 * 60; spin.idle = 0; if (!running) { update(0); render(); } },
    setDragging(v) { spin.dragging = v; if (v) spin.v = 0; spin.idle = 0; },
    rotate(deg) { spin.a += THREE.MathUtils.degToRad(deg); spin.v = 0; spin.idle = 0; update(0); render(); },
    dispose() { disposed = true; this.stop(); renderer.dispose(); },
  };
}
