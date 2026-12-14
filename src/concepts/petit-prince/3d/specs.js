/**
 * PETIT PRINCE — fiches de matière de chaque pièce (pour la peinture des patrons, en cm de patron).
 * Les coordonnées reprennent les patrons de tools/petit-prince/patterns.mjs.
 */
import { drawWordmark, wordmark } from '../brand.js';

const WORD = wordmark().width; // largeur du mot pour une capitale de 1

const SEAMS_SETIN = (inset = 0.6) => [
  { panels: ['front', 'back'], segs: ['armR', 'armL', 'shoulderR', 'shoulderL', 'sideR', 'sideL'], inset },
  { panels: ['sleeve'], segs: ['cap', 'under'], inset },
];

/** Impression « plaquée » : mot-symbole chromé (métal poli dans la carte ORM). */
const chromePrint = (width, { cut = 0.07, metal = 1, rough = 0.16, tone = '#d9dce0' } = {}) => (ctx, mode) => {
  const size = width / WORD;
  if (mode === 'color') { ctx.strokeStyle = tone; drawWordmark(ctx, { size, cut }); }
  if (mode === 'orm') { ctx.strokeStyle = `rgb(255,${Math.round(rough * 255)},${Math.round(metal * 255)})`; drawWordmark(ctx, { size, cut }); }
  if (mode === 'height') { ctx.strokeStyle = '#a6a6a6'; drawWordmark(ctx, { size, cut }); }
};

/** Petite étiquette tissée (dos d'encolure ou flanc). */
const wovenTag = (w, hgt, color) => (ctx, mode) => {
  if (mode === 'color') { ctx.fillStyle = color; ctx.fillRect(-w / 2, -hgt / 2, w, hgt); ctx.strokeStyle = '#c8cbd0'; drawWordmark(ctx, { size: Math.min(hgt * 0.42, (w * 0.84) / WORD), cut: 0 }); }
  if (mode === 'height') { ctx.fillStyle = '#9c9c9c'; ctx.fillRect(-w / 2, -hgt / 2, w, hgt); }
  if (mode === 'orm') { ctx.fillStyle = 'rgb(255,150,0)'; ctx.fillRect(-w / 2, -hgt / 2, w, hgt); }
};

/** Teinte des coutures et ombres peintes : sombre sur les coloris clairs, valeur fixe sinon. */
function shadeOf(color, dark) {
  const n = parseInt(color.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  if (lum < 0.2) return dark;
  const k = 0.58;
  return '#' + [r, g, b].map((v) => Math.round(v * k).toString(16).padStart(2, '0')).join('');
}

export const SPECS = {
  /* PP-01 — Hoodie Coulée : molleton gratté 480 g/m² */
  hoodie: (color = '#151517') => ({
    color, shade: shadeOf(color, '#060607'), fabric: 'fleece', roughness: 0.93, sheen: 1, sheenColor: '#62666e', sheenRoughness: 0.55,
    relief: 1.2, grain: 3, inner: 0.7,
    rib: [
      { panels: ['front', 'back'], seg: 'hem', width: 6.5 },
      { panels: ['sleeve'], seg: 'cuff', width: 6.5 },
    ],
    topstitch: [
      ...SEAMS_SETIN(0.6),
      { panels: ['hood'], segs: ['face'], inset: 1.9, double: false },
      { panels: ['hood'], segs: ['crown'], inset: 0.6 },
    ],
    shapes: [
      // poche kangourou : ouvertures latérales en biais
      { panel: 'front', kind: 'pocket', closed: true, pts: [[-21, 7.6], [21, 7.6], [21, 19], [15, 29.5], [-15, 29.5], [-21, 19]] },
      { panel: 'front', kind: 'print', at: [0, 47], draw: chromePrint(22, { tone: '#c9ccd1', rough: 0.22 }) },
      { panel: 'back', kind: 'print', at: [0, 66], draw: wovenTag(5, 2.2, '#2a2b2f') },
    ],
  }),

  /* PP-04 — T-shirt Plaqué : jersey 260 g/m², impression chromée */
  tee: (color = '#141416') => ({
    color, shade: shadeOf(color, '#050506'), fabric: 'jersey', roughness: 0.9, sheen: 0.6, sheenColor: '#4e525a', sheenRoughness: 0.7,
    relief: 1.0, grain: 2, inner: 0.72,
    topstitch: [
      { panels: ['front', 'back'], segs: ['neckR', 'neckL'], inset: 2.2, double: true },
      { panels: ['front', 'back'], segs: ['hem'], inset: 2.4, double: true },
      { panels: ['sleeve'], segs: ['cuff'], inset: 2.2, double: true },
      ...SEAMS_SETIN(0.5),
    ],
    shapes: [
      { panel: 'front', kind: 'print', at: [0, 50], draw: chromePrint(36) },
      { panel: 'back', kind: 'print', at: [0, 70], draw: wovenTag(4.5, 2, '#2a2b2f') },
    ],
  }),

  /* PP-05 — Veste Tôle : nylon matelassé, fermeture zamak */
  jacket: (color = '#5f646b') => ({
    color, shade: shadeOf(color, '#2a2d31'), fabric: 'quilt', quiltStep: 6, roughness: 0.48, clearcoat: 0.18, clearcoatRoughness: 0.5,
    sheen: 0.3, sheenColor: '#b9bec6', relief: 5, grain: 1, colorGrain: 2, inner: 0.7,
    topstitch: [...SEAMS_SETIN(0.5), { panels: ['front', 'back'], segs: ['hem'], inset: 1.2 }, { panels: ['sleeve'], segs: ['cuff'], inset: 1.2 }],
    shapes: [
      { panel: 'front', kind: 'zip', line: [[0, 0.4], [0, 66.2]], tape: '#1d1f22', teeth: '#d4d7dc' },
      { panel: 'collarL', kind: 'zip', line: [[0.2, 0], [0.3, 7.3]], tape: '#1d1f22', teeth: '#d4d7dc' },
      { panel: 'collarR', kind: 'zip', line: [[0.2, 0], [0.3, 7.3]], tape: '#1d1f22', teeth: '#d4d7dc' },
    ],
  }),

  /* PP-02 — Ensemble Laminoir (haut) : coupe-vent nylon ripstop, demi-zip */
  windbreaker: (color = '#25272b') => ({
    color, shade: shadeOf(color, '#0d0e10'), fabric: 'nylon', roughness: 0.62, clearcoat: 0.12, clearcoatRoughness: 0.5, sheen: 0.2, sheenColor: '#9aa0a8',
    relief: 1.2, grain: 1, colorGrain: 2, inner: 0.7,
    rib: [{ panels: ['sleeve'], seg: 'cuff', width: 3.5, pitch: 0.5 }, { panels: ['front', 'back'], seg: 'hem', width: 3.5, pitch: 0.5 }],
    topstitch: [...SEAMS_SETIN(0.5), { panels: ['hood'], segs: ['face'], inset: 1.6 }],
    shapes: [
      { panel: 'front', kind: 'zip', line: [[0, 42], [0, 66.2]], tape: '#121315', teeth: '#cfd2d7' },
      // empiècement de poitrine : passepoil réfléchissant argent
      { panel: 'front', kind: 'stripe', pts: [[-40, 49], [40, 49], [40, 49.9], [-40, 49.9]], color: '#b8bcc2', metal: 0.7, roughness: 0.28 },
      { panel: 'back', kind: 'stripe', pts: [[-40, 49], [40, 49], [40, 49.9], [-40, 49.9]], color: '#b8bcc2', metal: 0.7, roughness: 0.28 },
      { panel: 'front', kind: 'print', at: [12, 56], draw: chromePrint(10, { cut: 0.08 }) },
    ],
  }),

  /* PP-02 — Ensemble Laminoir (bas) : pantalon de survêtement nylon, bande argent */
  trackpants: (color = '#25272b') => ({
    color, shade: shadeOf(color, '#0d0e10'), fabric: 'nylon', roughness: 0.62, clearcoat: 0.12, clearcoatRoughness: 0.5, sheen: 0.2, sheenColor: '#9aa0a8',
    relief: 1.2, grain: 1, colorGrain: 2, inner: 0.7,
    rib: [{ panels: ['front', 'back'], seg: 'hemR', width: 6, pitch: 0.5 }, { panels: ['front', 'back'], seg: 'hemL', width: 6, pitch: 0.5 }],
    topstitch: [{ panels: ['front', 'back'], segs: ['waist'], inset: 3.8, double: true }, { panels: ['front', 'back'], segs: ['inR', 'inL'], inset: 0.5 }],
    shapes: [
      { panel: 'front', kind: 'outseamStripe', seg: 'outR', width: 2.2 },
      { panel: 'front', kind: 'outseamStripe', seg: 'outL', width: 2.2 },
      { panel: 'back', kind: 'outseamStripe', seg: 'outR', width: 2.2 },
      { panel: 'back', kind: 'outseamStripe', seg: 'outL', width: 2.2 },
    ],
    stripeColor: '#b8bcc2',
  }),

  /* PP-03 — Pantalon Étau : toile de coton 12 oz, poches de cuisse */
  pants: (color = '#2e3034') => ({
    color, shade: shadeOf(color, '#141518'), fabric: 'canvas', roughness: 0.88, sheen: 0.25, sheenColor: '#6f747c', relief: 1.5, grain: 4, inner: 0.72,
    topstitch: [
      { panels: ['front', 'back'], segs: ['waist'], inset: 4, double: true },
      { panels: ['front', 'back'], segs: ['outR', 'outL'], inset: 0.6, double: true },
      { panels: ['front', 'back'], segs: ['inR', 'inL'], inset: 0.6 },
      { panels: ['front', 'back'], segs: ['hemR', 'hemL'], inset: 2.5, double: true },
    ],
    shapes: [
      { panel: 'front', kind: 'pocket', closed: true, pts: [[8, 52], [22, 52], [22, 71], [8, 71]] },
      { panel: 'front', kind: 'pocket', closed: true, pts: [[7.4, 71.5], [22.6, 71.5], [22.6, 76.5], [7.4, 76.5]] },
      { panel: 'front', kind: 'pocket', closed: true, pts: [[-22, 52], [-8, 52], [-8, 71], [-22, 71]] },
      { panel: 'front', kind: 'pocket', closed: true, pts: [[-22.6, 71.5], [-7.4, 71.5], [-7.4, 76.5], [-22.6, 76.5]] },
      // poches italiennes et braguette
      { panel: 'front', kind: 'pocket', closed: false, pts: [[13, 104], [19, 92], [24.5, 90]] },
      { panel: 'front', kind: 'pocket', closed: false, pts: [[-13, 104], [-19, 92], [-24.5, 90]] },
      { panel: 'front', kind: 'pocket', closed: false, pts: [[0.6, 104], [4.2, 104], [4.2, 88], [0.6, 85]] },
      // genoux articulés
      { panel: 'front', kind: 'pocket', closed: false, pts: [[2.5, 40], [24.5, 40]] },
      { panel: 'front', kind: 'pocket', closed: false, pts: [[-2.5, 40], [-24.5, 40]] },
      { panel: 'back', kind: 'pocket', closed: true, pts: [[6, 82], [19, 82], [19, 96], [12.5, 94], [6, 96]] },
      { panel: 'back', kind: 'pocket', closed: true, pts: [[-6, 82], [-19, 82], [-19, 96], [-12.5, 94], [-6, 96]] },
      { panel: 'back', kind: 'print', at: [0, 105.5], draw: wovenTag(4.5, 2, '#1a1b1e') },
    ],
  }),
};

/** Variantes de couleur proposées (nom affiché → teinte). */
export const COLORWAYS = {
  hoodie: [['Fonderie', '#151517'], ['Zinc', '#6a6f76']],
  tee: [['Fonderie', '#141416'], ['Craie', '#e7e4dd']],
  jacket: [['Zinc', '#5f646b'], ['Fonderie', '#18191b']],
  windbreaker: [['Graphite', '#25272b']],
  trackpants: [['Graphite', '#25272b']],
  pants: [['Graphite', '#2e3034'], ['Fonderie', '#151517']],
};
