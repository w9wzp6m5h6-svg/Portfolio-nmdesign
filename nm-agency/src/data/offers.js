/**
 * Les quatre offres NM Agency.
 *
 * ⚠ TARIFS PROPOSÉS, À VALIDER PAR NOAH AVANT PUBLICATION.
 * Ils ne sont affichés comme « à valider » tant que `PRICES_VALIDATED` vaut false.
 * Pour changer un prix : modifier `from` (nombre, en euros) ; tout l'affichage suit.
 *
 * Base de calcul (hypothèses, à confirmer) :
 *  - taux journalier de référence ~ 350 € (indépendant, Côte d'Azur, positionnement premium débutant) ;
 *  - Essential ≈ 2,5 jours (DA + maquette + intégration + mise en ligne) ;
 *  - Signature ≈ 7 jours (DA avancée, multipage, interactions, + Shopify en option) ;
 *  - Clip ≈ 1 jour de tournage + 2,5 jours de préparation et post-production ;
 *  - Cinematic ≈ 1 jour de tournage + 1,5 jour de préproduction + 4 jours de post-production.
 *  Location de matériel, lieux, figurants, musique sous licence : hors forfait, chiffrés au devis.
 *  Régime de TVA : à préciser (mention à ajouter selon le statut).
 */

export const PRICES_VALIDATED = false;

export const offers = [
  {
    id: '01',
    family: 'web',
    name: 'Digital Essential',
    tagline: 'Une présence digitale professionnelle.',
    from: 890,
    delay: '2 à 3 semaines',
    includes: [
      'Direction artistique',
      'Design UI/UX',
      'Site vitrine, jusqu’à 5 pages adaptées à l’activité',
      'Responsive ordinateur, tablette et mobile',
      'Intégration du contenu fourni',
      'Optimisation technique de base et SEO initial',
      'Mise en ligne et prise en main',
    ],
    limits: ['2 séries de retours sur la maquette', 'Textes et images fournis par le client', 'Nom de domaine et hébergement à la charge du client'],
    options: [['Page supplémentaire', 120], ['Rédaction des textes', 'sur devis'], ['Suivi mensuel', 'dès 49 € / mois']],
  },
  {
    id: '02',
    family: 'web',
    name: 'Digital Signature',
    tagline: 'Une expérience digitale premium, sur mesure.',
    from: 2400,
    delay: '4 à 6 semaines',
    includes: [
      'Direction artistique avancée',
      'Design UI/UX sur mesure',
      'Site multipage',
      'Animations et interactions personnalisées',
      'Intégration e-commerce selon le projet (Shopify si nécessaire)',
      'Expérience utilisateur avancée',
      'Optimisation technique, responsive et SEO initial',
      'Mise en ligne',
    ],
    limits: ['Jusqu’à 10 pages', '3 séries de retours', 'Shopify : jusqu’à 20 produits intégrés'],
    options: [['Boutique Shopify complète', 'dès 900 €'], ['Scène 3D / WebGL', 'sur devis'], ['Version anglaise', 'dès 350 €']],
  },
  {
    id: '03',
    family: 'video',
    name: 'Clip Session',
    tagline: 'La réalisation d’un clip musical.',
    from: 1200,
    delay: '3 à 4 semaines',
    includes: [
      'Échange créatif et compréhension du morceau',
      'Direction artistique et concept visuel',
      'Préparation du tournage',
      'Réalisation et captation vidéo',
      'Montage et étalonnage',
      'Sound design et finitions',
      'Export adapté aux plateformes',
    ],
    limits: ['1 jour de tournage, 1 à 2 lieux', 'Morceau jusqu’à 4 minutes', '2 séries de retours sur le montage', 'Livrables : clip 16:9 + 1 teaser vertical'],
    options: [['Jour de tournage supplémentaire', 'dès 450 €'], ['Teaser vertical supplémentaire', 90], ['Location de matériel spécifique', 'au réel']],
  },
  {
    id: '04',
    family: 'video',
    name: 'Cinematic Production',
    tagline: 'Publicités, films de marque, films promotionnels.',
    from: 2800,
    delay: '4 à 8 semaines',
    includes: [
      'Concept et storytelling',
      'Direction artistique',
      'Préproduction (repérages, découpage, planning)',
      'Réalisation et captation',
      'Montage avancé et étalonnage',
      'Sound design',
      'Déclinaisons de formats',
    ],
    limits: ['1 jour de tournage', 'Film principal jusqu’à 60 s', '3 formats livrés (16:9, 9:16, 1:1)', '3 séries de retours'],
    options: [['Jour de tournage supplémentaire', 'dès 550 €'], ['Musique originale ou sous licence', 'sur devis'], ['Version 4K master', 150]],
  },
];

export const eur = (v) => (typeof v === 'number' ? `${v.toLocaleString('fr-FR').replace(/\s/g, '\u00a0')}\u00a0€` : v);
