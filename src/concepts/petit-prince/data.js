/**
 * PETIT PRINCE® — Drop 001 « Made With Love ».
 *
 * Source : les deux planches produits officielles fournies par Noah (tools/petit-prince/planches).
 * Tous les textes descriptifs, matières, finitions, coupes et détails techniques en sont repris
 * mot pour mot ; rien n'est ajouté.
 *
 * À CONFIGURER (non fournis par les planches, donc non inventés) :
 *   - price : prix en euros. null = « prix communiqué au lancement » ; le panier n'affiche
 *     alors pas de total chiffré.
 *   - sizes : grille de tailles. Les grilles ci-dessous sont INDICATIVES (sizesConfirmed: false) :
 *     le site le signale à côté du choix de taille tant qu'elles ne sont pas confirmées.
 *
 * Prêt pour Shopify : chaque variante (produit × coloris × taille) a une clé stable (sku) ;
 * brancher la vraie boutique consiste à associer ces clés aux variantes Shopify (SHOPIFY.variants
 * ci-dessous) : le bouton de commande n'apparaît que lorsque chaque ligne du panier a sa variante.
 */

export const BRAND = {
  name: 'PETIT PRINCE®',
  drop: 'Drop 001',
  line: 'Made With Love',
  // texte de la planche Windbreaker Set
  intro: 'Première collection de Petit Prince®, entre héritage sensible et culture contemporaine. Des pièces conçues comme des essentiels, où chaque détail raconte une histoire d\'amour, d\'identité et de liberté.',
};

export const COLOURS = { ivoire: '#E9DFCF', bordeaux: '#941F2B', noir: '#080808', metal: '#777777' };

const DIR = 'media/works/petit-prince/drop001/';
/** Vue extraite d'une planche : nom de fichier, largeur d'origine (×1, ×2 disponibles), ratio. */
const view = (file, w, h, label, alt) => ({ file, w, h, label, alt });

export const PRODUCTS = [
  {
    id: 'windbreaker-set',
    name: 'Windbreaker Set',
    kicker: 'Drop 001 — Made With Love',
    category: 'ensemble',
    pieces: 'Veste / Pantalon',
    price: null, // à configurer (euros)
    colours: [{ id: 'ivoire', name: 'Ivoire — Rouge', hex: COLOURS.ivoire, accent: COLOURS.bordeaux }],
    sizes: ['S', 'M', 'L', 'XL'],
    sizesConfirmed: false,
    description: BRAND.intro,
    specs: [['Matière', 'Nylon ripstop'], ['Finition', 'Déperlante'], ['Coupe', 'Oversize']],
    details: [
      'Capuche ajustable',
      'Zip métallique siglé',
      'Broderies avant / dos / capuche',
      'Poches zippées',
      'Bas et poignets élastiques',
      'Pantalon coupe large',
    ],
    views: [
      view('ws-ensemble', 466, 924, 'Ensemble', 'Windbreaker Set ivoire porté : veste à capuche et pantalon large, passepoils rouges, « Made With Love » brodé le long de la jambe'),
      view('ws-veste-dos', 262, 258, 'Veste, dos', 'Dos de la veste : « Made With Love® » brodé en rouge, couronne sur la capuche'),
      view('ws-pantalon', 200, 262, 'Pantalon', 'Pantalon large ivoire, passepoils rouges et cordon de serrage rouge'),
      view('ws-broderie', 292, 161, 'Broderie avant', 'Broderie rouge « Petit Prince® » sur le nylon ripstop ivoire'),
      view('ws-tirette', 292, 162, 'Zip siglé', 'Zip métallique et sa tirette en forme de couronne'),
      view('ws-couronne', 292, 167, 'Couronne brodée', 'Couronne brodée en rouge sur la capuche'),
      view('ws-matiere', 245, 221, 'Matière', 'Nylon ripstop ivoire, quadrillage de renfort'),
      view('ws-dessins', 325, 362, 'Dessins techniques', 'Dessins techniques de la veste et du pantalon, face et dos'),
    ],
    board: { file: 'planche-windbreaker-set', w: 1536, h: 1024, alt: 'Planche produit officielle du Windbreaker Set, Drop 001' },
    // modèles 3D (vêtements cousus et drapés en simulation, textures d'après la planche)
    models: [['ws-jacket', 'Veste'], ['ws-pants', 'Pantalon']],
  },
  {
    id: 'ny-plate-cap',
    name: 'NY Plate Cap',
    kicker: 'Drop 001 — Cap',
    category: 'accessoire',
    pieces: 'Casquette',
    price: null, // à configurer (euros)
    colours: [{ id: 'ivoire', name: 'Ivoire — broderies rouges', hex: COLOURS.ivoire, accent: COLOURS.bordeaux }],
    // coupe fitted (sans attache) : grille en tour de tête, à confirmer
    sizes: ['55 cm', '56 cm', '57 cm', '58 cm', '59 cm', '60 cm', '61 cm'],
    sizesConfirmed: false,
    // texte de la planche NY Plate Cap
    description: 'Casquette siglée du Drop 001, inspirée de la coupe iconique NY Plate. Une silhouette structurée et intemporelle, sans attache, alliant authenticité streetwear et identité Petit Prince®.',
    specs: [['Matière', 'Coton twill'], ['Finition', 'Brodée'], ['Coupe', 'NY Plate']],
    details: [
      'Coupe NY Plate (fitted)',
      '6 panneaux structurés',
      'Visière plate',
      'Broderie latérale (gauche)',
      'Broderie latérale (droite)',
      'Œillets contrastés',
      'Coton twill épais 300 g/m²',
    ],
    views: [
      view('cap-face', 476, 408, 'Face', 'NY Plate Cap ivoire de face : visière plate surpiquée, œillets et bouton rouges'),
      view('cap-cote-petit-prince', 262, 132, 'Côté « Petit Prince® »', 'Profil de la casquette, « Petit Prince® » brodé en relief rouge'),
      view('cap-cote-made-with-love', 258, 146, 'Côté « Made with Love »', 'Profil opposé, « Made with Love » brodé en relief rouge'),
      view('cap-dos', 226, 170, 'Dos', 'Dos de la casquette, sans attache'),
      view('cap-broderie', 228, 184, 'Broderie', 'Gros plan de la broderie rouge en relief sur le twill'),
      view('cap-twill', 228, 190, 'Twill', 'Gros plan du coton twill ivoire'),
      view('cap-oeillet', 228, 193, 'Œillet', 'Œillet brodé rouge contrasté'),
      view('cap-matiere', 245, 224, 'Matière', 'Coton twill épais'),
      view('cap-dessins', 676, 150, 'Dessins techniques', 'Dessins techniques : face, deux profils brodés, dos'),
    ],
    board: { file: 'planche-ny-plate-cap', w: 1280, h: 1120, alt: 'Planche produit officielle de la NY Plate Cap, Drop 001' },
    models: [['cap', 'Casquette']],
  },
];

export const byId = (id) => PRODUCTS.find((p) => p.id === id);

/** Pièces suspendues au portant de la boutique 3D, dans l'ordre. */
export const RAIL_ITEMS = [
  { model: 'ws-jacket', product: 'windbreaker-set', label: 'Veste' },
  { model: 'ws-pants', product: 'windbreaker-set', label: 'Pantalon' },
  { model: 'cap', product: 'ny-plate-cap', label: 'Casquette' },
];

/**
 * Rendus 3D des pièces (tools/petit-prince/render.mjs, depuis les mêmes modèles que la boutique) :
 * images de repli sans WebGL, vignettes du panier et des cartes. Largeurs 640 et 1200, ratio 4:5.
 */
export const RENDERS = {
  'ws-jacket': { file: 'rendu-veste', alt: 'Veste du Windbreaker Set, rendu 3D : nylon ripstop ivoire, passepoils rouges, broderie « Petit Prince® »' },
  'ws-pants': { file: 'rendu-pantalon', alt: 'Pantalon du Windbreaker Set, rendu 3D : « Made With Love » brodé le long de la jambe' },
  cap: { file: 'rendu-casquette', alt: 'NY Plate Cap, rendu 3D de trois-quarts : « Petit Prince® » brodé en relief sur le côté' },
};
export const renderSrc = (model, w = 640) => `${DIR}${RENDERS[model].file}-${w}.webp`;
export const RENDER_WIDTHS = [640, 1200];
/** Vue de la boutique 3D (affiche pendant le chargement et repli sans WebGL). */
export const POSTER = {
  wide: [`${DIR}boutique-960.webp`, `${DIR}boutique-1920.webp`],
  tall: [`${DIR}boutique-mobile-640.webp`, `${DIR}boutique-mobile-1080.webp`],
};

/**
 * Boutique Shopify de la marque : identifiant de variante (gid://shopify/ProductVariant/…) par sku.
 * Vide tant que les produits ne sont pas créés dans Shopify : aucun bouton de commande n'est affiché.
 * Exemple : 'windbreaker-set:ivoire:M': 'gid://shopify/ProductVariant/1234567890'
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
