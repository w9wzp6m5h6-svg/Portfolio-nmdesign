/**
 * PETIT PRINCE — le studio : environnements de reflets (boîtes à lumière) et éclairages.
 *  - « fonderie » : fond noir, lumière rasante et contre-jours (hero, campagne) ;
 *  - « craie » : mur clair, lumière douce et ombre portée (fiches produits).
 * Une seule lumière principale pour toute la collection : mêmes ombres, même univers.
 */
import * as THREE from 'three';

export const PALETTE = {
  fonderie: '#0b0b0c',
  graphite: '#1c1d20',
  zinc: '#6e737a',
  zamak: '#a9aeb4',
  craie: '#eceae4',
};

/** Environnement de reflets : bandes lumineuses verticales, plafond, sol sombre. */
export function studioEnvironment(renderer, mode = 'fonderie') {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(mode === 'craie' ? 0x8a8984 : 0x050506);
  const panel = (w, h, pos, k, look = [0, 0.2, 0]) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(k), side: THREE.DoubleSide }),
    );
    m.position.set(...pos);
    m.lookAt(...look);
    scene.add(m);
  };
  if (mode === 'craie') {
    // drapeaux noirs : le chrome garde du contraste sur fond clair
    const flag = (w, h, pos) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: 0x050505, side: THREE.DoubleSide })); m.position.set(...pos); m.lookAt(0, 0.2, 0); scene.add(m); };
    flag(1.6, 7, [-1.2, 1.2, 3.6]);
    flag(1.2, 7, [2.4, 1.2, 3.2]);
    flag(7, 1.4, [0, -1.6, 2.6]);
    panel(3, 6, [-3.5, 1.5, 3], 3.2);
    panel(2, 6, [3.8, 1.2, 1.5], 1.6);
    panel(8, 3, [0, 5, 0], 2.2);
    panel(8, 5, [0, 0.5, 6], 1.1);
    panel(6, 3, [0, -3, 1], 0.9);
  } else {
    panel(0.9, 8, [-3.6, 1.2, 2.2], 7.5);  // longue bande principale (reflet du chrome)
    panel(0.4, 8, [3.4, 1.2, 0.6], 5.0);   // filet à droite
    panel(1.6, 6, [-1.5, 1.2, -4.5], 3.5); // contre-jour
    panel(1.6, 6, [2.4, 1.2, -4.0], 3.0);
    panel(6, 1.2, [0, 4.6, 0.5], 1.8);     // plafond
    panel(6, 2.5, [0, -2.8, 1.5], 0.25);   // sol (grille d'acier)
  }
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(scene, 0.03).texture;
  pm.dispose();
  scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  return tex;
}

/**
 * Lumières du studio. Retourne { key, group } ; la lumière principale projette les ombres.
 * opts.shadowSize : définition de la carte d'ombre.
 */
export function studioLights(scene, mode = 'fonderie', opts = {}) {
  const group = new THREE.Group();
  const key = new THREE.DirectionalLight(0xffffff, mode === 'craie' ? 2.6 : 3.2);
  key.position.set(-1.6, 2.2, 2.4);
  key.castShadow = true;
  const sz = opts.shadowSize ?? 2048;
  key.shadow.mapSize.set(sz, sz);
  key.shadow.camera.left = -2.6; key.shadow.camera.right = 2.6;
  key.shadow.camera.top = 2.2; key.shadow.camera.bottom = -2.6;
  key.shadow.camera.near = 0.5; key.shadow.camera.far = 8;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = mode === 'craie' ? 9 : 5;
  key.shadow.blurSamples = 24;
  group.add(key);
  group.add(key.target);
  if (mode === 'craie') {
    const fill = new THREE.DirectionalLight(0xfff8f0, 0.9);
    fill.position.set(2.2, 0.6, 2.0);
    group.add(fill);
    const top = new THREE.DirectionalLight(0xffffff, 0.6);
    top.position.set(0, 3, 0.4);
    group.add(top);
    group.add(new THREE.HemisphereLight(0xffffff, 0xb8b4ac, 0.55));
  } else {
    // contre-jours : liserés sur le molleton et le chrome
    const rimL = new THREE.DirectionalLight(0xdfe6ff, 4.2);
    rimL.position.set(-2.2, 1.0, -2.4);
    const rimR = new THREE.DirectionalLight(0xffffff, 3.4);
    rimR.position.set(2.4, 1.4, -2.0);
    const fill = new THREE.DirectionalLight(0xffffff, 0.35);
    fill.position.set(1.5, 0.2, 2.5);
    group.add(rimL, rimR, fill);
    group.add(new THREE.HemisphereLight(0x9aa0aa, 0x050506, 0.18));
  }
  scene.add(group);
  return { key, group };
}

/** Sol en tôle perforée (texture procédurale), pour la scène « fonderie ». */
export function perforatedFloor({ size = 6, holes = 0.018, pitch = 0.042, px = 1024 } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const g = c.getContext('2d');
  g.fillStyle = '#5a5d62';
  g.fillRect(0, 0, px, px);
  const n = Math.round(1 / pitch);
  const step = px / n;
  const alpha = document.createElement('canvas');
  alpha.width = alpha.height = px;
  const a = alpha.getContext('2d');
  a.fillStyle = '#fff';
  a.fillRect(0, 0, px, px);
  a.fillStyle = '#000';
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = (i + (j % 2 ? 0.5 : 0)) * step, y = j * step * 0.866 * 1.155;
      a.beginPath(); a.arc(x, y, (holes / pitch) * step * 0.5, 0, Math.PI * 2); a.fill();
    }
  }
  // brossage léger
  for (let k = 0; k < 900; k++) {
    g.strokeStyle = `rgba(255,255,255,${Math.random() * 0.05})`;
    g.lineWidth = Math.random() * 1.4;
    const y = Math.random() * px;
    g.beginPath(); g.moveTo(0, y); g.lineTo(px, y + (Math.random() - 0.5) * 8); g.stroke();
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const am = new THREE.CanvasTexture(alpha);
  for (const t of [map, am]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(size * 1.6, size * 1.6); t.anisotropy = 8; }
  const mat = new THREE.MeshStandardMaterial({ map, alphaMap: am, alphaTest: 0.5, metalness: 0.85, roughness: 0.42, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  return mesh;
}
