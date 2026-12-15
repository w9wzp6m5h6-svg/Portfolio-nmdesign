/**
 * PETIT PRINCE® — baskets blanches basses de la mise en scène (planches : le pantalon tombe sur des
 * baskets blanches). Modèle générique dessiné pour l'occasion : cuir blanc, empiècement de pointe
 * perforé, semelle cuvette cousue, lacets plats. Aucun logo ni élément d'une marque existante.
 *
 * Repère : mètres, talon vers -z, pointe vers +z, semelle en y = 0. Pointure de la mise en scène : 44.
 */
import * as THREE from 'three';

const L = 0.305; // longueur hors tout
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

/** Demi-largeur de la semelle à l'abscisse t ∈ [0,1] (0 = talon, 1 = pointe). */
const WIDTH = [[0, 0], [0.025, 0.026], [0.08, 0.037], [0.2, 0.04], [0.36, 0.038], [0.52, 0.045], [0.68, 0.053], [0.8, 0.051], [0.9, 0.043], [0.96, 0.03], [0.99, 0.014], [1, 0]];
function halfWidth(t) {
  for (let i = 1; i < WIDTH.length; i++) {
    const [t0, w0] = WIDTH[i - 1], [t1, w1] = WIDTH[i];
    if (t <= t1) return lerp(w0, w1, smooth((t - t0) / (t1 - t0)));
  }
  return 0;
}

/** Contour de la semelle (vue de dessus) : côté extérieur du talon à la pointe, puis intérieur. */
function outlinePts(n = 96) {
  const pts = [];
  const half = n / 2;
  for (let i = 0; i < half; i++) {
    const t = (1 - Math.cos((i / half) * Math.PI)) / 2;
    pts.push([halfWidth(t), lerp(-L / 2, L / 2, t)]);
  }
  for (let i = 0; i < half; i++) {
    const t = (1 + Math.cos((i / half) * Math.PI)) / 2;
    pts.push([-halfWidth(t) * 0.93, lerp(-L / 2, L / 2, t)]);
  }
  return pts;
}

/** Texture de la tige : perforations de pointe, surpiqûres (relief) ; repère : u = tour, v = hauteur. */
function upperMaps(px = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const g = c.getContext('2d');
  g.fillStyle = '#7a7a7a'; g.fillRect(0, 0, px, px);
  // grain du cuir
  let s = 9;
  for (let i = 0; i < 9000; i++) {
    s = (s * 16807) % 2147483647;
    const x = (s % px), y = ((s >> 9) % px);
    g.fillStyle = `rgba(${s % 2 ? 255 : 0},${s % 2 ? 255 : 0},${s % 2 ? 255 : 0},0.05)`;
    g.fillRect(x, y, 2, 2);
  }
  return c;
}

export function buildSneaker({ side = 1 } = {}) {
  const g = new THREE.Group();
  const leather = new THREE.MeshPhysicalMaterial({ color: '#f3f1ec', roughness: 0.5, sheen: 0.4, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffffff'), clearcoat: 0.25, clearcoatRoughness: 0.45 });
  const rubber = new THREE.MeshStandardMaterial({ color: '#efede6', roughness: 0.78 });
  const lace = new THREE.MeshStandardMaterial({ color: '#f6f4ef', roughness: 0.85 });
  const bump = new THREE.CanvasTexture(upperMaps());
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(3, 2);
  leather.bumpMap = bump;
  leather.bumpScale = 0.4;

  // semelle cuvette : extrusion du contour, bords arrondis, rainure
  const out = outlinePts();
  const shape = new THREE.Shape(out.map(([x, z]) => new THREE.Vector2(x, z)));
  const soleH = 0.03;
  const sole = new THREE.ExtrudeGeometry(shape, { depth: soleH - 0.006, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.0035, bevelSegments: 4, curveSegments: 4 });
  sole.rotateX(Math.PI / 2); // extrusion vers -y
  sole.translate(0, soleH - 0.003, 0);
  const soleMesh = new THREE.Mesh(sole, rubber);
  g.add(soleMesh);
  // rainure et couture de la semelle
  const ring = (h, r, mat, inflate = 0) => {
    const pts = out.map(([x, z]) => new THREE.Vector3(x * (1 + inflate), h, z * (1 + inflate * 0.6)));
    const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
    return new THREE.Mesh(new THREE.TubeGeometry(curve, 240, r, 6, true), mat);
  };
  g.add(ring(0.012, 0.0012, new THREE.MeshStandardMaterial({ color: '#d9d6cd', roughness: 0.9 }), 0.045));
  g.add(ring(0.022, 0.0007, new THREE.MeshStandardMaterial({ color: '#cfccc3', roughness: 0.9 }), 0.05));

  // tige : surface de révolution déformée, posée sur la semelle (u = tour, v = de la semelle au sommet)
  const nu = out.length, nv = 28;
  const P = [], UV = [], I = [];
  const top = (t) => {
    // hauteur de la tige le long du pied : pointe basse, coup de pied, col (caché par le pantalon)
    if (t > 0.72) return lerp(0.062, 0.045, smooth((t - 0.72) / 0.28));
    if (t > 0.38) return lerp(0.095, 0.062, smooth((t - 0.38) / 0.34));
    return lerp(0.1, 0.095, t / 0.38);
  };
  for (let j = 0; j <= nv; j++) {
    const v = j / nv;
    for (let i = 0; i <= nu; i++) {
      const [x0, z0] = out[i % nu];
      const t = (z0 + L / 2) / L;
      const H = top(t);
      // section arrondie : rentre vers l'axe en montant (dôme de pointe, flancs du coup de pied)
      const shrink = Math.pow(v, 2.2) * (t > 0.68 ? 0.86 : 0.55);
      const x = x0 * (1 - shrink) * 0.985;
      const zc = t > 0.68 ? lerp(z0, L / 2 - 0.08, Math.pow(v, 2.4) * 0.6) : z0 * (1 - shrink * 0.18);
      const y = soleH - 0.004 + Math.sin(v * Math.PI / 2) * H;
      P.push(x * side, y, zc);
      UV.push(i / nu, v);
    }
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    if (side > 0) I.push(a, c, b, b, c, d); else I.push(a, b, c, b, d, c);
  }
  // dessus : calotte fermée (le col est sous le pantalon)
  const capCenter = P.length / 3;
  const ring0 = nv * (nu + 1);
  let cx = 0, cy = 0, cz = 0;
  for (let i = 0; i < nu; i++) { cx += P[3 * (ring0 + i)]; cy += P[3 * (ring0 + i) + 1]; cz += P[3 * (ring0 + i) + 2]; }
  P.push(cx / nu, cy / nu + 0.006, cz / nu);
  UV.push(0.5, 1);
  for (let i = 0; i < nu; i++) { if (side > 0) I.push(ring0 + i, capCenter, ring0 + i + 1); else I.push(ring0 + i, ring0 + i + 1, capCenter); }
  const upper = new THREE.BufferGeometry();
  upper.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  upper.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  upper.setIndex(I);
  upper.computeVertexNormals();
  const upperMesh = new THREE.Mesh(upper, leather);
  g.add(upperMesh);

  // empiècement de pointe (couture) et perforations
  const seamMat = new THREE.MeshStandardMaterial({ color: '#dedbd3', roughness: 0.9 });
  const toeSeam = [];
  for (let i = 0; i <= 24; i++) {
    const a = -Math.PI / 2 + (i / 24) * Math.PI;
    toeSeam.push(new THREE.Vector3(Math.sin(a) * 0.05 * side * 0.98, soleH + 0.012 + Math.cos(a) * 0.026, L / 2 - 0.095 + Math.cos(a) * 0.004));
  }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(toeSeam), 48, 0.0009, 5), seamMat));
  const holeMat = new THREE.MeshStandardMaterial({ color: '#9c9890', roughness: 1 });
  const holeGeo = new THREE.CircleGeometry(0.0013, 10);
  const ray = new THREE.Raycaster();
  for (let r = 0; r < 4; r++) for (let c = -3; c <= 3; c++) {
    const x = c * 0.0075 + (r % 2) * 0.0037, z = L / 2 - 0.05 + r * 0.0075;
    ray.set(new THREE.Vector3(x, 0.2, z), new THREE.Vector3(0, -1, 0));
    const hit = ray.intersectObject(upperMesh, false)[0];
    if (!hit) continue;
    const h = new THREE.Mesh(holeGeo, holeMat);
    h.position.copy(hit.point).addScaledVector(hit.face.normal, 0.0004);
    h.lookAt(hit.point.clone().add(hit.face.normal));
    g.add(h);
  }
  // lacets plats (partie basse, visible sous l'ourlet du pantalon)
  for (let k = 0; k < 3; k++) {
    const z = L / 2 - 0.115 - k * 0.022;
    ray.set(new THREE.Vector3(0, 0.3, z), new THREE.Vector3(0, -1, 0));
    const hit = ray.intersectObject(upperMesh, false)[0];
    if (!hit) continue;
    const lc = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.0022, 0.0075), lace);
    lc.position.copy(hit.point).add(new THREE.Vector3(0, 0.0015, 0));
    lc.rotation.y = (k % 2 ? 1 : -1) * 0.25;
    lc.rotation.x = -0.35;
    g.add(lc);
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
