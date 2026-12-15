/**
 * PETIT PRINCE® — Drop 001 « Made With Love ».
 *
 * Source : les planches produits officielles fournies par Noah (tools/petit-prince/planches) :
 *   - planche-ws-ivoire-rouge, planche-ws-noir-ivoire, planche-ws-bordeaux-ivoire,
 *     planche-ws-rose-ivoire : Windbreaker Set, quatre coloris, même coupe (15/12) ;
 *   - planche-cap-camo-ivoire-rouge : casquette du Drop 001 (15/12) ;
 *   - planche-windbreaker-set, planche-ny-plate-cap : premières planches (texte de marque, atelier).
 * Les textes, matières, camouflages, broderies, coupes, fermetures, listes de détails et mesures sont
 * repris mot pour mot de la planche de chaque coloris ; rien n'est ajouté. Une planche qui ne donne pas
 * de texte de présentation n'en reçoit pas d'inventé : la fiche reprend alors le texte commun du produit.
 *
 * À CONFIGURER (non fournis par les planches, donc non inventés) :
 *   - price : prix en euros. null = « prix communiqué au lancement » ; le panier n'affiche
 *     alors pas de total chiffré.
 *   - sizes : grille de tailles. La grille du Windbreaker Set est INDICATIVE (sizesConfirmed: false) :
 *     le site le signale à côté du choix de taille tant qu'elle n'est pas confirmée. La casquette est
 *     un snapback réglable (planche) : taille unique.
 *   - disponibilité : aucune n'est affichée tant que la boutique Shopify n'est pas ouverte.
 *
 * Prêt pour Shopify : chaque variante (produit × coloris × taille) a une clé stable (sku) ;
 * brancher la vraie boutique consiste à associer ces clés aux variantes Shopify (SHOPIFY.variants
 * ci-dessous) : le bouton de commande n'apparaît que lorsque chaque ligne du panier a sa variante.
 */

export const BRAND = {
  name: 'PETIT PRINCE®',
  drop: 'Drop 001',
  line: 'Made With Love',
  // texte de la première planche Windbreaker Set
  intro: 'Première collection de Petit Prince®, entre héritage sensible et culture contemporaine. Des pièces conçues comme des essentiels, où chaque détail raconte une histoire d\'amour, d\'identité et de liberté.',
};

export const COLOURS = { ivoire: '#E9DFCF', bordeaux: '#941F2B', noir: '#080808', metal: '#777777' };

const DIR = 'media/works/petit-prince/drop001/';
/** Vue extraite d'une planche : nom de fichier, largeur d'origine (×1, ×2 disponibles), ratio. */
const view = (file, w, h, label, alt) => ({ file, w, h, label, alt });

/**
 * Windbreaker Set — les quatre coloris des planches de Noah (tools/petit-prince/planches/planche-ws-*).
 * Même coupe, mêmes proportions, mêmes détails de construction : seule la matière change.
 * Libellés, matières, camouflages, broderies et listes de détails repris des planches ; couleurs
 * relevées sur les planches (moyennes de zones éclairées).
 *   palette.base : tissu ; lining : doublure de capuche ; thread : broderies et passepoils ;
 *   camo : fond + deux couleurs de taches (style « blob », ou « flower » pour le coloris noir).
 */
export const COLORWAYS = [
  {
    id: 'ivory-red', code: '01', name: 'Ivory / Red', label: 'Ivoire / Rouge', board: 'planche-ws-ivoire-rouge',
    text: 'Ensemble coupe-vent PETIT PRINCE® alliance entre héritage streetwear et détails brodés, pensé dans une coupe ample et contemporaine.',
    material: 'Molleton coton premium (420 g/m²)',
    camoLabel: 'Rouge, bordeaux, ivoire', embroidery: 'Made With Love & Petit Prince®',
    cut: 'Oversize (veste et pantalon)',
    // « Caractéristiques techniques » de la planche
    details: ['Molleton premium', 'Confort élevé', 'Résistant & durable', 'Coupe oversize', 'Zip métal', 'Broderie haute qualité'],
    swatch: ['#ddd0bf', '#9b1b26'],
    palette: { base: '#d2c2ad', lining: '#741720', thread: '#8a1520', tape: '#c6b5a0', sheen: '#fff1df', camo: { style: 'blob', seed: 11, bg: '#e9ddcd', c1: '#981a26', c2: '#55111a' } },
    views: [
      view('ws01-face', 269, 764, 'Porté, face', 'Windbreaker Set Ivoire / Rouge porté de face : veste courte à capuche, bandes camouflage rouges, pantalon ample'),
      view('ws01-dos', 278, 764, 'Porté, dos', 'Dos de l’ensemble Ivoire / Rouge : grand cœur « Made With Love® » brodé rouge, couronne sur la capuche'),
      view('ws01-profil', 196, 764, 'Porté, profil', 'Profil de l’ensemble Ivoire / Rouge : bande camouflage le long de la manche et de la jambe'),
      view('ws01-script', 238, 151, 'Broderie « Petit Prince® »', 'Broderie rouge en relief « Petit Prince® » sur le molleton ivoire'),
      view('ws01-couronne', 237, 151, 'Couronne brodée', 'Couronne brodée rouge sur la capuche, bordure camouflage'),
      view('ws01-coeur', 238, 186, 'Cœur « Made With Love® »', 'Cœur brodé rouge « Made With Love® »'),
      view('ws01-zip', 237, 186, 'Zip métal, tirette couronne', 'Zip métal et sa tirette en forme de couronne'),
      view('ws01-camo', 238, 145, 'Camouflage', 'Camouflage rouge, bordeaux et ivoire'),
      view('ws01-passepoil', 237, 145, 'Passepoil', 'Passepoil rouge le long d’une couture'),
      view('ws01-dessins', 730, 192, 'Veste et pantalon, face et dos', 'Veste et pantalon Ivoire / Rouge à plat, face et dos'),
    ],
  },
  {
    id: 'black-ivory', code: '02', name: 'Black / Ivory', label: 'Noir / Ivoire', board: 'planche-ws-noir-ivoire',
    text: 'Ensemble veste et pantalon coupe-vent PETIT PRINCE®, conçu dans une matière technique premium. Une pièce streetwear structurée, alliant confort, durabilité et identité forte. Broderies signature, camouflage contrasté et finitions soignées.',
    material: 'Molleton coton premium (420 g/m²)',
    camoLabel: 'Noir, ivoire, gris foncé', embroidery: 'Made With Love, PETIT PRINCE®',
    cut: 'Oversize',
    // « Détails techniques » de la planche
    details: ['Molleton coton premium 420 g/m²', 'Broderie haute qualité (Made With Love® / PETIT PRINCE®)', 'Zip métal avec tirette signature (couronne)', 'Bandes latérales en camouflage (noir, ivoire, gris foncé)', 'Finitions renforcées (coutures, poignets, taille)'],
    swatch: ['#141414', '#e4d8c6'],
    palette: { base: '#151515', lining: '#111111', thread: '#e6dac8', tape: '#121212', sheen: '#3a3836', camo: { style: 'flower', seed: 23, bg: '#d9c8b1', c1: '#5b544d', c2: '#131211' } },
    views: [
      view('ws02-porte', 326, 986, 'Porté', 'Windbreaker Set Noir / Ivoire porté de trois-quarts, camouflage fleuri ivoire le long des bras et des jambes'),
      view('ws02-face', 234, 269, 'Veste, face', 'Veste Noir / Ivoire de face : cœur « Made With Love » et « Petit Prince® » brodés ivoire'),
      view('ws02-dos', 224, 269, 'Veste, dos', 'Dos de la veste Noir / Ivoire : grand cœur « Made With Love® », couronne sur la capuche'),
      view('ws02-capuche', 291, 145, 'Couronne brodée', 'Couronne ivoire brodée sur la capuche noire, bordure camouflage fleuri'),
      view('ws02-cordon', 291, 151, 'Cordon et bloqueur', 'Cordon ivoire et bloqueur métal de la capuche'),
      view('ws02-zip', 291, 141, 'Zip métal, tirette couronne', 'Tirette en couronne du zip métal sur le molleton noir'),
      view('ws02-script', 291, 109, 'Broderie « Petit Prince® »', 'Broderie ivoire « Petit Prince® » sur le molleton noir'),
      view('ws02-coeur', 291, 138, 'Cœur « Made With Love® »', 'Cœur brodé ivoire « Made With Love® » sur le molleton noir'),
      view('ws02-matiere', 192, 179, 'Molleton coton premium', 'Molleton coton premium noir'),
    ],
  },
  {
    id: 'burgundy-ivory', code: '03', name: 'Burgundy / Ivory', label: 'Bordeaux / Ivoire', board: 'planche-ws-bordeaux-ivoire',
    text: null, // la planche ne donne pas de texte de présentation
    material: 'Molleton coton premium (420 g/m²)',
    camoLabel: 'Bordeaux, rouge sombre, ivoire', embroidery: 'Made With Love®',
    cut: 'Oversize',
    // « Détails techniques » de la planche
    details: ['Molleton coton 420 g/m²', 'Broderie haute densité', 'Zip métal signature', 'Poches zippées', 'Cordons de serrage ajustables', 'Élastiques renforcés (poignets, taille, chevilles)'],
    swatch: ['#5e131b', '#eddfce'],
    palette: { base: '#5c131b', lining: '#4b0f15', thread: '#eddfcf', tape: '#4b0f15', sheen: '#6e2a31', camo: { style: 'blob', seed: 37, bg: '#eedccd', c1: '#7f1c26', c2: '#3b0c11' } },
    views: [
      view('ws03-porte', 333, 979, 'Porté', 'Windbreaker Set Bordeaux / Ivoire porté de trois-quarts, bandes camouflage ivoire et bordeaux'),
      view('ws03-face', 230, 250, 'Veste, face', 'Veste Bordeaux / Ivoire de face, broderies ivoire'),
      view('ws03-dos', 250, 250, 'Veste, dos', 'Dos de la veste Bordeaux / Ivoire : grand cœur « Made With Love® »'),
      view('ws03-couronne', 317, 134, 'Couronne brodée', 'Couronne ivoire brodée sur la capuche bordeaux'),
      view('ws03-zip', 317, 134, 'Zip métal signature', 'Tirette en couronne du zip métal sur le molleton bordeaux'),
      view('ws03-script', 317, 111, 'Broderie « Petit Prince® »', 'Broderie ivoire « Petit Prince® » sur le molleton bordeaux'),
      view('ws03-coeur', 317, 164, 'Broderie haute densité', 'Cœur brodé ivoire « Made With Love® » sur le molleton bordeaux'),
      view('ws03-camo', 317, 141, 'Camouflage', 'Camouflage bordeaux, rouge sombre et ivoire'),
      view('ws03-matiere', 317, 183, 'Molleton coton premium', 'Molleton coton premium bordeaux'),
    ],
  },
  {
    id: 'pink-ivory', code: '04', name: 'Pink / Ivory', label: 'Rose / Ivoire', board: 'planche-ws-rose-ivoire',
    text: null, // la planche ne donne pas de texte de présentation
    material: 'Molleton coton premium (450 GSM)',
    camoLabel: 'Rose poudré, bordeaux clair, ivoire', embroidery: 'Made With Love & Petit Prince®',
    cut: 'Oversize',
    // « Détails & finitions » de la planche
    details: ['Broderie Made With Love® (dos)', 'Broderie Petit Prince® (poitrine)', 'Empiècements camouflage contrastés', 'Zip métal avec tirette couronne', 'Capuche doublée et ajustable', 'Taille élastique avec cordon de serrage', 'Poches zippées fonctionnelles', 'Finition bord-côte (poignets et taille)', 'Molleton coton premium (450 GSM)'],
    swatch: ['#e2aeb0', '#7e2230'],
    palette: { base: '#e3b0b2', lining: '#d9a0a4', thread: '#7d2130', tape: '#cf9a9d', sheen: '#f2d2d4', camo: { style: 'blob', seed: 53, bg: '#f2dfd9', c1: '#cd8d96', c2: '#8e3346' } },
    views: [
      view('ws04-porte', 339, 998, 'Porté', 'Windbreaker Set Rose / Ivoire porté de trois-quarts, broderies bordeaux'),
      view('ws04-face', 224, 269, 'Veste, face', 'Veste Rose / Ivoire de face, broderies bordeaux'),
      view('ws04-dos', 205, 269, 'Veste, dos', 'Dos de la veste Rose / Ivoire : grand cœur « Made With Love® »'),
      view('ws04-couronne', 333, 160, 'Couronne brodée', 'Couronne bordeaux brodée sur la capuche rose, bordure camouflage'),
      view('ws04-zip', 333, 157, 'Zip métal, tirette couronne', 'Tirette en couronne du zip métal sur le molleton rose'),
      view('ws04-script', 333, 141, 'Broderie « Petit Prince® »', 'Broderie bordeaux « Petit Prince® » sur le molleton rose'),
      view('ws04-coeur', 333, 173, 'Cœur « Made With Love® »', 'Cœur brodé bordeaux « Made With Love® » sur le molleton rose'),
      view('ws04-camo', 286, 307, 'Camouflage', 'Camouflage rose poudré, bordeaux clair et ivoire'),
      view('ws04-matiere', 196, 170, 'Molleton coton premium', 'Molleton coton premium rose'),
    ],
  },
];
export const colorway = (id) => COLORWAYS.find((c) => c.id === id) || COLORWAYS[0];

const boardOf = (file, alt) => ({ file, w: 1536, h: 1024, alt });
/** Fiche d'un coloris : champs dans l'ordre de la planche. */
const sheetOf = (cw) => [['Coloris', cw.label], ['Matière', cw.material], ['Camouflage', cw.camoLabel], ['Broderie', cw.embroidery], ['Coupe', cw.cut], ['Fermeture', 'Zip métal']];

export const PRODUCTS = [
  {
    id: 'windbreaker-set',
    name: 'Windbreaker Set',
    kicker: 'Drop 001 — Made With Love',
    category: 'ensemble',
    pieces: 'Veste / Pantalon',
    price: null, // à configurer (euros)
    colours: COLORWAYS.map((cw) => ({ id: cw.id, code: cw.code, name: cw.label, en: cw.name, hex: cw.swatch[0], accent: cw.swatch[1] })),
    sizes: ['S', 'M', 'L', 'XL'],
    sizesConfirmed: false,
    description: COLORWAYS[0].text,
    /** Construction commune aux quatre coloris, telle que décrite par les planches. */
    construction: [
      ['Capuche', 'Doublée et ajustable, couronne brodée, cordons à bloqueurs métal'],
      ['Fermeture', 'Zip métal avec tirette couronne'],
      ['Poches', 'Poches zippées (veste), poche passepoilée au dos (pantalon)'],
      ['Bandes', 'Bandes latérales camouflage, de l’encolure au poignet et le long de la jambe'],
      ['Finitions', 'Bord-côte aux poignets, à la taille et aux chevilles ; taille élastique avec cordon de serrage'],
      ['Broderies', 'Cœur « Made With Love® » (poitrine, dos, jambe), « Petit Prince® » (poitrine), cœurs sur les manches'],
    ],
    /** Coupe & dimensions de la planche Noir / Ivoire (taille L). */
    measures: {
      ref: 'L',
      source: 'planche Noir / Ivoire',
      groups: [
        ['Veste', [['Longueur', '72 cm'], ['Largeur', '68 cm'], ['Manches', '82 cm']]],
        ['Pantalon', [['Longueur', '110 cm'], ['Taille', 'élastique'], ['Largeur bas', '26 cm']]],
      ],
    },
    looks: Object.fromEntries(COLORWAYS.map((cw) => [cw.id, {
      text: cw.text,
      specs: sheetOf(cw),
      details: cw.details,
      views: cw.views,
      board: boardOf(cw.board, `Planche produit officielle du Windbreaker Set ${cw.label}, Drop 001`),
    }])),
    model: 'outfit',
    renders: { prefix: 'ens', views: ['face', 'trois-quarts', 'dos', 'profil'] },
  },
  {
    id: 'ny-plate-cap',
    name: 'NY Plate Cap',
    kicker: 'Drop 001 — Cap — Made With Love',
    category: 'accessoire',
    pieces: 'Casquette',
    price: null, // à configurer (euros)
    colours: [{ id: 'ivory-red', code: '01', name: 'Ivoire / Rouge', en: 'Ivory / Red', hex: '#e6dccd', accent: '#9b1b26' }],
    // « Fermeture : Snapback réglable » (planche) : une seule taille, réglable
    sizes: ['Unique'],
    sizesConfirmed: true,
    description: 'Casquette signature du Drop 001, conçue en continuité de l’ensemble Made With Love. Une pièce structurée alliant esprit streetwear, détails brodés et ADN Petit Prince®.',
    construction: [
      ['Face', 'Couronne et « Petit Prince® » brodés en relief, panneaux ivoire'],
      ['Côtés', 'Cœur « Made With Love® » brodé, panneaux camouflage'],
      ['Visière', 'Plate, camouflage'],
      ['Finitions', 'Bouton et œillets brodés rouges, fermeture snapback rouge'],
    ],
    looks: {
      'ivory-red': {
        text: null,
        specs: [['Coloris', 'Ivoire / Rouge'], ['Matière', 'Laine rasée premium (300 g/m²)'], ['Camouflage', 'Rouge, bordeaux, ivoire (visière & panneaux)'], ['Broderie', 'Made With Love & Petit Prince®'], ['Coupe', 'NY Plate (structurée)'], ['Fermeture', 'Snapback réglable']],
        // « Caractéristiques techniques » de la planche
        details: ['Laine rasée 300 g/m²', 'Structurée NY Plate', 'Snapback réglable', 'Broderies haute qualité'],
        views: [
          view('cap2-face', 621, 557, 'Face', 'Casquette de face : couronne et « Petit Prince® » brodés rouge en relief, visière camouflage'),
          view('cap2-trois-quarts', 316, 198, 'Trois-quarts', 'Casquette de trois-quarts, panneaux latéraux camouflage'),
          view('cap2-coeur-cote', 310, 173, 'Côté « Made With Love® »', 'Profil de la casquette : cœur « Made With Love® » brodé'),
          view('cap2-dos', 250, 198, 'Dos, snapback', 'Dos de la casquette, fermeture snapback rouge'),
          view('cap2-couronne', 301, 169, 'Couronne brodée', 'Couronne brodée rouge en relief sur la laine rasée ivoire'),
          view('cap2-coeur', 301, 173, 'Cœur « Made With Love® »', 'Cœur brodé rouge « Made With Love® »'),
          view('cap2-camo', 301, 122, 'Camouflage', 'Laine rasée camouflage rouge, bordeaux et ivoire'),
          view('cap2-visiere', 301, 163, 'Visière', 'Bord de la visière camouflage'),
          view('cap2-dessins', 794, 134, 'Dessins techniques', 'Dessins techniques : face, profil brodé, profil, dos snapback'),
        ],
        board: { file: 'planche-cap-camo-ivoire-rouge', w: 1535, h: 1024, alt: 'Planche produit officielle de la casquette du Drop 001' },
      },
    },
    model: 'cap',
    renders: { prefix: 'casquette', views: ['trois-quarts', 'face', 'profil', 'dos'] },
  },
];

export const byId = (id) => PRODUCTS.find((p) => p.id === id);
/** Coloris d'un produit (le premier si l'identifiant est inconnu). */
export const colourOf = (p, id) => p.colours.find((c) => c.id === id) || p.colours[0];
/** Textes, fiche, détails, vues et planche d'un coloris. */
export const lookOf = (p, id) => p.looks[colourOf(p, id).id];
export const textOf = (p, id) => lookOf(p, id).text || p.description;

/**
 * Points de détail de la fiche 3D (identifiants des modèles : outfit.js, cap-drop.js).
 * Textes tirés de la construction décrite par les planches ; `crop` : suffixes des vues de planche
 * qui montrent ce détail en gros plan (la première trouvée pour le coloris est affichée à côté du zoom 3D).
 */
export const HOTSPOTS = {
  outfit: [
    { id: 'script', label: 'Broderie « Petit Prince® »', text: () => '« Petit Prince® » brodé en relief sur la poitrine.', crop: ['script'] },
    { id: 'chest', label: 'Cœur « Made With Love® »', text: () => 'Cœur brodé « Made With Love® » sur la poitrine.', crop: ['coeur'] },
    { id: 'zip', label: 'Zip métal', text: () => 'Zip métal, tirette en forme de couronne.', crop: ['zip'] },
    { id: 'sleeve', label: 'Cœur de manche', text: () => 'Cœur brodé au trait sur la manche.', crop: [] },
    { id: 'pocket', label: 'Poche zippée', text: () => 'Poche zippée sur le devant de la veste.', crop: [] },
    { id: 'waist', label: 'Taille élastique', text: () => 'Taille élastique avec cordon de serrage à bloqueur.', crop: ['cordon'] },
    { id: 'band', label: 'Bande camouflage', text: (cw) => `Bande camouflage le long de la jambe et de la manche : ${cw.camoLabel.toLowerCase()}.`, crop: ['camo', 'matiere'] },
    { id: 'leg', label: 'Cœur de jambe', text: () => 'Cœur « Made With Love® » brodé sur la jambe.', crop: [] },
    { id: 'ankle', label: 'Bord-côte', text: () => 'Bord-côte aux chevilles, comme aux poignets.', crop: [] },
    { id: 'back', label: 'Grand cœur du dos', text: () => 'Grand cœur « Made With Love® » brodé au dos de la veste.', crop: ['coeur'] },
    { id: 'crown', label: 'Couronne de capuche', text: () => 'Couronne brodée sur la capuche.', crop: ['couronne', 'capuche'] },
    { id: 'hood', label: 'Capuche', text: () => 'Capuche doublée et ajustable, cordons à bloqueurs métal.', crop: ['capuche', 'cordon'] },
    { id: 'backpocket', label: 'Poche arrière', text: () => 'Poche passepoilée au dos du pantalon.', crop: [] },
  ],
  cap: [
    { id: 'script', label: '« Petit Prince® » brodé', text: () => '« Petit Prince® » brodé rouge en relief sur le devant.', crop: ['face'] },
    { id: 'crown', label: 'Couronne brodée', text: () => 'Couronne brodée en relief, bandeau à perles roses.', crop: ['couronne'] },
    { id: 'heart', label: 'Cœur « Made With Love® »', text: () => 'Cœur « Made With Love® » brodé sur le côté gauche.', crop: ['coeur-cote', 'coeur'] },
    { id: 'band', label: 'Camouflage', text: () => 'Laine rasée camouflage rouge, bordeaux et ivoire le long des coutures.', crop: ['camo'] },
    { id: 'visor', label: 'Visière NY Plate', text: () => 'Visière plate camouflage, coupe NY Plate structurée.', crop: ['visiere'] },
    { id: 'snapback', label: 'Snapback', text: () => 'Fermeture snapback réglable, patte rouge.', crop: ['dos'] },
    { id: 'button', label: 'Bouton et œillets', text: () => 'Bouton et œillets brodés rouges.', crop: [] },
  ],
};
/** Vue de planche (gros plan) d'un point de détail, pour un coloris donné. */
export const cropOf = (p, colourId, h) => {
  const views = lookOf(p, colourId).views;
  for (const s of h.crop) { const v = views.find((x) => x.file.endsWith(`-${s}`)); if (v) return v; }
  return null;
};

/**
 * Rendus 3D (tools/petit-prince/render-drop.mjs, depuis les modèles de la fiche) : vignettes,
 * cartes, panier, galerie HD et repli sans WebGL. Ratio 4:5, largeurs 640, 1200 et 1600.
 *   ens-<code coloris>-<vue>-<largeur>.webp ; casquette-<vue>-<largeur>.webp
 */
export const RENDER_WIDTHS = [640, 1200, 1600];
const VIEW_LABEL = { face: 'Face', 'trois-quarts': 'Trois-quarts', dos: 'Dos', profil: 'Profil' };
export function renderOf(p, colourId, v = p.renders.views[0], w = 640) {
  const c = colourOf(p, colourId);
  const file = p.model === 'outfit' ? `${p.renders.prefix}-${c.code}-${v}` : `${p.renders.prefix}-${v}`;
  return {
    src: (width = w) => `${DIR}${file}-${width}.webp`,
    label: VIEW_LABEL[v] || v,
    alt: `${p.name} ${c.name}, rendu 3D (${(VIEW_LABEL[v] || v).toLowerCase()})`,
  };
}

/* ------------------------------------------------------------------------------------------ */
/* Atelier (première expérience 3D : presse et portant), d'après les premières planches.       */
/* ------------------------------------------------------------------------------------------ */

/** Pièces suspendues au portant de l'atelier, dans l'ordre. */
export const RAIL_ITEMS = [
  { model: 'ws-jacket', product: 'windbreaker-set', label: 'Veste' },
  { model: 'ws-pants', product: 'windbreaker-set', label: 'Pantalon' },
  { model: 'cap', product: 'ny-plate-cap', label: 'Casquette' },
];

/**
 * Fiches des prototypes de l'atelier, d'après les premières planches (planche-windbreaker-set,
 * planche-ny-plate-cap) : textes, matières, détails et vues repris de ces planches. Ce sont les
 * premières versions des pièces ; le Drop 001 définitif est décrit par PRODUCTS (planches du 15/12).
 */
export const ATELIER = {
  'windbreaker-set': {
    description: BRAND.intro,
    specs: [['Matière', 'Nylon ripstop'], ['Finition', 'Déperlante'], ['Coupe', 'Oversize']],
    details: ['Capuche ajustable', 'Zip métallique siglé', 'Broderies avant / dos / capuche', 'Poches zippées', 'Bas et poignets élastiques', 'Pantalon coupe large'],
    views: [
      view('ws-ensemble', 466, 924, 'Ensemble', 'Premier Windbreaker Set ivoire porté : veste à capuche et pantalon large, passepoils rouges, « Made With Love » brodé le long de la jambe'),
      view('ws-veste-dos', 262, 258, 'Veste, dos', 'Dos de la première veste : « Made With Love® » brodé en rouge, couronne sur la capuche'),
      view('ws-pantalon', 200, 262, 'Pantalon', 'Premier pantalon large ivoire, passepoils rouges et cordon de serrage rouge'),
      view('ws-broderie', 292, 161, 'Broderie avant', 'Broderie rouge « Petit Prince® » sur le nylon ripstop ivoire'),
      view('ws-tirette', 292, 162, 'Zip siglé', 'Zip métallique et sa tirette en forme de couronne'),
      view('ws-couronne', 292, 167, 'Couronne brodée', 'Couronne brodée en rouge sur la capuche'),
      view('ws-matiere', 245, 221, 'Matière', 'Nylon ripstop ivoire, quadrillage de renfort'),
      view('ws-dessins', 325, 362, 'Dessins techniques', 'Dessins techniques de la première veste et du premier pantalon, face et dos'),
    ],
    board: { file: 'planche-windbreaker-set', w: 1536, h: 1024, alt: 'Première planche du Windbreaker Set, Drop 001' },
    models: [['ws-jacket', 'Veste'], ['ws-pants', 'Pantalon']],
  },
  'ny-plate-cap': {
    description: 'Casquette siglée du Drop 001, inspirée de la coupe iconique NY Plate. Une silhouette structurée et intemporelle, sans attache, alliant authenticité streetwear et identité Petit Prince®.',
    specs: [['Matière', 'Coton twill'], ['Finition', 'Brodée'], ['Coupe', 'NY Plate']],
    details: ['Coupe NY Plate (fitted)', '6 panneaux structurés', 'Visière plate', 'Broderie latérale (gauche)', 'Broderie latérale (droite)', 'Œillets contrastés', 'Coton twill épais 300 g/m²'],
    views: [
      view('cap-face', 476, 408, 'Face', 'Première NY Plate Cap ivoire de face : visière plate surpiquée, œillets et bouton rouges'),
      view('cap-cote-petit-prince', 262, 132, 'Côté « Petit Prince® »', 'Profil de la première casquette, « Petit Prince® » brodé en relief rouge'),
      view('cap-cote-made-with-love', 258, 146, 'Côté « Made with Love »', 'Profil opposé, « Made with Love » brodé en relief rouge'),
      view('cap-dos', 226, 170, 'Dos', 'Dos de la première casquette, sans attache'),
      view('cap-broderie', 228, 184, 'Broderie', 'Gros plan de la broderie rouge en relief sur le twill'),
      view('cap-twill', 228, 190, 'Twill', 'Gros plan du coton twill ivoire'),
      view('cap-oeillet', 228, 193, 'Œillet', 'Œillet brodé rouge contrasté'),
      view('cap-matiere', 245, 224, 'Matière', 'Coton twill épais'),
      view('cap-dessins', 676, 150, 'Dessins techniques', 'Dessins techniques de la première casquette : face, deux profils brodés, dos'),
    ],
    board: { file: 'planche-ny-plate-cap', w: 1280, h: 1120, alt: 'Première planche de la NY Plate Cap, Drop 001' },
    models: [['cap', 'Casquette']],
  },
};

/** Rendus des pièces de l'atelier (premières planches). Largeurs 640 et 1200, ratio 4:5. */
export const RENDERS = {
  'ws-jacket': { file: 'rendu-veste', alt: 'Veste du premier Windbreaker Set, rendu 3D : nylon ripstop ivoire, passepoils rouges, broderie « Petit Prince® »' },
  'ws-pants': { file: 'rendu-pantalon', alt: 'Pantalon du premier Windbreaker Set, rendu 3D : « Made With Love » brodé le long de la jambe' },
  cap: { file: 'rendu-casquette', alt: 'Première NY Plate Cap, rendu 3D de trois-quarts : « Petit Prince® » brodé en relief sur le côté' },
};
export const renderSrc = (model, w = 640) => `${DIR}${RENDERS[model].file}-${w}.webp`;
/** Vue de la boutique 3D (affiche pendant le chargement et repli sans WebGL). */
export const POSTER = {
  wide: [`${DIR}boutique-960.webp`, `${DIR}boutique-1920.webp`],
  tall: [`${DIR}boutique-mobile-640.webp`, `${DIR}boutique-mobile-1080.webp`],
};

/**
 * Boutique Shopify de la marque : identifiant de variante (gid://shopify/ProductVariant/…) par sku.
 * Vide tant que les produits ne sont pas créés dans Shopify : aucun bouton de commande n'est affiché.
 * Exemple : 'windbreaker-set:black-ivory:M': 'gid://shopify/ProductVariant/1234567890'
 */
export const SHOPIFY = { variants: {} };

const EUR = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 2, minimumFractionDigits: 0 });
/** Prix affiché : chiffré s'il est configuré, sinon mention honnête. */
export const euro = (n) => (Number.isFinite(n) ? EUR.format(n) : 'Prix au lancement');
export const hasPrice = (p) => Number.isFinite(p?.price);
export const sku = (p, colourId, size) => `${p.id}:${colourId}:${size}`;

/** Chemins d'une vue de planche (×1 et ×2) et srcset correspondant. */
export const viewSrc = (v, scale = 1) => `${DIR}${v.file}-${v.w * scale}.webp`;
export const boardSrc = (b, w) => `${DIR}${b.file}-${w}.webp`;
export const BOARD_WIDTHS = (b) => [800, Math.min(1600, b.w)];
