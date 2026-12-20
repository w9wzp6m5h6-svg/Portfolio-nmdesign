/**
 * Shaders du sol et du cyclo : éclairage précalculé dans Blender (Cycles), appliqué lumière par lumière.
 *
 * Le matériau reste un MeshStandardMaterial de three.js (lumières réelles, reflets, brouillard) ;
 * seules quelques lignes sont ajoutées à son shader :
 *  - le diffuseur du plafond (lumière rectangulaire, sans ombre possible dans three.js) reçoit les ombres douces
 *    calculées par Cycles ;
 *  - le lavis du fond reçoit ses ombres portées (dont la silhouette du logo sur la gorge du cyclo) ;
 *  - le projecteur de débouchage (grande source douce, sans ombre sur le site) et la lumière d'ambiance sont
 *    atténués par l'occlusion ambiante ;
 *  - le logo n'existe pas au début de l'ouverture : ses ombres suivent uLogo (0 → 1).
 * Coût par pixel : deux lectures de texture. Aucun calcul d'ombre supplémentaire pendant l'animation.
 */
import * as THREE from 'three';
import { GLSL } from './bake.js';

const WHITE = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
WHITE.needsUpdate = true;

/**
 * Charge les images précalculées ; null si l'une manque (le plateau garde alors son éclairage sans ces ombres).
 * Canaux (tools/agency-3d/convert.mjs) — ombres : R diffuseur, G diffuseur + logo, B lavis ;
 * occlusion : R occlusion, G occlusion + logo, B lavis + logo. Trois canaux, sans alpha : rien n'est prémultiplié.
 */
export async function loadBake(base, size) {
  const loader = new THREE.TextureLoader();
  const one = (name) => loader.loadAsync(`${base}${name}-${size}.webp`).then((t) => {
    // coordonnées d'image venues de Blender via glTF : origine en haut à gauche, donc pas de retournement
    t.flipY = false; t.colorSpace = THREE.NoColorSpace; // données, pas des couleurs
    t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true;
    return t;
  });
  try {
    const [floorS, floorO, cycS, cycO] = await Promise.all(['sol-ombres', 'sol-occlusion', 'cyclo-ombres', 'cyclo-occlusion'].map(one));
    return { floor: { shadow: floorS, ao: floorO }, cyc: { shadow: cycS, ao: cycO }, dispose: () => [floorS, floorO, cycS, cycO].forEach((t) => t.dispose()) };
  } catch (e) {
    console.warn('[NM Agency] éclairage précalculé indisponible : plateau sans les ombres du diffuseur', e);
    return null;
  }
}

/**
 * Ajoute l'éclairage précalculé à un matériau standard.
 *  kind : 'floor' | 'cyc' ; shared : { uLogo } (uniforme commun aux deux surfaces) ;
 *  washIndex, fillIndex : rang des projecteurs dans la liste des SpotLight de three.js (-1 si absent).
 * Renvoie set(maps) pour brancher les images quand elles sont chargées (aucune recompilation).
 */
export function bakedLighting(material, kind, shared, { washIndex, fillIndex }) {
  const u = { uBakeS: { value: WHITE }, uBakeO: { value: WHITE }, uLogo: shared.uLogo, uBakeOn: { value: 0 } };
  material.defines = { ...(material.defines || {}), NM_BAKE: kind === 'cyc' ? 2 : 1, NM_WASH: washIndex, NM_FILL: fillIndex };
  material.customProgramCacheKey = () => 'nm-bake-' + kind;
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vNmWorld;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvNmWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vNmWorld;
        uniform sampler2D uBakeS; uniform sampler2D uBakeO; uniform float uLogo; uniform float uBakeOn;
        float nmShArea = 1.0, nmShWash = 1.0, nmAO = 1.0;
        ${GLSL}
        float nmSpot(int i) { return i == NM_WASH ? nmShWash : (i == NM_FILL ? nmAO : 1.0); }`)
      // lecture des images au début des lumières (une fois par pixel)
      .replace('#include <lights_fragment_begin>', `{
          vec2 uvB = NM_BAKE == 2 ? nmCycUV(vNmWorld) : nmFloorUV(vNmWorld);
          // fondu sur les 2 % du bord : pas de couture là où s'arrête l'image
          vec2 e = smoothstep(0.0, 0.02, uvB) * smoothstep(0.0, 0.02, 1.0 - uvB);
          float inside = e.x * e.y * uBakeOn;
          vec3 S = texture2D(uBakeS, uvB).rgb; vec3 O = texture2D(uBakeO, uvB).rgb;
          nmShArea = mix(1.0, mix(S.r, S.g, uLogo), inside);
          nmShWash = mix(1.0, mix(S.b, O.b, uLogo), inside);
          nmAO = mix(1.0, mix(O.r, O.g, uLogo), inside);
        }
        #include <lights_fragment_begin>`);
    // chaque lumière concernée est atténuée avant d'être ajoutée (boucles déroulées par three.js)
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin
      .replace('rectAreaLight = rectAreaLights[ i ];', 'rectAreaLight = rectAreaLights[ i ]; rectAreaLight.color *= nmShArea;')
      .replace('getSpotLightInfo( spotLight, geometryPosition, directLight );', 'getSpotLightInfo( spotLight, geometryPosition, directLight ); directLight.color *= nmSpot( UNROLLED_LOOP_INDEX );')
      .replace('irradiance += getLightProbeIrradiance', 'irradiance += nmAO * getLightProbeIrradiance')
      .replace('irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );', 'irradiance += nmAO * getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );'))
      // reflets de l'environnement atténués dans les recoins
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= nmAO; reflectedLight.indirectSpecular *= mix(1.0, nmAO, 0.7);');
  };
  return (maps) => { if (!maps) return; u.uBakeS.value = maps.shadow; u.uBakeO.value = maps.ao; u.uBakeOn.value = 1; };
}
