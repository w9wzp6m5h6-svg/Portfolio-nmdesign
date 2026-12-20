/**
 * Éclairage précalculé dans Blender (Cycles) pour le sol et le cyclo.
 *
 * Le grand diffuseur du plafond est une lumière rectangulaire : dans three.js, ce type de lumière ne projette
 * aucune ombre. Cycles calcule donc, une fois pour toutes, ses ombres douces et l'occlusion ambiante sur le sol
 * et sur le cyclo (tools/agency-3d/). Le résultat est une image RGBA par surface :
 *   R : part de lumière reçue (diffuseur + lavis du fond), ombres du décor seul ;
 *   G : même chose, logo compris (le logo n'apparaît qu'au milieu de l'ouverture) ;
 *   B : occlusion ambiante, décor seul ;
 *   A : occlusion ambiante, logo compris.
 * Ce fichier fixe les zones couvertes par ces images : il sert au site (shaders) et à l'export vers Blender.
 * Unité : 1 = 1 mètre, repère three.js (y vers le haut).
 */

/** Sol : rectangle x ∈ [x0, x0 + w], z ∈ [z0, z0 + d]. u suit x ; v = 0 au bord avant (z0 + d), 1 au fond (z0). */
export const FLOOR = { x0: -11, z0: -10, w: 22, d: 15 };

/** Cyclo : gorge arrondie de rayon R qui part du sol en z = Z0 + R et rejoint le mur en z = Z0, mur jusqu'à TOP. */
export const CYC = { R: 2.4, Z0: -9.8, TOP: 8.5, x0: -10, w: 20 };
export const CYC_LEN = (CYC.R * Math.PI) / 2 + (CYC.TOP - CYC.R); // longueur du profil (gorge + mur)

/** Coordonnées dans l'image du cyclo pour un point de sa surface : u suit x, v suit le profil (0 au sol, 1 en haut du mur). */
export function cycUV(x, y, z) {
  const { R, Z0 } = CYC, zc = Z0 + R;
  let s;
  if (y < R && z > Z0 + 1e-3) {
    const a = Math.atan2(y - R, z - zc); // de -π/2 (pied de la gorge) à -π (haut de la gorge)
    s = R * Math.min(Math.PI / 2, Math.max(0, -(a + Math.PI / 2)));
  } else s = (R * Math.PI) / 2 + Math.max(0, y - R);
  return [(x - CYC.x0) / CYC.w, s / CYC_LEN];
}

/* Même calcul, en GLSL, pour les shaders du sol et du cyclo (position monde → coordonnées de l'image). */
export const GLSL = /* glsl */`
  vec2 nmFloorUV(vec3 p) { return vec2((p.x - (${FLOOR.x0.toFixed(3)})) / ${FLOOR.w.toFixed(3)}, ((${(FLOOR.z0 + FLOOR.d).toFixed(3)}) - p.z) / ${FLOOR.d.toFixed(3)}); }
  vec2 nmCycUV(vec3 p) {
    float R = ${CYC.R.toFixed(3)}, Z0 = ${CYC.Z0.toFixed(3)}, zc = Z0 + R, s;
    if (p.y < R && p.z > Z0 + 0.001) { float a = atan(p.y - R, p.z - zc); s = R * clamp(-(a + 1.5707963), 0.0, 1.5707963); }
    else s = R * 1.5707963 + max(0.0, p.y - R);
    return vec2((p.x - (${CYC.x0.toFixed(3)})) / ${CYC.w.toFixed(3)}, s / ${CYC_LEN.toFixed(4)});
  }`;
