/**
 * Logo NM Agency en volume « gonflé » : calcul pur, sans three.js, exécuté dans un Worker
 * (logo.worker.js) pour ne pas bloquer la page pendant le chargement ; logoMesh.js s'en sert
 * aussi directement si le Worker n'est pas disponible.
 *
 * L'image brand/nm-agency-logo-layers.png contient le dessin du logo relevé sur la photo :
 *   canal rouge = le NM, canal vert = le script « Agency ».
 * Pour chaque couche : distance signée au contour → épaisseur locale du trait → profil arrondi.
 * Le résultat est une surface bombée comme le chrome de la photo (et non une extrusion plate à biseau).
 */
const INF = 1e20;

/* Distance euclidienne exacte (Felzenszwalb & Huttenlocher), au carré. */
function edt1d(f, n, d, v, z) {
  let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
    k++; v[k] = q; z[k] = s; z[k + 1] = INF;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const dq = q - v[k]; d[q] = dq * dq + f[v[k]]; }
}
function edt(grid, w, h) {
  const n = Math.max(w, h);
  const f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = grid[y * w + x];
    edt1d(f, h, d, v, z);
    for (let y = 0; y < h; y++) grid[y * w + x] = d[y];
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = grid[y * w + x];
    edt1d(f, w, d, v, z);
    for (let x = 0; x < w; x++) grid[y * w + x] = Math.sqrt(d[x]);
  }
}

/* Filtre max (van Herk / Gil-Werman) et flou boîte, séparables, en O(n). */
function maxFilter1d(src, dst, n, stride, off, r, g, hh) {
  const k = 2 * r + 1;
  for (let i = 0; i < n; i++) g[i] = (i % k === 0) ? src[off + i * stride] : Math.max(g[i - 1], src[off + i * stride]);
  for (let i = n - 1; i >= 0; i--) hh[i] = (i === n - 1 || (i + 1) % k === 0) ? src[off + i * stride] : Math.max(hh[i + 1], src[off + i * stride]);
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - r), b = Math.min(n - 1, i + r);
    dst[off + i * stride] = Math.max(hh[a], g[b]);
  }
}
function maxFilter(a, w, h, r) {
  const tmp = new Float32Array(a.length), n = Math.max(w, h), g = new Float32Array(n), hh = new Float32Array(n);
  for (let y = 0; y < h; y++) maxFilter1d(a, tmp, w, 1, y * w, r, g, hh);
  for (let x = 0; x < w; x++) maxFilter1d(tmp, a, h, w, x, r, g, hh);
}
function boxBlur(a, w, h, r) {
  const tmp = new Float32Array(a.length);
  const pass = (src, dst, n, stride, lines, lstride) => {
    for (let l = 0; l < lines; l++) {
      const o = l * lstride; let acc = 0;
      for (let i = -r; i <= r; i++) acc += src[o + Math.min(n - 1, Math.max(0, i)) * stride];
      for (let i = 0; i < n; i++) {
        dst[o + i * stride] = acc / (2 * r + 1);
        acc += src[o + Math.min(n - 1, i + r + 1) * stride] - src[o + Math.max(0, i - r) * stride];
      }
    }
  };
  pass(a, tmp, w, 1, h, w); pass(tmp, a, h, w, w, 1);
}

/* Champs d'une couche : distance signée (px) et hauteur (px). */
export function fields(alpha, w, h, { widthRadius = 40, profile = 0.9 } = {}) {
  const N = w * h;
  const toOut = new Float64Array(N), toIn = new Float64Array(N);
  for (let i = 0; i < N; i++) { const inside = alpha[i] >= 0.5; toOut[i] = inside ? INF : 0; toIn[i] = inside ? 0 : INF; }
  edt(toOut, w, h); edt(toIn, w, h);
  const sd = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    // distance signée, affinée au demi-pixel par l'anticrénelage du masque
    const a = alpha[i];
    let d = alpha[i] >= 0.5 ? toOut[i] - 0.5 : -(toIn[i] - 0.5);
    if (Math.abs(d) < 1.5) d = (a - 0.5) * 1.6 + d * 0.2;
    sd[i] = d;
  }
  boxBlur(sd, w, h, 1);
  // demi-largeur locale du trait
  const W = new Float32Array(N);
  for (let i = 0; i < N; i++) W[i] = Math.max(0, sd[i]);
  maxFilter(W, w, h, widthRadius);
  boxBlur(W, w, h, Math.round(widthRadius * 0.5)); boxBlur(W, w, h, Math.round(widthRadius * 0.35));
  const H = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const d = sd[i]; if (d <= 0) continue;
    const ww = Math.max(W[i], d * 1.04, 1.5);
    const t = Math.min(1, d / ww);
    H[i] = ww * profile * Math.sqrt(1 - (1 - t) * (1 - t));
  }
  boxBlur(H, w, h, 2); boxBlur(H, w, h, 1);
  return { sd, H };
}

/* Normales lissées : même calcul, dans le même ordre, que BufferGeometry.computeVertexNormals() de three.js. */
export function vertexNormals(P, I) {
  const N = new Float32Array(P.length);
  for (let i = 0; i < I.length; i += 3) {
    const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3;
    const cbx = P[c] - P[b], cby = P[c + 1] - P[b + 1], cbz = P[c + 2] - P[b + 2];
    const abx = P[a] - P[b], aby = P[a + 1] - P[b + 1], abz = P[a + 2] - P[b + 2];
    const x = cby * abz - cbz * aby, y = cbz * abx - cbx * abz, z = cbx * aby - cby * abx;
    N[a] += x; N[a + 1] += y; N[a + 2] += z;
    N[b] += x; N[b + 1] += y; N[b + 2] += z;
    N[c] += x; N[c + 1] += y; N[c + 2] += z;
  }
  for (let i = 0; i < N.length; i += 3) {
    const x = N[i], y = N[i + 1], z = N[i + 2];
    const s = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    N[i] = x * s; N[i + 1] = y * s; N[i + 2] = z * s;
  }
  return N;
}

/* Surface avant + dos, sur une grille de pas `step`, contour recalé sur la distance nulle. */
export function inflate(sd, H, w, h, { step = 2, scale = 0.01, cx = 0, cy = 0, back = 0.55, z = 0 } = {}) {
  const gw = Math.floor((w - 1) / step) + 1, gh = Math.floor((h - 1) / step) + 1;
  const idx = new Int32Array(gw * gh).fill(-1);
  const pos = [];
  const lim = -step * 1.6;
  const at = (x, y) => sd[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
  let count = 0;
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const x = i * step, y = j * step, d = sd[y * w + x];
    if (d < lim) continue;
    let px = x, py = y, hz = 0;
    if (d < 0) {
      const gx = (at(x + 1, y) - at(x - 1, y)) * 0.5, gy = (at(x, y + 1) - at(x, y - 1)) * 0.5;
      const gl = Math.hypot(gx, gy) || 1;
      px = x - (d * gx) / gl / gl * Math.min(gl, 1); py = y - (d * gy) / gl / gl * Math.min(gl, 1);
    } else hz = H[y * w + x];
    idx[j * gw + i] = count++;
    pos.push((px - cx) * scale, -(py - cy) * scale, hz * scale);
  }
  const front = [];
  for (let j = 0; j < gh - 1; j++) for (let i = 0; i < gw - 1; i++) {
    const a = idx[j * gw + i], b = idx[j * gw + i + 1], c = idx[(j + 1) * gw + i], d = idx[(j + 1) * gw + i + 1];
    if (a < 0 || b < 0 || c < 0 || d < 0) continue;
    const s0 = sd[j * step * w + i * step], s1 = sd[j * step * w + (i + 1) * step], s2 = sd[(j + 1) * step * w + i * step], s3 = sd[(j + 1) * step * w + (i + 1) * step];
    if (s0 <= 0 && s1 <= 0 && s2 <= 0 && s3 <= 0) continue;
    // diagonale choisie pour suivre la courbure
    if (Math.abs(pos[a * 3 + 2] - pos[d * 3 + 2]) < Math.abs(pos[b * 3 + 2] - pos[c * 3 + 2])) front.push(a, c, d, a, d, b);
    else front.push(a, c, b, b, c, d);
  }
  const n = count;
  const P = new Float32Array(n * 6);
  for (let k = 0; k < n; k++) {
    P[k * 3] = pos[k * 3]; P[k * 3 + 1] = pos[k * 3 + 1]; P[k * 3 + 2] = pos[k * 3 + 2] + z;
    P[(n + k) * 3] = pos[k * 3]; P[(n + k) * 3 + 1] = pos[k * 3 + 1]; P[(n + k) * 3 + 2] = -pos[k * 3 + 2] * back + z;
  }
  const I = new Uint32Array(front.length * 2);
  for (let k = 0; k < front.length; k += 3) {
    I[k] = front[k]; I[k + 1] = front[k + 1]; I[k + 2] = front[k + 2];
    const o = front.length + k; I[o] = front[k] + n; I[o + 1] = front[k + 2] + n; I[o + 2] = front[k + 1] + n;
  }
  return { position: P, index: I, normal: vertexNormals(P, I) };
}

/**
 * pixels : RGB(A) du fichier de couches, w×h. width : largeur du logo dans la scène (m).
 * Retourne le NM et le script Agency réunis en un seul maillage (un seul appel de dessin, même matériau chrome),
 * sous forme de tableaux transférables : { position, normal, index, size }.
 */
export function buildLogoArrays(pixels, w, h, channels, { width = 6.4, step = 2 } = {}) {
  const N = w * h, a0 = new Float32Array(N), a1 = new Float32Array(N);
  for (let i = 0; i < N; i++) { a0[i] = pixels[i * channels] / 255; a1[i] = pixels[i * channels + 1] / 255; }
  const scale = width / w, cx = w / 2, cy = h / 2;
  const L0 = fields(a0, w, h, { widthRadius: 44, profile: 0.95 });
  const L1 = fields(a1, w, h, { widthRadius: 18, profile: 1.05 });
  const nm = inflate(L0.sd, L0.H, w, h, { step, scale, cx, cy, back: 0.5, z: 0 });
  const ag = inflate(L1.sd, L1.H, w, h, { step: Math.max(1, step - (step > 2 ? 1 : 0)), scale, cx, cy, back: 0.6, z: 0.07 });
  const nv = nm.position.length / 3;
  const position = new Float32Array(nm.position.length + ag.position.length); position.set(nm.position); position.set(ag.position, nm.position.length);
  const normal = new Float32Array(position.length); normal.set(nm.normal); normal.set(ag.normal, nm.normal.length);
  const index = new Uint32Array(nm.index.length + ag.index.length); index.set(nm.index);
  for (let k = 0; k < ag.index.length; k++) index[nm.index.length + k] = ag.index[k] + nv;
  return { position, normal, index, size: { x: width, y: h * scale } };
}
