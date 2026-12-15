/**
 * PETIT PRINCE® — le plateau des pièces du Drop 001 (fiche produit, accueil, rendus HD).
 *
 * Studio clair : reflets d'une pièce aux murs clairs (RoomEnvironment), lumière principale à ombres
 * douces venue de la gauche, contre-jour qui détache la silhouette, remplissage froid, sol qui ne
 * garde que l'ombre portée (fond transparent : la page choisit sa couleur). La caméra et les
 * lumières restent fixes ; c'est la pièce qui tourne, comme sur un plateau tournant : l'éclairage
 * est donc identique dans la fiche interactive et dans les rendus (tools/petit-prince/render-drop.mjs).
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/** Vues nommées : angle du plateau tournant (degrés). */
export const VIEWS = { face: 0, 'trois-quarts': -35, profil: -90, dos: 180 };

export function createStage(renderer, { shadows = true, shadowSize = 2048 } = {}) {
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  const env = pm.fromScene(envScene, 0.04).texture;
  envScene.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  pm.dispose();
  scene.environment = env;
  scene.environmentIntensity = 0.55;

  scene.add(new THREE.HemisphereLight('#fffaf2', '#b8ab98', 0.7));
  const key = new THREE.DirectionalLight('#fff3e3', 2.2);
  key.position.set(-1.4, 4.6, 2.2); // haute : ombre courte qui reste dans le cadre
  key.castShadow = shadows;
  if (shadows) {
    key.shadow.mapSize.set(shadowSize, shadowSize);
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    Object.assign(key.shadow.camera, { left: -1.1, right: 1.1, top: 2.2, bottom: -0.3, near: 0.5, far: 9 });
  }
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight('#fff0e6', 0.9);
  rim.position.set(2.2, 2.4, -2.8);
  scene.add(rim);
  const fill = new THREE.DirectionalLight('#e8eeff', 0.45);
  fill.position.set(2.6, 1.2, 2.2);
  scene.add(fill);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ opacity: 0.17 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // plateau tournant : la pièce tourne, la scène reste fixe
  const turntable = new THREE.Group();
  scene.add(turntable);

  return {
    scene, turntable, key, floor,
    /** Place la pièce sur le plateau (remplace la précédente). */
    setSubject(obj) {
      turntable.clear();
      if (obj) turntable.add(obj);
    },
    dispose() { env.dispose(); floor.geometry.dispose(); floor.material.dispose(); },
  };
}

/**
 * Cadre une boîte (hauteur et largeur) dans la caméra, sans déformation, avec une marge.
 * center : point visé ; la caméra regarde à l'horizontale depuis `height`.
 */
export function frameBox(camera, box, { margin = 0.08, height = null, tilt = 0 } = {}) {
  const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const vfov = THREE.MathUtils.degToRad(camera.fov);
  const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
  const radius = Math.max(size.x, size.z) / 2;
  const dh = (size.y * (1 + margin)) / 2 / Math.tan(vfov / 2);
  const dw = (Math.max(size.x, size.z) * (1 + margin)) / 2 / Math.tan(hfov / 2);
  const d = Math.max(dh, dw) + radius;
  const y = height ?? c.y;
  camera.position.set(c.x, y + tilt * d, c.z + d);
  camera.lookAt(c.x, c.y, c.z);
  camera.near = Math.max(0.01, d - radius * 3);
  camera.far = d + radius * 6 + 4;
  camera.updateProjectionMatrix();
  return { center: c, distance: d };
}
