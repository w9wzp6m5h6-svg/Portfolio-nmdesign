/**
 * Le plateau NM Agency : une vraie scène WebGL (Three.js), pas une vidéo.
 * Composition d'après la photo de référence : cyclo clair, grand diffuseur au plafond, Fresnel à droite,
 * softbox à gauche, caméra cinéma sur rails au premier plan, fauteuil et flight cases NM Agency,
 * brume légère, et le logo NM Agency en volume, chrome rouge, posé au sol devant le cyclo.
 *
 * createStudio(canvas, { tier }) → { intro(), skip(), still(), setScroll(p), setView(f), pause(), resume(), dispose() }
 * tier : 'high' (ordinateur), 'mid' (tablette / petite carte graphique), 'low' (téléphone).
 */
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { gsap } from 'gsap';

// la séquence suit l'horloge réelle, même si une image tarde (pas d'étirement du temps)
gsap.ticker.lagSmoothing(0);
import * as P from './props.js';
import { loadLogoGeometry } from './logoMesh.js';
import { mergeStatic, disposeTree } from './optimize.js';
import { LEVELS, createGovernor } from './quality.js';
import { CYC } from './bake.js';
import { loadBake, bakedLighting } from './surfaces.js';
import { captureEnvironment } from './reflections.js';

const LOGO_URL = 'brand/nm-agency-logo-layers.png'; // dessin relevé sur la photo de référence
const LOGO_SVG = 'brand/nm-agency-logo.svg';

const LOGO_Z = -7.0;
const LOGO_W = 6.6;

const SHOTS = {
  // noir, plan bas depuis l'arrière gauche du plateau
  start: { pos: [-6.0, 0.5, 4.8], look: [0.8, 1.7, -6.5], fov: 48 },
  // découverte : la caméra glisse le long du plateau
  reveal: { pos: [-2.4, 1.1, 3.6], look: [0.2, 1.85, -7], fov: 50 },
  // plan final : face au logo, cadre de la photo de référence
  hero: { pos: [0.15, 1.15, 1.4], look: [0, 0.95, -7], fov: 52 },
  // plan serré sur le logo (images « coulisses »)
  close: { pos: [2.4, 1.45, -1.6], look: [0.1, 1.8, -7], fov: 42 },
};

/* Environnement de studio pour les reflets : noir, diffuseur, bandes de lumière, cyclo clair. */
function studioEnvironment(renderer) {
  const s = new THREE.Scene();
  s.background = new THREE.Color(0x030303);
  const panel = (w, h, col, k, pos, look) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(...look); s.add(m);
  };
  panel(12, 4.5, 0xfff1de, 3.4, [0, 6, 1], [0, 0, 0]); // diffuseur au plafond
  panel(1.0, 3.2, 0xffe0b8, 7, [6, 2.4, 3], [0, 1.5, 0]); // Fresnel, bande verticale à droite
  panel(1.8, 2.2, 0xf6f0e8, 3.2, [-5.5, 2.2, 3.5], [0, 1.5, 0]); // softbox à gauche
  panel(18, 5, 0xd8c8b4, 0.75, [0, 2.5, -7], [0, 2.5, 0]); // cyclo
  panel(3.5, 0.6, 0xff2a18, 2.2, [0, 0.4, -5], [0, 1, 0]); // rebond rouge
  panel(30, 30, 0x8a7e72, 0.55, [0, -0.5, 0], [0, 1, 0]); // sol clair
  panel(24, 7, 0x4a423b, 0.22, [0, 3, 9], [0, 2, 0]); // fond du studio, côté caméra
  panel(10, 6, 0x3a332e, 0.2, [-9, 3, 0], [0, 2, 0]); panel(10, 6, 0x3a332e, 0.2, [9, 3, 0], [0, 2, 0]);
  panel(0.5, 5, 0xffffff, 9, [3.2, 2.5, 6], [0, 1.5, 0]); panel(0.35, 4, 0xffffff, 7, [-2.6, 2.6, 6.5], [0, 1.5, 0]); // bandes de lumière (reflets blancs)
  const pmrem = new THREE.PMREMGenerator(renderer);
  // 256 px, flou 0,02 rad : essai en 512 px sans gain visible sur le chrome (et 4× la mémoire) — conservé tel quel
  const tex = pmrem.fromScene(s, 0.02).texture;
  pmrem.dispose();
  s.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); // panneaux d'éclairage : utiles une seule fois
  return tex;
}

/* Grain du sol peint : bruit doux sans raccord visible (3 octaves + grain fin), utilisé comme carte de rugosité.
   La brillance varie légèrement d'un endroit à l'autre, comme un vrai sol de studio, au lieu d'un miroir uniforme. */
function floorGrain(size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); const img = g.createImageData(size, size);
  let seed = 9001; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const octs = [[4, 0.5], [9, 0.3], [32, 0.2]].map(([n, w]) => ({ n, w, L: Float32Array.from({ length: n * n }, rnd) }));
  const sm = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let v = 0;
    for (const { n, w, L } of octs) {
      const fx = (x / size) * n, fy = (y / size) * n, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = sm(fx - x0), ty = sm(fy - y0);
      const at = (i, j) => L[(j % n) * n + (i % n)];
      v += w * ((at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx) * (1 - ty) + (at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx) * ty);
    }
    const u = Math.round(Math.min(1, Math.max(0, 0.6 + 0.34 * v + (rnd() - 0.5) * 0.05)) * 255);
    const k = (y * size + x) * 4; img.data[k] = img.data[k + 1] = img.data[k + 2] = u; img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 9); t.anisotropy = 4;
  return t;
}

/* Faisceau dans la brume : cône additif, plus dense près de la lentille, bords adoucis. */
function beamMaterial(color) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: 0 } },
    vertexShader: /* glsl */`
      varying float vV; varying vec3 vN; varying vec3 vView;
      void main() {
        vV = uv.y;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vView = normalize(-mv.xyz);
        vN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform float uOpacity;
      varying float vV; varying vec3 vN; varying vec3 vView;
      void main() {
        float edge = pow(abs(dot(normalize(vN), normalize(vView))), 2.2);
        float along = pow(vV, 1.6) * smoothstep(1.0, 0.92, vV);
        gl_FragColor = vec4(uColor * uOpacity * edge * along, 1.0);
      }`,
  });
}

export async function createStudio(canvas, { tier = 'high', onProgress = () => {}, adaptive = true, debug = {} } = {}) {
  const mark = (n) => performance.mark('nm:' + n); // repères pour l'onglet Performance des outils de développement
  mark('scene-debut');
  // densité de pixels : départ, plancher et plafond de la résolution adaptative (studio/quality.js)
  // slow : temps d'image moyen (ms) au-delà duquel la résolution baisse — 60 images/s visées sur ordinateur et tablette ;
  // sur téléphone, 30 images/s régulières sont acceptées (36 ms ≈ sous 28 images/s)
  const px = (v) => Math.min(devicePixelRatio || 1, v);
  const Q = {
    high: { dpr: px(1.75), min: px(1), max: px(1.75), slow: 19, shadows: 2048, reflector: true, mirror: false, dust: 420, seg: 16, step: 2 },
    mid: { dpr: px(1.25), min: px(0.85), max: px(1.25), slow: 19, shadows: 1024, reflector: false, mirror: true, dust: 200, seg: 12, step: 3 },
    // téléphone : même résolution qu'avant au départ, plus l'anticrénelage (voir plus bas) ;
    // si l'appareil tient 60 images/s, la netteté remonte par paliers jusqu'à 1,5 ; s'il peine, elle descend jusqu'à 0,8
    low: { dpr: px(1), min: px(0.8), max: px(1.5), slow: 36, shadows: 0, reflector: false, mirror: true, dust: 0, seg: 10, step: 4 },
  }[tier];

  // anticrénelage : partout, sauf sur les ordinateurs modestes classés PERFORMANCE (carte intégrée, où il coûte cher) ;
  // les puces de téléphone et de tablette le résolvent dans leur mémoire de tuiles, presque sans coût
  const antialias = tier !== 'low' || matchMedia('(pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias, powerPreference: 'high-performance', alpha: false });
  renderer.setPixelRatio(Q.dpr);
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.shadowMap.enabled = Q.shadows > 0;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // plateau immobile : la carte d'ombre n'est recalculée que si ce qui porte ombre change (logo qui apparaît, qui grandit)
  renderer.shadowMap.autoUpdate = false;
  // compteurs par image (le Reflector fait un rendu imbriqué : remise à zéro manuelle en début d'image)
  renderer.info.autoReset = false;
  RectAreaLightUniformsLib.init();
  // éclairage précalculé dans Blender (tools/agency-3d) : téléchargé pendant que le reste du plateau se monte
  const bakeSize = tier === 'high' ? 1024 : 512; // ~400 Ko en ULTRA, ~110 Ko ailleurs
  const bakeP = debug.bake === false ? Promise.resolve(null) : loadBake('media/studio/bake/', bakeSize);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x060505);
  scene.fog = new THREE.FogExp2(0x0d0a09, 0.022);

  const env = studioEnvironment(renderer);
  mark('environnement');
  const camera = new THREE.PerspectiveCamera(SHOTS.start.fov, canvas.clientWidth / canvas.clientHeight, 0.05, 80);
  const look = new THREE.Vector3();
  const camState = { x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0, fov: 44 };
  const setShot = (s) => { [camState.x, camState.y, camState.z] = s.pos; [camState.lx, camState.ly, camState.lz] = s.look; camState.fov = s.fov; };
  const toShot = (s) => ({ x: s.pos[0], y: s.pos[1], z: s.pos[2], lx: s.look[0], ly: s.look[1], lz: s.look[2], fov: s.fov });
  setShot(SHOTS.start);

  const M = P.materials(env);
  M.matte.envMapIntensity = 0.5; M.fabric.envMapIntensity = 0.3; M.rubber.envMapIntensity = 0.2; M.wood.envMapIntensity = 0.3;
  const shadowAll = (o) => o.traverse((m) => { if (m.isMesh) { m.castShadow = Q.shadows > 0; m.receiveShadow = Q.shadows > 0; } });
  onProgress(0.15);

  /* ---------------- Architecture : sol, cyclo, plafond ---------------- */
  // sol : dégradé du pied du cyclo (clair) vers l'avant-plan (sombre), pour fondre la jonction
  const fc = document.createElement('canvas'); fc.width = 8; fc.height = 512;
  const fg = fc.getContext('2d'); const grad = fg.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#b9ab9c'); grad.addColorStop(0.33, '#b3a596'); grad.addColorStop(0.45, '#7f7468'); grad.addColorStop(0.62, '#4a423b'); grad.addColorStop(1, '#2a2521');
  fg.fillStyle = grad; fg.fillRect(0, 0, 8, 512);
  const floorTex = new THREE.CanvasTexture(fc); floorTex.colorSpace = THREE.SRGBColorSpace;
  // rugosité moyenne inchangée (≈ 0,3), mais modulée par le grain : 0,23 à 0,37 selon l'endroit
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex, roughnessMap: floorGrain(), color: 0xffffff, roughness: 0.39, metalness: 0, envMap: env, envMapIntensity: 0.3,
    transparent: Q.reflector || Q.mirror, opacity: Q.reflector ? 0.8 : Q.mirror ? 0.84 : 1,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(44, 44), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = Q.shadows > 0; floor.position.y = 0.002;
  floor.name = 'sol'; scene.add(floor);
  let reflector = null;
  if (Q.reflector) {
    reflector = new Reflector(new THREE.PlaneGeometry(44, 44), {
      textureWidth: Math.round(canvas.clientWidth * 0.5), textureHeight: Math.round(canvas.clientHeight * 0.5), color: 0x777370,
    });
    reflector.rotation.x = -Math.PI / 2; reflector.name = 'reflecteur';
    scene.add(reflector);
  }

  // cyclorama : sol + gorge arrondie + mur, profil extrudé sur la largeur du plateau
  const cycMat = new THREE.MeshStandardMaterial({ color: 0xb4a798, roughness: 0.94, metalness: 0, side: THREE.DoubleSide });
  const { R, Z0 } = CYC, Zf = Z0 + R; // dimensions partagées avec l'éclairage précalculé (bake.js)
  const prof = new THREE.Shape();
  prof.moveTo(Zf, 0.004);
  prof.absarc(Zf, R, R, -Math.PI / 2, -Math.PI, true);
  prof.lineTo(Z0, CYC.TOP); prof.lineTo(Z0 - 0.05, CYC.TOP); prof.lineTo(Z0 - 0.05, 0); prof.lineTo(Zf, 0);
  const cyc = new THREE.Mesh(new THREE.ExtrudeGeometry(prof, { depth: 20, bevelEnabled: false, curveSegments: 28 }), cycMat);
  cyc.rotation.y = -Math.PI / 2; cyc.position.x = 10; cyc.receiveShadow = Q.shadows > 0; cyc.name = 'cyclo';
  scene.add(cyc);
  // pans noirs (rideaux) de part et d'autre du cyclo
  const fixed = []; // éléments immobiles, fusionnés par matériau une fois le décor monté
  const drape = new THREE.MeshStandardMaterial({ color: 0x0a0908, roughness: 1 });
  for (const x of [-10.2, 10.2]) { const d = new THREE.Mesh(new THREE.PlaneGeometry(14, 8.5), drape); d.position.set(x, 4.25, -3); d.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2; d.name = 'rideau'; scene.add(d); fixed.push(d); }

  // grand diffuseur au plafond (cadre + toile), légèrement incliné vers le logo
  const diff = new THREE.Group(); diff.position.set(0, 4.45, -5.0); diff.rotation.x = 0.2; diff.name = 'diffuseur'; scene.add(diff); fixed.push(diff);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 3.8), new THREE.MeshBasicMaterial({ color: 0xe8dccb, side: THREE.DoubleSide }));
  cloth.rotation.x = Math.PI / 2; diff.add(cloth);
  for (const [w, h, d, x, z] of [[9.3, 0.06, 0.06, 0, 1.92], [9.3, 0.06, 0.06, 0, -1.92], [0.06, 0.06, 3.9, 4.62, 0], [0.06, 0.06, 3.9, -4.62, 0]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M.alu); b.position.set(x, 0, z); diff.add(b);
  }
  const area = new THREE.RectAreaLight(0xfff0dc, 0, 9.2, 3.8);
  area.position.set(0, 4.4, -5.0); area.lookAt(0, 0, -6.2);
  scene.add(area);

  // structure de plateau : grill au plafond, deux tours, suspentes
  const trussY = 5.3;
  const truss = P.truss(M, [
    [[-8, trussY, 1.5], [8, trussY, 1.5]], [[-8, trussY, -8.2], [8, trussY, -8.2]],
    [[-7.8, trussY, -8.2], [-7.8, trussY, 1.5]], [[7.8, trussY, -8.2], [7.8, trussY, 1.5]],
    [[-8, trussY, -5.0], [8, trussY, -5.0]],
    [[-7.8, 0, 1.5], [-7.8, trussY, 1.5]], [[7.8, 0, 1.5], [7.8, trussY, 1.5]],
  ]);
  truss.name = 'structure'; scene.add(truss);
  for (const [x, z] of [[-4.5, -3.3], [4.5, -3.3], [-4.5, -6.7], [4.5, -6.7]]) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.85, 4), M.alu); s.position.set(x, 4.9, z); s.name = 'suspente'; scene.add(s); fixed.push(s);
  }
  onProgress(0.3);

  /* ---------------- Lumières ---------------- */
  const target = new THREE.Vector3(0, 1.7, LOGO_Z);
  const hemi = new THREE.HemisphereLight(0xffe9d6, 0x0b0707, 0); scene.add(hemi);

  const key = new THREE.SpotLight(0xffd8a6, 0, 24, 0.34, 0.6, 1.5);
  key.position.set(4.6, 3.1, -4.2); key.target.position.copy(target);
  key.castShadow = Q.shadows > 0;
  if (key.castShadow) { key.shadow.mapSize.set(Q.shadows, Q.shadows); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.03; key.shadow.camera.near = 1; key.shadow.camera.far = 18; key.shadow.intensity = 0.55; } // (radius sans effet en PCFSoft : retiré)
  scene.add(key, key.target);

  const fill = new THREE.SpotLight(0xf3ede6, 0, 22, 0.55, 0.95, 1.6);
  fill.position.set(-4.3, 2.4, -4.0); fill.target.position.copy(target);
  scene.add(fill, fill.target);

  const rim = new THREE.PointLight(0xff2a1f, 0, 7, 1.8); rim.position.set(0, 0.5, -8.9); scene.add(rim);
  const wash = new THREE.SpotLight(0xffe2c4, 0, 16, 0.62, 1, 1.3);
  wash.position.set(0, 5.0, -3.5); wash.target.position.set(0, 1.5, -9.6); scene.add(wash, wash.target);

  // sol et cyclo : ombres douces du diffuseur et du lavis, occlusion ambiante (Cycles), lumière par lumière.
  // three.js range les projecteurs qui portent ombre en premier : on retrouve ici le rang du lavis et du débouchage.
  const spots = [key, fill, wash].sort((a, b) => b.castShadow - a.castShadow);
  const bakeU = { uLogo: { value: 0 } };
  const bakeOpts = { washIndex: spots.indexOf(wash), fillIndex: spots.indexOf(fill) };
  const setFloorBake = bakedLighting(floorMat, 'floor', bakeU, bakeOpts);
  const setCycBake = bakedLighting(cycMat, 'cyc', bakeU, bakeOpts);
  let bake = null, disposed = false, setEnv = null;
  const applyBake = (b) => { if (!b) return; if (disposed) { b.dispose(); return; } bake = b; setFloorBake(b.floor); setCycBake(b.cyc); };

  /* ---------------- Accessoires ---------------- */
  // logo plat (même dessin que le volume) pour les étiquettes et l'écran de contrôle
  const svgSrc = await fetch(LOGO_SVG).then((r) => (r.ok ? r.text() : null)).catch(() => null);
  const tint = (col) => new Promise((res) => {
    if (!svgSrc) return res(null);
    const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null);
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgSrc.replaceAll('currentColor', col));
  });
  const [lightLogo, redLogo] = await Promise.all([tint('#cfccc6'), tint('#a30b16')]);
  P.setLogoImages({ light: lightLogo, red: redLogo });
  const monitorCanvas = document.createElement('canvas'); monitorCanvas.width = 256; monitorCanvas.height = 160;
  const mctx = monitorCanvas.getContext('2d');
  mctx.fillStyle = '#d7cfc4'; mctx.fillRect(0, 0, 256, 160);
  if (redLogo) mctx.drawImage(redLogo, 40, 32, 176, (176 * 483) / 894);
  mctx.fillStyle = '#ff2a2a'; mctx.beginPath(); mctx.arc(16, 16, 5, 0, 7); mctx.fill();
  const monitorTex = new THREE.CanvasTexture(monitorCanvas); monitorTex.colorSpace = THREE.SRGBColorSpace;

  const rails = P.track(M, 7.5); rails.position.set(-0.4, 0, -1.9); rails.rotation.y = -0.12; rails.name = 'rails'; shadowAll(rails); scene.add(rails);
  const cam = P.cinemaCamera(M, monitorTex); cam.group.position.set(-2.35, 0, -1.75); cam.group.rotation.y = -0.42; cam.group.name = 'camera-cinema'; shadowAll(cam.group); scene.add(cam.group);

  const fr = P.fresnel(M, { height: 2.5, size: 1.05, seg: Q.seg }); fr.group.position.set(4.6, 0, -4.2); fr.group.name = 'fresnel'; shadowAll(fr.group); scene.add(fr.group);
  scene.updateMatrixWorld(true);
  fr.head.lookAt(target);
  const sb = P.softbox(M, { height: 2.1, w: 1.25, h: 0.9 }); sb.group.position.set(-4.3, 0, -4.0); sb.group.name = 'softbox'; shadowAll(sb.group); scene.add(sb.group);
  scene.updateMatrixWorld(true);
  sb.head.lookAt(target);
  const fr2 = P.fresnel(M, { height: 3.6, size: 0.75, seg: Q.seg }); fr2.group.position.set(-6.6, 0, -7.2); fr2.group.name = 'fresnel-2'; shadowAll(fr2.group); scene.add(fr2.group);
  scene.updateMatrixWorld(true);
  fr2.head.lookAt(new THREE.Vector3(-1, 3.4, -9.6));

  const chair = P.directorChair(M); chair.position.set(3.2, 0, -3.0); chair.rotation.y = -0.85; chair.name = 'fauteuil'; shadowAll(chair); scene.add(chair);
  const case1 = P.flightCase(M, { w: 1.25, h: 0.78, d: 0.72 }); case1.position.set(2.45, 0, -2.1); case1.rotation.y = -0.55; case1.name = 'flight-case-1'; shadowAll(case1); scene.add(case1);
  const case2 = P.flightCase(M, { w: 0.7, h: 0.42, d: 0.5 }); case2.position.set(-3.9, 0, -2.6); case2.rotation.y = 0.45; case2.name = 'flight-case-2'; shadowAll(case2); scene.add(case2);

  // éléments lumineux, éteints pendant le noir d'ouverture
  const emissives = [cloth.material, fr.lens.material, fr2.lens.material, sb.face.material];
  const emissiveBase = emissives.map((m) => m.color.clone());
  onProgress(0.5);

  /* ---------------- Brume : faisceaux et poussière ---------------- */
  const beams = [];
  const beam = (head, to, r0, r1, color) => {
    const from = head.localToWorld(new THREE.Vector3(0, 0, 0.32));
    const len = from.distanceTo(to);
    const geo = new THREE.CylinderGeometry(r0, r1, len, 40, 1, true);
    geo.translate(0, -len / 2, 0); geo.rotateX(-Math.PI / 2);
    const mat = beamMaterial(color);
    const mesh = new THREE.Mesh(geo, mat); mesh.position.copy(from); mesh.lookAt(to); mesh.renderOrder = 2; mesh.name = 'faisceau';
    scene.add(mesh); beams.push(mat);
  };
  scene.updateMatrixWorld(true);
  beam(fr.head, target.clone().add(new THREE.Vector3(-0.6, -0.4, -0.4)), 0.22, 2.0, 0xffcf98);
  beam(fr2.head, new THREE.Vector3(-1, 3.4, -9.6), 0.16, 1.4, 0xffe2c0);

  let dust = null;
  if (Q.dust) {
    const pos = new Float32Array(Q.dust * 3);
    for (let i = 0; i < Q.dust; i++) { pos[i * 3] = (Math.random() - 0.5) * 11; pos[i * 3 + 1] = Math.random() * 5.2; pos[i * 3 + 2] = -8 + Math.random() * 9; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    dust = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffe2c0, size: 0.011, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    dust.name = 'poussiere'; scene.add(dust);
  }

  // câbles d'alimentation au sol, des pieds vers les coulisses
  const cables = [
    [[4.6, 0.32, -4.2], [4.72, 0.05, -3.92], [5.15, 0, -3.45], [5.9, 0, -3.15], [6.7, 0, -2.55], [7.5, 0, -1.7], [8.8, 0, -1.1]],
    [[-4.3, 0.32, -4.0], [-4.45, 0.05, -3.7], [-4.95, 0, -3.25], [-5.8, 0, -3.25], [-6.7, 0, -2.85], [-7.7, 0, -2.3], [-9.2, 0, -2.1]],
    [[-6.6, 0.32, -7.2], [-6.82, 0.05, -6.85], [-7.3, 0, -6.35], [-8.1, 0, -6.4], [-9.6, 0, -5.9]],
    [[-2.62, 0.2, -1.45], [-2.85, 0.03, -1.1], [-3.5, 0, -0.75], [-4.4, 0, -0.55], [-5.5, 0, 0.05], [-7.2, 0, 0.45]],
  ].map((pts) => { const c = P.cable(M, pts); c.name = 'cable'; shadowAll(c); scene.add(c); return c; });

  /* ---------------- Fusion des éléments fixes : un appel de dessin par matériau ---------------- */
  fixed.push(rails, cam.group, fr.group, sb.group, fr2.group, chair, case1, case2, ...cables);
  const fusion = mergeStatic(scene, fixed);
  mark('fusion');

  /* ---------------- Logo NM Agency en chrome rouge ---------------- */
  const chrome = new THREE.MeshPhysicalMaterial({
    color: 0xa8101c, metalness: 1, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.02,
    envMap: env, envMapIntensity: 1.9,
  });
  const logo = new THREE.Group(); logo.name = 'logo'; scene.add(logo);
  mark('decor');
  // maillage calculé dans un Worker : la page reste fluide pendant ce calcul
  const { geometry: logoGeo, size: logoSize } = await loadLogoGeometry(LOGO_URL, { width: LOGO_W, step: debug.step || Q.step });
  mark('logo-maillage');
  const pivot = new THREE.Group(); logo.add(pivot);
  const logoMesh = new THREE.Mesh(logoGeo, chrome); logoMesh.castShadow = Q.shadows > 0; pivot.add(logoMesh);
  // posé au sol devant le cyclo, comme l'enseigne de la photo
  logo.position.set(0, logoSize.y / 2 + 0.01, LOGO_Z);
  logo.rotation.y = -0.015;
  // reflet du logo dans le sol (niveaux sans Reflector) : copie miroir sous le sol semi-transparent
  const addGhost = () => {
    if (logo.userData.ghost) return;
    const ghost = new THREE.Group(); ghost.scale.y = -1; ghost.position.set(0, -(logoSize.y / 2 + 0.01), LOGO_Z); ghost.rotation.y = -0.015;
    const ghostMat = chrome.clone(); ghostMat.envMapIntensity = chrome.envMapIntensity * 0.37; // même programme que le chrome : rien à recompiler
    ghost.add(new THREE.Mesh(logoGeo, ghostMat));
    ghost.name = 'logo-miroir'; ghost.visible = logo.visible; scene.add(ghost); logo.userData.ghost = ghost;
  };
  if (Q.mirror) addGhost();
  logo.visible = false; if (logo.userData.ghost) logo.userData.ghost.visible = false;
  const showLogo = () => { logo.visible = true; if (logo.userData.ghost) logo.userData.ghost.visible = true; };
  onProgress(0.85);

  /* ---------------- Rendu, souris, scroll ---------------- */
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  const onMove = (e) => { mouse.tx = (e.clientX / innerWidth - 0.5) * 2; mouse.ty = (e.clientY / innerHeight - 0.5) * 2; };
  // mouvement réduit (réglage du système) : plateau immobile, ni parallaxe, ni dérive, ni travelling au défilement
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (tier !== 'low' && !calm) addEventListener('pointermove', onMove, { passive: true });

  let scroll = 0; // 0 → 1 pendant que l'accueil sort de l'écran
  let scrollS = 0; // même valeur, amortie : la caméra suit le défilement comme un opérateur, sans à-coups de molette
  let view = 1; // part de l'écran où l'accueil est encore visible (le reste est caché par les sections opaques)
  let portrait = false;
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; portrait = w / h < 0.85;
    reflector?.getRenderTarget().setSize(Math.round(w * 0.5), Math.round(h * 0.5));
  };
  const ro = new ResizeObserver(resize); ro.observe(canvas); resize();

  const goal = { area: 3.2, key: 760, fill: 120, rim: 18, wash: 190, hemi: 0.14, emissive: 1, beams: 0.16, dust: 0.32 };
  const level = { area: 0, key: 0, fill: 0, rim: 0, wash: 0, hemi: 0, emissive: 0, beams: 0, dust: 0 };
  const applyLevels = (t) => {
    const flick = 1 + Math.sin(t * 7.3) * 0.006 + Math.sin(t * 13.1) * 0.004; // tungstène vivant, à peine perceptible
    area.intensity = level.area * flick;
    key.intensity = level.key * flick;
    fill.intensity = level.fill;
    rim.intensity = level.rim * (1 + Math.sin(t * 0.8) * 0.06);
    wash.intensity = level.wash;
    hemi.intensity = level.hemi;
    emissives.forEach((m, i) => m.color.copy(emissiveBase[i]).multiplyScalar(level.emissive));
    beams.forEach((b) => { b.uniforms.uOpacity.value = level.beams * flick; });
    if (dust) dust.material.opacity = level.dust;
  };

  // ombres : recalculées seulement quand le logo apparaît ou change d'échelle (le reste du plateau ne bouge pas)
  let shadowSig = '';
  const updateShadows = () => {
    if (!renderer.shadowMap.enabled) return;
    const sig = logo.visible + ':' + pivot.scale.x.toFixed(5);
    if (sig !== shadowSig) { shadowSig = sig; renderer.shadowMap.needsUpdate = true; }
  };
  let lastFov = 0, lastAspect = 0;

  /* Qualité adaptative : la résolution suit le temps réel des images ; en dernier recours (ULTRA),
     le reflet calculé du sol laisse place au reflet simulé du logo, sans recompilation ni saccade. */
  const dropReflector = () => {
    if (!reflector) return;
    reflector.removeFromParent(); reflector.dispose(); reflector = null;
    floorMat.opacity = 0.84; addGhost();
  };
  const governor = createGovernor({
    dpr: Q.dpr, min: Q.min, max: Q.max, slowMs: Q.slow, fastMs: 17.6,
    onChange: (v) => renderer.setPixelRatio(v),
    onFloor: () => { if (tier === 'high') dropReflector(); },
  });
  // ?perf : relevé réel dans la console toutes les 5 s (rien n'est affiché sur la page)
  const perfLog = debug.perf ? { t0: performance.now(), d: [] } : null;
  const report = (now) => {
    const d = perfLog.d.sort((a, b) => a - b), n = d.length;
    if (n) {
      console.info('[NM Agency · mesure]', {
        'images/s': +((n * 1000) / (now - perfLog.t0)).toFixed(1),
        'temps image médian (ms)': +d[n >> 1].toFixed(1), 'temps image p95 (ms)': +d[Math.min(n - 1, Math.floor(n * 0.95))].toFixed(1),
        niveau: LEVELS[tier], 'densité de pixels': renderer.getPixelRatio(), 'reflet du sol': reflector ? 'calculé' : 'simulé', 'ombres précalculées': bake ? bakeSize + ' px' : 'non',
        'appels de dessin': renderer.info.render.calls, triangles: renderer.info.render.triangles,
      });
    }
    perfLog.t0 = now; perfLog.d = [];
  };

  let running = true, raf = 0, last = performance.now();
  const clock = new THREE.Clock();
  const frame = () => {
    // en pause (onglet caché, accueil hors écran) : plus aucune image demandée au navigateur
    if (!running) { raf = 0; return; }
    raf = requestAnimationFrame(frame);
    const now = performance.now(); const ms = now - last; const dt = Math.min(0.05, ms / 1000); last = now;
    if (adaptive) governor.sample(ms, now);
    if (perfLog) { perfLog.d.push(ms); if (now - perfLog.t0 > 5000) report(now); }
    const t = clock.getElapsedTime();
    // amortissements réglés dans le temps, pas par image : même mouvement à 30, 60 ou 120 images/s
    const km = 1 - Math.exp(-dt * 2.45), ks = 1 - Math.exp(-dt * 9);
    mouse.x += (mouse.tx - mouse.x) * km; mouse.y += (mouse.ty - mouse.y) * km;
    scrollS += (scroll - scrollS) * ks; if (Math.abs(scroll - scrollS) < 1e-4) scrollS = scroll;
    const push = scrollS * 1.4;
    // en portrait (téléphone) : on recule et on élargit pour garder le logo entier
    // en portrait : le logo remonte dans le haut de l'écran, le texte occupe le bas
    const back = portrait ? 4.6 : 0;
    camera.fov = camState.fov + (portrait ? 16 : 0);
    if (camera.fov !== lastFov || camera.aspect !== lastAspect) { lastFov = camera.fov; lastAspect = camera.aspect; camera.updateProjectionMatrix(); }
    camera.position.set(camState.x + mouse.x * 0.2, camState.y - mouse.y * 0.08 + scrollS * 0.2 + (portrait ? 0.5 : 0), camState.z + back - push);
    look.set(camState.lx + mouse.x * 0.06, camState.ly - mouse.y * 0.03 - (portrait ? 3.3 : 0), camState.lz);
    if (!calm) {
      // respiration d'opérateur (steadicam) : quelques millimètres et un dixième de degré, fréquences sans répétition visible
      camera.position.x += Math.sin(t * 0.31) * 0.011 + Math.sin(t * 0.83 + 1.7) * 0.004;
      camera.position.y += Math.sin(t * 0.47 + 0.6) * 0.008 + Math.sin(t * 1.13) * 0.003;
    }
    camera.lookAt(look);
    if (!calm) camera.rotateZ(Math.sin(t * 0.23 + 0.4) * 0.0018);
    if (dust && !calm) { dust.rotation.y += dt * 0.006; dust.position.y = Math.sin(t * 0.1) * 0.08; }
    applyLevels(t);
    bakeU.uLogo.value = logo.visible ? 1 : 0;
    updateShadows();
    renderer.info.reset();
    // seule la bande visible est dessinée (le coût des pixels baisse à mesure que les sections recouvrent le plateau)
    if (view < 0.995) {
      const h = canvas.clientHeight, vis = Math.ceil(h * view) + 2;
      renderer.setScissorTest(true); renderer.setScissor(0, h - vis, canvas.clientWidth, vis);
    } else renderer.setScissorTest(false);
    renderer.render(scene, camera);
  };

  /* Précompilation de tous les shaders pendant l'écran de chargement, logo compris (encore invisible) :
     auparavant, l'apparition du logo déclenchait la compilation de son chrome en pleine séquence d'ouverture. */
  showLogo();
  // images précalculées : attendues au plus 2,5 s de plus ; au-delà, elles se brancheront à leur arrivée (sans recompilation)
  const late = await Promise.race([bakeP.then((b) => { applyBake(b); return false; }), new Promise((r) => setTimeout(() => r(true), 2500))]);
  if (late) bakeP.then(applyBake);
  mark('eclairage-precalcule');
  // compilation en parallèle quand la carte le permet (KHR_parallel_shader_compile), sinon d'un bloc, toujours avant l'ouverture
  const parallel = renderer.extensions.has('KHR_parallel_shader_compile');
  const compile = () => (parallel ? renderer.compileAsync(scene, camera) : Promise.resolve(renderer.compile(scene, camera)));
  try {
    await compile();
    if (reflector) {
      // variantes du reflet du sol (rendu hors écran : sans mappage tonal)
      renderer.setRenderTarget(reflector.getRenderTarget());
      const wait = compile();
      renderer.setRenderTarget(null);
      await wait;
    }
  } catch { /* compilation au premier affichage, comme avant */ }
  mark('precompilation');
  frame(); // première image complète (ombres, profondeur) encore cachée par l'écran de chargement
  // ULTRA : le chrome reflète le vrai plateau, capturé une fois, lumières à leur niveau final (studio/reflections.js).
  // Les variantes hors écran des shaders sont déjà compilées (reflet du sol) : la capture ne compile rien.
  if (reflector && debug.envcap !== false) {
    const saved = { ...level }, programs = renderer.info.programs?.length;
    Object.assign(level, goal); applyLevels(0); floorMat.opacity = 1;
    setEnv = captureEnvironment(renderer, scene, { at: logo.position.clone(), hide: [logo, reflector, dust].filter(Boolean), boost: emissives, boostBy: debug.envb || 24 });
    Object.assign(level, saved); applyLevels(0); floorMat.opacity = 0.8;
    chrome.envMap = setEnv; chrome.envMapIntensity = debug.envk || 0.4; // réglé pour garder le rouge profond du logo de référence
    if (debug.perf) console.info('[NM Agency] reflets du plateau capturés', { programmes: programs + ' → ' + renderer.info.programs?.length });
    mark('reflets-plateau');
  }
  logo.visible = false; if (logo.userData.ghost) logo.userData.ghost.visible = false;
  mark('premiere-image');
  onProgress(1);

  /* ---------------- Séquence d'ouverture ---------------- */
  let tl = null;
  const intro = ({ short = false } = {}) => new Promise((resolve) => {
    const k = short ? 0.55 : 1;
    showLogo(); pivot.scale.setScalar(0.985);
    tl = gsap.timeline({ onComplete: () => { tl = null; resolve(); }, defaults: { ease: 'power2.inOut' } });
    // 1. noir → 2. le diffuseur s'allume (amorçage, petit scintillement)
    tl.to(level, { emissive: 0.35, area: 1.2, duration: 0.18 * k, ease: 'power1.in' }, 0.35 * k)
      .to(level, { emissive: 0.12, area: 0.4, duration: 0.12 * k }, '>')
      .to(level, { emissive: 1, area: goal.area, hemi: goal.hemi, wash: goal.wash, duration: 1.3 * k, ease: 'power2.out' }, '>')
      // 3. découverte : faisceaux et poussière dans la brume
      .to(level, { beams: goal.beams, dust: goal.dust, fill: goal.fill, duration: 1.6 * k }, 0.9 * k)
      // 4. mouvement lent de la caméra virtuelle le long du plateau
      .to(camState, { ...toShot(SHOTS.reveal), duration: 2.8 * k, ease: 'power1.inOut' }, 0.6 * k)
      // 5. le logo apparaît : le Fresnel principal s'allume, contre-jour rouge sur le cyclo
      .to(level, { key: goal.key, duration: 1.1 * k, ease: 'power3.out' }, 2.5 * k)
      .to(level, { rim: goal.rim, duration: 1.4 * k }, 2.7 * k)
      .to(pivot.scale, { x: 1, y: 1, z: 1, duration: 2.2 * k, ease: 'power2.out' }, 2.5 * k)
      // 6. travelling avant vers le logo
      .to(camState, { ...toShot(SHOTS.hero), duration: 2.6 * k, ease: 'power2.inOut' }, 3.5 * k);
  });
  const skip = () => {
    if (tl) { tl.kill(); tl = null; }
    showLogo(); pivot.scale.setScalar(1);
    gsap.to(level, { ...goal, duration: 0.6, ease: 'power2.out' });
    gsap.to(camState, { ...toShot(SHOTS.hero), duration: 0.9, ease: 'power2.inOut' });
  };
  if (debug.wireframe) {
    // vue « coulisses » : le maillage seul, en fil de fer, sur fond noir
    const wire = new THREE.MeshBasicMaterial({ color: 0xd8d3cc, wireframe: true, transparent: true, opacity: 0.55, fog: false });
    pivot.children.forEach((m) => { m.material = wire; });
    scene.children.forEach((o) => { if (o !== logo && !o.isLight) o.visible = false; });
    scene.background = new THREE.Color(0x070606); scene.fog = null;
  }
  const still = () => { showLogo(); pivot.scale.setScalar(1); Object.assign(level, goal); setShot(SHOTS[debug.shot] || SHOTS.hero); };

  return {
    intro, skip, still,
    // ?perf : accès aux niveaux de lumière pour les essais (aucun effet hors mesures)
    lab: debug.perf ? { level, goal, scene, renderer } : undefined,
    stats: () => ({ tier, niveau: LEVELS[tier], dpr: renderer.getPixelRatio(), reflet: reflector ? 'calculé' : 'simulé', precalcul: bake ? bakeSize : 0, adaptation: { ...governor.state }, fusion, render: { ...renderer.info.render }, memory: { ...renderer.info.memory }, programs: renderer.info.programs?.length || 0 }),
    // détail par élément du plateau (mesures seulement)
    inspect: () => {
      const rows = {}; const all = new Set();
      scene.children.forEach((o, i) => {
        let meshes = 0, tris = 0, casters = 0, visible = 0; const mats = new Set();
        o.traverse((m) => {
          if (!m.isMesh && !m.isPoints) return;
          meshes++; if (m.visible) visible++;
          const g = m.geometry, n = g.index ? g.index.count : g.attributes.position.count;
          tris += m.isPoints ? 0 : (n / 3) * (m.isInstancedMesh ? m.count : 1);
          if (m.castShadow) casters++;
          [].concat(m.material).forEach((x) => { mats.add(x.uuid); all.add(x.uuid); });
        });
        if (meshes) rows[(o.name || o.type) + '#' + i] = { meshes, tris: Math.round(tris), casters, mats: mats.size };
      });
      rows.total_materiaux = all.size;
      return rows;
    },
    setScroll: (p) => { scroll = calm ? 0 : Math.max(0, Math.min(1, p)); if (calm) scrollS = 0; },
    setView: (f) => { view = Math.max(0, Math.min(1, f)); },
    pause: () => { running = false; if (raf) { cancelAnimationFrame(raf); raf = 0; } },
    resume: () => {
      if (running) return;
      running = true; last = performance.now(); governor.reset(last); if (perfLog) { perfLog.t0 = last; perfLog.d = []; }
      if (!raf) raf = requestAnimationFrame(frame);
    },
    // 3D coupée : tout ce qui a été envoyé à la carte graphique est rendu (géométries, matériaux, textures, cibles, contexte)
    dispose: () => {
      running = false; cancelAnimationFrame(raf); raf = 0; ro.disconnect(); removeEventListener('pointermove', onMove);
      tl?.kill(); tl = null; gsap.killTweensOf([level, camState, pivot.scale]);
      reflector?.dispose();
      key.shadow.dispose();
      disposed = true; bake?.dispose(); bake = null; setEnv?.dispose();
      disposeTree(scene, new Set([env]));
      env.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
