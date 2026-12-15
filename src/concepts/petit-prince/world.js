/**
 * PETIT PRINCE® — le monde 3D de l'accueil : un seul plan-séquence.
 *
 *   1. ATELIER   les tubes fluorescents s'allument en clignotant, la caméra s'approche de la presse ;
 *   2. PRESSE    le plateau descend, le T-shirt s'écrase (impact : flash rouge, gyrophare, secousse) ;
 *   3. PASSAGE   le plateau remonte, la caméra contourne la presse, le rideau se lève ;
 *   4. BOUTIQUE  la caméra entre, les lumières s'allument une à une, le portant-convoyeur s'anime.
 *
 * Dans la boutique : les pièces glissent le long de la tringle au défilement (inertie, balancement),
 * réagissent au pointeur (poussée, survol : la pièce s'avance sous sa propre lumière), et la pièce
 * choisie se décroche pour venir tourner devant la caméra pendant que la fiche s'ouvre.
 *
 * Le module n'écrit rien dans le DOM : il émet des évènements (impact, focus, survol…) que la page traduit.
 */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { studioEnvironment } from './3d/studio.js';
import { buildStore, STORE, LEVEL } from './3d/store.js';
import { buildPress, PRESS } from './3d/press.js';
import { buildPiece } from './3d/pieces.js';
import { chromeMaterial, nickelMaterial } from './3d/hardware.js';
import { brandFontsReady } from './brand.js';
import { RAIL_ITEMS } from './data.js';

export { RAIL_ITEMS };

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PZ = STORE.press.z;

export async function createWorld(canvas, { base, lite = false, reduced = false, dpr = 1.5, onStep = () => {} } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lite, powerPreference: 'high-performance' });
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x050505, 1);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#050505');
  scene.environment = studioEnvironment(renderer, 'fonderie');
  scene.environmentIntensity = 0.35;
  scene.fog = new THREE.Fog('#050505', 9, 22);

  const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 60);
  const look = V(0, 1, 0);

  await brandFontsReady();
  onStep('fonts');
  const store = buildStore({ renderer, lite });
  onStep('store');
  scene.add(store.group);
  const chrome = chromeMaterial();
  const nickel = nickelMaterial();
  const press = await buildPress({ base, lite });
  press.group.position.set(STORE.press.x, 0, PZ);
  scene.add(press.group);
  onStep('press');

  /* ---------------- post-traitement (ordinateur) ---------------- */
  let composer = null, bokeh = null, bloom = null;
  if (!lite) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.6, 0.45, 1.2);
    composer.addPass(bloom);
    bokeh = new BokehPass(scene, camera, { focus: 3, aperture: 0.0012, maxblur: 0.006 });
    // le miroir du sol n'a pas à être recalculé pour la passe de profondeur
    const render = bokeh.render.bind(bokeh);
    bokeh.render = (...a) => { if (store.mirror) store.mirror.visible = false; render(...a); if (store.mirror) store.mirror.visible = true; };
    composer.addPass(bokeh);
    composer.addPass(new OutputPass());
  }

  /* ---------------- cadrages ---------------- */
  const frame = { portrait: false, fov: 40, store: { pos: V(0, 1.5, 3.85), look: V(0, 1.45, 0) }, spacing: 1.0 };
  function layout(w, h) {
    const aspect = w / h;
    frame.portrait = aspect < 0.82;
    frame.fov = frame.portrait ? 52 : aspect < 1.25 ? 46 : 40;
    // portrait : les voisines dépassent à peine des bords (invitation à faire défiler)
    frame.spacing = frame.portrait ? 0.92 : 1.0;
    // portrait : caméra un peu plus basse, les pièces remontent au-dessus du bloc d'informations
    frame.store.pos.set(0, frame.portrait ? 1.17 : 1.5, frame.portrait ? 3.25 : 3.85);
    frame.store.look.set(0, frame.portrait ? 1.12 : 1.45, 0);
    camera.fov = frame.fov;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  }

  /* ---------------- portant ---------------- */
  const items = RAIL_ITEMS.map((it, i) => ({ ...it, i, pivot: new THREE.Group(), piece: null, proxy: null, ready: false,
    side: 0, sideV: 0, fore: 0, foreV: 0, twist: 0, twistV: 0, spin: 0, hover: 0, fade: 0 }));
  const railGroup = new THREE.Group();
  scene.add(railGroup);
  items.forEach((it) => railGroup.add(it.pivot));
  const loading = Promise.all(items.map(async (it) => {
    const p = await buildPiece(it.model, { base, lite, chrome, nickel, texture: lite ? 1024 : 2048, anisotropy: lite ? 4 : 8 });
    // pivot = axe de la tringle ; la pièce pend dessous
    p.group.position.set(0, -p.railY, -p.railZ);
    it.pivot.add(p.group);
    it.piece = p;
    const box = new THREE.Box3().setFromObject(p.mesh);
    const size = box.getSize(V()), c = box.getCenter(V());
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(size.x * 1.05, size.y * 1.02 + 0.1, Math.max(0.2, size.z * 1.2)), new THREE.MeshBasicMaterial({ visible: false }));
    proxy.position.copy(c).add(p.group.position);
    proxy.userData.item = it.i;
    it.pivot.add(proxy);
    it.proxy = proxy;
    it.center = proxy.position.clone();        // centre de la pièce dans le repère du pivot
    it.height = size.y;
    it.ready = true;
    it.pivot.traverse((o) => { if (o.isMesh && o !== proxy) o.castShadow = true; });
  }));

  // à l'arrivée, vue d'ensemble (pièce du milieu) ; la page fait ensuite glisser le portant
  const rail = { pos: 1, target: 1, vel: 0, prevVel: 0, focus: 1 };
  const pointer = { x: 0, y: 0, vx: 0, inside: false, px: 0, py: 0 };
  const ray = new THREE.Raycaster();
  let hovered = -1;
  // pièces décrochées : une active (fiche ouverte), les autres retournent sur la tringle
  const shows = new Map(); // i → { t, k (0..1), dir, rot, rotV, idle, dragging }
  let active = -1;
  const present = () => (active >= 0 ? shows.get(active) : null);

  /* ---------------- évènements ---------------- */
  const handlers = {};
  const emit = (name, data) => (handlers[name] || []).forEach((fn) => fn(data));

  /* ---------------- état général ---------------- */
  const state = { mode: 'intro', shake: 0, running: true, flash: 0, time: 0, beacon: 0 };
  let tl = null;

  function setStoreFinal() {
    store.setLevels({ atelier: 0.15, store: 1, flicker: 1 });
    store.setShutter(1);
    press.setPlaten(PRESS.rest);
    press.setBeacon(0);
    state.beacon = 0; state.flash = 0;
    store.lights.pressKey.color.setRGB(1, 1, 1);
    camera.position.copy(frame.store.pos);
    look.copy(frame.store.look);
    state.mode = 'store';
  }

  /* ---------------- ouverture ---------------- */
  // La timeline n'anime que des valeurs ; update() les applique à chaque image, si bien que
  // l'ouverture reste juste même quand on la saute ou qu'on la positionne (aperçus, captures).
  const intro = { pl: PRESS.rest, u: 0, shutter: 0, lv: { atelier: 0, store: 0, flicker: 1 }, pathPos: null, pathLook: null };
  /** Chronologie de l'ouverture (s) — la page s'y cale pour ses titres et le son. */
  const T = { flicker: 0.15, hydraulic: 2.3, crush: 4.2, impact: 4.55, lift: 5.3, reveal: 6.6, shutter: 7.9, lights: 9.2, arrive: 10.2 };

  function playIntro() {
    state.mode = 'intro';
    press.reset();
    Object.assign(intro, { pl: PRESS.rest, u: 0, shutter: 0 });
    Object.assign(intro.lv, { atelier: 0, store: 0, flicker: 1 });
    const P0 = V(2.5, 1.55, PZ + 4.1), L0 = V(0, 1.15, PZ);
    const P1 = V(1.15, 1.55, PZ + 1.85), L1 = V(0, 1.0, PZ + 0.02);
    // au ras de la table : le plateau rayé descend vers le T-shirt
    const P2 = V(0.62, 1.12, PZ + 1.0), L2 = V(0, 0.99, PZ + 0.04);
    // au-dessus : le T-shirt aplati se révèle quand le plateau remonte
    const P3 = V(0.32, 2.0, PZ + 0.8), L3 = V(0.02, 0.93, PZ - 0.02);
    camera.position.copy(P0); look.copy(L0);
    intro.pathPos = new THREE.CatmullRomCurve3([P3, V(1.2, 2.05, PZ + 0.95), V(1.85, 1.8, PZ - 0.5), V(0.75, 1.7, STORE.front + 0.9), V(0.15, 1.55, STORE.front - 0.4), frame.store.pos.clone()], false, 'centripetal');
    intro.pathLook = new THREE.CatmullRomCurve3([L3, V(0, 0.95, PZ - 0.1), V(0, 1.2, PZ - 2.2), V(0, 1.4, STORE.front - 1.5), V(0, 1.3, 1.2), frame.store.look.clone()], false, 'centripetal');
    const lv = intro.lv;

    tl = gsap.timeline({ onComplete: () => { tl = null; state.mode = 'store'; setStoreFinal(); emit('store'); } });
    // 1. tubes : allumage en clignotant
    tl.call(() => emit('flicker'), null, T.flicker);
    tl.set(lv, { atelier: 1 }, T.flicker);
    [[0.15, 1], [0.22, 0], [0.38, 1], [0.44, 0.1], [0.62, 0.9], [0.68, 0.2], [0.9, 1]].forEach(([t, f]) => tl.set(lv, { flicker: f }, t));
    tl.to(camera.position, { x: P1.x, y: P1.y, z: P1.z, duration: 2.3, ease: 'power2.inOut' }, 0.3);
    tl.to(look, { x: L1.x, y: L1.y, z: L1.z, duration: 2.3, ease: 'power2.inOut' }, 0.3);
    // 2. la presse descend, la caméra se baisse au niveau de la table
    tl.to(state, { beacon: 1, duration: 0.2 }, T.hydraulic - 0.1);
    tl.call(() => emit('hydraulic'), null, T.hydraulic);
    tl.to(intro, { pl: PRESS.bed + 0.085, duration: T.crush - 2.4, ease: 'power1.inOut' }, 2.4);
    tl.to(intro, { pl: PRESS.bed + 0.006, duration: T.impact - T.crush, ease: 'power3.in' }, T.crush);
    tl.to(camera.position, { x: P2.x, y: P2.y, z: P2.z, duration: 2.15, ease: 'sine.inOut' }, 2.4);
    tl.to(look, { x: L2.x, y: L2.y, z: L2.z, duration: 2.15, ease: 'sine.inOut' }, 2.4);
    tl.call(() => { state.shake = 1; state.flash = 1; emit('impact'); }, null, T.impact);
    // 3. remontée : la caméra passe au-dessus et découvre le T-shirt écrasé
    tl.call(() => emit('lift'), null, T.lift);
    tl.to(intro, { pl: PRESS.rest, duration: 1.4, ease: 'power2.inOut' }, T.lift);
    tl.to(state, { beacon: 0, duration: 0.4 }, T.lift + 0.6);
    tl.to(camera.position, { x: P3.x, y: P3.y, z: P3.z, duration: 1.6, ease: 'sine.inOut' }, T.lift - 0.1);
    tl.to(look, { x: L3.x, y: L3.y, z: L3.z, duration: 1.6, ease: 'sine.inOut' }, T.lift - 0.1);
    tl.call(() => emit('reveal'), null, T.reveal);
    // 4. contournement, le rideau se lève, la boutique s'allume
    tl.to(intro, { u: 1, duration: T.arrive + 0.6 - 7.2, ease: 'power2.inOut' }, 7.2);
    tl.call(() => emit('shutter'), null, T.shutter);
    tl.to(intro, { shutter: 1, duration: 1.5, ease: 'power1.inOut' }, T.shutter);
    tl.to(lv, { store: 0.3, duration: 1.0 }, T.shutter + 0.2);
    tl.call(() => emit('lights'), null, T.lights);
    tl.to(lv, { store: 1, duration: 1.4, ease: 'power2.out' }, T.lights);
    tl.to(lv, { atelier: 0.15, duration: 1.2 }, T.lights - 0.2);
    tl.call(() => emit('arrive'), null, T.arrive);
    return tl;
  }

  /** Applique l'état de l'ouverture (appelé à chaque image pendant l'ouverture). */
  function applyIntro() {
    press.setPlaten(intro.pl);
    store.setShutter(intro.shutter);
    store.setLevels(intro.lv);
    if (intro.u > 0) { intro.pathPos.getPointAt(intro.u, camera.position); intro.pathLook.getPointAt(intro.u, look); }
  }

  function skipIntro() {
    if (tl) { tl.kill(); tl = null; }
    setStoreFinal();
    emit('store');
  }

  /* ---------------- portant : contrôle ---------------- */
  const clampPos = (p) => THREE.MathUtils.clamp(p, 0, items.length - 1);
  function setRail(p) { rail.target = clampPos(p); }

  function pick() {
    if (state.mode !== 'store' || active >= 0) return -1;
    return hovered;
  }
  /** Pièce sous un point de l'écran (coordonnées normalisées −1…1), ou −1. */
  function pickAt(nx, ny) {
    if (state.mode !== 'store' || active >= 0) return -1;
    ray.setFromCamera({ x: nx, y: ny }, camera);
    const hits = ray.intersectObjects(items.filter((it) => it.proxy && it.pivot.visible).map((it) => it.proxy), false);
    return hits.length ? hits[0].object.userData.item : -1;
  }

  /** Place la pièce choisie devant la caméra (fiche ouverte) ; une autre pièce présentée retourne au portant. */
  function presentItem(i) {
    const it = items[i];
    if (!it?.ready) return false;
    if (active >= 0 && active !== i) shows.get(active).dir = -1;
    const prev = shows.get(i);
    const s = prev || { t: 0, k: 0, rot: 0, rotV: reduced ? 0 : 0.35, dragging: false, idle: 0 };
    s.dir = 1;
    shows.set(i, s);
    active = i;
    emit('present', it);
    return true;
  }
  function closePresent() {
    const p = present();
    if (p) p.dir = -1;
    active = -1;
  }
  function dragPresent(dx) {
    const p = present();
    if (!p) return;
    p.rot += dx * 0.012;
    p.rotV = 0;
    p.idle = 0;
  }

  /* ---------------- pointeur ---------------- */
  function setPointer(nx, ny, inside = true) {
    pointer.vx = nx - pointer.x;
    pointer.x = nx; pointer.y = ny; pointer.inside = inside;
  }

  /* ---------------- boucle ---------------- */
  const clock = new THREE.Clock();
  const tmp = V(), tmp2 = V();
  let raf = 0;
  let lastFocus = -1;

  function presentTarget(it, out) {
    // point de la vue (coordonnées normalisées) où centrer la pièce, et distance selon sa taille
    // portrait : la fiche occupe le bas (54 % de la hauteur, cf. .pp-sheet), la pièce se tient dans le haut
    const ndc = frame.portrait ? [0, 0.54] : [-0.34, 0.02];
    const fill = frame.portrait ? (it.model === 'cap' ? 0.3 : 0.36) : it.model === 'cap' ? 0.78 : 0.62;
    const h = Math.max(it.height, it.model === 'cap' ? 0.34 : 0.5);
    const d = h / (fill * 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    tmp.set(ndc[0], ndc[1], 0.5).unproject(camera).sub(camera.position).normalize();
    out.copy(camera.position).addScaledVector(tmp, d);
    // le pivot se place pour que le centre de la pièce tombe sur ce point
    out.sub(it.center);
    return out;
  }

  function update(dt, t) {
    if (state.mode === 'intro' && tl) applyIntro();
    // caméra : légère parallaxe au pointeur ; elle accompagne un peu le portant
    if (state.mode === 'store') {
      const along = (rail.pos - (items.length - 1) / 2) * (frame.portrait ? 0 : 0.22);
      const px = reduced ? 0 : pointer.x * 0.12, py = reduced ? 0 : pointer.y * 0.05;
      tmp.copy(frame.store.pos).add(tmp2.set(px + along, py, 0));
      camera.position.lerp(tmp, 1 - Math.exp(-dt * 3));
      tmp.copy(frame.store.look).x += along * 0.8;
      look.lerp(tmp, 1 - Math.exp(-dt * 3));
    }
    // secousse de l'impact
    let shakeX = 0, shakeY = 0;
    if (state.shake > 0.001) {
      state.shake *= Math.exp(-dt * 6);
      shakeX = (Math.sin(t * 87) + Math.sin(t * 131)) * 0.012 * state.shake;
      shakeY = Math.sin(t * 103) * 0.016 * state.shake;
    }
    camera.lookAt(look.x + shakeX, look.y + shakeY, look.z);
    if (state.flash > 0.001) {
      state.flash *= Math.exp(-dt * 5);
      store.lights.pressKey.color.setRGB(1, 1 - 0.75 * state.flash, 1 - 0.7 * state.flash);
    }
    // gyrophare : pulsation tant que la presse travaille, éclair rouge à l'impact
    if (state.mode === 'intro') press.setBeacon(Math.max(state.beacon * (0.55 + 0.45 * Math.sin(t * 11)), state.flash));

    // portant
    const prevPos = rail.pos;
    const k = reduced ? 1 : 1 - Math.exp(-dt * 4.2);
    rail.pos += (rail.target - rail.pos) * k;
    const vel = (rail.pos - prevPos) / Math.max(dt, 1e-3) * frame.spacing;
    const acc = (vel - rail.prevVel) / Math.max(dt, 1e-3);
    rail.prevVel = vel;
    const focus = Math.round(rail.pos);
    if (focus !== lastFocus) { lastFocus = focus; emit('focus', { index: focus, item: items[focus] }); }

    // survol
    let hov = -1;
    if (state.mode === 'store' && active < 0 && pointer.inside) {
      ray.setFromCamera({ x: pointer.x, y: pointer.y }, camera);
      const hits = ray.intersectObjects(items.filter((it) => it.proxy).map((it) => it.proxy), false);
      if (hits.length) hov = hits[0].object.userData.item;
    }
    if (hov !== hovered) { hovered = hov; emit('hover', hov >= 0 ? items[hov] : null); }

    // décrochage / raccrochage de la pièce présentée (1,1 s, piloté image par image)
    shows.forEach((sh, i) => {
      sh.t = THREE.MathUtils.clamp(sh.t + (dt / (reduced ? 0.001 : 1.1)) * sh.dir, 0, 1);
      const u = sh.t;
      sh.k = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      if (sh.dir < 0 && sh.t === 0) shows.delete(i);
    });
    const pres = present();
    items.forEach((it) => {
      const x = (it.i - rail.pos) * frame.spacing;
      it.fade += ((it.ready ? 1 : 0) - it.fade) * (1 - Math.exp(-dt * 3));
      const isHover = it.i === hovered;
      it.hover += ((isHover ? 1 : 0) - it.hover) * (1 - Math.exp(-dt * 8));
      // proximité horizontale du pointeur (écran) : poussée douce
      tmp.set(x, STORE.rail.y - 0.5, STORE.rail.z).project(camera);
      const near = pointer.inside ? Math.max(0, 1 - Math.abs(pointer.x - tmp.x) * 3.2) : 0;
      // balancement latéral (inertie du convoyeur + vitesse du pointeur)
      const sideF = -acc * 0.028 - pointer.vx * near * 30;
      it.sideV += (-22 * it.side - 2.4 * it.sideV + sideF) * dt;
      it.side += it.sideV * dt;
      it.side = THREE.MathUtils.clamp(it.side, -0.35, 0.35);
      // avant-arrière : survol = la pièce s'avance
      const foreT = reduced ? 0 : -0.15 * it.hover - 0.03 * near;
      it.foreV += (-26 * (it.fore - foreT) - 3.2 * it.foreV) * dt;
      it.fore += it.foreV * dt;
      // torsion : vers le pointeur au survol, respiration au repos
      const twistT = (reduced ? 0 : 0.035 * Math.sin(t * 0.5 + it.i * 1.7)) + it.hover * (pointer.x - tmp.x) * 0.9;
      it.twistV += (-14 * (it.twist - twistT) - 2.6 * it.twistV) * dt;
      it.twist += it.twistV * dt;

      const pv = it.pivot;
      const rest = tmp2.set(x, STORE.rail.y, STORE.rail.z);
      const sh = shows.get(it.i);
      if (sh) {
        const dest = presentTarget(it, V());
        pv.position.lerpVectors(rest, dest, sh.k);
        if (!sh.dragging) { sh.idle += dt; if (sh.idle > 2.5) sh.rotV += ((reduced ? 0 : 0.35) - sh.rotV) * dt; }
        sh.rot += sh.rotV * dt * sh.k * (reduced ? 0 : 1);
        pv.rotation.set(it.fore * (1 - sh.k), sh.rot * sh.k + it.twist * (1 - sh.k), it.side * (1 - sh.k));
      } else {
        pv.position.copy(rest);
        pv.rotation.set(it.fore, it.twist, it.side);
      }
      // apparition progressive (chargement) : la pièce descend sur la tringle
      pv.position.y += (1 - it.fade) * 0.6;
      pv.visible = it.fade > 0.01;
    });

    // lumière de survol sur la pièce survolée (sauf celle déjà dans le faisceau central)
    const hl = store.hover;
    const hi = hovered >= 0 ? items[hovered] : null;
    const presented = pres ? items[active] : null;
    const tgtItem = presented || hi;
    const want = tgtItem ? (presented ? LEVEL.present * pres.k : LEVEL.hover) : 0;
    hl.intensity += (want * (state.mode === 'store' ? 1 : 0) - hl.intensity) * (1 - Math.exp(-dt * 6));
    if (tgtItem) {
      tgtItem.pivot.localToWorld(tmp.copy(tgtItem.center));
      hl.target.position.lerp(tmp, 1 - Math.exp(-dt * 8));
      hl.position.set(hl.target.position.x * 0.6 + 0.4, STORE.ceil - 0.6, hl.target.position.z + 3);
    }
    // dans la fiche, le reste de la boutique s'efface
    if (state.mode === 'store') {
      const dim = pres ? 1 - 0.65 * pres.k : 1;
      store.spots.left.intensity = LEVEL.side * dim;
      store.spots.right.intensity = LEVEL.side * dim;
      store.spots.main.intensity = LEVEL.main * (pres ? 1 - 0.4 * pres.k : 1);
    }

    // mise au point
    if (bokeh) {
      let fd;
      if (state.mode === 'intro') fd = camera.position.distanceTo(V(0, 1.0, PZ));
      else if (pres) fd = camera.position.distanceTo(items[active].pivot.localToWorld(tmp.copy(items[active].center)));
      else fd = camera.position.distanceTo(V(0, 1.1, STORE.rail.z));
      bokeh.uniforms.focus.value += (fd - bokeh.uniforms.focus.value) * (1 - Math.exp(-dt * 5));
      // boutique : flou léger, l'enseigne et le néon (la marque) restent lisibles ; fiche ouverte : le fond s'efface
      bokeh.uniforms.aperture.value = pres ? 0.0024 : state.mode === 'intro' ? 0.0012 : 0.0006;
    }
    pointer.vx *= Math.exp(-dt * 10);
  }

  function render() {
    if (composer) composer.render(); else renderer.render(scene, camera);
  }

  function loop() {
    raf = 0;
    if (!state.running) return;
    const dt = Math.min(clock.getDelta(), 1 / 20);
    state.time += dt;
    update(dt, state.time);
    render();
    raf = requestAnimationFrame(loop);
  }

  function resize() {
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    layout(w, h);
    if (composer) { composer.setSize(w, h); bloom.resolution.set(w / 2, h / 2); }
    store.resize(w * dpr, h * dpr);
    if (state.mode === 'store' && !tl) { camera.position.copy(frame.store.pos); look.copy(frame.store.look); }
  }
  resize();

  const world = {
    camera, scene, renderer, items, loading,
    get mode() { return state.mode; },
    get railPos() { return rail.pos; },
    get presenting() { return active; },
    on(name, fn) { (handlers[name] ||= []).push(fn); return world; },
    playIntro, skipIntro, setRail, pick, pickAt, presentItem, closePresent, dragPresent, setPointer, resize,
    setDragging(v) { const p = present(); if (p) { p.dragging = v; if (!v) p.idle = 0; } },
    start() { if (!state.running) state.running = true; clock.getDelta(); if (!raf) raf = requestAnimationFrame(loop); },
    stop() { state.running = false; if (raf) cancelAnimationFrame(raf); raf = 0; },
    /** Prépare l'état final sans animation (mouvement réduit, retour sur la page). */
    showStore() { if (tl) { tl.kill(); tl = null; } setStoreFinal(); },
    /** Chronologie de l'ouverture (secondes). */
    timing: T,
    /** Vue fixe (captures, aperçus) : la caméra cesse de suivre l'ouverture et le portant. */
    setView(pos, target) { state.mode = 'view'; camera.position.copy(pos); look.copy(target); },
    /** Une image (captures, aperçus). */
    renderOnce() { update(1 / 60, state.time); render(); },
    // fait avancer la simulation sans dessiner (outils de rendu : laisser les pièces se poser)
    advance(seconds) { for (let i = 0, n = Math.round(seconds * 60); i < n; i++) update(1 / 60, state.time); },
    dispose() {
      world.stop();
      tl?.kill();
      store.dispose();
      renderer.dispose();
      composer?.dispose?.();
    },
  };
  world.start();
  return world;
}
