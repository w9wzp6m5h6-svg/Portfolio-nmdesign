/**
 * PETIT PRINCE — scène 3D de l'accueil.
 * Le hoodie PP-01 (drapé simulé, cuit dans tools/petit-prince/bake.mjs) suspendu dans la fonderie,
 * entouré des huit pièces de quincaillerie chromée en orbite.
 *  - pointeur : légère parallaxe de caméra, les pièces s'écartent du curseur (ressort amorti) ;
 *  - défilement (0 → 1) : héros → manifeste (le vêtement se décale et tourne) → anatomie
 *    (le vêtement remonte, chaque pièce vient se poser au-dessus de son libellé dans la grille) ;
 *  - mouvement réduit : aucune animation continue, deux états fixes (héros / anatomie) ;
 *  - rendu suspendu hors écran et onglet caché.
 */
import * as THREE from 'three';
import { loadGarment, buildGarmentMesh } from './3d/garment.js';
import { SPECS } from './3d/specs.js';
import { chromeMaterial, hoodCords, heroPiece, HERO_PIECES } from './3d/hardware.js';
import { studioEnvironment, studioLights, perforatedFloor, PALETTE } from './3d/studio.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

export async function createStage(canvas, { base, lite = false, reduced = false, dpr = 1.5 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lite, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.environment = studioEnvironment(renderer, 'fonderie');
  const { key } = studioLights(scene, 'fonderie', { shadowSize: 512 });
  key.castShadow = false;
  scene.fog = new THREE.Fog(PALETTE.fonderie, 3.4, 8);
  const chrome = chromeMaterial();

  // vêtement -------------------------------------------------------------------
  const data = await loadGarment('hoodie', base);
  const mesh = buildGarmentMesh(data, SPECS.hoodie(), { texture: lite ? 1024 : 2048, anisotropy: lite ? 4 : 8 });
  const garment = new THREE.Group();
  garment.add(mesh);
  if (data.meta.cords) garment.add(hoodCords(data.meta.cords, { mat: chrome }));
  const box = new THREE.Box3().setFromObject(garment);
  const center = box.getCenter(new THREE.Vector3());
  const H = box.max.y - box.min.y;
  garment.position.sub(center);
  const pivot = new THREE.Group();
  pivot.add(garment);
  scene.add(pivot);

  const floor = perforatedFloor({ size: 12, px: lite ? 512 : 1024 });
  floor.material.color.setScalar(0.42); // plus sombre qu'en campagne : le texte passe dessus
  floor.position.y = -H / 2 - 0.36;
  scene.add(floor);

  // quincaillerie ------------------------------------------------------------------
  const pieces = HERO_PIECES.map((p, i) => {
    const inner = heroPiece(p.id, chrome);
    const holder = new THREE.Group();
    holder.add(inner);
    scene.add(holder);
    const a = (i / HERO_PIECES.length) * Math.PI * 2 + 0.35;
    return {
      id: p.id, holder, inner,
      angle: a, speed: 0.11 + (i % 3) * 0.025, rx: 0.62 + (i % 2) * 0.12, rz: 0.42, y: Math.sin(i * 1.7) * 0.26 + 0.04,
      bob: 0.6 + i * 0.13, spin: new THREE.Vector3(0.3 + (i % 3) * 0.12, 0.45 + (i % 2) * 0.2, 0.1),
      push: new THREE.Vector3(), vel: new THREE.Vector3(), slot: new THREE.Vector3(), hasSlot: false,
      rot: new THREE.Euler(i * 0.9, i * 1.3, i * 0.4),
    };
  });

  // caméra ---------------------------------------------------------------------------
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 40);
  const camBase = new THREE.Vector3();
  let W = 1, Hh = 1, exitY = 0;
  const resize = () => {
    W = canvas.clientWidth || window.innerWidth; Hh = canvas.clientHeight || window.innerHeight;
    renderer.setSize(W, Hh, false);
    cam.aspect = W / Hh;
    // le vêtement occupe ~72 % de la hauteur ; en portrait, on recule pour garder les orbites
    const fitH = Math.max(H / 0.72, (1.75 / cam.aspect));
    const dist = fitH / 2 / Math.tan((cam.fov * Math.PI) / 360);
    camBase.set(0, 0.02, dist);
    exitY = Math.max(H * 1.6, fitH / 2 + H / 2 + 0.25); // assez haut pour sortir du cadre, même en portrait
    // brouillard relatif à la caméra : en portrait elle recule, le vêtement ne doit pas s'y noyer
    scene.fog.near = dist - 0.2;
    scene.fog.far = dist + 4.4;
    // en portrait, le sol passe sous le texte du héros : plus sombre
    floor.material.color.setScalar(cam.aspect < 0.9 ? 0.24 : 0.42);
    cam.updateProjectionMatrix();
    slotsDirty = true;
  };

  // état ------------------------------------------------------------------------------
  let progress = 0, target = 0;
  const pointer = new THREE.Vector2(0, 0), pointerSmooth = new THREE.Vector2(0, 0);
  let pointerActive = false;
  let slotEls = [], slotsDirty = true;
  let time = 0, last = performance.now(), running = false, raf = 0, visible = true;
  const ray = new THREE.Raycaster();
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();

  function computeSlots() {
    if (!slotEls.length) return;
    const rect = canvas.getBoundingClientRect();
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    cam.position.copy(camBase); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
    slotEls.forEach((el, i) => {
      const r = el.getBoundingClientRect();
      if (!r.width) return;
      const nx = ((r.left + r.width / 2 - rect.left) / rect.width) * 2 - 1;
      const ny = -(((r.top + r.height / 2 - rect.top) / rect.height) * 2 - 1);
      ray.setFromCamera({ x: nx, y: ny }, cam);
      ray.ray.intersectPlane(plane, pieces[i].slot);
      // taille : la pièce remplit ~60 % de la case
      const span = (r.height / rect.height) * 2 * Math.tan((cam.fov * Math.PI) / 360) * camBase.z;
      pieces[i].slotScale = Math.max(1.6, Math.min(4.2, span * 22));
      pieces[i].hasSlot = true;
    });
    slotsDirty = false;
  }

  function update(dt) {
    if (!reduced) time += dt;
    progress += (target - progress) * (reduced ? 1 : Math.min(1, dt * 6));
    const p = progress;
    const pManifest = smooth(0.18, 0.42, p); // le vêtement se décale
    const pGather = smooth(0.48, 0.74, p); // les pièces rejoignent la grille
    const portrait = cam.aspect < 0.9;

    pointerSmooth.lerp(pointer, reduced ? 1 : Math.min(1, dt * 4));
    cam.position.copy(camBase);
    if (!reduced) { cam.position.x += pointerSmooth.x * 0.09 * (1 - pGather); cam.position.y += pointerSmooth.y * 0.05 * (1 - pGather); }
    cam.lookAt(0, 0, 0);
    cam.updateMatrixWorld();

    // vêtement : rotation lente, décalage au manifeste, remontée à l'anatomie
    const sway = reduced ? 0 : Math.sin(time * 0.35) * 0.08;
    pivot.rotation.y = sway + pointerSmooth.x * 0.25 * (1 - pManifest) + pManifest * (portrait ? 0.4 : -0.55);
    pivot.position.x = pManifest * (portrait ? 0 : 0.42);
    pivot.position.y = pGather * exitY + (portrait ? pManifest * 0.18 : 0);
    pivot.position.z = portrait ? -pManifest * 0.4 : 0;
    floor.position.y = -H / 2 - 0.36 - pManifest * 0.25 - pGather * 2.4;
    floor.visible = pGather < 0.9;

    if (slotsDirty && pGather > 0) computeSlots();
    // rayon du pointeur pour la répulsion
    if (pointerActive && !reduced) ray.setFromCamera(pointerSmooth, cam);

    pieces.forEach((pc, i) => {
      const a = pc.angle + time * pc.speed;
      const ox = Math.cos(a) * pc.rx * (1 + pManifest * 0.25);
      const oz = Math.sin(a) * pc.rz;
      const oy = pc.y + Math.sin(time * pc.bob + i) * 0.03;
      tmp.set(ox + pivot.position.x * 0.6, oy, oz);
      // répulsion autour du curseur (ressort amorti), seulement en orbite
      if (pointerActive && !reduced && pGather < 0.5) {
        const d = ray.ray.distanceSqToPoint(tmp2.copy(tmp).add(pc.push));
        if (d < 0.05) {
          const closest = ray.ray.closestPointToPoint(tmp2, new THREE.Vector3());
          const away = tmp2.sub(closest).normalize().multiplyScalar((0.05 - d) * 9);
          pc.vel.addScaledVector(away, dt * 60);
        }
      }
      pc.vel.addScaledVector(pc.push, -dt * 9);
      pc.vel.multiplyScalar(Math.max(0, 1 - dt * 5));
      pc.push.addScaledVector(pc.vel, dt);
      tmp.add(pc.push);
      if (pc.hasSlot) tmp.lerp(pc.slot, pGather);
      pc.holder.position.copy(tmp);
      const s = THREE.MathUtils.lerp(2.3, pc.slotScale || 2.6, pGather);
      pc.holder.scale.setScalar(s);
      pc.inner.rotation.set(pc.rot.x + time * pc.spin.x * (1 - pGather * 0.7), pc.rot.y + time * pc.spin.y, pc.rot.z + time * pc.spin.z * (1 - pGather));
      if (pGather > 0.98) { pc.inner.rotation.x = THREE.MathUtils.lerp(pc.inner.rotation.x, 0.35, 0.5); }
    });
  }

  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    renderer.render(scene, cam);
    if (running && !reduced) raf = requestAnimationFrame(frame);
  }
  const renderOnce = () => { last = performance.now(); update(reduced ? 1 : 0.016); renderer.render(scene, cam); };

  const start = () => { if (running || reduced) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); };
  const stop = () => { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; };

  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !document.hidden) start(); else stop(); });
  io.observe(canvas);
  const onVis = () => { if (document.hidden) stop(); else if (visible) start(); };
  document.addEventListener('visibilitychange', onVis);
  const onResize = () => { resize(); if (reduced) renderOnce(); };
  window.addEventListener('resize', onResize);

  resize();
  renderer.compile(scene, cam);
  renderOnce();

  return {
    setProgress(v) {
      target = reduced ? (v > 0.55 ? 1 : 0) : clamp01(v);
      if (reduced) { progress = target; renderOnce(); }
    },
    setPointer(x, y) { pointer.set(x, y); pointerActive = true; },
    clearPointer() { pointer.set(0, 0); pointerActive = false; },
    setSlots(els) { slotEls = els; slotsDirty = true; if (reduced) renderOnce(); },
    refreshSlots() { slotsDirty = true; },
    start, stop, renderOnce,
    dispose() { stop(); io.disconnect(); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('resize', onResize); renderer.dispose(); },
  };
}
