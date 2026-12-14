/**
 * PETIT PRINCE — Collection 01 « Alliage » (marque fictive imaginée par NM Design).
 * Prix fictifs, fixés pour le concept ; aucune vente réelle.
 * Les mesures viennent des patrons utilisés pour la simulation 3D (tools/petit-prince/patterns.mjs) :
 * ce que montrent les visuels correspond aux cotes annoncées.
 *
 * Prêt pour Shopify : chaque variante a un identifiant stable (sku) ; brancher une vraie
 * boutique consiste à associer ces sku aux identifiants de variantes Shopify (voir cart.js).
 */

export const BRAND = {
  name: 'PETIT PRINCE',
  signature: 'Brut, poli, porté.',
  manifesto: 'Ce qui tient tout.',
  collection: 'Collection 01 — Alliage',
};

export const CATEGORIES = [
  { id: 'tout', label: 'Tout' },
  { id: 'hauts', label: 'Hauts' },
  { id: 'bas', label: 'Bas' },
  { id: 'ensembles', label: 'Ensembles' },
  { id: 'accessoires', label: 'Accessoires' },
];

const APPAREL = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

export const PRODUCTS = [
  {
    id: 'pp01',
    ref: 'PP-01',
    name: 'Hoodie Coulée',
    category: 'hauts',
    price: 190,
    model: 'hoodie',
    colours: [
      { id: 'fonderie', name: 'Fonderie', hex: '#151517', views: ['face', 'trois-quarts', 'dos', 'detail'] },
      { id: 'zinc', name: 'Zinc', hex: '#6a6f76', views: ['face', 'trois-quarts'] },
    ],
    sizes: APPAREL,
    tagline: 'Le sweat de base, coulé d\'un bloc.',
    description: 'Molleton gratté épais, coupe ample à épaules tombantes, capuche doublée tenue par deux œillets en zamak. L\'inscription PETIT PRINCE est imprimée en effet chrome, à plat sur la poitrine, comme une plaque.',
    materials: '100 % coton biologique, molleton gratté 480 g/m². Bord-côtes coton 2×2. Œillets et ferrets en zamak, finition chrome.',
    features: [
      'Capuche doublée, cordons plats ferrés de chrome',
      'Poche kangourou à ouvertures en biais',
      'Bord-côtes de 6,5 cm aux poignets et à l\'ourlet',
      'Impression chromée PETIT PRINCE, 22 cm',
      'Étiquette tissée au dos de l\'encolure',
    ],
    care: 'Lavage à 30 °C sur l\'envers. Pas de sèche-linge. Repassage doux, jamais sur l\'impression.',
    measures: { size: 'M', rows: [['Largeur poitrine', '62 cm'], ['Longueur dos', '73,5 cm'], ['Longueur de manche', '60 cm'], ['Tour de poignet', '27 cm']] },
    pairs: ['pp03', 'pp06', 'pp04'],
  },
  {
    id: 'pp02',
    ref: 'PP-02',
    name: 'Ensemble technique Laminoir',
    category: 'ensembles',
    price: 480,
    model: 'windbreaker',
    colours: [
      { id: 'graphite', name: 'Graphite', hex: '#25272b', views: ['face', 'trois-quarts', 'dos', 'detail', 'bas-face', 'bas-trois-quarts'] },
    ],
    sizes: APPAREL,
    tagline: 'Coupe-vent et pantalon, laminés ensemble.',
    description: 'Un coupe-vent à capuche en nylon ripstop, demi-zip sous la gorge, barré d\'une bande argent réfléchissante ; et son pantalon de survêtement à bandes latérales. Vendus ensemble, pensés comme une seule pièce.',
    materials: 'Nylon ripstop déperlant 70 deniers, doublure filet. Bandes argent réfléchissantes. Fermeture à dents métal, tirette et ferrets en zamak.',
    features: [
      'Demi-zip, tirette chromée',
      'Capuche à cordon, ferrets chromés',
      'Bande argent réfléchissante poitrine et dos',
      'Pantalon à bandes latérales argent et chevilles côtelées',
      'Vendu en ensemble : coupe-vent et pantalon',
    ],
    care: 'Lavage à 30 °C, fermeture remontée. Séchage à plat. Ne pas repasser les bandes réfléchissantes.',
    measures: { size: 'M', rows: [['Largeur poitrine (veste)', '63 cm'], ['Longueur de manche', '62 cm'], ['Tour de taille (pantalon)', '84 cm, élastiqué'], ['Entrejambe', '78 cm']] },
    pairs: ['pp06', 'pp04', 'pp01'],
  },
  {
    id: 'pp03',
    ref: 'PP-03',
    name: 'Pantalon Étau',
    category: 'bas',
    price: 210,
    model: 'pants',
    colours: [
      { id: 'graphite', name: 'Graphite', hex: '#2e3034', views: ['face', 'trois-quarts', 'dos', 'detail'] },
      { id: 'fonderie', name: 'Fonderie', hex: '#151517', views: ['face', 'trois-quarts'] },
    ],
    sizes: ['28', '30', '32', '34', '36'],
    tagline: 'Le cargo serré comme dans un étau.',
    description: 'Toile sergée épaisse, genoux découpés et surpiqués, poches cargo à rabat. Une coupe droite qui tient debout toute seule, et un bouton en zamak frappé à la taille.',
    materials: 'Toile de coton sergé 340 g/m², surpiqûres doubles ton sur ton. Bouton et rivets en zamak.',
    features: [
      'Poches cargo à rabat',
      'Genoux articulés, découpes surpiquées',
      'Poches italiennes et poches dos',
      'Braguette zippée, bouton en zamak',
    ],
    care: 'Lavage à 40 °C sur l\'envers. Séchage à l\'air libre.',
    measures: { size: '32', rows: [['Tour de taille', '84 cm'], ['Entrejambe', '78 cm'], ['Largeur bas de jambe', '21 cm']] },
    pairs: ['pp01', 'pp05', 'pp06'],
  },
  {
    id: 'pp04',
    ref: 'PP-04',
    name: 'T-shirt Plaqué',
    category: 'hauts',
    price: 85,
    model: 'tee',
    colours: [
      { id: 'fonderie', name: 'Fonderie', hex: '#141416', views: ['face', 'trois-quarts', 'dos', 'detail'] },
      { id: 'craie', name: 'Craie', hex: '#e7e4dd', views: ['face', 'trois-quarts'] },
    ],
    sizes: APPAREL,
    tagline: 'Un jersey lourd, plaqué chrome.',
    description: 'Jersey de coton épais à col bord-côte, coupe droite. Le logo PETIT PRINCE traverse la poitrine en impression chromée : il accroche la lumière comme une pièce de métal.',
    materials: 'Jersey de coton peigné 260 g/m², col bord-côte. Impression effet chrome.',
    features: [
      'Coupe droite, épaules légèrement tombantes',
      'Impression chromée PETIT PRINCE, 36 cm',
      'Double surpiqûre à l\'ourlet et aux manches',
      'Étiquette tissée au dos',
    ],
    care: 'Lavage à 30 °C sur l\'envers. Pas de sèche-linge. Repassage sur l\'envers.',
    measures: { size: 'M', rows: [['Largeur poitrine', '58 cm'], ['Longueur dos', '74,5 cm'], ['Longueur de manche', '23 cm']] },
    pairs: ['pp03', 'pp05', 'pp06'],
  },
  {
    id: 'pp05',
    ref: 'PP-05',
    name: 'Veste Tôle',
    category: 'hauts',
    price: 420,
    model: 'jacket',
    colours: [
      { id: 'zinc', name: 'Zinc', hex: '#5f646b', views: ['face', 'trois-quarts', 'dos', 'detail'] },
      { id: 'fonderie', name: 'Fonderie', hex: '#18191b', views: ['face', 'trois-quarts'] },
    ],
    sizes: APPAREL,
    tagline: 'Matelassée comme une tôle ondulée.',
    description: 'Une doudoune légère en nylon mat, matelassée en bandes horizontales régulières, col montant zippé jusqu\'au menton. La tirette en zamak est la seule pièce brillante.',
    materials: 'Nylon mat 40 deniers, rembourrage synthétique recyclé, doublure nylon. Fermeture à dents métal, tirette en zamak.',
    features: [
      'Matelassage horizontal de 6 cm',
      'Col montant zippé jusqu\'en haut',
      'Fermeture métal, tirette chromée',
      'Doublure nylon',
    ],
    care: 'Lavage à 30 °C en cycle délicat. Séchage en machine à basse température avec deux balles pour regonfler.',
    measures: { size: 'M', rows: [['Largeur poitrine', '62 cm'], ['Longueur dos', '72,5 cm'], ['Longueur de manche', '61 cm']] },
    pairs: ['pp03', 'pp04', 'pp06'],
  },
  {
    id: 'pp06',
    ref: 'PP-06',
    name: 'Sac Poinçon',
    category: 'accessoires',
    price: 140,
    model: 'bag',
    colours: [
      { id: 'fonderie', name: 'Fonderie', hex: '#111214', views: ['face', 'trois-quarts', 'detail'] },
    ],
    sizes: ['Unique'],
    tagline: 'La sacoche marquée au poinçon.',
    description: 'Une sacoche bandoulière en nylon ripstop, rembourrée, bordée de passepoils. Sur la face, une plaque en zamak brossé, poinçonnée PETIT PRINCE comme une pièce d\'orfèvrerie. Sangle tissée réglable, deux mousquetons chromés.',
    materials: 'Nylon ripstop 210 deniers, passepoils. Plaque en zamak brossé poinçonnée. Sangle tissée de 26 mm, boucle et mousquetons chromés.',
    features: [
      'Compartiment principal zippé',
      'Poche avant zippée',
      'Plaque PETIT PRINCE poinçonnée',
      'Sangle réglable et amovible, deux mousquetons',
    ],
    care: 'Nettoyage à l\'éponge humide. Ne pas laver en machine.',
    measures: { size: 'Unique', rows: [['Dimensions', '25 × 16,5 × 7,5 cm'], ['Largeur de sangle', '2,6 cm']] },
    pairs: ['pp01', 'pp02', 'pp04'],
  },
];

/** Quincaillerie du hero : les huit pièces de métal de la collection. */
export const HARDWARE = [
  { id: 'oeillet', name: 'Œillet', where: 'Capuche du Hoodie Coulée' },
  { id: 'ferret', name: 'Ferret', where: 'Bouts de cordons' },
  { id: 'stop-cordon', name: 'Stop-cordon', where: 'Capuche du Laminoir' },
  { id: 'bouton-pression', name: 'Bouton-pression', where: 'Rabats du Pantalon Étau' },
  { id: 'tirette', name: 'Tirette', where: 'Fermeture de la Veste Tôle' },
  { id: 'mousqueton', name: 'Mousqueton', where: 'Sangle du Sac Poinçon' },
  { id: 'anneau-brise', name: 'Anneau brisé', where: 'Porte-clés du sac' },
  { id: 'chaine-a-billes', name: 'Chaîne à billes', where: 'Étiquette de la collection' },
];

export const byId = (id) => PRODUCTS.find((p) => p.id === id);
export const euro = (n) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);
export const sku = (p, colourId, size) => `${p.ref}-${colourId.toUpperCase()}-${size}`;

/** Chemin d'un visuel produit (relatif à la racine du site). */
export const shot = (p, colourId, view, w = 1200) => `media/works/petit-prince/produits/${p.id}-${colourId}-${view}-${w}.webp`;
