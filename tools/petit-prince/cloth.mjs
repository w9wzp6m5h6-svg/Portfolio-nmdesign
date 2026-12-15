/**
 * PETIT PRINCE — atelier de couture virtuelle.
 *
 * Les vêtements de la collection ne sont ni des photos ni des modèles achetés :
 * chaque pièce est découpée en patrons 2D (en centimètres), cousue, posée sur un
 * cintre, puis laissée tomber sous la gravité par une petite simulation de tissu
 * (XPBD « petits pas » : contraintes de distance, de flexion, coutures, collisions).
 *
 *   buildGarment(def)  → particules, triangles par panneau, contraintes
 *   simulate(g, opts)  → drapé au repos
 *   exportGarment(g)   → { meta, bin } pour le site (positions en mètres, UV en cm de patron)
 *
 * Unités : centimètres, secondes. y vers le haut, z vers l'avant (vers la caméra).
 */
import Delaunator from 'delaunator';

/* ------------------------------------------------------------------ */
/* Géométrie 2D                                                        */
/* ------------------------------------------------------------------ */

const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function polylineLength(pts) {
  let l = 0;
  for (let i = 1; i < pts.length; i++) l += dist2(pts[i - 1], pts[i]);
  return l;
}

/** n+1 points régulièrement espacés le long d'une polyligne (extrémités comprises). */
function resample(pts, n) {
  const total = polylineLength(pts);
  const out = [pts[0].slice()];
  let seg = 1, acc = 0, segStart = pts[0];
  for (let k = 1; k < n; k++) {
    const target = (total * k) / n;
    while (seg < pts.length) {
      const l = dist2(segStart, pts[seg]);
      if (acc + l >= target - 1e-9) {
        const t = l === 0 ? 0 : (target - acc) / l;
        out.push([segStart[0] + (pts[seg][0] - segStart[0]) * t, segStart[1] + (pts[seg][1] - segStart[1]) * t]);
        break;
      }
      acc += l; segStart = pts[seg]; seg++;
    }
  }
  out.push(pts[pts.length - 1].slice());
  return out;
}

function pointInPolygon(p, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function distToPolygon(p, poly) {
  let d = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j], b = poly[i];
    const abx = b[0] - a[0], aby = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * abx + (p[1] - a[1]) * aby) / (abx * abx + aby * aby || 1)));
    d = Math.min(d, Math.hypot(p[0] - a[0] - abx * t, p[1] - a[1] - aby * t));
  }
  return d;
}

/** Courbe de Bézier quadratique / cubique échantillonnée (pour les encolures, emmanchures…). */
export function bezier(p0, p1, p2, p3, n = 16) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    if (p3) out.push([u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]);
    else out.push([u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Maillage d'un panneau                                               */
/* ------------------------------------------------------------------ */

/**
 * def.segments : [{ name, pts: [[x,y]…] }] bout à bout, contour fermé (sens indifférent).
 * counts : { [segName]: n } nombre d'intervalles imposé (coutures appariées).
 */
function meshPanel(segments, cell, counts) {
  const pts = [];
  const segIdx = {};
  for (const s of segments) {
    const n = counts[s.name] ?? Math.max(1, Math.round(polylineLength(s.pts) / cell));
    const sp = resample(s.pts, n);
    const ids = [];
    sp.forEach((p, k) => {
      if (k === 0 && pts.length) { ids.push(pts.length - 1); return; } // point partagé avec le segment précédent
      pts.push(p); ids.push(pts.length - 1);
    });
    segIdx[s.name] = ids;
  }
  // le dernier point du dernier segment = le premier point du premier
  const last = segments[segments.length - 1].name;
  const lastIds = segIdx[last];
  pts.pop();
  lastIds[lastIds.length - 1] = 0;
  const nBoundary = pts.length;
  const poly = pts.slice();

  // points intérieurs : grille hexagonale
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of poly) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  const h = cell * Math.sqrt(3) / 2;
  for (let j = 0, y = minY + h / 2; y < maxY; j++, y += h) {
    for (let x = minX + (j % 2 ? cell / 2 : 0); x < maxX; x += cell) {
      const p = [x, y];
      if (pointInPolygon(p, poly) && distToPolygon(p, poly) > cell * 0.6) pts.push(p);
    }
  }

  const flat = new Float64Array(pts.length * 2);
  pts.forEach((p, i) => { flat[2 * i] = p[0]; flat[2 * i + 1] = p[1]; });
  const d = new Delaunator(flat);
  const tris = [];
  for (let t = 0; t < d.triangles.length; t += 3) {
    const a = d.triangles[t], b = d.triangles[t + 1], c = d.triangles[t + 2];
    const cx = (pts[a][0] + pts[b][0] + pts[c][0]) / 3, cy = (pts[a][1] + pts[b][1] + pts[c][1]) / 3;
    if (!pointInPolygon([cx, cy], poly)) continue;
    const lmax = Math.max(dist2(pts[a], pts[b]), dist2(pts[b], pts[c]), dist2(pts[c], pts[a]));
    if (lmax > cell * 2.4) continue;
    // orientation : sens trigonométrique dans le plan du patron
    const area = (pts[b][0] - pts[a][0]) * (pts[c][1] - pts[a][1]) - (pts[c][0] - pts[a][0]) * (pts[b][1] - pts[a][1]);
    if (Math.abs(area) < 1e-6) continue;
    tris.push(area > 0 ? [a, b, c] : [a, c, b]);
  }
  return { pts, tris, segIdx, nBoundary };
}

/* ------------------------------------------------------------------ */
/* Assemblage                                                          */
/* ------------------------------------------------------------------ */

/**
 * def = {
 *   cell,                                  // taille de maille (cm)
 *   panels: [{ name, segments, place(x,y,i) → [X,Y,Z], flip }],
 *   seams:  [{ a: [panel, seg], b: [panel, seg], reverse, mode: 'merge'|'stitch' }],
 *   layers: [[panelA, panelB, gap]]          // panneaux superposés à tenir écartés
 *   material: { stretch, bend }            // souplesses XPBD
 * }
 */
export function buildGarment(def) {
  const cell = def.cell;
  // nombres d'intervalles imposés pour les coutures
  const counts = Object.fromEntries(def.panels.map((p) => [p.name, {}]));
  for (const s of def.seams) {
    const segA = def.panels.find((p) => p.name === s.a[0]).segments.find((x) => x.name === s.a[1]);
    const segB = def.panels.find((p) => p.name === s.b[0]).segments.find((x) => x.name === s.b[1]);
    if (!segA || !segB) throw new Error(`couture inconnue : ${s.a} / ${s.b}`);
    const n = s.n ?? Math.max(1, Math.round(Math.max(polylineLength(segA.pts), polylineLength(segB.pts)) / cell));
    counts[s.a[0]][s.a[1]] = n;
    counts[s.b[0]][s.b[1]] = n;
  }

  const panels = def.panels.map((p) => ({ ...p, ...meshPanel(p.segments, cell, counts[p.name]) }));

  // particules : une par sommet de panneau, puis fusion des coutures « merge »
  let n = 0;
  for (const p of panels) { p.base = n; n += p.pts.length; }
  const parent = new Int32Array(n).map((_, i) => i);
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const stitches = [];
  for (const s of def.seams) {
    const A = panels.find((p) => p.name === s.a[0]), B = panels.find((p) => p.name === s.b[0]);
    const ia = A.segIdx[s.a[1]], ib = B.segIdx[s.b[1]].slice();
    if (s.reverse) ib.reverse();
    for (let k = 0; k < ia.length; k++) {
      const u = A.base + ia[k], v = B.base + ib[k];
      if (s.mode === 'stitch') stitches.push([u, v]);
      else { const ru = find(u), rv = find(v); if (ru !== rv) parent[rv] = ru; }
    }
  }
  const roots = new Map();
  const vToP = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const r = find(i);
    if (!roots.has(r)) roots.set(r, roots.size);
    vToP[i] = roots.get(r);
  }
  const np = roots.size;

  // positions initiales (moyenne des sommets fusionnés)
  const pos = new Float64Array(np * 3), cnt = new Float64Array(np);
  for (const p of panels) {
    p.pts.forEach(([x, y], i) => {
      const P = p.place(x, y, i);
      const k = vToP[p.base + i];
      pos[3 * k] += P[0]; pos[3 * k + 1] += P[1]; pos[3 * k + 2] += P[2]; cnt[k]++;
    });
  }
  for (let k = 0; k < np; k++) { pos[3 * k] /= cnt[k]; pos[3 * k + 1] /= cnt[k]; pos[3 * k + 2] /= cnt[k]; }

  // contraintes
  const edgeSet = new Map();
  const dists = []; // [i, j, rest, compliance]
  const addDist = (i, j, rest, compliance) => {
    if (i === j) return;
    const key = i < j ? `${i}_${j}` : `${j}_${i}`;
    if (edgeSet.has(key)) return;
    edgeSet.set(key, true);
    dists.push([i, j, rest, compliance]);
  };
  const mat = def.material || {};
  const stretchC = mat.stretch ?? 1e-7, bendC = mat.bend ?? 2e-3;
  const bends = [];
  for (const p of panels) {
    const P = (i) => vToP[p.base + i];
    // zones (bord-côte, col, ceinture) : plus raides et éventuellement resserrées
    const zoneOf = new Array(p.pts.length).fill(null);
    for (const z of p.zones || []) {
      const line = z.segs.flatMap((sn) => p.segIdx[sn].map((i) => p.pts[i]));
      if (!z.dir) { const a = line[0], b = line[line.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; z.dir = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }
      p.pts.forEach((q, i) => {
        let d = Infinity;
        for (let k = 1; k < line.length; k++) {
          const a = line[k - 1], b = line[k];
          const abx = b[0] - a[0], aby = b[1] - a[1];
          const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * abx + (q[1] - a[1]) * aby) / (abx * abx + aby * aby || 1)));
          d = Math.min(d, Math.hypot(q[0] - a[0] - abx * t, q[1] - a[1] - aby * t));
        }
        if (d <= z.width) zoneOf[i] = z;
      });
    }
    const edgeTri = new Map();
    for (const [a, b, c] of p.tris) {
      for (const [u, v, w] of [[a, b, c], [b, c, a], [c, a, b]]) {
        const z = zoneOf[u] && zoneOf[u] === zoneOf[v] ? zoneOf[u] : null;
        let rest = dist2(p.pts[u], p.pts[v]);
        if (z && z.shrink) {
          // resserrement dans le sens du bord (côtes) : on raccourcit la composante parallèle
          const ex = p.pts[u][0] - p.pts[v][0], ey = p.pts[u][1] - p.pts[v][1];
          const along = Math.abs(ex * z.dir[0] + ey * z.dir[1]), across = Math.abs(-ex * z.dir[1] + ey * z.dir[0]);
          rest = Math.hypot(along * z.shrink, across);
        }
        addDist(P(u), P(v), rest, stretchC);
        const key = u < v ? `${u}_${v}` : `${v}_${u}`;
        if (edgeTri.has(key)) {
          const o = edgeTri.get(key);
          const zz = zoneOf[o] && zoneOf[o] === zoneOf[w] ? zoneOf[o] : null;
          bends.push([P(o), P(w), dist2(p.pts[o], p.pts[w]), zz?.bend]);
        } else edgeTri.set(key, w);
      }
    }
  }
  // flexion à travers les coutures fusionnées : les deux triangles de part et d'autre d'une arête de couture
  // gardent l'écart qu'ils ont dans la mise en place (tube arrondi plutôt que charnière libre)
  const third = (p) => {
    const m = new Map();
    for (const [a, b, c] of p.tris) for (const [u, v, w] of [[a, b, c], [b, c, a], [c, a, b]]) m.set(u < v ? `${u}_${v}` : `${v}_${u}`, w);
    return m;
  };
  const thirds = new Map(panels.map((p) => [p.name, third(p)]));
  for (const s of def.seams) {
    if (s.mode === 'stitch' || s.bend === false) continue;
    const A = panels.find((p) => p.name === s.a[0]), B = panels.find((p) => p.name === s.b[0]);
    const ia = A.segIdx[s.a[1]], ib = B.segIdx[s.b[1]].slice();
    if (s.reverse) ib.reverse();
    const tA = thirds.get(A.name), tB = thirds.get(B.name);
    for (let k = 1; k < ia.length; k++) {
      const ka = ia[k - 1] < ia[k] ? `${ia[k - 1]}_${ia[k]}` : `${ia[k]}_${ia[k - 1]}`;
      const kb = ib[k - 1] < ib[k] ? `${ib[k - 1]}_${ib[k]}` : `${ib[k]}_${ib[k - 1]}`;
      if (!tA.has(ka) || !tB.has(kb)) continue;
      const u = vToP[A.base + tA.get(ka)], v = vToP[B.base + tB.get(kb)];
      if (u === v) continue;
      const rest = Math.hypot(pos[3 * u] - pos[3 * v], pos[3 * u + 1] - pos[3 * v + 1], pos[3 * u + 2] - pos[3 * v + 2]);
      bends.push([u, v, rest, s.bendC]);
    }
  }
  for (const [i, j, rest, bc] of bends) dists.push([i, j, rest, bc ?? bendC]);
  const stitchIdx = [];
  for (const [u, v] of stitches) {
    const a = vToP[u], b = vToP[v];
    stitchIdx.push([dists.length, Math.hypot(pos[3 * a] - pos[3 * b], pos[3 * a + 1] - pos[3 * b + 1], pos[3 * a + 2] - pos[3 * b + 2])]);
    dists.push([a, b, 0, stretchC * 10]);
  }

  // couches à tenir écartées : appariement par position dans le patron
  const pairs = [];
  for (const [na, nb, gap, mode] of def.layers || []) {
    const A = panels.find((p) => p.name === na), B = panels.find((p) => p.name === nb);
    const grid = new Map(), g = cell * 0.5;
    B.pts.forEach(([x, y], i) => { const k = `${Math.round(x / g)}_${Math.round(y / g)}`; grid.set(k, i); });
    A.pts.forEach(([x, y], i) => {
      if (i < A.nBoundary) return; // les bords (souvent cousus) ne sont pas écartés
      let best = -1, bd = cell * 0.45;
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        const j = grid.get(`${Math.round(x / g) + dx}_${Math.round(y / g) + dy}`);
        if (j === undefined) continue;
        const d = dist2([x, y], B.pts[j]);
        if (d < bd) { bd = d; best = j; }
      }
      if (best >= 0) {
        const u = vToP[A.base + i], v = vToP[B.base + best];
        if (u !== v) pairs.push([u, v, gap, mode]);
      }
    });
  }

  return { def, panels, np, pos, vToP, dists, pairs, cell, stitchIdx };
}

/* ------------------------------------------------------------------ */
/* Simulation (XPBD, petits pas)                                       */
/* ------------------------------------------------------------------ */

/**
 * opts = {
 *   frames, substeps, gravity,
 *   capsules: [{ a:[x,y,z], b:[x,y,z], r }],   // cintre, pinces…
 *   pins: [particleIndex…] (fixes), pinTo: (i) → [x,y,z]
 *   behind: { particles: Set, ref: Set, gap }   // capuche derrière le dos
 *   support: { particles: [i…], top: (x) → y|null, grip }  // couture posée sur le cintre (ne roule pas)
 *   tethers: [[i, ancre, longueurMax]…]          // attaches longue portée : limite l'étirement
 *   faceOpen: { left: [i…], right: [i…], w: (y) → demi-largeur }  // ouverture de capuche
 *   wind: (t) → [x,y,z]
 *   capsulesAt: (frame) → capsules        // corps animé (remplace capsules pour la collision)
 *   compress: souplesse en compression    // le tissu flambe en plis au lieu de se comporter en ressort
 * }
 */
export function simulate(g, opts = {}) {
  const { np, pos } = g;
  const frames = opts.frames ?? 420, sub = opts.substeps ?? 16, dt = 1 / 60, h = dt / sub;
  const grav = opts.gravity ?? -981;
  const prev = new Float64Array(pos);
  const vel = new Float64Array(np * 3);
  const w = new Float64Array(np).fill(1);
  const pinned = new Set(opts.pins || []);
  for (const i of pinned) w[i] = 0;
  const D = g.dists;
  const nd = D.length;
  const di = new Int32Array(nd), dj = new Int32Array(nd), dr = new Float64Array(nd), dc = new Float64Array(nd);
  D.forEach(([i, j, r, c], k) => { di[k] = i; dj[k] = j; dr[k] = r; dc[k] = c; });
  const P = g.pairs;
  const caps = opts.capsules || [];
  const fric = opts.friction ?? 0.6;
  const damp = opts.damping ?? 0.9985;
  const relax = opts.relax ?? 45, vmax = opts.vmax ?? 250;
  const compress = opts.compress ?? 0; // souplesse XPBD des fils comprimés (0 = comme en traction)

  let curCaps = caps;
  const collide = () => {
    for (const cp of curCaps) {
      const [ax, ay, az] = cp.a, [bx, by, bz] = cp.b;
      const abx = bx - ax, aby = by - ay, abz = bz - az;
      const ll = abx * abx + aby * aby + abz * abz || 1;
      const R = cp.r + (opts.thickness ?? 0.25);
      for (let i = 0; i < np; i++) {
        if (!w[i]) continue;
        const px = pos[3 * i], py = pos[3 * i + 1], pz = pos[3 * i + 2];
        let t = ((px - ax) * abx + (py - ay) * aby + (pz - az) * abz) / ll;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const cx = ax + abx * t, cy = ay + aby * t, cz = az + abz * t;
        let dx = px - cx, dy = py - cy, dz = pz - cz;
        const d = Math.hypot(dx, dy, dz);
        // côté d'où vient la particule (au début du sous-pas) : empêche de traverser la tige
        const qx = prev[3 * i], qy = prev[3 * i + 1], qz = prev[3 * i + 2];
        let tq = ((qx - ax) * abx + (qy - ay) * aby + (qz - az) * abz) / ll;
        tq = tq < 0 ? 0 : tq > 1 ? 1 : tq;
        let ex = qx - (ax + abx * tq), ey = qy - (ay + aby * tq), ez = qz - (az + abz * tq);
        const el = Math.hypot(ex, ey, ez);
        const crossed = el > 1e-6 && d < R * 3 && (dx * ex + dy * ey + dz * ez) < 0;
        if (!crossed && (d >= R || d === 0)) continue;
        if (crossed || d === 0) { dx = ex / el; dy = ey / el; dz = ez / el; }
        else { dx /= d; dy /= d; dz /= d; }
        pos[3 * i] = cx + dx * R; pos[3 * i + 1] = cy + dy * R; pos[3 * i + 2] = cz + dz * R;
        // frottement : on freine le glissement tangentiel
        const mx = pos[3 * i] - prev[3 * i], my = pos[3 * i + 1] - prev[3 * i + 1], mz = pos[3 * i + 2] - prev[3 * i + 2];
        const mn = mx * dx + my * dy + mz * dz;
        pos[3 * i] -= (mx - mn * dx) * fric; pos[3 * i + 1] -= (my - mn * dy) * fric; pos[3 * i + 2] -= (mz - mn * dz) * fric;
      }
    }
    if (opts.floor !== undefined) {
      for (let i = 0; i < np; i++) if (pos[3 * i + 1] < opts.floor) pos[3 * i + 1] = opts.floor;
    }
  };

  const behind = opts.behind;
  let behindRef = null;
  const updateBehind = () => {
    // pour chaque particule de la capuche : z de la particule du dos la plus proche en (x, y)
    const cellB = 3, grid = new Map();
    for (const j of behind.ref) {
      const k = `${Math.floor(pos[3 * j] / cellB)}_${Math.floor(pos[3 * j + 1] / cellB)}`;
      const z = pos[3 * j + 2];
      if (!grid.has(k) || grid.get(k) > z) grid.set(k, z);
    }
    behindRef = new Map();
    for (const i of behind.particles) {
      const gx = Math.floor(pos[3 * i] / cellB), gy = Math.floor(pos[3 * i + 1] / cellB);
      let z = Infinity;
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        const v = grid.get(`${gx + dx}_${gy + dy}`);
        if (v !== undefined && v < z) z = v;
      }
      if (z < Infinity) behindRef.set(i, z);
    }
  };

  // répulsion entre deux groupes de particules (manches contre corps) : grille de hachage
  let repel = null;
  if (opts.repel) {
    const { a: RA, b: RB, dist: rd } = opts.repel;
    const A = Int32Array.from(RA), B = Int32Array.from(RB);
    const HS = 1 << 16, head = new Int32Array(HS), next = new Int32Array(B.length);
    const hash = (x, y, z) => (((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) >>> 0) & (HS - 1);
    repel = () => {
      head.fill(-1);
      for (let k = 0; k < B.length; k++) {
        const j = B[k];
        const hh = hash(Math.floor(pos[3 * j] / rd), Math.floor(pos[3 * j + 1] / rd), Math.floor(pos[3 * j + 2] / rd));
        next[k] = head[hh]; head[hh] = k;
      }
      const r2 = rd * rd;
      for (const i of A) {
        const cx = Math.floor(pos[3 * i] / rd), cy = Math.floor(pos[3 * i + 1] / rd), cz = Math.floor(pos[3 * i + 2] / rd);
        for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) for (let oz = -1; oz <= 1; oz++) {
          for (let k = head[hash(cx + ox, cy + oy, cz + oz)]; k !== -1; k = next[k]) {
            const j = B[k];
            const dx = pos[3 * i] - pos[3 * j], dy = pos[3 * i + 1] - pos[3 * j + 1], dz = pos[3 * i + 2] - pos[3 * j + 2];
            const d2 = dx * dx + dy * dy + dz * dz;
            if (d2 >= r2 || d2 < 1e-12) continue;
            const d = Math.sqrt(d2), c = (rd - d) / d * 0.5;
            const wi = w[i] ? 1 : 0, wj = w[j] ? 1 : 0;
            pos[3 * i] += dx * c * wi; pos[3 * i + 1] += dy * c * wi; pos[3 * i + 2] += dz * c * wi;
            pos[3 * j] -= dx * c * wj; pos[3 * j + 1] -= dy * c * wj; pos[3 * j + 2] -= dz * c * wj;
          }
        }
      }
    };
  }

  for (let f = 0; f < frames; f++) {
    const t = f * dt;
    const wind = opts.wind ? opts.wind(t) : [0, 0, 0];
    if (behind && f >= (behind.from ?? 0) && f % 2 === 0) updateBehind();
    if (opts.sew && g.stitchIdx) {
      // couture progressive : les points cousus se rapprochent sur « sew » images
      const k = Math.max(0, 1 - f / opts.sew);
      for (const [c, d0] of g.stitchIdx) dr[c] = d0 * k;
    }
    curCaps = opts.capsulesAt ? opts.capsulesAt(f) : caps.filter((c) => (c.from ?? 0) <= f && f < (c.until ?? Infinity));
    for (let s = 0; s < sub; s++) {
      // intégration
      for (let i = 0; i < np; i++) {
        if (!w[i]) continue;
        vel[3 * i] = vel[3 * i] * damp + wind[0] * h;
        vel[3 * i + 1] = vel[3 * i + 1] * damp + (grav + wind[1]) * h;
        vel[3 * i + 2] = vel[3 * i + 2] * damp + wind[2] * h;
        prev[3 * i] = pos[3 * i]; prev[3 * i + 1] = pos[3 * i + 1]; prev[3 * i + 2] = pos[3 * i + 2];
        pos[3 * i] += vel[3 * i] * h; pos[3 * i + 1] += vel[3 * i + 1] * h; pos[3 * i + 2] += vel[3 * i + 2] * h;
      }
      if (opts.pinTo) for (const i of pinned) { const q = opts.pinTo(i, t); pos[3 * i] = q[0]; pos[3 * i + 1] = q[1]; pos[3 * i + 2] = q[2]; }
      // distances (Gauss-Seidel, une itération par sous-pas)
      const h2 = h * h;
      for (let k = 0; k < nd; k++) {
        const i = di[k], j = dj[k];
        const wi = w[i], wj = w[j], ws = wi + wj;
        if (!ws) continue;
        const dx = pos[3 * i] - pos[3 * j], dy = pos[3 * i + 1] - pos[3 * j + 1], dz = pos[3 * i + 2] - pos[3 * j + 2];
        const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (len < 1e-9) continue;
        const C = len - dr[k];
        // tissu comprimé : il flambe (plis) au lieu de repousser — souplesse de compression à part
        const alpha = (C < 0 && compress && dc[k] < 1e-6 && dr[k] > 0 ? compress : dc[k]) / h2;
        const dl = -C / (ws + alpha);
        const sx = (dx / len) * dl, sy = (dy / len) * dl, sz = (dz / len) * dl;
        pos[3 * i] += sx * wi; pos[3 * i + 1] += sy * wi; pos[3 * i + 2] += sz * wi;
        pos[3 * j] -= sx * wj; pos[3 * j + 1] -= sy * wj; pos[3 * j + 2] -= sz * wj;
      }
      // couches superposées : distance minimale
      for (let k = 0; k < P.length; k++) {
        const [i, j, gap, mode] = P[k];
        const dx = pos[3 * i] - pos[3 * j], dy = pos[3 * i + 1] - pos[3 * j + 1], dz = pos[3 * i + 2] - pos[3 * j + 2];
        if (opts.frontIsZ && mode !== 'free') {
          // vêtement suspendu face à nous : le devant reste devant, d'au moins « gap » en z
          if (dz >= gap) continue;
          const ws = w[i] + w[j];
          if (!ws) continue;
          const c = (gap - dz) / ws;
          pos[3 * i + 2] += c * w[i]; pos[3 * j + 2] -= c * w[j];
          continue;
        }
        const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (len >= gap) continue;
        const ws = w[i] + w[j];
        if (!ws) continue;
        // direction : la séparation actuelle, ou +z (avant) si les couches se touchent
        let nx = 0, ny = 0, nz = 1;
        if (len > 1e-6) { nx = dx / len; ny = dy / len; nz = dz / len; }
        const c = (gap - len) / ws;
        pos[3 * i] += nx * c * w[i]; pos[3 * i + 1] += ny * c * w[i]; pos[3 * i + 2] += nz * c * w[i];
        pos[3 * j] -= nx * c * w[j]; pos[3 * j + 1] -= ny * c * w[j]; pos[3 * j + 2] -= nz * c * w[j];
      }
      if (behindRef) {
        for (const [i, z] of behindRef) {
          const lim = z - behind.gap;
          if (pos[3 * i + 2] > lim) pos[3 * i + 2] = lim;
        }
      }
      if (opts.repel && s % (opts.repel.every ?? 2) === 0) repel();
      collide();
      // attaches longue portée : aucun point ne s'éloigne de son appui plus que sa longueur de tissu
      if (opts.tethers) {
        for (const [i, a, L] of opts.tethers) {
          const dx = pos[3 * i] - pos[3 * a], dy = pos[3 * i + 1] - pos[3 * a + 1], dz = pos[3 * i + 2] - pos[3 * a + 2];
          const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (d <= L) continue;
          const c = (d - L) / d;
          pos[3 * i] -= dx * c; pos[3 * i + 1] -= dy * c; pos[3 * i + 2] -= dz * c;
        }
      }
      // ouverture de capuche tenue par un visage invisible : les bords restent écartés
      if (opts.faceOpen) {
        const F = opts.faceOpen;
        for (const i of F.left) { const wv = F.w(pos[3 * i + 1]); if (pos[3 * i] > -wv) pos[3 * i] = -wv; }
        for (const i of F.right) { const wv = F.w(pos[3 * i + 1]); if (pos[3 * i] < wv) pos[3 * i] = wv; }
      }
      // couture d'épaule posée sur l'arc du cintre : au-dessus, centrée, freinée
      if (opts.support) {
        const S = opts.support, grip = S.grip ?? 0.85;
        for (const i of S.particles) {
          const top = S.top(pos[3 * i]);
          if (top === null || pos[3 * i + 1] > top) continue;
          pos[3 * i + 1] = top;
          pos[3 * i + 2] += (0 - pos[3 * i + 2]) * 0.5;
          pos[3 * i] -= (pos[3 * i] - prev[3 * i]) * grip;
        }
      }
      // vitesses (amorties pendant la mise en place, bornées ensuite : pas d'explosion)
      const inv = 1 / h;
      const k = f < relax ? 0.82 : 1;
      for (let i = 0; i < np; i++) {
        let vx = (pos[3 * i] - prev[3 * i]) * inv * k, vy = (pos[3 * i + 1] - prev[3 * i + 1]) * inv * k, vz = (pos[3 * i + 2] - prev[3 * i + 2]) * inv * k;
        const sp = Math.sqrt(vx * vx + vy * vy + vz * vz);
        if (sp > vmax) { vx *= vmax / sp; vy *= vmax / sp; vz *= vmax / sp; }
        vel[3 * i] = vx; vel[3 * i + 1] = vy; vel[3 * i + 2] = vz;
      }
    }
    if (opts.onFrame) opts.onFrame(f, pos);
  }
  return g;
}

/* ------------------------------------------------------------------ */
/* Export                                                              */
/* ------------------------------------------------------------------ */

/**
 * Un sommet de rendu par sommet de panneau (les UV restent propres à chaque panneau),
 * position = particule simulée. Positions en mètres, UV en centimètres de patron.
 */
/** Lissage de Taubin (sans rétrécissement) : enlève le bruit fin, garde les plis. */
export function smoothGarment(g, iterations = 4, lambda = 0.5, mu = -0.53) {
  // points cousus (« stitch ») : traités comme un seul point, sinon le lissage rouvre la couture
  const parent = Int32Array.from({ length: g.np }, (_, i) => i);
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const stitched = new Set((g.stitchIdx || []).map(([c]) => c));
  for (const c of stitched) { const [i, j] = g.dists[c]; const a = find(i), b = find(j); if (a !== b) parent[b] = a; }
  const groups = new Map();
  for (let i = 0; i < g.np; i++) { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(i); }
  const multi = [...groups.values()].filter((m) => m.length > 1);
  const nbr = Array.from({ length: g.np }, () => new Set());
  g.dists.forEach(([i, j, , c], k) => {
    if (c > 1e-5 || i === j || stitched.has(k)) return;
    nbr[find(i)].add(j); nbr[find(j)].add(i);
  });
  const nb = Array.from({ length: g.np }, (_, i) => [...nbr[find(i)]].filter((j) => find(j) !== find(i)));
  const snap = () => {
    for (const m of multi) {
      let x = 0, y = 0, z = 0;
      for (const i of m) { x += g.pos[3 * i]; y += g.pos[3 * i + 1]; z += g.pos[3 * i + 2]; }
      x /= m.length; y /= m.length; z /= m.length;
      for (const i of m) { g.pos[3 * i] = x; g.pos[3 * i + 1] = y; g.pos[3 * i + 2] = z; }
    }
  };
  snap();
  const tmp = new Float64Array(g.pos.length);
  const pass = (f) => {
    for (let i = 0; i < g.np; i++) {
      const n = nb[i];
      if (!n.length) { tmp[3 * i] = g.pos[3 * i]; tmp[3 * i + 1] = g.pos[3 * i + 1]; tmp[3 * i + 2] = g.pos[3 * i + 2]; continue; }
      let x = 0, y = 0, z = 0;
      for (const j of n) { x += g.pos[3 * j]; y += g.pos[3 * j + 1]; z += g.pos[3 * j + 2]; }
      x /= n.length; y /= n.length; z /= n.length;
      tmp[3 * i] = g.pos[3 * i] + f * (x - g.pos[3 * i]);
      tmp[3 * i + 1] = g.pos[3 * i + 1] + f * (y - g.pos[3 * i + 1]);
      tmp[3 * i + 2] = g.pos[3 * i + 2] + f * (z - g.pos[3 * i + 2]);
    }
    g.pos.set(tmp);
    snap();
  };
  for (let k = 0; k < iterations; k++) { pass(lambda); pass(mu); }
  return g;
}

export function exportGarment(g, { name, offset = [0, 0, 0], extra = {}, attrs = {} } = {}) {
  // format compact pour le web : positions Int16 normalisées (boîte englobante), UV en mm (Int16),
  // n° de panneau Uint8, triangles Uint16. Les contours de patron nommés accompagnent les métadonnées.
  let nv = 0, nt = 0;
  for (const p of g.panels) { nv += p.pts.length; nt += p.tris.length; }
  if (nv > 65535) throw new Error(`${name} : trop de sommets pour un index 16 bits (${nv})`);
  const P = new Float64Array(nv * 3);
  const uv = new Int16Array(nv * 2), panel = new Uint8Array(nv), index = new Uint16Array(nt * 3);
  let v = 0, t = 0;
  const panelsMeta = [];
  g.panels.forEach((p, pi) => {
    const base = v;
    p.pts.forEach(([x, y], i) => {
      const k = g.vToP[p.base + i];
      P[3 * v] = (g.pos[3 * k] + offset[0]) / 100;
      P[3 * v + 1] = (g.pos[3 * k + 1] + offset[1]) / 100;
      P[3 * v + 2] = (g.pos[3 * k + 2] + offset[2]) / 100;
      uv[2 * v] = Math.round(x * 10); uv[2 * v + 1] = Math.round(y * 10); panel[v] = pi;
      v++;
    });
    for (const [a, b, c] of p.tris) {
      if (p.flip) { index[t++] = base + a; index[t++] = base + c; index[t++] = base + b; }
      else { index[t++] = base + a; index[t++] = base + b; index[t++] = base + c; }
    }
    const segs = {};
    for (const sg of p.segments) segs[sg.name] = sg.pts.map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
    panelsMeta.push({ name: p.name, zone: p.zone || p.name, flip: !!p.flip, segs });
  });
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < nv; i++) for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a], P[3 * i + a]); max[a] = Math.max(max[a], P[3 * i + a]); }
  const position = new Int16Array(nv * 3);
  for (let i = 0; i < nv; i++) for (let a = 0; a < 3; a++) {
    const span = max[a] - min[a] || 1;
    position[3 * i + a] = Math.round(((P[3 * i + a] - min[a]) / span) * 65534 - 32767);
  }
  const parts = [['position', position, 'i16'], ['uv', uv, 'i16'], ['index', index, 'u16'], ['panel', panel, 'u8']];
  for (const [key, arr] of Object.entries(attrs)) parts.push([key, arr, 'u8']); // ex. occlusion ambiante (0-255)
  const byteLength = parts.reduce((s, [, b]) => s + Math.ceil(b.byteLength / 4) * 4, 0);
  const bin = Buffer.alloc(byteLength);
  let off = 0;
  const layout = {};
  for (const [key, b, type] of parts) {
    Buffer.from(b.buffer, b.byteOffset, b.byteLength).copy(bin, off);
    layout[key] = { offset: off, length: b.length, type };
    off += Math.ceil(b.byteLength / 4) * 4;
  }
  const r6 = (x) => Math.round(x * 1e6) / 1e6;
  return {
    meta: { name, format: 2, vertices: nv, triangles: nt, bounds: { min: min.map(r6), max: max.map(r6) }, panels: panelsMeta, layout, ...extra },
    bin,
  };
}

/** Particules d'un panneau situées sur un segment (pour accrocher cordons, pinces…). */
export function segmentParticles(g, panelName, segName) {
  const p = g.panels.find((x) => x.name === panelName);
  return p.segIdx[segName].map((i) => g.vToP[p.base + i]);
}

export function panelParticles(g, panelName) {
  const p = g.panels.find((x) => x.name === panelName);
  return new Set(p.pts.map((_, i) => g.vToP[p.base + i]));
}

/**
 * Attaches longue portée : chaque particule est reliée à l'appui le plus proche (positions actuelles,
 * vêtement encore à plat : la distance droite ne dépasse jamais la longueur de tissu).
 */
export function buildTethers(g, anchors, slack = 1.02) {
  const A = [...anchors];
  const set = new Set(A);
  const out = [];
  for (let i = 0; i < g.np; i++) {
    if (set.has(i)) continue;
    let best = -1, bd = Infinity;
    for (const a of A) {
      const d = Math.hypot(g.pos[3 * i] - g.pos[3 * a], g.pos[3 * i + 1] - g.pos[3 * a + 1], g.pos[3 * i + 2] - g.pos[3 * a + 2]);
      if (d < bd) { bd = d; best = a; }
    }
    if (best >= 0) out.push([i, best, bd * slack]);
  }
  return out;
}
