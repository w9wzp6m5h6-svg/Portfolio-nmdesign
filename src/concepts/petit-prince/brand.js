/**
 * PETIT PRINCE® — éléments d'identité, d'après les planches officielles du Drop 001 :
 *   - logotype : capitales très larges et grasses (Archivo, chasse 125 %, graisse 800) + « ® » ;
 *   - couronne : trois pointes, tracée au trait (brodée sur la capuche, en métal sur la tirette) ;
 *   - broderies script « Petit Prince® » et « Made With Love » (Yellowtail, script libre de droits
 *     la plus proche du lettrage des planches, en attendant les fichiers vectoriels de la marque).
 * Les mêmes définitions servent au HTML, aux textures peintes des vêtements 3D et à la signalétique.
 */

/** Couronne, repère 100 × 64 (y vers le bas), contour fermé : base, deux pointes latérales, pointe centrale. */
export const CROWN = [[10, 57], [3, 15], [30, 37], [50, 6], [70, 37], [97, 15], [90, 57]];
export const CROWN_PATH = `M${CROWN.map(([x, y]) => `${x} ${y}`).join('L')}Z`;

export const crownSVG = ({ className = 'pp-crown', stroke = 7 } = {}) =>
  `<svg class="${className}" viewBox="-6 -4 112 70" aria-hidden="true" focusable="false"><path d="${CROWN_PATH}" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linejoin="miter" stroke-miterlimit="6"/></svg>`;

export const FONTS = {
  word: "'Archivo Variable', 'Archivo', 'Helvetica Neue', Arial, sans-serif",
  script: "'Yellowtail', 'Brush Script MT', cursive",
};

/** Charge les polices utilisées par les textures (canvas) avant de peindre. */
export function brandFontsReady() {
  if (!document.fonts?.load) return Promise.resolve();
  return Promise.all([
    document.fonts.load(`400 64px ${FONTS.script}`, 'Petit Prince® Made With Love'),
    document.fonts.load(`800 64px ${FONTS.word}`, 'PETIT PRINCE®'),
  ]).catch(() => {});
}

/**
 * Couronne au trait dans un canvas, centrée sur l'origine, de largeur w (unités du contexte).
 * y du contexte vers le bas.
 */
export function drawCrown(ctx, w, { line = 0.07, fill = false } = {}) {
  const k = w / 94;
  ctx.save();
  ctx.lineJoin = 'miter';
  ctx.miterLimit = 6;
  ctx.lineWidth = line * w;
  ctx.beginPath();
  CROWN.forEach(([x, y], i) => (i ? ctx.lineTo((x - 50) * k, (y - 32) * k) : ctx.moveTo((x - 50) * k, (y - 32) * k)));
  ctx.closePath();
  if (fill) ctx.fill(); else ctx.stroke();
  ctx.restore();
}

/**
 * Texte script centré sur l'origine (y vers le bas), hauteur de capitale ≈ size.
 * lines : tableau de lignes (« Made / With / Love® » au dos de la veste).
 * Un « ® » final est composé petit, en exposant, dans la linéale (comme sur les planches).
 * opts.condense : resserre le lettrage (broderies de la casquette, plus étroites).
 * Renvoie la largeur de la plus longue ligne.
 */
export function drawScript(ctx, lines, size, { lead = 0.78, mode = 'fill', rotate = -0.12, condense = 1, reg = true } = {}) {
  const L = Array.isArray(lines) ? lines : [lines];
  const font = `400 ${size * 1.5}px ${FONTS.script}`;
  ctx.save();
  ctx.rotate(rotate); // les broderies des planches montent légèrement vers la droite
  if (condense !== 1) ctx.scale(condense, 1);
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let wmax = 0;
  L.forEach((t, i) => {
    const y = (i - (L.length - 1) / 2) * size * 1.5 * lead;
    let x = (i - (L.length - 1) / 2) * size * 0.32; // décalage en escalier, comme au dos de la veste
    const hasReg = t.endsWith('®');
    const main = hasReg ? t.slice(0, -1) : t;
    const regW = hasReg ? size * 0.5 : 0;
    const w = ctx.measureText(main).width;
    x -= regW / 2;
    if (mode === 'stroke') ctx.strokeText(main, x, y); else ctx.fillText(main, x, y);
    if (hasReg && reg && mode !== 'stroke') {
      ctx.save();
      ctx.font = `700 ${size * 0.62}px ${FONTS.word}`;
      ctx.textAlign = 'left';
      ctx.fillText('®', x + w / 2 - size * 0.04, y - size * 0.42);
      ctx.restore();
      ctx.font = font;
    }
    wmax = Math.max(wmax, w + regW);
  });
  ctx.restore();
  return wmax;
}

/** Logotype PETIT PRINCE® centré sur l'origine (y vers le bas), hauteur de capitale ≈ size. */
// regScale : agrandit le ® (enseigne lumineuse vue de loin, où le halo le noierait)
export function drawWordmark(ctx, size, { reg = true, regScale = 1, regWeight = 500, regGlow = true } = {}) {
  ctx.save();
  ctx.font = `800 ${size * 1.38}px ${FONTS.word}`;
  if ('fontStretch' in ctx) ctx.fontStretch = 'expanded';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const word = 'PETIT PRINCE';
  const w = ctx.measureText(word).width;
  const rs = size * 0.62 * regScale;
  const regW = reg ? rs : 0;
  ctx.fillText(word, -(w + regW) / 2, 0);
  if (reg) {
    ctx.font = `${regWeight} ${rs}px ${FONTS.word}`;
    // sans halo : sur une enseigne lumineuse, le halo comble l'intérieur du ® et le transforme en pastille
    if (!regGlow) ctx.shadowBlur = 0;
    ctx.fillText('®', (w - regW) / 2 + size * 0.08, -size * 0.38 * Math.sqrt(regScale));
  }
  ctx.restore();
  return w + regW;
}
