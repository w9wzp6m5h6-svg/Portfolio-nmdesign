/**
 * PETIT PRINCE — visionneuse 3D de la fiche produit.
 * La pièce simulée (même modèle que les visuels), en lumière « craie », à tourner :
 *  - glisser (souris, doigt ou stylet) pour tourner, flèches du clavier quand la vue a le focus ;
 *  - rotation lente au repos (jamais en mouvement réduit) ;
 *  - rendu suspendu hors écran et onglet caché ; changement de coloris sans recharger la forme.
 */
import * as THREE from 'three';
import { loadGarment, buildGarmentMesh } from './3d/garment.js';
import { SPECS } from './3d/specs.js';
import { chromeMaterial, hanger, hoodCords, zipPuller } from './3d/hardware.js';
import { studioEnvironment, studioLights } from './3d/studio.js';
import { buildBag } from './3d/bag.js';

const disposeTree = (obj) => obj.traverse((o) => {
  if (!o.isMesh) return;
  o.geometry?.dispose();
  const mats = Array.isArray(o.material) ? o.material : [o.material];
  mats.forEach((m) => { if (!m || m.userData.shared) return; ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap'].forEach((k) => m[k]?.dispose()); m.dispose(); });
});

export async function createViewer(canvas, { base, model, hex, lite = false, reduced = false, dpr = 1.5 }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.environment = studioEnvironment(renderer, 'craie');
  const { key } = studioLights(scene, 'craie', { shadowSize: 512 });
  key.castShadow = false;
  const chrome = chromeMaterial();
  chrome.userData.shared = true;
  const tex = lite ? 1024 : 2048;

  const holder = new THREE.Group();
  scene.add(holder);
  let current = null, data = null, meta = null;

  async function build(colour) {
    const group = new THREE.Group();
    if (model === 'bag') {
      group.add(buildBag({ color: colour, chrome, texture: tex / 2 }).group);
      meta = { kind: 'bag' };
    } else {
      data = data || await loadGarment(model, base);
      meta = data.meta;
      group.add(buildGarmentMesh(data, SPECS[model](colour), { texture: tex, anisotropy: lite ? 4 : 8 }));
      if (meta.kind === 'top' && meta.neck !== 'hood') {
        const hg = hanger(meta.hanger, chrome);
        hg.children.slice(0, 3).forEach((c) => (c.visible = false)); // crochet seul au-dessus du col
        group.add(hg);
      }
      if (meta.cords) group.add(hoodCords(meta.cords, { color: '#111214', mat: chrome }));
      if (model === 'jacket' || model === 'windbreaker') {
        const top = new THREE.Vector3(...meta.centerFront[0]);
        const zp = zipPuller(chrome);
        zp.position.copy(top).add(new THREE.Vector3(0, model === 'jacket' ? 0.06 : -0.35, 0.012));
        if (model === 'windbreaker') zp.position.y = top.y - 0.1;
        zp.rotation.x = -0.12;
        group.add(zp);
      }
      if (meta.kind === 'pants' && meta.clips) {
        const [a, b] = meta.clips;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(b[0] - a[0] + 0.05, 0.022, 0.03), chrome);
        bar.position.set((a[0] + b[0]) / 2, 0.006, 0);
        group.add(bar);
      }
    }
    if (current) { holder.remove(current); disposeTree(current); }
    current = group;
    holder.add(group);
  }

  await build(hex);

  // cadrage sur la boîte englobante -----------------------------------------------------
  const box = new THREE.Box3().setFromObject(holder);
  if (meta.kind === 'bag') { box.min.z = -0.06; box.max.z = Math.min(box.max.z, 0.06); }
  const size = box.getSize(new THREE.Vector3());
  const target = box.getCenter(new THREE.Vector3());
  const cam = new THREE.PerspectiveCamera(24, 1, 0.05, 30);
  let dist = 3;
  const resize = () => {
    const w = canvas.clientWidth || 600, h = canvas.clientHeight || 750;
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    const fitH = Math.max(size.y + 0.04, (Math.max(size.x, size.z) + 0.06) / cam.aspect) * 1.14;
    dist = fitH / 2 / Math.tan((cam.fov * Math.PI) / 360);
    dirty = true;
  };

  // interaction ----------------------------------------------------------------------------------
  let yaw = 0.35, pitch = 0.04, vYaw = 0, dragging = false, lastX = 0, lastY = 0, idle = 0, dirty = true;
  let running = false, raf = 0, visible = true, last = performance.now();
  const onDown = (e) => {
    dragging = true; lastX = e.clientX; lastY = e.clientY; vYaw = 0; idle = 0;
    canvas.setPointerCapture?.(e.pointerId);
    canvas.classList.add('is-dragging');
    start();
  };
  const onMove = (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    yaw += dx * 0.009; vYaw = dx * 0.009;
    pitch = THREE.MathUtils.clamp(pitch + dy * 0.004, -0.28, 0.42);
    dirty = true;
  };
  const onUp = () => { dragging = false; canvas.classList.remove('is-dragging'); };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  const onKey = (e) => {
    const k = { ArrowLeft: [-0.26, 0], ArrowRight: [0.26, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[e.key];
    if (!k) return;
    e.preventDefault();
    yaw += k[0]; pitch = THREE.MathUtils.clamp(pitch + k[1], -0.28, 0.42); idle = 0; vYaw = 0; dirty = true;
    if (!running) renderOnce();
  };
  canvas.addEventListener('keydown', onKey);

  function update(dt) {
    if (!dragging) {
      yaw += vYaw; vYaw *= Math.pow(0.04, dt); // inertie
      idle += dt;
      if (!reduced && idle > 2.5) { yaw += dt * 0.22; dirty = true; }
      if (Math.abs(vYaw) > 1e-4) dirty = true;
    }
    cam.position.set(
      target.x + Math.sin(yaw) * Math.cos(pitch) * dist,
      target.y + Math.sin(pitch) * dist,
      target.z + Math.cos(yaw) * Math.cos(pitch) * dist,
    );
    cam.lookAt(target);
  }
  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    if (dirty) { renderer.render(scene, cam); dirty = false; }
    if (running) raf = requestAnimationFrame(frame);
  }
  const renderOnce = () => { update(0); renderer.render(scene, cam); dirty = false; };
  function start() { if (running || !visible || document.hidden) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
  function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }

  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); else stop(); });
  io.observe(canvas);
  const onVis = () => { if (document.hidden) stop(); else start(); };
  document.addEventListener('visibilitychange', onVis);
  const ro = 'ResizeObserver' in window ? new ResizeObserver(() => { resize(); renderOnce(); }) : null;
  ro?.observe(canvas);

  resize();
  renderer.compile(scene, cam);
  renderOnce();
  start();

  return {
    async setColour(c) { await build(c); dirty = true; if (!running) renderOnce(); },
    dispose() {
      stop(); io.disconnect(); ro?.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      canvas.removeEventListener('keydown', onKey);
      if (current) disposeTree(current);
      renderer.dispose();
    },
  };
}
