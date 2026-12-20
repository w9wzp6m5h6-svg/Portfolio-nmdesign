/**
 * Fusion des éléments fixes du plateau : un seul appel de dessin par matériau au lieu d'un par pièce.
 *
 * Mesuré avant fusion : ~130 maillages d'accessoires (vis, pieds, cornières, roulettes…),
 * soit ~126 appels de dessin par image à l'écran, plus autant dans le reflet du sol.
 * Les pièces gardent exactement leur forme, leur position et leur matériau : seule la façon
 * de les envoyer à la carte graphique change. Les éléments animés (logo, faisceaux, poussière,
 * lampes qui s'allument) ont chacun leur propre matériau et restent donc des maillages distincts.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const ATTRS = ['position', 'normal', 'uv'];

/* Géométrie prête à fusionner : transformée dans le repère de la scène, indexée, attributs communs. */
function prepare(mesh, names) {
  const g = mesh.geometry.clone();
  for (const k of Object.keys(g.attributes)) if (!names.includes(k)) g.deleteAttribute(k);
  g.morphAttributes = {};
  g.clearGroups();
  if (!g.index) {
    const n = g.attributes.position.count;
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? Uint32Array.from({ length: n }, (_, i) => i) : Uint16Array.from({ length: n }, (_, i) => i), 1));
  }
  g.applyMatrix4(mesh.matrixWorld);
  // une transformation miroir retourne les faces : on rétablit le sens des triangles
  if (mesh.matrixWorld.determinant() < 0) {
    const I = g.index.array;
    for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; }
  }
  return g;
}

/**
 * Regroupe par matériau (et par réglages d'ombre / d'ordre de rendu) tous les maillages fixes sous `roots`.
 * Retourne { avant, apres } : le nombre de maillages avant et après.
 */
export function mergeStatic(scene, roots) {
  scene.updateMatrixWorld(true);
  const groups = new Map();
  let avant = 0;
  for (const root of roots) {
    root.traverse((m) => {
      if (!m.isMesh || m.isInstancedMesh || m.isSkinnedMesh || Array.isArray(m.material) || m.userData.keep || !m.visible) return;
      avant++;
      const key = [m.material.uuid, m.castShadow, m.receiveShadow, m.renderOrder, m.frustumCulled].join('|');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(m);
    });
  }
  let apres = 0;
  for (const list of groups.values()) {
    apres++;
    if (list.length < 2) continue;
    // attributs présents dans toutes les pièces du groupe
    const names = ATTRS.filter((a) => list.every((m) => m.geometry.attributes[a]));
    if (!names.includes('position') || !names.includes('normal') || (list[0].material.map && !names.includes('uv'))) { apres += list.length - 1; continue; }
    const merged = mergeGeometries(list.map((m) => prepare(m, names)), false);
    if (!merged) { apres += list.length - 1; continue; }
    merged.computeBoundingSphere(); merged.computeBoundingBox();
    const first = list[0];
    const mesh = new THREE.Mesh(merged, first.material);
    mesh.castShadow = first.castShadow; mesh.receiveShadow = first.receiveShadow;
    mesh.renderOrder = first.renderOrder; mesh.frustumCulled = first.frustumCulled;
    mesh.name = 'fusion:' + (first.material.name || first.material.type);
    mesh.matrixAutoUpdate = false; // immobile : pas de recalcul de matrice à chaque image
    scene.add(mesh);
    for (const m of list) { m.removeFromParent(); m.geometry.dispose(); }
  }
  // groupes vidés : retirés de la scène
  for (const root of roots) {
    const empty = [];
    root.traverse((o) => { if (o !== root && o.children.length === 0 && !o.isMesh && !o.isLight && !o.isCamera) empty.push(o); });
    empty.forEach((o) => o.removeFromParent());
  }
  return { avant, apres };
}

/* Libère tout ce qu'un objet a envoyé à la carte graphique (géométries, matériaux, textures). */
export function disposeTree(root, keep = new Set()) {
  const textures = new Set();
  root.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    for (const m of [].concat(o.material || [])) {
      for (const v of Object.values(m)) if (v && v.isTexture && !keep.has(v)) textures.add(v);
      if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u.value && u.value.isTexture && !keep.has(u.value)) textures.add(u.value);
      m.dispose();
    }
    if (o.isInstancedMesh) o.dispose();
  });
  textures.forEach((t) => t.dispose());
}
