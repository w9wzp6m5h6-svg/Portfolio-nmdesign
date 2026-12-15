/**
 * PETIT PRINCE® — la pièce en 3D de la fiche produit (Windbreaker Set ou casquette du Drop 001).
 *
 * Même plateau que les rendus HD (3d/stage.js : lumières, ombre, focale 20°, cadrage) : l'affiche
 * (rendu du coloris) et la 3D se superposent, le fondu de l'une à l'autre se fait sans saut.
 *
 * La pièce tourne sur son plateau (glisser, flèches, inertie) ; la caméra vise un point de la pièce
 * (repère du plateau) à une distance et une hauteur données : zoomer, c'est rapprocher la caméra de
 * ce point. Pincer, Ctrl + molette ou les boutons ± zooment vers le doigt ou le pointeur ; double-clic
 * (ou double-tap) sur la pièce : gros plan à cet endroit, puis retour. Points de détail : la caméra
 * se place face à la broderie ou à la couture choisie.
 *
 * Rendu à la demande : rien ne se dessine quand rien ne bouge, ni quand la pièce est hors de l'écran.
 */
import * as THREE from 'three';
import { createStage, frameBox, VIEWS } from './3d/stage.js';

const TAU = Math.PI * 2;
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const wrapNear = (a, ref) => a + Math.round((ref - a) / TAU) * TAU;

/**
 * opts = { model: 'outfit'|'cap', colour, base (URL des vêtements cuits), lite, dpr, reduced,
 *          view (vue de départ), surface (élément des gestes), fit(w, h) (agrandissement du cadrage),
 *          onProgress(étape), onFrame(points, état), onChange(état), onHint(), onLost() }.
 * Renvoie (une fois la pièce construite) { setColour, setView, focus, zoomBy, reset, project, dispose, … }.
 */
export async function createProductStage(canvas, opts) {
  const o = { model: 'outfit', lite: false, dpr: 1, reduced: false, ...opts };
  const cap = o.model === 'cap';
  const step = (s) => o.onProgress?.(s);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(o.dpr);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const stage = createStage(renderer, { shadowSize: o.lite ? 1024 : 2048 });
  const camera = new THREE.PerspectiveCamera(20, 4 / 5, 0.01, 20);

  step('modèle');
  let subject, views;
  if (cap) {
    const { buildCapDrop, CAP_VIEWS } = await import('./3d/cap-drop.js');
    subject = await buildCapDrop({ texture: o.lite ? 2048 : 4096, lite: o.lite, aniso: o.lite ? 4 : 8 });
    views = { ...CAP_VIEWS };
  } else {
    const { buildOutfit } = await import('./3d/outfit.js');
    subject = await buildOutfit({ base: o.base, colorway: o.colour, texture: o.lite ? 1024 : 2048, patchPx: o.lite ? 24 : 40, aniso: o.lite ? 4 : 8, onProgress: step });
    views = { ...VIEWS };
  }
  step('lumière');
  stage.setSubject(subject.group);
  // la pièce tourne autour du centre de son encombrement, comme sur un plateau
  const box0 = new THREE.Box3().setFromObject(subject.group);
  const c0 = box0.getCenter(new THREE.Vector3());
  subject.group.position.set(-c0.x, 0, -c0.z);
  subject.group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(subject.group);
  const size = box.getSize(new THREE.Vector3());
  const frame = { margin: cap ? 0.02 : 0.07, tilt: cap ? 0.28 : 0.02 };
  const meshes = [];
  subject.group.traverse((m) => { if (m.isMesh && m.material?.type !== 'MeshBasicMaterial' && !(m.material?.transparent && m.renderOrder > 1)) meshes.push(m); });

  // état de la caméra : actuel (cur) et visé (goal) ; tgt est dans le repère du plateau
  const home = { yaw: 0, elev: 0, dist: 1, tgt: new THREE.Vector3() };
  const cur = { yaw: 0, elev: 0, dist: 1, tgt: new THREE.Vector3() };
  const goal = { yaw: 0, elev: 0, dist: 1, tgt: new THREE.Vector3() };
  const minDist = cap ? 0.13 : 0.42;
  let spin = 0; // inertie (rad/s)
  let width = 1, height = 1;

  // cadrage de départ = celui des rendus (4:5) affichés « contain » dans le cadre de la page :
  // plus large que 4:5, la hauteur fait foi (même distance) ; plus étroit, la largeur (on recule)
  const RENDER_ASPECT = 4 / 5;
  function computeHome() {
    camera.aspect = RENDER_ASPECT;
    camera.updateProjectionMatrix();
    const { center, distance } = frameBox(camera, box, frame);
    const aspect = width / height;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    home.tgt.copy(center);
    home.elev = Math.atan(frame.tilt);
    // opts.fit : agrandissement commun à l'affiche et à la 3D (casquette dans un cadre large)
    const fit = o.fit ? o.fit(width, height) : 1;
    home.dist = (distance * Math.max(1, RENDER_ASPECT / aspect) * Math.hypot(1, frame.tilt)) / fit;
    camera.near = 0.01;
    camera.far = home.dist + 6;
    camera.updateProjectionMatrix();
  }
  const zoomed = () => goal.dist < home.dist * 0.9;
  const clampGoal = () => {
    goal.dist = THREE.MathUtils.clamp(goal.dist, minDist, home.dist * 1.04);
    goal.elev = THREE.MathUtils.clamp(goal.elev, -0.12, 1.1);
    // on ne s'éloigne pas de la pièce : le point visé reste dans son encombrement
    const pad = cap ? 0.02 : 0.05;
    goal.tgt.x = THREE.MathUtils.clamp(goal.tgt.x, box.min.x - pad, box.max.x + pad);
    goal.tgt.y = THREE.MathUtils.clamp(goal.tgt.y, box.min.y, box.max.y);
    goal.tgt.z = THREE.MathUtils.clamp(goal.tgt.z, box.min.z - pad, box.max.z + pad);
  };

  // ---------------------------------------------------------------------------------------------
  const rot = new THREE.Matrix4();
  const tw = new THREE.Vector3();
  function placeCamera() {
    stage.turntable.rotation.y = cur.yaw;
    stage.turntable.updateMatrixWorld(true);
    tw.copy(cur.tgt).applyMatrix4(rot.makeRotationY(cur.yaw));
    camera.position.set(tw.x, tw.y + Math.sin(cur.elev) * cur.dist, tw.z + Math.cos(cur.elev) * cur.dist);
    camera.lookAt(tw);
  }

  // points de détail → écran
  const hp = subject.hotspots.map((h) => ({ ...h, world: new THREE.Vector3(), x: 0, y: 0, facing: 0 }));
  const nW = new THREE.Vector3(), toCam = new THREE.Vector3(), q = new THREE.Quaternion();
  function project() {
    stage.turntable.getWorldQuaternion(q);
    for (const h of hp) {
      h.world.copy(h.position);
      subject.group.localToWorld(h.world);
      nW.copy(h.view || h.normal).applyQuaternion(q);
      toCam.copy(camera.position).sub(h.world).normalize();
      h.facing = nW.dot(toCam);
      const p = h.world.clone().project(camera);
      h.x = (p.x * 0.5 + 0.5) * width;
      h.y = (-p.y * 0.5 + 0.5) * height;
      h.inView = p.z < 1 && h.x > -20 && h.x < width + 20 && h.y > -20 && h.y < height + 20;
    }
    return hp;
  }

  // ---------------------------------------------------------------------------------------------
  let raf = 0, last = 0, visible = true, disposed = false, lost = false, frames = 0;
  const state = () => ({ zoomed: zoomed(), zoom: home.dist / cur.dist, yaw: cur.yaw, frames });
  function needs() {
    return Math.abs(goal.yaw - cur.yaw) > 1e-4 || Math.abs(goal.elev - cur.elev) > 1e-4 || Math.abs(goal.dist - cur.dist) > 1e-4
      || goal.tgt.distanceToSquared(cur.tgt) > 1e-9 || Math.abs(spin) > 1e-3;
  }
  function tick(now) {
    raf = 0;
    if (disposed || lost) return;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60);
    last = now;
    if (Math.abs(spin) > 1e-3) { goal.yaw += spin * dt; spin *= Math.exp(-dt * 3.2); }
    const k = o.reduced ? 60 : 9;
    cur.yaw += (goal.yaw - cur.yaw) * damp(k, dt);
    cur.elev += (goal.elev - cur.elev) * damp(k, dt);
    cur.dist += (goal.dist - cur.dist) * damp(k * 0.85, dt);
    cur.tgt.lerp(goal.tgt, damp(k * 0.85, dt));
    const anim = subject.update(dt);
    placeCamera();
    renderer.render(stage.scene, camera);
    frames++;
    o.onFrame?.(project(), state());
    if ((needs() || anim) && visible) raf = requestAnimationFrame(tick);
    else { last = 0; o.onChange?.(state()); }
  }
  const wake = () => { if (!raf && visible && !disposed && !lost) raf = requestAnimationFrame(tick); };
  const snap = () => { cur.yaw = goal.yaw; cur.elev = goal.elev; cur.dist = goal.dist; cur.tgt.copy(goal.tgt); };

  function resize() {
    const r = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    if (w === width && h === height) return;
    const wasHome = !zoomed();
    width = w; height = h;
    renderer.setSize(w, h, false);
    computeHome();
    if (wasHome) { goal.dist = home.dist; goal.tgt.copy(home.tgt); goal.elev = home.elev; snap(); }
    clampGoal();
    wake();
  }

  // ---------------------------------------------------------------------------------------------
  // actions
  const toRad = (deg) => THREE.MathUtils.degToRad(deg);
  function setView(name, { instant = false } = {}) {
    const a = views[name];
    if (a === undefined) return;
    goal.yaw = wrapNear(toRad(a), goal.yaw);
    goal.elev = home.elev; goal.dist = home.dist; goal.tgt.copy(home.tgt);
    spin = 0;
    if (instant || o.reduced) snap();
    wake();
  }
  function reset() {
    goal.elev = home.elev; goal.dist = home.dist; goal.tgt.copy(home.tgt);
    spin = 0;
    if (o.reduced) snap();
    wake();
  }
  /** Gros plan sur un point de détail : la caméra se place face à lui (direction conseillée). */
  function focus(id) {
    const h = hp.find((x) => x.id === id);
    if (!h) return false;
    const v = h.view || h.normal;
    goal.yaw = wrapNear(Math.atan2(-v.x, v.z), goal.yaw);
    goal.elev = Math.asin(THREE.MathUtils.clamp(v.y, -0.2, 0.9));
    goal.dist = Math.max(minDist, cap ? 0.17 : 0.58);
    goal.tgt.copy(h.position).add(subject.group.position);
    spin = 0;
    clampGoal();
    if (o.reduced) snap();
    wake();
    return true;
  }
  /** Zoom (f < 1 : rapproche), vers un point de l'écran si donné (clientX, clientY). */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function hitAt(cx, cy) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    placeCamera();
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(meshes, false)[0];
    if (!hit) return null;
    // point touché, ramené dans le repère du plateau
    return hit.point.clone().applyMatrix4(rot.makeRotationY(-cur.yaw));
  }
  function zoomBy(f, at = null) {
    const before = goal.dist;
    goal.dist *= f;
    clampGoal();
    const k = 1 - goal.dist / before; // part du chemin parcourue vers le point visé
    if (f < 1 && at) {
      const p = hitAt(at.x, at.y);
      if (p) goal.tgt.lerp(p, THREE.MathUtils.clamp(k * 1.1, 0, 1));
    }
    if (goal.dist >= home.dist * 0.98) { goal.tgt.copy(home.tgt); goal.elev = home.elev; }
    clampGoal();
    if (o.reduced) snap();
    wake();
  }
  function toggleCloseUp(cx, cy) {
    if (zoomed()) { reset(); return; }
    const p = hitAt(cx, cy);
    if (!p) return;
    goal.tgt.copy(p);
    goal.dist = Math.max(minDist, home.dist * (cap ? 0.42 : 0.3));
    clampGoal();
    if (o.reduced) snap();
    wake();
  }

  // ---------------------------------------------------------------------------------------------
  // gestes
  // surface des gestes : le cadre de la pièce (opts.surface), points de détail compris — on peut
  // tourner la pièce en partant d'un point ; un toucher sans glisser reste un clic sur ce point
  const pointers = new Map();
  let drag = null, pinch = null, lastTap = null;
  const surface = o.surface || canvas;
  const ignore = (e) => { const t = e.target.closest?.('button, a, input, label, select, textarea, [data-no-drag]'); return t && !t.matches('.pp-spot'); };
  const capture = (id) => { try { surface.setPointerCapture(id); } catch { /* pointeur déjà relâché */ } };
  surface.style.touchAction = 'pan-y';
  const syncTouch = () => { surface.style.touchAction = zoomed() ? 'none' : 'pan-y'; };
  const onDown = (e) => {
    if ((e.button !== undefined && e.button > 0) || ignore(e)) return;
    if (e.pointerType === 'mouse') pointers.clear(); // un relâcher hors du cadre, sans capture, n'arrive pas
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) for (const id of pointers.keys()) capture(id);
    if (pointers.size === 1) {
      drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), moved: false, type: e.pointerType };
      spin = 0;
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
      drag = null;
    }
  };
  const onMove = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pointers.size >= 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d > 0 && pinch.d > 0) zoomBy(pinch.d / d, pinch.mid);
      pinch.d = d;
      syncTouch();
      return;
    }
    if (!drag) return;
    if (!drag.moved) {
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) <= 5) return;
      drag.moved = true;
      capture(e.pointerId);
      surface.classList.add('is-grabbing');
    }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    const now = performance.now(), dtm = Math.max(1, now - drag.t);
    drag.x = e.clientX; drag.y = e.clientY; drag.t = now;
    const perPx = TAU / Math.max(520, width * 1.15);
    goal.yaw += dx * perPx;
    spin = o.reduced ? 0 : THREE.MathUtils.clamp((dx * perPx) / (dtm / 1000), -9, 9) * 0.9;
    if (zoomed()) {
      // zoomé : glisser verticalement parcourt la pièce de haut en bas
      goal.tgt.y += dy * (cur.dist / height) * 0.9;
    } else {
      goal.elev += dy * 0.004;
    }
    clampGoal();
    wake();
  };
  const onUp = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (pointers.size === 1) {
      const [p] = [...pointers.values()];
      drag = { x: p.x, y: p.y, x0: p.x, y0: p.y, t: performance.now(), moved: true, type: e.pointerType };
      return;
    }
    if (pointers.size) return;
    surface.classList.remove('is-grabbing');
    if (drag && !drag.moved) {
      // tap : double-tap tactile = gros plan (la souris passe par dblclick)
      const now = performance.now();
      if (e.pointerType !== 'mouse' && !e.target.closest?.('.pp-spot')) {
        if (lastTap && now - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) {
          toggleCloseUp(e.clientX, e.clientY);
          lastTap = null;
          spin = 0;
        } else lastTap = { t: now, x: e.clientX, y: e.clientY };
      }
      spin = 0;
    }
    // l'inertie ne part que d'un geste encore en mouvement au moment du lâcher
    if (drag && performance.now() - drag.t > 90) spin = 0;
    drag = null;
    syncTouch();
    wake();
  };
  const onDbl = (e) => { if (ignore(e) || e.target.closest?.('.pp-spot')) return; e.preventDefault(); toggleCloseUp(e.clientX, e.clientY); syncTouch(); };
  const onWheel = (e) => {
    if (ignore(e)) return;
    if (!e.ctrlKey && !e.metaKey) { o.onHint?.('wheel'); return; } // la molette seule fait défiler la page
    e.preventDefault();
    zoomBy(Math.exp(e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0025)), { x: e.clientX, y: e.clientY });
    syncTouch();
  };
  surface.addEventListener('pointerdown', onDown);
  surface.addEventListener('pointermove', onMove);
  surface.addEventListener('pointerup', onUp);
  surface.addEventListener('pointercancel', onUp);
  surface.addEventListener('dblclick', onDbl);
  surface.addEventListener('wheel', onWheel, { passive: false });

  // ---------------------------------------------------------------------------------------------
  const ro = 'ResizeObserver' in window ? new ResizeObserver(resize) : null;
  ro?.observe(canvas);
  window.addEventListener('resize', resize);
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) wake(); }) : null;
  io?.observe(canvas);
  const onLost = (e) => { e.preventDefault(); lost = true; o.onLost?.(); };
  canvas.addEventListener('webglcontextlost', onLost);

  // départ : la vue des rendus (affiche), à l'identique
  resize();
  goal.yaw = toRad(views[o.view] ?? (cap ? views['trois-quarts'] : 0));
  goal.elev = home.elev; goal.dist = home.dist; goal.tgt.copy(home.tgt);
  snap();
  placeCamera();
  step('premier rendu');
  renderer.compile(stage.scene, camera);
  renderer.render(stage.scene, camera);
  frames++;
  o.onFrame?.(project(), state());

  return {
    model: o.model,
    views: Object.keys(views),
    /** Angles des vues nommées (degrés). */
    viewAngles: { ...views },
    hotspotIds: hp.map((h) => h.id),
    get zoomed() { return zoomed(); },
    get colour() { return subject.colorway ?? o.colour; },
    setColour(id) { if (subject.setColorway) { subject.setColorway(id, { duration: o.reduced ? 0 : 0.95 }); wake(); } },
    setView, reset, focus,
    zoomBy(f) { zoomBy(f); syncTouch(); },
    /** Rotation au clavier (pas en degrés) ou hauteur (zoomé : parcours vertical). */
    nudge(dYaw = 0, dUp = 0) {
      goal.yaw += toRad(dYaw);
      if (dUp) { if (zoomed()) goal.tgt.y += dUp * (cap ? 0.01 : 0.06); else goal.elev += dUp * 0.08; }
      spin = 0;
      clampGoal();
      if (o.reduced) snap();
      wake();
    },
    project: () => project(),
    render: wake,
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro?.disconnect(); io?.disconnect();
      window.removeEventListener('resize', resize);
      for (const [t, f] of [['pointerdown', onDown], ['pointermove', onMove], ['pointerup', onUp], ['pointercancel', onUp], ['dblclick', onDbl], ['wheel', onWheel], ['webglcontextlost', onLost]]) surface.removeEventListener(t, f);
      subject.dispose();
      stage.dispose();
      renderer.dispose();
    },
  };
}
