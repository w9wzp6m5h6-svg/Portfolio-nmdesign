/**
 * Reflets du chrome : le logo reflète le vrai plateau (cyclo éclairé, diffuseur, projecteurs, structure, accessoires),
 * capturé une seule fois depuis sa position, au lieu d'un décor de panneaux approximatif.
 *
 * Capture HDR (demi-flottants) dans un cube de 256 px, convertie en carte d'environnement préfiltrée (PMREM) de même
 * taille que l'ancienne : le chrome change de texture sans recompiler son shader. Les sources lumineuses sont
 * renforcées pendant la capture (dans la réalité, un diffuseur ou une lentille de Fresnel sont bien plus lumineux
 * que leur rendu à l'écran). Des bandes de lumière, visibles seulement par la capture, recréent les réflecteurs du
 * côté caméra, hors champ, qui dessinent les reflets blancs du chrome.
 *
 * Coût : 6 rendus du plateau et une conversion, une seule fois, pendant l'écran de chargement. Rien ensuite.
 */
import * as THREE from 'three';

const ONLY_CAPTURE = 1; // calque vu par la capture, jamais par la caméra du site

export function captureEnvironment(renderer, scene, { at, hide = [], boost = [], boostBy = 4 }) {
  // réflecteurs hors champ (positions relatives au logo, comme dans l'ancien environnement)
  const extras = new THREE.Group();
  const strip = (w, h, k, pos) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(k), side: THREE.DoubleSide, fog: false }));
    m.position.copy(at).add(new THREE.Vector3(...pos)); m.lookAt(at); m.layers.set(ONLY_CAPTURE); extras.add(m);
  };
  strip(0.5, 5, 9, [3.2, 0.8, 6]);
  strip(0.35, 4, 7, [-2.6, 0.9, 6.5]);
  strip(24, 7, 0.06, [0, 1.3, 9.5]); // fond du studio, côté caméra : à peine visible
  scene.add(extras);

  const was = hide.map((o) => o.visible); hide.forEach((o) => { o.visible = false; });
  const colors = boost.map((m) => m.color.clone()); boost.forEach((m) => m.color.multiplyScalar(boostBy));

  const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false });
  const cube = new THREE.CubeCamera(0.05, 60, rt);
  cube.position.copy(at);
  cube.children.forEach((c) => c.layers.enable(ONLY_CAPTURE));
  scene.add(cube);
  cube.update(renderer, scene);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromCubemap(rt.texture).texture;

  // remise en état : rien de la capture ne reste dans la scène ni en mémoire graphique
  pmrem.dispose(); rt.dispose();
  scene.remove(cube, extras);
  extras.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  hide.forEach((o, i) => { o.visible = was[i]; });
  boost.forEach((m, i) => m.color.copy(colors[i]));
  return tex;
}
