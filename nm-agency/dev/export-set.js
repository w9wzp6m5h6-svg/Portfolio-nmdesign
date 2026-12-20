/**
 * Outil de travail (non publié) : exporte le plateau tel que le site le construit, au format GLB, pour Blender.
 * Ouvert par dev-studio.html?export (npm run agency:dev), piloté par tools/agency-3d/export-set.mjs.
 *
 * Contenu du fichier :
 *  - tout le décor qui porte ombre (accessoires fusionnés, structure, diffuseur, rideaux, câbles) ;
 *  - le logo, en objet séparé nommé « logo » (il n'apparaît qu'au milieu de l'ouverture) ;
 *  - deux surfaces « récepteurs » qui recevront l'éclairage précalculé : le sol et le cyclo,
 *    avec les coordonnées d'image définies dans src/studio/bake.js.
 * Les lumières sont décrites à part (JSON), avec leurs vraies positions, tailles et angles.
 */
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { FLOOR, CYC, cycUV } from '../src/studio/bake.js';

const SKIP = new Set(['sol', 'reflecteur', 'cyclo', 'faisceau', 'poussiere', 'logo-miroir']);

function floorReceiver() {
  const g = new THREE.PlaneGeometry(FLOOR.w, FLOOR.d, 1, 1);
  g.rotateX(-Math.PI / 2);
  g.translate(FLOOR.x0 + FLOOR.w / 2, 0, FLOOR.z0 + FLOOR.d / 2);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ name: 'recepteur', color: 0x8a7e72, roughness: 0.4 }));
  m.name = 'recepteur-sol';
  return m;
}

function cycReceiver() {
  const { R, Z0, TOP, x0, w } = CYC, zc = Z0 + R;
  const prof = []; // [z, y, nz, ny]
  const N = 64;
  for (let i = 0; i <= N; i++) {
    const a = -Math.PI / 2 - (i / N) * (Math.PI / 2);
    const z = zc + R * Math.cos(a), y = R + R * Math.sin(a);
    prof.push([z, y, (zc - z) / R, (R - y) / R]);
  }
  for (let k = 1; k <= 6; k++) prof.push([Z0, R + ((TOP - R) * k) / 6, 1, 0]);
  const pos = [], nor = [], uv = [], idx = [];
  for (const [z, y, nz, ny] of prof) for (const x of [x0, x0 + w]) { pos.push(x, y, z); nor.push(0, ny, nz); uv.push(...cycUV(x, y, z)); }
  for (let i = 0; i < prof.length - 1; i++) { const a = i * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, b, d, a, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ name: 'recepteur', color: 0xb4a798, roughness: 0.94, side: THREE.DoubleSide }));
  m.name = 'recepteur-cyclo';
  return m;
}

export async function exportSet(scene) {
  scene.updateMatrixWorld(true);
  const out = new THREE.Scene();
  const lights = [];
  for (const o of scene.children) {
    if (o.isLight) {
      const p = o.getWorldPosition(new THREE.Vector3());
      const L = { type: o.type, color: '#' + o.color.getHexString(), position: p.toArray() };
      if (o.isRectAreaLight) {
        const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion()));
        Object.assign(L, { width: o.width, height: o.height, direction: dir.toArray() });
      }
      if (o.isSpotLight) Object.assign(L, { target: o.target.getWorldPosition(new THREE.Vector3()).toArray(), angle: o.angle, penumbra: o.penumbra, distance: o.distance, castShadow: o.castShadow });
      if (o.isPointLight) Object.assign(L, { distance: o.distance });
      lights.push(L);
      continue;
    }
    if (SKIP.has(o.name) || !o.visible) continue;
    let has = false; o.traverse((m) => { if (m.isMesh && m.visible) has = true; });
    if (!has) continue;
    const c = o.clone(true);
    // copies indépendantes pour l'export (le plateau du site reste intact)
    c.matrixAutoUpdate = false; c.matrix.copy(o.matrixWorld); c.matrix.decompose(c.position, c.quaternion, c.scale);
    c.traverse((m) => { if (m.isMesh && m.material && !Array.isArray(m.material) && !m.material.name) m.material = m.material.clone(); });
    c.traverse((m) => { if (m.isMesh && m.material && !m.material.name) m.material.name = o.name || 'decor'; });
    out.add(c);
  }
  out.add(floorReceiver(), cycReceiver());
  const glb = await new GLTFExporter().parseAsync(out, { binary: true, onlyVisible: true });
  return { glb: new Uint8Array(glb), lights, names: out.children.map((c) => c.name) };
}
