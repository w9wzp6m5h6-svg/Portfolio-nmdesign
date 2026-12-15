/**
 * PETIT PRINCE — vêtements 3D : chargement des drapés cuits (tools/petit-prince/bake.mjs), atlas de patrons,
 * matières peintes en canvas (couleur, relief → normales, rugosité/métal) et matériau physique.
 *
 * Les UV d'origine sont les coordonnées du patron en millimètres : chaque panneau est rangé dans
 * un atlas, puis « peint » avec ses vrais détails de confection (bords-côtes, surpiqûres, poches,
 * matelassage, impression chromée). Aucune image n'est téléchargée pour les matières.
 */
import * as THREE from 'three';

const TYPES = { i16: Int16Array, u16: Uint16Array, u8: Uint8Array, f32: Float32Array, u32: Uint32Array };

/** Charge la géométrie cuite d'un vêtement. */
export async function loadGarment(name, base) {
  const [meta, buf] = await Promise.all([
    fetch(`${base}${name}.json`).then((r) => { if (!r.ok) throw new Error(`${name}.json : ${r.status}`); return r.json(); }),
    fetch(`${base}${name}.bin`).then((r) => { if (!r.ok) throw new Error(`${name}.bin : ${r.status}`); return r.arrayBuffer(); }),
  ]);
  const arr = (k) => { const L = meta.layout[k]; return new TYPES[L.type](buf, L.offset, L.length); };
  const n = meta.vertices;
  const q = arr('position');
  const { min, max } = meta.bounds;
  const position = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) position[3 * i + a] = min[a] + ((q[3 * i + a] + 32767) / 65534) * (max[a] - min[a]);
  const uvmm = arr('uv'), panel = arr('panel'), index = arr('index');
  const pattern = new Float32Array(n * 2);
  for (let i = 0; i < n * 2; i++) pattern[i] = uvmm[i] / 10;
  // occlusion ambiante cuite par sommet (format 2 + attribut « ao ») : 255 = aucune occlusion
  const ao = meta.layout.ao ? Uint8Array.from(arr('ao')) : null;
  return { meta, position, pattern, panel: Uint8Array.from(panel), index: Uint16Array.from(index), ao };
}

/** Range les panneaux dans un atlas (étagères), en centimètres. */
export function packAtlas(meta, margin = 2.5) {
  const rects = meta.panels.map((p, i) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const pts of Object.values(p.segs)) for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    return { i, minX: x0, maxX: x1, minY: y0, maxY: y1, w: x1 - x0 + margin * 2, h: y1 - y0 + margin * 2 };
  });
  const area = rects.reduce((s, r) => s + r.w * r.h, 0);
  const W = Math.max(Math.sqrt(area) * 1.12, ...rects.map((r) => r.w));
  const sorted = [...rects].sort((a, b) => b.h - a.h);
  let x = 0, y = 0, rowH = 0;
  for (const r of sorted) {
    if (x + r.w > W) { x = 0; y += rowH; rowH = 0; }
    r.x = x; r.y = y; x += r.w; rowH = Math.max(rowH, r.h);
  }
  const H = y + rowH;
  const S = Math.max(W, H);
  for (const r of rects) { r.ox = r.x + margin - r.minX; r.oy = r.y + margin + r.maxY; } // atlas = (ox + px, oy - py)
  return { rects, size: S };
}

/* ------------------------------------------------------------------ */
/* Outils de dessin en coordonnées de patron (cm, y vers le haut)      */
/* ------------------------------------------------------------------ */

export const polyPath = (ctx, pts, close = false) => {
  ctx.beginPath();
  pts.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  if (close) ctx.closePath();
};

export function outline(p) {
  const out = [];
  for (const pts of Object.values(p.segs)) for (let k = out.length ? 1 : 0; k < pts.length; k++) out.push(pts[k]);
  return out;
}

export function inside(pt, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** Décale une polyligne vers l'intérieur du panneau (surpiqûre à d cm du bord). */
export function inset(pts, d, poly) {
  return pts.map((p, k) => {
    const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)];
    let nx = -(b[1] - a[1]), ny = b[0] - a[0];
    const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    if (!inside([p[0] + nx * 0.3, p[1] + ny * 0.3], poly)) { nx = -nx; ny = -ny; }
    return [p[0] + nx * d, p[1] + ny * d];
  });
}

/* ------------------------------------------------------------------ */
/* Peinture des panneaux                                               */
/* ------------------------------------------------------------------ */

/**
 * spec = {
 *   color, shade (teinte des ombres de couture), fabric: 'fleece'|'jersey'|'nylon'|'canvas'|'quilt',
 *   rib: [{ panels: [zone|name…], seg, width }], topstitch: [{ panels, segs, inset, double }],
 *   shapes: [{ panel, kind: 'pocket'|'stripe'|'zip'|'print'|'quilt', … }]
 * }
 */
function paint(meta, atlas, spec, px) {
  const S = atlas.size;
  const k = px / S; // pixels par cm
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = px; return c; };
  const color = mk(), height = mk(), orm = mk();
  const C = color.getContext('2d'), Hh = height.getContext('2d'), O = orm.getContext('2d');
  C.fillStyle = spec.color; C.fillRect(0, 0, px, px);
  Hh.fillStyle = '#808080'; Hh.fillRect(0, 0, px, px);
  // R = occlusion (blanc = aucune), G = rugosité, B = métal
  const rough = Math.round((spec.roughness ?? 0.85) * 255);
  O.fillStyle = `rgb(255,${rough},0)`; O.fillRect(0, 0, px, px);

  const sel = (list, p) => !list || list.includes(p.zone) || list.includes(p.name);
  for (const r of atlas.rects) {
    const p = meta.panels[r.i];
    const poly = outline(p);
    for (const ctx of [C, Hh, O]) {
      ctx.save();
      ctx.setTransform(k, 0, 0, -k, r.ox * k, r.oy * k);
      polyPath(ctx, poly, true);
      ctx.clip();
    }
    const W = (r.maxX - r.minX), Hc = (r.maxY - r.minY);

    // matelassage : canaux horizontaux gonflés
    if (spec.fabric === 'quilt') {
      const step = spec.quiltStep ?? 6.5;
      for (let y = r.minY - step; y < r.maxY + step; y += step) {
        // profil bombé (rembourrage) : hauteur = sin(πt)^0.45, pente continue → reflets arrondis
        const g = Hh.createLinearGradient(0, y, 0, y + step);
        const gA = O.createLinearGradient(0, y, 0, y + step);
        const gC = C.createLinearGradient(0, y, 0, y + step);
        for (let j = 0; j <= 16; j++) {
          const t = j / 16, h = Math.pow(Math.sin(Math.PI * t), 0.45);
          const v = Math.round(40 + h * 175);
          g.addColorStop(t, `rgb(${v},${v},${v})`);
          const ao = Math.round(150 + Math.pow(h, 0.6) * 105);
          gA.addColorStop(t, `rgb(${ao},${rough},0)`);
          gC.addColorStop(t, `rgba(0,0,0,${(0.28 * (1 - Math.pow(h, 0.35))).toFixed(3)})`);
        }
        Hh.fillStyle = g; Hh.fillRect(r.minX - 2, y, W + 4, step);
        O.fillStyle = gA; O.fillRect(r.minX - 2, y, W + 4, step);
        C.fillStyle = gC; C.fillRect(r.minX - 2, y, W + 4, step);
      }
    }
    // nylon ripstop : quadrillage de fils de renfort (en relief, à peine plus clair)
    if (spec.fabric === 'ripstop') {
      const step = spec.ripstop ?? 1.6;
      const gh = spec.gridHeight ?? 205;
      Hh.lineWidth = 0.08; Hh.strokeStyle = `rgba(${gh},${gh},${gh},0.9)`;
      C.lineWidth = 0.07; C.strokeStyle = spec.gridColor || 'rgba(255,255,255,0.16)';
      for (let x = Math.floor(r.minX / step) * step; x <= r.maxX; x += step) {
        for (const ctx of [Hh, C]) { polyPath(ctx, [[x, r.minY - 1], [x, r.maxY + 1]]); ctx.stroke(); }
      }
      for (let y = Math.floor(r.minY / step) * step; y <= r.maxY; y += step) {
        for (const ctx of [Hh, C]) { polyPath(ctx, [[r.minX - 1, y], [r.maxX + 1, y]]); ctx.stroke(); }
      }
    }
    // bords-côtes : nervures perpendiculaires au bord
    for (const rb of spec.rib || []) {
      if (!sel(rb.panels, p) || !p.segs[rb.seg]) continue;
      const seg = p.segs[rb.seg];
      const a = seg[0], b = seg[seg.length - 1];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len;
      let nx = -uy, ny = ux;
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (!inside([mid[0] + nx, mid[1] + ny], poly)) { nx = -nx; ny = -ny; }
      const wdt = rb.width, pitch = rb.pitch ?? 0.42;
      // bande plus sombre et plus mate, nervures en relief
      const band = [[a[0] - ux * 2, a[1] - uy * 2], [b[0] + ux * 2, b[1] + uy * 2], [b[0] + ux * 2 + nx * wdt, b[1] + uy * 2 + ny * wdt], [a[0] - ux * 2 + nx * wdt, a[1] - uy * 2 + ny * wdt]];
      C.fillStyle = spec.ribColor || spec.shade; C.globalAlpha = 0.35; polyPath(C, band, true); C.fill(); C.globalAlpha = 1;
      Hh.lineWidth = pitch * 0.45; Hh.strokeStyle = '#b0b0b0';
      for (let t = -2; t <= len + 2; t += pitch) {
        polyPath(Hh, [[a[0] + ux * t, a[1] + uy * t], [a[0] + ux * t + nx * wdt, a[1] + uy * t + ny * wdt]]); Hh.stroke();
      }
      // couture de jonction en haut de la côte
      Hh.strokeStyle = '#3a3a3a'; Hh.lineWidth = 0.18;
      polyPath(Hh, [[a[0] - ux * 2 + nx * wdt, a[1] - uy * 2 + ny * wdt], [b[0] + ux * 2 + nx * wdt, b[1] + uy * 2 + ny * wdt]]); Hh.stroke();
      O.fillStyle = 'rgb(225,240,0)'; polyPath(O, band, true); O.fill();
    }
    // surpiqûres le long des coutures
    for (const ts of spec.topstitch || []) {
      if (!sel(ts.panels, p)) continue;
      for (const sn of ts.segs) {
        const seg = p.segs[sn];
        if (!seg) continue;
        const lines = ts.double ? [ts.inset, ts.inset + 0.55] : [ts.inset];
        // pli de couture : léger creux le long du bord
        Hh.strokeStyle = '#5c5c5c'; Hh.lineWidth = 0.5; polyPath(Hh, seg); Hh.stroke();
        for (const d of lines) {
          const path = inset(seg, d, poly);
          Hh.setLineDash([0.32, 0.18]); Hh.strokeStyle = '#3c3c3c'; Hh.lineWidth = 0.09; polyPath(Hh, path); Hh.stroke(); Hh.setLineDash([]);
          C.setLineDash([0.32, 0.18]); C.strokeStyle = ts.thread || spec.shade; C.lineWidth = 0.07; polyPath(C, path); C.stroke(); C.setLineDash([]);
        }
      }
    }
    // formes : poches, bandes, fermetures, impressions
    for (const sh of spec.shapes || []) {
      if (sh.panel !== p.name) continue;
      if (sh.kind === 'pocket') {
        if (sh.closed) { Hh.fillStyle = 'rgba(175,175,175,0.6)'; polyPath(Hh, sh.pts, true); Hh.fill(); }
        Hh.strokeStyle = '#2a2a2a'; Hh.lineWidth = 0.32; polyPath(Hh, sh.pts, sh.closed); Hh.stroke();
        C.strokeStyle = spec.shade; C.globalAlpha = 0.45; C.lineWidth = 0.18; polyPath(C, sh.pts, sh.closed); C.stroke(); C.globalAlpha = 1;
        C.setLineDash([0.32, 0.18]); C.strokeStyle = spec.shade; C.lineWidth = 0.07;
        polyPath(C, inset(sh.pts, -0.45, sh.pts), sh.closed); C.stroke(); C.setLineDash([]);
        O.fillStyle = 'rgba(205,0,0,0.6)'; polyPath(O, sh.pts.slice(0, 2), false); O.lineWidth = 1.2; O.strokeStyle = 'rgba(190,0,0,0.5)'; O.stroke();
      } else if (sh.kind === 'stripe') {
        C.fillStyle = sh.color; polyPath(C, sh.pts, true); C.fill();
        O.fillStyle = `rgb(255,${Math.round((sh.roughness ?? 0.3) * 255)},${Math.round((sh.metal ?? 0.6) * 255)})`; polyPath(O, sh.pts, true); O.fill();
        Hh.strokeStyle = '#6a6a6a'; Hh.lineWidth = 0.15; polyPath(Hh, sh.pts, true); Hh.stroke();
      } else if (sh.kind === 'zip') {
        // ruban et dents de fermeture le long d'une ligne
        const [a, b] = sh.line;
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, nx = -uy, ny = ux;
        const k = sh.scale ?? 1; // fermeture fine (poches) : k < 1
        const tape = (w) => [[a[0] + nx * w, a[1] + ny * w], [b[0] + nx * w, b[1] + ny * w], [b[0] - nx * w, b[1] - ny * w], [a[0] - nx * w, a[1] - ny * w]];
        C.fillStyle = sh.tape || '#151517'; polyPath(C, tape(1.3 * k), true); C.fill();
        Hh.fillStyle = '#6e6e6e'; polyPath(Hh, tape(1.3 * k), true); Hh.fill();
        O.fillStyle = 'rgb(255,180,0)'; polyPath(O, tape(1.3 * k), true); O.fill();
        const pitch = 0.42 * Math.max(0.6, k);
        for (let t = 0; t < len; t += pitch) {
          const cx = a[0] + ux * t, cy = a[1] + uy * t;
          const off = (Math.round(t / pitch) % 2 ? 1 : -1) * 0.18 * k, tw = 0.36 * k, th = 0.13 * Math.max(0.6, k);
          const tooth = [[cx + nx * (off - tw) - ux * th, cy + ny * (off - tw) - uy * th], [cx + nx * (off + tw) - ux * th, cy + ny * (off + tw) - uy * th], [cx + nx * (off + tw) + ux * th, cy + ny * (off + tw) + uy * th], [cx + nx * (off - tw) + ux * th, cy + ny * (off - tw) + uy * th]];
          C.fillStyle = sh.teeth || '#c9ccd1'; polyPath(C, tooth, true); C.fill();
          O.fillStyle = `rgb(255,${sh.teethRough ?? 60},255)`; polyPath(O, tooth, true); O.fill();
          Hh.fillStyle = '#c8c8c8'; polyPath(Hh, tooth, true); Hh.fill();
        }
      } else if (sh.kind === 'print') {
        // impression : dessin fourni (en cm, origine au centre), chromé ou mat
        for (const [ctx, mode] of [[C, 'color'], [O, 'orm'], [Hh, 'height']]) {
          ctx.save();
          ctx.translate(sh.at[0], sh.at[1]);
          // y du dessin vers le bas ; « mirror » pour les panneaux vus de dos (x du patron inversé à l'écran)
          ctx.scale(sh.mirror ? -1 : 1, -1);
          if (sh.rotate) ctx.rotate(sh.rotate);
          sh.draw(ctx, mode);
          ctx.restore();
        }
      } else if (sh.kind === 'outseamStripe') {
        // bande le long de la couture extérieure (pantalon de survêtement)
        const seg = p.segs[sh.seg];
        if (seg) {
          const band = [...seg, ...inset(seg, sh.width, poly).reverse()];
          C.fillStyle = spec.stripeColor || '#b8bcc2'; polyPath(C, band, true); C.fill();
          O.fillStyle = 'rgb(255,70,180)'; polyPath(O, band, true); O.fill();
          Hh.strokeStyle = '#6a6a6a'; Hh.lineWidth = 0.15; polyPath(Hh, band, true); Hh.stroke();
        }
      } else if (sh.kind === 'piping') {
        // passepoil : cordon rond cousu dans la couture (ou posé le long d'un tracé)
        const seg = sh.pts || (p.segs[sh.seg] && (sh.inset ? inset(p.segs[sh.seg], sh.inset, poly) : p.segs[sh.seg]));
        if (seg) {
          const w = sh.width ?? 0.6;
          C.lineCap = Hh.lineCap = O.lineCap = 'round';
          C.lineJoin = Hh.lineJoin = 'round';
          C.strokeStyle = sh.color; C.lineWidth = w; polyPath(C, seg); C.stroke();
          C.strokeStyle = 'rgba(255,255,255,0.12)'; C.lineWidth = w * 0.3; polyPath(C, seg); C.stroke(); // reflet du cordon
          for (const [lw, v] of [[w * 1.5, 95], [w, 175], [w * 0.62, 215], [w * 0.3, 240]]) {
            Hh.strokeStyle = `rgb(${v},${v},${v})`; Hh.lineWidth = lw; polyPath(Hh, seg); Hh.stroke();
          }
          O.strokeStyle = `rgb(255,${Math.round((sh.roughness ?? 0.55) * 255)},0)`; O.lineWidth = w; polyPath(O, seg); O.stroke();
        }
      } else if (sh.kind === 'label') {
        C.fillStyle = sh.color; polyPath(C, sh.pts, true); C.fill();
        Hh.fillStyle = '#9a9a9a'; polyPath(Hh, sh.pts, true); Hh.fill();
      }
    }
    for (const ctx of [C, Hh, O]) ctx.restore();
  }

  // grain du tissu : bruit fin dans le relief et la couleur
  grain(Hh, px, spec.grain ?? 10);
  grain(C, px, spec.colorGrain ?? 5);
  return { color, height, orm };
}

function grain(ctx, px, amount) {
  if (!amount) return;
  const img = ctx.getImageData(0, 0, px, px);
  const d = img.data;
  let s = 1234567;
  for (let i = 0; i < d.length; i += 4) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const n = ((s >> 8) % 1000) / 1000 - 0.5;
    const v = n * amount;
    d[i] += v; d[i + 1] += v; d[i + 2] += v;
  }
  ctx.putImageData(img, 0, 0);
}

/** Carte de normales à partir du relief (Sobel). */
export function normalFromHeight(canvas, strength = 2.2) {
  const w = canvas.width, h = canvas.height;
  const src = canvas.getContext('2d').getImageData(0, 0, w, h).data;
  const out = document.createElement('canvas');
  out.width = w; out.height = h;
  const ctx = out.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;
  const H = (x, y) => src[4 * (((y + h) % h) * w + ((x + w) % w))] / 255;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (H(x + 1, y - 1) + 2 * H(x + 1, y) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x - 1, y) + H(x - 1, y + 1));
      const dy = (H(x - 1, y + 1) + 2 * H(x, y + 1) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x, y - 1) + H(x + 1, y - 1));
      let nx = -dx * strength, ny = dy * strength, nz = 1;
      const l = Math.hypot(nx, ny, nz);
      nx /= l; ny /= l; nz /= l;
      const o = 4 * (y * w + x);
      d[o] = (nx * 0.5 + 0.5) * 255; d[o + 1] = (ny * 0.5 + 0.5) * 255; d[o + 2] = (nz * 0.5 + 0.5) * 255; d[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return out;
}

/* ------------------------------------------------------------------ */
/* Assemblage : géométrie + matériau                                    */
/* ------------------------------------------------------------------ */

/**
 * Construit le maillage texturé.
 * opts = { texture: 1024|2048, anisotropy, envIntensity }
 */
export function buildGarmentMesh(data, spec, opts = {}) {
  const { meta, position, pattern, panel, index } = data;
  const atlas = packAtlas(meta);
  const n = meta.vertices;
  const uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const r = atlas.rects[panel[i]];
    uv[2 * i] = (r.ox + pattern[2 * i]) / atlas.size;
    uv[2 * i + 1] = 1 - (r.oy - pattern[2 * i + 1]) / atlas.size;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  // assombrissement de l'envers par panneau : fort dans les capuches et cols (ouvertures),
  // léger ailleurs (les replis du corps ne doivent pas faire de trous noirs)
  const innerOf = (z) => (z === 'hood' || z === 'collar' ? (spec.innerHood ?? 0.32) : (spec.inner ?? 0.72));
  const innerAttr = new Float32Array(n);
  for (let i = 0; i < n; i++) innerAttr[i] = innerOf(meta.panels[panel[i]].zone);
  geometry.setAttribute('aInner', new THREE.BufferAttribute(innerAttr, 1));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();

  const px = opts.texture ?? 1024;
  const maps = paint(meta, atlas, spec, px);
  const tex = (canvas, srgb) => {
    const t = new THREE.CanvasTexture(canvas);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = opts.anisotropy ?? 4;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    return t;
  };
  const normalCanvas = normalFromHeight(maps.height, spec.relief ?? 2.2);
  const ormTex = tex(maps.orm, false);
  const material = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: tex(maps.color, true),
    normalMap: tex(normalCanvas, false),
    normalScale: new THREE.Vector2(1, 1),
    roughnessMap: ormTex,
    metalnessMap: ormTex,
    aoMap: ormTex,
    aoMapIntensity: 1,
    roughness: 1,
    metalness: 1,
    sheen: spec.sheen ?? 0,
    sheenColor: new THREE.Color(spec.sheenColor ?? '#9aa0a8'),
    sheenRoughness: spec.sheenRoughness ?? 0.6,
    clearcoat: spec.clearcoat ?? 0,
    clearcoatRoughness: spec.clearcoatRoughness ?? 0.5,
    envMapIntensity: spec.envIntensity ?? 1,
    side: THREE.DoubleSide,
  });
  // intérieur du vêtement : plus sombre (doublure dans l'ombre) — lisibilité des ouvertures
  material.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', 'attribute float aInner;\nvarying float vInner;\n#include <common>')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvInner = aInner;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', 'varying float vInner;\n#include <common>')
      .replace('#include <opaque_fragment>', 'outgoingLight *= gl_FrontFacing ? 1.0 : vInner;\n#include <opaque_fragment>');
  };
  material.customProgramCacheKey = () => 'pp-garment-inner';

  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.meta = meta;
  mesh.userData.atlas = atlas;
  return mesh;
}

/** Position et normale du vêtement en un point du patron (pour poser plaques, œillets…). */
export function surfacePoint(mesh, panelName, x, y) {
  const { meta } = mesh.userData;
  const pi = meta.panels.findIndex((p) => p.name === panelName);
  const g = mesh.geometry;
  const pos = g.attributes.position, nor = g.attributes.normal;
  const data = mesh.userData.pattern;
  let best = -1, bd = Infinity;
  for (let i = 0; i < pos.count; i++) {
    if (mesh.userData.panel[i] !== pi) continue;
    const d = (data[2 * i] - x) ** 2 + (data[2 * i + 1] - y) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  if (best < 0) return null;
  return {
    position: new THREE.Vector3().fromBufferAttribute(pos, best),
    normal: new THREE.Vector3().fromBufferAttribute(nor, best).normalize(),
  };
}

/** Conserve les données de patron sur le maillage (pour surfacePoint). */
export function attachPattern(mesh, data) {
  mesh.userData.pattern = data.pattern;
  mesh.userData.panel = data.panel;
  return mesh;
}
