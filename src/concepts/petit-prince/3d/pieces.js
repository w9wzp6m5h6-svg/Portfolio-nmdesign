/**
 * PETIT PRINCE® — assemblage des pièces du Drop 001 en 3D, prêtes à suspendre au portant :
 *   - 'ws-jacket' : veste coupe-vent (vêtement simulé + cordons de capuche + tirette couronne + cintre) ;
 *   - 'ws-pants'  : pantalon (vêtement simulé + cordons de taille rouges + cintre à pinces) ;
 *   - 'cap'       : NY Plate Cap posée sur son support suspendu.
 * Origine de chaque pièce : la barre du cintre ; `railY` / `railZ` donnent l'axe de la tringle.
 */
import * as THREE from 'three';
import { loadGarment, buildGarmentMesh, attachPattern, surfacePoint } from './garment.js';
import { SPECS, ROUGE } from './specs.js';
import { buildCap } from './cap.js';
import { HOOK, hanger, clipHanger, capHanger, cords, crownPuller, chromeMaterial, nickelMaterial } from './hardware.js';

const cache = new Map();
const load = (name, base) => {
  if (!cache.has(name)) cache.set(name, loadGarment(name, base));
  return cache.get(name);
};

export const RAIL_R = 0.011;

/**
 * opts = { base, texture, anisotropy, lite, chrome, nickel, hanger: true, capTurn (rad) }
 * Renvoie { group, kind, height (m, sous la tringle), railY, railZ, mesh }.
 */
export async function buildPiece(model, opts = {}) {
  const chrome = opts.chrome || chromeMaterial();
  const nickel = opts.nickel || nickelMaterial();
  const withHanger = opts.hanger !== false;
  const group = new THREE.Group();
  group.name = model;

  if (model === 'cap') {
    const drop = 0.2;
    const cap = buildCap({ lite: opts.lite, anisotropy: opts.anisotropy });
    cap.position.y = -drop + 0.012;
    // de trois-quarts, visière vers la droite : le profil se lit et la broderie « Petit Prince® »
    // (côté droit du porteur) fait face au visiteur
    cap.rotation.y = opts.capTurn ?? 0.95;
    group.add(cap);
    if (withHanger) group.add(capHanger(chrome, drop));
    return { group, kind: 'cap', mesh: cap, railY: HOOK.top - RAIL_R, railZ: HOOK.z, height: drop + 0.14, focusY: -drop + 0.06 };
  }

  const data = await load(model, opts.base);
  const mesh = attachPattern(buildGarmentMesh(data, SPECS[model](), { texture: opts.texture ?? 2048, anisotropy: opts.anisotropy ?? 8 }), data);
  group.add(mesh);
  const meta = data.meta;
  const box = new THREE.Box3().setFromObject(mesh);

  if (model === 'ws-jacket') {
    // cordons de capuche ivoire, ferrets en nickel ; tirette couronne en haut de la fermeture
    if (meta.cords) group.add(cords(meta.cords, { color: '#dcd3c4', mat: nickel, length: 0.3 }));
    const top = new THREE.Vector3(...meta.centerFront[0]);
    const zp = crownPuller(nickel);
    zp.position.copy(top).add(new THREE.Vector3(0, -0.012, 0.014));
    group.add(zp);
    // la capuche monte au-dessus du cintre : col de crochet allongé pour que la tringle passe au-dessus
    const neck = Math.max(0, box.max.y + 0.025 - HOOK.top);
    if (withHanger) group.add(hanger(meta.hanger, chrome, neck));
    const hookTop = HOOK.top + neck;
    return { group, kind: 'top', mesh, railY: hookTop - RAIL_R, railZ: HOOK.z, height: -box.min.y + hookTop, focusY: (box.min.y + box.max.y) / 2 };
  }

  // pantalon : cordons de serrage rouges sortant de la ceinture, au milieu devant
  const pts = [-1.6, 1.6].map((x) => surfacePoint(mesh, 'front', x, 102.5)).filter(Boolean)
    .map((s) => s.position.clone().addScaledVector(s.normal, 0.004).toArray());
  if (pts.length === 2) group.add(cords(pts, { color: ROUGE, mat: nickel, length: 0.36, radius: 0.0036 }));
  let railY = HOOK.top - RAIL_R;
  if (withHanger && meta.clips) {
    const hg = clipHanger(meta.clips, chrome);
    group.add(hg);
    railY = hg.userData.hookTop - RAIL_R;
  }
  return { group, kind: 'bottom', mesh, railY, railZ: HOOK.z, height: -box.min.y + railY + RAIL_R, focusY: (box.min.y + box.max.y) / 2 };
}
