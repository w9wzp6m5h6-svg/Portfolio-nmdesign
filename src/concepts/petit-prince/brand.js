/**
 * PETIT PRINCE — mot-symbole dessiné en traits géométriques (unité = hauteur de capitale).
 * Lettrage original : capitales étroites, penchées, à angles vifs.
 * La même définition sert au logo SVG du site, aux impressions sur les vêtements
 * (canvas) et aux plaques chromées. Une coupe horizontale sépare le haut et le bas des
 * lettres : les deux moitiés se referment comme une presse à l'ouverture du site.
 */

export const STROKE = 0.15;
const h = STROKE / 2;
/** Inclinaison (italique) : décalage horizontal au sommet des capitales. */
export const SLANT = 0.2;

// Lettrage original, étroit et penché, angles vifs (esprit des logos pop des années 80, sans en copier aucun).
// Largeur + polylignes (y vers le haut, 0 → 1). Les fûts dépassent la ligne de base et la hauteur
// de capitale : la découpe horizontale du logo leur donne des extrémités biseautées.
const bowl = [[h, 1 - h], [0.4, 1 - h], [0.56 - h, 0.84], [0.56 - h, 0.64], [0.4, 0.5], [h, 0.5]];
const LETTERS = {
  P: { w: 0.56, lines: [[[h, -0.2], ...bowl]] },
  E: { w: 0.48, lines: [[[0.48, 1 - h], [h, 1 - h], [h, h], [0.48, h]], [[h, 0.52], [0.4, 0.52]]] },
  T: { w: 0.56, lines: [[[0, 1 - h], [0.56, 1 - h]], [[0.28, 1 - h], [0.28, -0.2]]] },
  I: { w: STROKE, lines: [[[h, -0.2], [h, 1.2]]] },
  R: { w: 0.58, lines: [[[h, -0.2], ...bowl], [[0.3, 0.5], [0.6, -0.12]]] },
  N: { w: 0.6, lines: [[[h, -0.2], [h, 1], [0.6 - h, 0], [0.6 - h, 1.2]]] },
  C: { w: 0.52, lines: [[[0.52, 1 - h], [0.16, 1 - h], [h, 0.84], [h, 0.16], [0.16, h], [0.52, h]]] },
  ' ': { w: 0.22, lines: [] },
};
const TRACK = 0.09;

/** Polylignes du mot (x vers la droite, y vers le haut), largeur totale (inclinaison comprise). */
export function wordmark(text = 'PETIT PRINCE') {
  let x = 0;
  const lines = [];
  for (const ch of text) {
    const L = LETTERS[ch];
    if (!L) throw new Error(`lettre non dessinée : ${ch}`);
    for (const pl of L.lines) lines.push(pl.map(([px, py]) => [px + x + py * SLANT, py]));
    x += L.w + TRACK;
  }
  return { lines, width: x - TRACK + SLANT, height: 1 };
}

/** Chemin SVG (y vers le bas) du mot, à tracer en trait d'épaisseur STROKE. */
export function wordmarkPath(text = 'PETIT PRINCE') {
  const { lines } = wordmark(text);
  return lines.map((pl) => pl.map(([x, y], k) => `${k ? 'L' : 'M'}${x.toFixed(3)} ${(1 - y).toFixed(3)}`).join('')).join('');
}

/**
 * SVG complet. cut : largeur de la coupe horizontale (0 = pas de coupe).
 * Les deux moitiés portent les classes pp-mark__top / pp-mark__bottom (animables).
 */
export function wordmarkSVG({ text = 'PETIT PRINCE', cut = 0.07, title = 'PETIT PRINCE', className = 'pp-mark' } = {}) {
  const { width } = wordmark(text);
  const d = wordmarkPath(text);
  const pad = 0;
  const vb = `${-pad} ${-pad} ${(width + pad * 2).toFixed(3)} ${(1 + pad * 2).toFixed(3)}`;
  const id = `ppc${Math.random().toString(36).slice(2, 7)}`;
  const path = `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${STROKE}" stroke-linejoin="miter" stroke-miterlimit="10" stroke-linecap="butt"/>`;
  if (!cut) return `<svg class="${className}" viewBox="${vb}" role="img" aria-label="${title}"><title>${title}</title>${path}</svg>`;
  const mid = 0.5;
  return `<svg class="${className}" viewBox="${vb}" role="img" aria-label="${title}"><title>${title}</title>`
    + `<defs><clipPath id="${id}t"><rect x="-1" y="-1" width="${width + 2}" height="${(1 + mid - cut / 2).toFixed(3)}"/></clipPath>`
    + `<clipPath id="${id}b"><rect x="-1" y="${(mid + cut / 2).toFixed(3)}" width="${width + 2}" height="2"/></clipPath>`
    + `<clipPath id="${id}a"><rect x="0" y="0" width="${width}" height="1"/></clipPath></defs>`
    + `<g clip-path="url(#${id}a)"><g class="${className}__top" clip-path="url(#${id}t)">${path}</g>`
    + `<g class="${className}__bottom" clip-path="url(#${id}b)">${path}</g></g></svg>`;
}

/** Trace le mot dans un contexte canvas (unités : hauteur = size, centré sur l'origine). */
export function drawWordmark(ctx, { text = 'PETIT PRINCE', size = 1, cut = 0.07 } = {}) {
  const { lines, width } = wordmark(text);
  ctx.save();
  ctx.translate((-width * size) / 2, (size) / 2);
  ctx.scale(size, -size);
  ctx.beginPath();
  ctx.rect(0, 0, width, 1);
  ctx.clip();
  if (cut) {
    ctx.beginPath();
    ctx.rect(-1, -1, width + 2, 1.5 - cut / 2);
    ctx.rect(-1, 0.5 + cut / 2, width + 2, 2);
    ctx.clip();
  }
  ctx.lineWidth = STROKE;
  ctx.lineJoin = 'miter';
  ctx.miterLimit = 10;
  ctx.lineCap = 'butt';
  for (const pl of lines) {
    ctx.beginPath();
    pl.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
  ctx.restore();
  return width * size;
}
