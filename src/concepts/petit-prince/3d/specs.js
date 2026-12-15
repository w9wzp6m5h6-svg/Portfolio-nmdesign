/**
 * PETIT PRINCE® — fiches de matière des pièces 3D du Drop 001 (peinture des patrons, en cm de patron).
 * D'après les planches officielles : nylon ripstop ivoire, passepoils rouges, broderies rouges
 * « Petit Prince® » (poitrine) et « Made With Love® » (dos, jambe), bas et poignets élastiques,
 * zip métallique, poches zippées. Coordonnées : patrons de tools/petit-prince/patterns.mjs
 * (pièces ws-jacket et ws-pants de tools/petit-prince/bake.mjs).
 *
 * Repère : x du patron = x du monde. Un panneau vu de dos affiche donc le patron en miroir :
 * ses textes sont peints avec « mirror ».
 */
import { drawScript, drawWordmark, drawCrown } from '../brand.js';

export const IVOIRE = '#DCD2C0';
export const ROUGE = '#941F2B';
const ZIP_TAPE = '#17171a';  // fermeture : ruban noir, dents en nickel brossé (planche, détail tirette)
const ZIP_TEETH = '#aeaca6';
const POCKET = { tape: '#bdb3a2', teeth: '#8f8c86', scale: 0.42, teethRough: 110 }; // poches : fermetures fines ton sur ton
const PIPING = '#861a26';
const THREAD = '#881b27'; // fil de broderie : même rouge, satin légèrement plus brillant // passepoil : rouge de la marque, un ton plus profond (cordon en relief, très éclairé)

const SEAMS_SETIN = (inset = 0.6) => [
  { panels: ['front', 'back'], segs: ['armR', 'armL', 'shoulderR', 'shoulderL', 'sideR', 'sideL'], inset },
  { panels: ['sleeve'], segs: ['cap', 'under'], inset },
];

/** Courbe de Bézier cubique échantillonnée (cm de patron). */
function bz(p0, p1, p2, p3, n = 24) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    out.push([0, 1].map((k) => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k]));
  }
  return out;
}
const mirrorX = (pts) => pts.map(([x, y]) => [-x, y]);

/** Motif de points de satin (fils parallèles) pour remplir une broderie. */
function satin(ctx, base, line, period = 0.22) {
  const c = document.createElement('canvas');
  c.width = c.height = 8;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 8, 8);
  g.strokeStyle = line; g.lineWidth = 2.2;
  for (const o of [-8, 0, 8]) { g.beginPath(); g.moveTo(o, 8); g.lineTo(o + 8, 0); g.stroke(); }
  const pat = ctx.createPattern(c, 'repeat');
  pat.setTransform?.(new DOMMatrix().scale(period / 8));
  return pat;
}

/**
 * Broderie au point de satin, en léger relief : texte script (une ou plusieurs lignes).
 * size = hauteur de capitale en cm.
 */
const embroidery = (lines, size, { color = THREAD, rotate = -0.12 } = {}) => (ctx, mode) => {
  if (mode === 'color') {
    ctx.fillStyle = ctx.strokeStyle = satin(ctx, color, 'rgba(255,255,255,0.13)');
    ctx.lineWidth = size * 0.07; ctx.lineJoin = 'round'; // point bourdon épais
    drawScript(ctx, lines, size, { rotate });
    drawScript(ctx, lines, size, { rotate, mode: 'stroke' });
    ctx.strokeStyle = 'rgba(40,6,10,0.4)'; ctx.lineWidth = size * 0.025; // ombre du contour
    drawScript(ctx, lines, size, { rotate, mode: 'stroke' });
  } else if (mode === 'height') {
    ctx.strokeStyle = 'rgba(150,150,150,0.9)'; ctx.lineWidth = size * 0.13; ctx.lineJoin = 'round'; // bord arrondi
    drawScript(ctx, lines, size, { rotate, mode: 'stroke' });
    ctx.fillStyle = ctx.strokeStyle = satin(ctx, '#d6d6d6', '#b8b8b8');
    ctx.lineWidth = size * 0.04;
    drawScript(ctx, lines, size, { rotate });
    drawScript(ctx, lines, size, { rotate, mode: 'stroke' });
  } else if (mode === 'orm') {
    ctx.fillStyle = ctx.strokeStyle = 'rgb(255,140,0)'; ctx.lineWidth = size * 0.07; ctx.lineJoin = 'round';
    drawScript(ctx, lines, size, { rotate });
    drawScript(ctx, lines, size, { rotate, mode: 'stroke' });
  }
};

/** Couronne brodée au trait (capuche). */
const crownEmbroidery = (w, color = THREAD) => (ctx, mode) => {
  ctx.strokeStyle = mode === 'color' ? color : mode === 'height' ? '#cfcfcf' : 'rgb(255,140,0)';
  drawCrown(ctx, w, { line: 0.1 });
  if (mode === 'color') { ctx.strokeStyle = 'rgba(255,255,255,0.12)'; drawCrown(ctx, w, { line: 0.03 }); }
};

/** Impression à plat (T-shirt de la presse) : couronne + logotype, encre mate. */
const pressPrint = (size, color = ROUGE) => (ctx, mode) => {
  const fill = mode === 'color' ? color : mode === 'height' ? '#8e8e8e' : 'rgb(255,215,0)';
  ctx.fillStyle = ctx.strokeStyle = fill;
  const w = drawWordmark(ctx, size);
  ctx.save(); ctx.translate(0, -size * 2.4); drawCrown(ctx, w * 0.2, { line: 0.075 }); ctx.restore();
};

/** Teinte des coutures et ombres peintes, d'après la couleur du tissu. */
function shadeOf(color, k = 0.62) {
  const n = parseInt(color.slice(1), 16);
  return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * k).toString(16).padStart(2, '0')).join('');
}

// tracés des passepoils du corps (côté droit du patron, x > 0)
const PIPE_FRONT = bz([18, 71.7], [22, 50], [15, 26], [19.5, -0.6]);
const PIPE_BACK = bz([16, 71.9], [25, 49], [27.5, 22], [27, -0.6]);
const LEG_FRONT = bz([18.5, 106.5], [12.5, 76], [12, 36], [17.5, -0.6]);

const nylon = (color) => ({
  color, shade: shadeOf(color), fabric: 'ripstop', ripstop: 0.95, gridColor: 'rgba(120,104,84,0.08)', gridHeight: 140,
  roughness: 0.58, clearcoat: 0.12, clearcoatRoughness: 0.42,
  sheen: 0.18, sheenColor: '#b9b0a2', sheenRoughness: 0.5, relief: 0.8, grain: 1.2, colorGrain: 2, inner: 0.78, innerHood: 0.45,
});

export const SPECS = {
  /* Windbreaker Set — veste : nylon ripstop ivoire, passepoils rouges, zip métallique siglé */
  'ws-jacket': (color = IVOIRE) => ({
    ...nylon(color),
    rib: [
      { panels: ['sleeve'], seg: 'cuff', width: 4, pitch: 0.5 },
      { panels: ['front', 'back'], seg: 'hem', width: 4, pitch: 0.5 },
    ],
    topstitch: [...SEAMS_SETIN(0.5), { panels: ['hood'], segs: ['face'], inset: 1.6 }, { panels: ['hood'], segs: ['crown'], inset: 0.5 }],
    shapes: [
      { panel: 'front', kind: 'zip', line: [[0, 0.4], [0, 66.2]], tape: ZIP_TAPE, teeth: ZIP_TEETH },
      // passepoils : encolure → épaule → poignet (lecture raglan des planches), puis corps devant et dos
      ...['front', 'back'].flatMap((panel) => ['shoulderR', 'shoulderL'].map((seg) => ({ panel, kind: 'piping', seg, color: PIPING, width: 0.7 }))),
      ...['sleeveRf', 'sleeveRb', 'sleeveLf', 'sleeveLb'].map((panel) => ({ panel, kind: 'piping', seg: 'over', color: PIPING, width: 0.7 })),
      { panel: 'front', kind: 'piping', pts: PIPE_FRONT, color: PIPING },
      { panel: 'front', kind: 'piping', pts: mirrorX(PIPE_FRONT), color: PIPING },
      { panel: 'back', kind: 'piping', pts: PIPE_BACK, color: PIPING },
      { panel: 'back', kind: 'piping', pts: mirrorX(PIPE_BACK), color: PIPING },
      // poches zippées, bordées de rouge
      ...[1, -1].flatMap((s) => [
        { panel: 'front', kind: 'zip', line: [[s * 22.5, 6], [s * 25.5, 25]], ...POCKET },
        { panel: 'front', kind: 'piping', pts: [[s * 24.4, 5.8], [s * 27.4, 24.8]], color: PIPING, width: 0.5 },
      ]),
      // broderies : « Petit Prince® » sur la poitrine (côté gauche porté), « Made With Love® » au dos
      { panel: 'front', kind: 'print', at: [12, 55], draw: embroidery('Petit Prince®', 2.2) },
      { panel: 'back', kind: 'print', at: [2.6, 42], mirror: true, draw: embroidery(['Made', 'With', 'Love®'], 6.8, { rotate: -0.2 }) },
      // couronne brodée au sommet de la capuche, à cheval sur la couture centrale (axe le long de la couture)
      ...['hoodL', 'hoodR'].map((panel) => ({ panel, kind: 'print', at: [-8.2, 36.1], rotate: 1.72, draw: crownEmbroidery(6.4) })),
    ],
  }),

  /* Windbreaker Set — pantalon : coupe large, taille et chevilles élastiques, broderie le long de la jambe */
  'ws-pants': (color = IVOIRE) => ({
    ...nylon(color),
    rib: [
      { panels: ['front', 'back'], seg: 'waist', width: 4.5, pitch: 0.45 },
      { panels: ['front', 'back'], seg: 'hemR', width: 5, pitch: 0.5 },
      { panels: ['front', 'back'], seg: 'hemL', width: 5, pitch: 0.5 },
    ],
    topstitch: [{ panels: ['front', 'back'], segs: ['inR', 'inL', 'outR', 'outL'], inset: 0.5 }],
    shapes: [
      { panel: 'front', kind: 'piping', pts: LEG_FRONT, color: PIPING },
      { panel: 'front', kind: 'piping', pts: mirrorX(LEG_FRONT), color: PIPING },
      ...[1, -1].flatMap((s) => [
        { panel: 'front', kind: 'zip', line: [[s * 15, 99], [s * 22, 84]], ...POCKET },
        { panel: 'front', kind: 'piping', pts: [[s * 16.4, 99.6], [s * 23.4, 84.6]], color: PIPING, width: 0.5 },
      ]),
      // « Made With Love » le long de la jambe droite portée (à gauche vue de face), lu de bas en haut
      { panel: 'front', kind: 'print', at: [-14.5, 50], rotate: -1.42, draw: embroidery('Made With Love', 6.2, { rotate: 0 }) },
    ],
  }),

  /* T-shirt de l'ouverture (pressé) : jersey ivoire, logotype imprimé à plat */
  'press-tee': (color = IVOIRE) => ({
    color, shade: shadeOf(color), fabric: 'jersey', roughness: 0.92, sheen: 0.5, sheenColor: '#fff6ea', sheenRoughness: 0.7,
    relief: 1.0, grain: 2, inner: 0.75,
    topstitch: [
      { panels: ['front', 'back'], segs: ['neckR', 'neckL'], inset: 2.2, double: true },
      { panels: ['front', 'back'], segs: ['hem'], inset: 2.4, double: true },
      { panels: ['sleeve'], segs: ['cuff'], inset: 2.2, double: true },
      ...SEAMS_SETIN(0.5),
    ],
    shapes: [{ panel: 'front', kind: 'print', at: [0, 47], draw: pressPrint(2.2) }],
  }),
};
