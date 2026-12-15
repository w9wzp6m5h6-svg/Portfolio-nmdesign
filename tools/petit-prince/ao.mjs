/**
 * PETIT PRINCE® — occlusion ambiante cuite par sommet (lancer de rayons, sans GPU).
 *
 * Pour chaque sommet : des rayons répartis en cosinus dans l'hémisphère de la normale extérieure ;
 * la part de rayons qui rencontrent un tissu (ou une basket) à moins de maxDist assombrit le sommet,
 * pondérée par la distance. Grille uniforme + parcours DDA, test Möller–Trumbore.
 * Toutes les pièces sont réunies : le pantalon assombrit le bas de la veste, la veste le haut du
 * pantalon, les plis profonds se creusent. Résultat : un octet par sommet (255 = aucune occlusion).
 *
 *   bakeAO({ nom: { pos: Float64Array (cm), tris: [[a,b,c]…] } }, { capsules, rays, maxDist })
 */

export function bakeAO(meshes, { capsules = [], rays = 32, maxDist = 20, cell = 3 } = {}) {
  const names = Object.keys(meshes);
  // triangles réunis
  let nt = 0;
  for (const n of names) nt += meshes[n].tris.length;
  const T = new Float64Array(nt * 9);
  let t = 0;
  const owner = [];
  for (const n of names) {
    const { pos, tris } = meshes[n];
    for (const [a, b, c] of tris) {
      for (const [k, v] of [[0, a], [3, b], [6, c]]) { T[9 * t + k] = pos[3 * v]; T[9 * t + k + 1] = pos[3 * v + 1]; T[9 * t + k + 2] = pos[3 * v + 2]; }
      owner.push(n);
      t++;
    }
  }
  // grille
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < nt * 3; i++) for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a], T[3 * i + a]); max[a] = Math.max(max[a], T[3 * i + a]); }
  for (let a = 0; a < 3; a++) { min[a] -= maxDist; max[a] += maxDist; }
  const dim = [0, 1, 2].map((a) => Math.max(1, Math.ceil((max[a] - min[a]) / cell)));
  const cellsCount = dim[0] * dim[1] * dim[2];
  const buckets = Array.from({ length: cellsCount }, () => []);
  const ci = (x, a) => Math.min(dim[a] - 1, Math.max(0, Math.floor((x - min[a]) / cell)));
  for (let i = 0; i < nt; i++) {
    const lo = [0, 1, 2].map((a) => ci(Math.min(T[9 * i + a], T[9 * i + 3 + a], T[9 * i + 6 + a]), a));
    const hi = [0, 1, 2].map((a) => ci(Math.max(T[9 * i + a], T[9 * i + 3 + a], T[9 * i + 6 + a]), a));
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) buckets[(z * dim[1] + y) * dim[0] + x].push(i);
  }
  const grid = buckets.map((b) => Int32Array.from(b));
  const stamp = new Int32Array(nt).fill(-1);

  // directions : spirale de Fibonacci sur l'hémisphère, densité en cosinus
  const dirs = [];
  for (let k = 0; k < rays; k++) {
    const u = (k + 0.5) / rays, phi = k * 2.399963;
    const r = Math.sqrt(u);
    dirs.push([r * Math.cos(phi), r * Math.sin(phi), Math.sqrt(1 - u)]);
  }

  let rayId = 0;
  const hitTri = (o, d, i) => {
    const ax = T[9 * i], ay = T[9 * i + 1], az = T[9 * i + 2];
    const e1x = T[9 * i + 3] - ax, e1y = T[9 * i + 4] - ay, e1z = T[9 * i + 5] - az;
    const e2x = T[9 * i + 6] - ax, e2y = T[9 * i + 7] - ay, e2z = T[9 * i + 8] - az;
    const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x;
    const det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-9) return -1;
    const inv = 1 / det;
    const sx = o[0] - ax, sy = o[1] - ay, sz = o[2] - az;
    const u = (sx * px + sy * py + sz * pz) * inv;
    if (u < 0 || u > 1) return -1;
    const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
    const v = (d[0] * qx + d[1] * qy + d[2] * qz) * inv;
    if (v < 0 || u + v > 1) return -1;
    const tt = (e2x * qx + e2y * qy + e2z * qz) * inv;
    return tt;
  };
  const hitCaps = (o, d) => {
    let best = Infinity;
    for (const c of capsules) {
      // échantillonnage le long du rayon (capsules peu nombreuses, précision suffisante pour l'AO)
      for (let s = 0.5; s < maxDist; s += 0.75) {
        const p = [o[0] + d[0] * s, o[1] + d[1] * s, o[2] + d[2] * s];
        const ab = [c.b[0] - c.a[0], c.b[1] - c.a[1], c.b[2] - c.a[2]];
        const ll = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2] || 1;
        let k = ((p[0] - c.a[0]) * ab[0] + (p[1] - c.a[1]) * ab[1] + (p[2] - c.a[2]) * ab[2]) / ll;
        k = Math.max(0, Math.min(1, k));
        const dx = p[0] - c.a[0] - ab[0] * k, dy = p[1] - c.a[1] - ab[1] * k, dz = p[2] - c.a[2] - ab[2] * k;
        if (dx * dx + dy * dy + dz * dz < c.r * c.r) { best = Math.min(best, s); break; }
      }
    }
    return best;
  };
  const trace = (o, d) => {
    rayId++;
    // DDA
    const cur = [0, 1, 2].map((a) => ci(o[a], a));
    const step = d.map((v) => (v > 0 ? 1 : -1));
    const tMax = [0, 1, 2].map((a) => {
      if (Math.abs(d[a]) < 1e-12) return Infinity;
      const edge = min[a] + (cur[a] + (d[a] > 0 ? 1 : 0)) * cell;
      return (edge - o[a]) / d[a];
    });
    const tDelta = d.map((v) => (Math.abs(v) < 1e-12 ? Infinity : cell / Math.abs(v)));
    let best = Infinity, tCell = 0;
    while (tCell < maxDist) {
      const b = grid[(cur[2] * dim[1] + cur[1]) * dim[0] + cur[0]];
      for (let k = 0; k < b.length; k++) {
        const i = b[k];
        if (stamp[i] === rayId) continue;
        stamp[i] = rayId;
        const tt = hitTri(o, d, i);
        if (tt > 0.25 && tt < best) best = tt;
      }
      const a = tMax[0] < tMax[1] ? (tMax[0] < tMax[2] ? 0 : 2) : (tMax[1] < tMax[2] ? 1 : 2);
      tCell = tMax[a];
      if (best <= tCell) break;
      cur[a] += step[a];
      if (cur[a] < 0 || cur[a] >= dim[a]) break;
      tMax[a] += tDelta[a];
    }
    if (capsules.length) best = Math.min(best, hitCaps(o, d));
    return best;
  };

  const out = {};
  for (const n of names) {
    const { pos, tris } = meshes[n];
    const nv = pos.length / 3;
    const nor = new Float64Array(nv * 3);
    for (const [a, b, c] of tris) {
      const e1 = [0, 1, 2].map((k) => pos[3 * b + k] - pos[3 * a + k]);
      const e2 = [0, 1, 2].map((k) => pos[3 * c + k] - pos[3 * a + k]);
      const fn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      for (const v of [a, b, c]) for (let k = 0; k < 3; k++) nor[3 * v + k] += fn[k];
    }
    const ao = new Uint8Array(nv);
    for (let v = 0; v < nv; v++) {
      let nx = nor[3 * v], ny = nor[3 * v + 1], nz = nor[3 * v + 2];
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      // repère tangent
      const tx0 = Math.abs(nx) < 0.9 ? [1, 0, 0] : [0, 1, 0];
      let ux = ny * tx0[2] - nz * tx0[1], uy = nz * tx0[0] - nx * tx0[2], uz = nx * tx0[1] - ny * tx0[0];
      const ul = Math.hypot(ux, uy, uz); ux /= ul; uy /= ul; uz /= ul;
      const wx = ny * uz - nz * uy, wy = nz * ux - nx * uz, wz = nx * uy - ny * ux;
      // rotation pseudo-aléatoire par sommet (évite les motifs réguliers)
      const rot = ((v * 2654435761) % 6283) / 1000;
      const cr = Math.cos(rot), sr = Math.sin(rot);
      const o = [pos[3 * v] + nx * 0.12, pos[3 * v + 1] + ny * 0.12, pos[3 * v + 2] + nz * 0.12];
      let occ = 0;
      for (const [dx0, dy0, dz] of dirs) {
        const dx = dx0 * cr - dy0 * sr, dy = dx0 * sr + dy0 * cr;
        const d = [ux * dx + wx * dy + nx * dz, uy * dx + wy * dy + ny * dz, uz * dx + wz * dy + nz * dz];
        const h = trace(o, d);
        if (h < maxDist) occ += 1 - (h / maxDist) ** 1.5;
      }
      ao[v] = Math.round(255 * (1 - occ / dirs.length));
    }
    out[n] = ao;
  }
  void owner;
  return out;
}
