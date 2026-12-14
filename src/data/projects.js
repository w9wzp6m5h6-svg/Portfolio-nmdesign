/**
 * Projets.
 *  - `real: true`  → projet réel (mis en avant, séparé des concepts)
 *  - sinon        → concept personnel ou exploration, jamais présenté comme une commande client
 *  - `selected`   → apparaît dans la sélection de l'accueil (toute la liste est sur la page Projets)
 *  - `tags`       → filtres de la page Projets : real, web, 3d, identity
 *  - `card`       → visuel des vignettes (écran du site) ; à défaut, `cover`
 *
 * Chaque projet a son propre thème (couleurs, traitement du titre) et sa propre
 * suite de blocs : deux études de cas ne partagent jamais la même mise en page.
 */

import { asset } from '../core/asset.js';

const L = [800, 1400, 2200]; // rendus paysage
const P = [800, 1400];       // rendus portrait
const M = [800];             // captures mobile
const D = [800, 1400];       // captures desktop

/** Image responsive */
const img = (project, name, ratio, widths = L, alt = '') => ({
  src: asset(`media/works/${project}/${name}-${widths[Math.min(1, widths.length - 1)]}.webp`),
  srcset: widths.map((w) => `${asset(`media/works/${project}/${name}-${w}.webp`)} ${w}w`).join(', '),
  ratio,
  alt,
});

/** Vignette du showcase (image d'un projet, sans légende : décorative à côté du visuel principal) */
const t = (project, name, widths = L) => img(project, name, '16 / 10', widths, '');

export const projects = [
  /* ------------------------------------------------------------------ */
  /* Projet réel                                                         */
  /* ------------------------------------------------------------------ */
  {
    slug: 'cynthia-rimo',
    tags: ['real', 'web'], // filtres de la page Projets
    selected: true, // affiché sur l'accueil
    real: true,
    num: '01',
    title: 'Cynthia Rimo',
    subtitle: 'Conception et développement d’une expérience digitale immersive pour une galerie d’art contemporain',
    category: 'Art & Digital Experience',
    status: 'Projet réel — en ligne',
    layout: 'feature',
    // le vrai site, en ligne sur Shopify (thème sur mesure, 16 œuvres en vente — vérifié le 04/12/2026)
    liveUrl: 'https://cynthirimo.myshopify.com/',
    // la version HTML autonome livrée (fichier d'origine non modifié), explorable dans un cadre isolé
    site: 'lempreinte/index.html',
    heroPlain: true, // en-tête typographique : la couverture du site (qui porte déjà le nom) suit juste en dessous
    cover: img('rimo', 'rimo_live_d', '16 / 10', L, 'Le site en ligne de Cynthia Rimo : son nom en très grand et une œuvre pop art au centre'),
    card: img('rimo', 'rimo_live_d', '16 / 10', L, 'Accueil du site de Cynthia Rimo, en ligne sur Shopify'),
    coverPos: '50% 50%',
    showcase: { layout: 'live', thumbs: [t('rimo', 'rimo_live_oeuvres', D), t('rimo', 'rimo_live_oeuvre', D), t('rimo', 'rimo_live_collectif', D), t('rimo', 'rimo_salle')] },
    theme: { bg: '#f6f3ee', fg: '#141414', muted: '#6f6a63', line: 'rgb(20 20 20 / 0.14)', accent: '#d01d2b', title: 'gallery', light: true },
    meta: [
      ['Type', 'Projet réel'],
      ['Pour', 'Cynthia Rimo — artiste plasticienne, L’Empreinte Art Gallery, Valbonne'],
      ['Ma contribution', 'Direction artistique digitale, design UX/UI, développement HTML, CSS et JavaScript'],
      ['E-commerce', 'Thème Shopify sur mesure, 16 œuvres en vente'],
      ['En ligne', 'cynthirimo.myshopify.com'],
    ],
    lead: "Conception et développement d'une expérience digitale immersive pour une galerie d'art contemporain. Pour Cynthia Rimo, artiste plasticienne, présidente du Collectif Culotté et directrice de L’Empreinte à Valbonne, j'ai conçu un site pensé comme une visite : on entre dans son univers, on s'approche des œuvres, et l'on acquiert une toile en quelques gestes, sur la boutique.",
    blocks: [
      { type: 'image', size: 'full', src: img('rimo', 'rimo_live_d', '16 / 10', L, 'L’accueil du site en ligne : le nom de Cynthia Rimo en très grand et une œuvre pop art'), caption: 'L’accueil du site en ligne : le nom de l’artiste, une œuvre, et trois portes d’entrée vers la galerie, le collectif et L’Empreinte.' },
      { type: 'concept', url: 'https://cynthirimo.myshopify.com/', kicker: 'Le site en ligne', title: 'Cynthia Rimo, en ligne.', text: 'La galerie et sa boutique : seize œuvres originales, leurs fiches, la sélection, le panier et le paiement sécurisé par Shopify. Le site s’ouvre dans un nouvel onglet.', cta: 'View live project' },
      { type: 'statement', text: 'Le site devait vendre des œuvres, pas seulement présenter une artiste.' },
      { type: 'text', kicker: 'Le problème', title: 'De la vitrine au parcours.', body: "Sur beaucoup de sites de galerie, les œuvres défilent comme un catalogue : petites, toutes identiques, sans format ni contexte. Or un tableau s'achète quand on peut s'en approcher, comprendre ses dimensions et l'imaginer chez soi. L'enjeu : recréer ce rapport physique à l'écran, puis rendre la prise de contact immédiate." },
      { type: 'screens', desktop: img('rimo', 'rimo_live_oeuvres', '16 / 10', D, 'Les œuvres, version ordinateur'), mobile: img('rimo', 'rimo_live_m', '9 / 19.5', M, 'L’accueil du site, version téléphone'), caption: 'Sur ordinateur, les seize œuvres et leurs collections, Affranchie et Forever Pop ; sur téléphone, l’accueil recomposé.' },
      { type: 'text', kicker: 'Direction artistique', title: 'Laisser la place à la peinture.', body: "Les œuvres de Cynthia Rimo sont saturées, graphiques, pleines de matière. L'interface fait l'inverse : un fond crème de mur d'exposition, une typographie condensée très affirmée pour les titres, un italique élégant pour la signature, et un seul rouge, celui des actions. Tout le reste s'efface devant les tableaux." },
      { type: 'gallery', items: [img('rimo', 'rimo_live_oeuvre', '16 / 10', D, 'La fiche de l’œuvre Pin Up : technique, dimensions, prix et disponibilité'), img('rimo', 'rimo_live_collectif', '16 / 10', D, 'L’univers du Collectif Culotté, présidé par Cynthia Rimo'), img('rimo', 'rimo_live_galerie', '16 / 10', D, 'L’Empreinte, la galerie de Valbonne')], caption: 'Une fiche d’œuvre avec son prix et sa disponibilité, l’univers du Collectif Culotté, et L’Empreinte, la galerie de Valbonne.' },
      { type: 'text', kicker: 'E-commerce', title: 'Shopify, sans l’air d’une boutique.', body: "Le site tourne sur un thème Shopify sur mesure : la mise en scène, les fiches et le parcours sont ceux de la galerie, mais chaque œuvre est un vrai produit. Prix, disponibilité, panier et paiement sont gérés par Shopify ; ajouter ou retirer une œuvre se fait depuis l'administration de la boutique, sans toucher au code." },
      { type: 'screens', desktop: img('rimo', 'rimo_live_oeuvre', '16 / 10', D, 'Fiche d’une œuvre, version ordinateur'), mobile: img('rimo', 'rimo_live_oeuvre_m', '9 / 19.5', M, 'Fiche de l’œuvre Blanche Neige, version téléphone'), caption: 'La fiche d’une œuvre : on touche l’image pour explorer la matière en détail, puis on l’ajoute à sa sélection ou au panier.' },
      { type: 'text', kicker: 'Expérience', title: 'Une visite, pas un catalogue.', body: "On entre dans une salle, pas dans une grille : les œuvres sont accrochées en perspective et l'on passe de l'une à l'autre comme on longe un mur. Chaque tableau ouvre sa fiche ; la loupe et la mise en situation répondent aux deux questions d'un acheteur : à quoi ressemble la matière, et quelle place l'œuvre prendra chez soi. La sélection et le message WhatsApp prérempli raccourcissent le chemin jusqu'à l'artiste." },
      { type: 'pair', items: [img('rimo', 'rimo_fiche', '16 / 10', L, 'Fiche de l’œuvre Pin Up : technique, dimensions, prix, disponibilité'), img('rimo', 'rimo_loupe', '16 / 10', L, 'La loupe sur l’œuvre Blanche Neige')], caption: 'Chaque œuvre a sa fiche : technique, format, prix, disponibilité et le mot de l’artiste. La loupe permet de lire la matière : timbres, bande dessinée, résine.' },
      { type: 'image', size: 'inset', src: img('rimo', 'rimo_chezsoi', '16 / 10', L, 'Mise en situation : Blanche Neige au-dessus d’un canapé, mur vert sauge'), caption: '« Chez vous » : l’œuvre à l’échelle, au-dessus d’un canapé de 210 cm, sur cinq couleurs de mur.' },
      {
        type: 'intentions',
        title: 'Ce que le site permet',
        // « en ligne » : vu sur cynthirimo.myshopify.com le 04/12/2026 ; « intégré » : vérifié dans la version HTML livrée
        items: [
          ['Boutique Shopify', 'Seize œuvres en vente : prix, disponibilité, panier et paiement sécurisé.', 'en ligne'],
          ['Fiche de chaque œuvre', 'Technique, dimensions, prix, disponibilité et le texte de l’artiste.', 'en ligne'],
          ['Exploration de la matière', 'Toucher ou survoler l’œuvre pour s’approcher des détails.', 'en ligne'],
          ['Collections', 'Affranchie et Forever Pop, pour parcourir l’œuvre par séries.', 'en ligne'],
          ['Ma sélection', 'Mettre des œuvres de côté avant de se décider.', 'en ligne'],
          ['Collectif Culotté & L’Empreinte', 'Deux univers dédiés : le collectif et la galerie de Valbonne, avec son reportage photo.', 'en ligne'],
          ['Contact direct', 'WhatsApp, Instagram et l’itinéraire vers la galerie.', 'en ligne'],
          ['Responsive', 'Le site se recompose sur téléphone : l’œuvre d’abord, le parcours ensuite.', 'en ligne'],
          ['Salle d’exposition virtuelle', 'Les seize œuvres en perspective, parcourues au clic, aux flèches ou en glissant.', 'intégré'],
          ['Mise en situation « chez vous »', 'L’œuvre à l’échelle au-dessus d’un canapé, sur cinq couleurs de mur.', 'intégré'],
        ],
      },
      { type: 'site', src: 'lempreinte/index.html', title: 'La version HTML, explorable', text: 'Le site existe aussi en version autonome, livrée en un seul fichier. Chargée à la demande dans un cadre isolé : parcourez la salle, ouvrez une fiche, essayez la loupe ou la mise en situation.', poster: img('rimo', 'rimo_d1', '16 / 10', L, 'La version HTML du site de Cynthia Rimo') },
      { type: 'image', size: 'full', src: img('rimo', 'rimo_salle', '16 / 10', L, 'La salle virtuelle : les œuvres accrochées en perspective'), caption: 'La salle : les seize œuvres accrochées en perspective. On passe de l’une à l’autre au clic, aux flèches ou en faisant glisser.' },
      { type: 'pair', items: [img('rimo', 'rimo_filtres', '16 / 10', L, 'Filtres : trois œuvres sur seize avec la technique Timbres'), img('rimo', 'rimo_selection', '16 / 10', L, 'Ma sélection : trois œuvres, le total et l’envoi par WhatsApp')], caption: 'Trouver son œuvre par prix, technique ou format, puis envoyer sa sélection à la galerie.' },
      { type: 'image', size: 'full', src: img('rimo', 'rimo_vernissage', '16 / 10', L, 'La page Vernissage : reportage photo à la galerie'), caption: 'La page Vernissage : un reportage en quatre chapitres, l’atmosphère, les œuvres, les rencontres, les souvenirs.' },
      { type: 'chapters', title: 'Ma contribution', items: [
        ['Direction artistique digitale', "Univers visuel, palette, typographie, rythme et ton de l'interface."],
        ['Design UX/UI', 'Le parcours de visite, les fiches, la sélection et le chemin le plus court vers l’achat.'],
        ['Développement', 'HTML, CSS et JavaScript, puis un thème Shopify sur mesure pour la boutique.'],
        ['Expérience immersive', 'La salle, l’exploration de la matière et la mise en situation autour des œuvres.'],
        ['Responsive', 'Chaque écran repensé pour le téléphone, là où l’on découvre la plupart des œuvres.'],
      ] },
      { type: 'palette', colors: [['Mur', '#f6f3ee'], ['Sable', '#eee9e1'], ['Encre', '#141414'], ['Rouge', '#d01d2b']] },
    ],
  },

  /* ------------------------------------------------------------------ */
  /* Concepts personnels (jamais présentés comme des commandes client)    */
  /* ------------------------------------------------------------------ */
  {
    slug: 'azurea',
    tags: ['web', 'identity'],
    selected: true,
    num: '02',
    title: 'Azuréa',
    subtitle: 'Location de yachts de luxe à Monaco : un site qui s’ouvre comme un film publicitaire',
    category: 'Luxe · Yachting · Expérience cinématographique',
    status: 'Concept — 2026',
    layout: 'i',
    hero: img('azurea', 'az_poster', '16 / 9', [800, 1400, 1920], 'Le film d’ouverture : un yacht en navigation vu du ciel, sur une mer bleu nuit'),
    cover: img('azurea', 'az_yacht85', '16 / 10', L, 'L’Azuréa 85 vu du ciel, sur une mer bleu nuit'),
    card: img('screens', 'ui_azurea_d', '16 / 10', D, 'Site Azuréa (concept) : AZURÉA Yachting sur le film drone'),
    coverPos: '50% 50%',
    showcase: { layout: 'cinema', thumbs: [img('azurea', 'az_poster', '16 / 9', [800, 1400, 1920], ''), t('azurea', 'az_yacht62'), t('azurea', 'az_sunsetdeck'), t('azurea', 'az_monaco')] },
    theme: { bg: '#071b2b', fg: '#f5f2eb', muted: '#c8b99d', line: 'rgb(245 242 235 / 0.14)', accent: '#c8b99d', title: 'yacht' },
    meta: [
      ['Type', 'Concept personnel'],
      ['Année', '2026'],
      ['Disciplines', 'Direction artistique, motion, UX/UI, développement'],
      ['Technique', 'Film drone étalonné, HTML, CSS et JavaScript'],
    ],
    credits: 'Film drone et photographies : Pexels (licence Pexels).',
    lead: "Une agence fictive de location de yachts à Monaco, et un site qui commence comme un film publicitaire : l'écran reste sombre, la marque apparaît, puis la caméra survole un yacht en pleine navigation. Tout le reste suit ce rythme : lent, précis, sans effet gratuit.",
    blocks: [
      { type: 'film', mp4: 'media/works/azurea/film/azurea-film-1080.mp4', webm: 'media/works/azurea/film/azurea-film-720.webm', poster: img('azurea', 'az_poster', '16 / 9', [800, 1400, 1920], 'Le film d’ouverture : un yacht vu du ciel, en navigation'), caption: 'Le film d’ouverture : une vraie séquence drone, étalonnée vers le bleu nuit de la marque et ralentie deux fois grâce à sa prise de vue à 60 images par seconde. La boucle est fondue : aucune coupure visible.' },
      { type: 'statement', text: 'La première seconde doit déjà ressembler à la mer.' },
      { type: 'text', kicker: 'Direction artistique', title: 'Le luxe, sans le dire.', body: "Bleu nuit, ivoire et une seule touche champagne. Une serif éditoriale très fine pour les grands titres, des capitales espacées pour l'interface. Pas de doré, pas de logo sur le pont : la mer, la lumière et beaucoup d'air. Les yachts sont photographiés en plongée, comme dans le film, pour que la flotte se lise comme une collection." },
      { type: 'screens', desktop: img('screens', 'ui_azurea_d', '16 / 10', D, 'Site Azuréa, version ordinateur'), mobile: img('screens', 'ui_azurea_m', '9 / 19.5', M, 'Site Azuréa, version téléphone'), caption: 'Sur téléphone, le film change de format : une version verticale cadrée sur le yacht, plus légère, et le titre passe en haut de l’écran.' },
      { type: 'text', kicker: 'Mise en scène', title: 'Huit secondes, comme une publicité.', body: "De 0 à 2 secondes, l'écran est sombre et la marque se dessine. De 2 à 5, le film se révèle. De 5 à 8, AZURÉA, Yachting, The art of escaping. Puis l'invitation à découvrir la flotte. À la seconde visite, l'ouverture est écourtée ; au premier geste, elle s'efface ; quand le système demande moins de mouvement, elle n'existe pas." },
      { type: 'image', size: 'wide', src: img('azurea', 'az_ui_fleet', '16 / 10', D, 'La flotte : trois yachts présentés comme une collection') },
      { type: 'gallery', items: [img('azurea', 'az_ui_detail', '16 / 10', D, 'La fiche de l’Azuréa 85'), img('azurea', 'az_ui_exp', '16 / 10', D, 'L’expérience Sunset'), img('azurea', 'az_ui_book', '16 / 10', D, 'La réservation et son estimation')], caption: 'La fiche s’ouvre en transition depuis la flotte : l’image voyage jusqu’au plein écran. Trois expériences, puis la réservation avec une estimation immédiate.' },
      { type: 'intentions', title: 'Ce que le site sait faire', items: [
        ['Film drone plein écran', 'Vraie vidéo, version verticale sur téléphone, image du film pendant le chargement, bouton pause.', 'livré'],
        ['Ouverture cinématographique', 'Huit secondes, écourtée à la seconde visite, interrompue au premier geste.', 'livré'],
        ['Navigation qui se densifie', 'Transparente sur le film, bleu nuit translucide au défilement.', 'livré'],
        ['Fiches yachts immersives', 'Transition depuis la flotte, galerie, caractéristiques, lien direct et retour du navigateur.', 'livré'],
        ['Réservation', 'Yacht, date, durée, passagers limités à la capacité, estimation immédiate. Rien n’est envoyé : la marque est fictive.', 'démo'],
        ['Menu mobile, clavier, mouvement réduit', 'Menu plein écran, focus maîtrisé, Échap, aucune animation automatique si le système le demande.', 'livré'],
      ] },
      { type: 'concept', href: 'concepts/azurea/', title: 'Visiter le site Azuréa', text: 'Le site complet du concept : film d’ouverture, flotte, fiches, expériences et réservation. Il s’ouvre dans cette fenêtre, avec un retour au portfolio.' },
      { type: 'type', families: [['Cormorant Garamond', 'Titres, noms des yachts, chiffres', 'Azuréa'], ['Inter', 'Interface, capitales espacées, formulaires', 'Aa']] },
      { type: 'palette', colors: [['Midnight Navy', '#071b2b'], ['Deep Ocean', '#0c2638'], ['Ivory', '#f5f2eb'], ['Champagne', '#c8b99d'], ['White', '#ffffff']] },
      { type: 'text', kicker: 'Médias', title: 'Des images réelles, sous licence.', body: "Le film et les photographies viennent de Pexels, dont la licence autorise l'usage commercial. Le film est une vraie séquence drone : un yacht en navigation suivi à la verticale. Aucune prise en orbite autour d'un yacht n'existait en libre de droits ; le site est prêt à recevoir une prise sous licence (Adobe Stock, Pond5) en remplaçant un seul fichier." },
    ],
  },

  {
    slug: 'elan',
    tags: ['web', '3d', 'identity'],
    selected: true,
    num: '03',
    title: 'ÉLAN',
    subtitle: 'Marque de boisson énergisante et site produit, canette en 3D temps réel',
    category: 'Product design · 3D temps réel',
    status: 'Concept — 2026',
    layout: 'g',
    hero: img('elan', 'elan_duo', '16 / 10', L, 'Canette ÉLAN Myrtille cobalt sur le fond orange de la marque'),
    cover: img('elan', 'elan_duo', '16 / 10', L, 'Canette ÉLAN Myrtille cobalt sur le fond orange de la marque'),
    card: img('screens', 'ui_elan_d', '16 / 10', D, 'Site ÉLAN (concept) : la canette 3D au centre, le nom de la marque en fond'),
    coverPos: '50% 45%',
    showcase: { layout: 'space', thumbs: [t('elan', 'elan_duo'), t('elan', 'elan_lineup'), t('elan', 'elan_can_myrtille', P)] },
    theme: { bg: '#ff5a1f', fg: '#0b0d1f', muted: '#3d1406', line: 'rgb(11 13 31 / 0.18)', accent: '#1e3bff', title: 'can', light: true },
    meta: [
      ['Type', 'Concept personnel'],
      ['Année', '2026'],
      ['Disciplines', 'Identité, packaging, 3D temps réel, site produit'],
      ['Technique', 'Three.js, canette entièrement procédurale'],
    ],
    lead: "Une boisson énergisante qui ne crie pas. Pour ce concept, j'ai créé la marque, la canette et son site : une canette en 3D temps réel qu'on fait tourner, qu'on incline, dont on change la saveur, au milieu d'une interface volontairement calme.",
    blocks: [
      { type: 'can', title: 'La canette, en vrai', text: 'Faites-la tourner à la souris ou au doigt, inclinez-la, zoomez. Changez de saveur : l’étiquette se remplit de bas en haut.' },
      { type: 'statement', text: 'Le produit est la seule couleur de la page.' },
      { type: 'text', kicker: 'Identité', title: 'Une trajectoire, pas un animal.', body: "Le rayon des boissons énergisantes est saturé de taureaux, de griffes et de flammes. ÉLAN prend le contre-pied : un arc bleu cobalt qui monte comme une courbe d'effort, un nom posé à la verticale, une paire orange électrique et bleu cobalt qui s'inverse selon la saveur. Quatre déclinaisons, une seule forme." },
      { type: 'image', size: 'wide', src: img('elan', 'elan_lineup', '16 / 10', L, 'Les quatre saveurs ÉLAN alignées : orange sanguine, myrtille, yuzu, cassis') },
      { type: 'pair', items: [img('elan', 'elan_detail_top', '1 / 1', P, 'Le dessus de la canette : col, sertissage et languette en aluminium'), img('elan', 'elan_detail_back', '4 / 5', P, 'Le côté de la canette : composition, valeurs nutritionnelles et mentions')], caption: 'Rendus fixes produits par la même scène 3D que le site : ni montage, ni photographie.' },
      { type: 'text', kicker: '3D temps réel', title: 'Aucun fichier 3D à télécharger.', body: "La canette est construite en code avec Three.js : profil tourné pour le fond embouti et le col, sertissage, languette extrudée. L'étiquette est dessinée dans un canvas, aux proportions exactes de la surface, pour chaque saveur. Un studio à bandes verticales donne les longs reflets de l'aluminium. Hors écran, la scène s'arrête ; sur téléphone, la résolution baisse." },
      { type: 'intentions', title: 'Ce que la canette sait faire', items: [
        ['Rotation libre et inertie', 'Souris, doigt ou clavier ; elle continue un peu sur sa lancée.', 'livré'],
        ['Inclinaison et vues', 'Face, profil, dos, dessus : la caméra se place en douceur.', 'livré'],
        ['Zoom', 'Boutons, pincement, Ctrl + molette, double clic.', 'livré'],
        ['Quatre saveurs', "L'étiquette se remplit de bas en haut pendant que la canette fait un tour.", 'livré'],
        ['Entrée en scène', 'La canette monte, tourne, se pose, puis flotte doucement.', 'livré'],
        ['Mouvement réduit', 'Aucune animation automatique quand le système le demande.', 'livré'],
      ] },
      { type: 'screens', desktop: img('screens', 'ui_elan_d', '16 / 10', D, 'Site ÉLAN, version ordinateur'), mobile: img('screens', 'ui_elan_m', '9 / 19.5', M, 'Site ÉLAN, version téléphone'), caption: 'Le site de la marque : la canette au centre, le nom derrière, la page qui prend la teinte de la saveur.' },
      { type: 'concept', href: 'concepts/elan/', title: 'Visiter le site ÉLAN', text: 'Le site complet du concept : hero en 3D, gamme, composition, packaging. Il s’ouvre dans cette fenêtre, avec un retour au portfolio.' },
      { type: 'type', families: [['Space Grotesk', 'Logotype, titres, chiffres', 'ÉLAN'], ['Inter', 'Composition, mentions, interface', 'Aa']] },
      { type: 'palette', colors: [['Orange électrique', '#ff5a1f'], ['Bleu cobalt', '#1e3bff'], ['Yuzu', '#d8f23e'], ['Cassis', '#7a3cff']] },
    ],
  },

  {
    slug: 'portant',
    tags: ['web', 'identity'],
    selected: true,
    num: '04',
    title: 'PORTANT',
    subtitle: 'Boutique de vêtements où l’on parcourt la collection comme un portant de showroom',
    category: 'Mode · E-commerce · Interaction',
    status: 'Concept — 2026',
    layout: 'h',
    cover: img('portant', 'portant_rack', '16 / 10', L, 'Le portant PORTANT : sept pièces sur leurs cintres, le pull rouille au premier plan'),
    card: img('screens', 'ui_portant_d', '16 / 10', D, 'Site PORTANT (concept) : le portant en hero, la pièce choisie au centre'),
    hero: img('portant', 'portant_rack', '16 / 10', L, 'Le portant PORTANT : sept pièces sur leurs cintres'),
    coverPos: '50% 42%',
    showcase: { layout: 'cinema', thumbs: [t('portant', 'portant_rack'), t('screens', 'ui_portant_d', D), t('screens', 'ui_portant_m', M)] },
    theme: { bg: '#efe9df', fg: '#16140f', muted: '#5f594f', line: 'rgb(22 20 15 / 0.14)', accent: '#a4522f', title: 'fashion', light: true },
    meta: [
      ['Type', 'Concept personnel'],
      ['Année', '2026'],
      ['Disciplines', 'Direction artistique, UX e-commerce, interaction'],
      ['Visuels', 'Vêtements dessinés en code (illustrations)'],
    ],
    lead: "Une boutique en ligne sans grille de vignettes. PORTANT présente sa collection comme un portant de showroom : on pousse les cintres, la pièce choisie avance, son nom, son prix et ses tailles apparaissent. Le geste est physique ; l'interface reste presque invisible.",
    blocks: [
      { type: 'rack', title: 'Le portant, en vrai', text: 'Glissez la tringle à la souris ou au doigt, ou utilisez les flèches. Les cintres se balancent, la pièce choisie avance.' },
      { type: 'statement', text: 'Choisir un vêtement, c’est un geste. Pas un clic sur une vignette.' },
      { type: 'text', kicker: 'Interaction', title: 'Une petite simulation, pas un carrousel.', body: "La tringle a une position continue, une inertie au lâcher et un ressort qui pose la pièce la plus proche au centre. Chaque cintre est un pendule amorti, entraîné par l'accélération de sa propre position ; le tissu suit son cintre avec un léger retard. Loin du centre, les pièces se tassent et pivotent, comme sur un vrai portant." },
      { type: 'image', size: 'wide', src: img('portant', 'portant_rack', '16 / 10', L, 'Le portant : sept pièces, le pull rouille au centre') },
      { type: 'pair', items: [img('portant/garments', 'coat', '3 / 5', [480, 900], 'Le manteau droit en laine camel'), img('portant/garments', 'dress', '3 / 5', [480, 900], 'La robe nuisette en satin noir')], caption: 'Les vêtements sont des illustrations dessinées en code (SVG paramétrique) : volume, plis de gravité, trame du tissu, coutures. Pas de photographies.' },
      { type: 'text', kicker: 'Direction artistique', title: 'Crème, encre, capitales.', body: "Un fond crème qui laisse la couleur aux vêtements, des capitales éditoriales en Space Grotesk, l'interface en Inter. Les prix sont affichés partout, les tailles épuisées barrées, le sac reste à portée. Rien ne clignote." },
      { type: 'intentions', title: 'Ce que le portant sait faire', items: [
        ['Glisser la tringle', 'Souris, doigt, geste horizontal du pavé tactile.', 'livré'],
        ['Inertie et pose', 'La tringle continue sur sa lancée puis pose une pièce au centre.', 'livré'],
        ['Balancement', "Chaque cintre réagit à l'accélération ; le tissu traîne un peu.", 'livré'],
        ['Pièce au premier plan', 'Nom, prix, description, matière, tailles et bouton.', 'livré'],
        ['Tailles et sac', 'Taille obligatoire, tailles épuisées barrées, sac en mémoire.', 'livré'],
        ['Clavier', 'Flèches, Début, Fin, Entrée.', 'livré'],
      ] },
      { type: 'screens', desktop: img('screens', 'ui_portant_d', '16 / 10', D, 'Site PORTANT, version ordinateur'), mobile: img('screens', 'ui_portant_m', '9 / 19.5', M, 'Site PORTANT, version téléphone'), caption: 'Le portant en hero ; plus bas, deux pièces vues de près, la maison, et l’index de la collection.' },
      { type: 'concept', href: 'concepts/portant/', title: 'Visiter la boutique PORTANT', text: 'Le site complet du concept : le portant, la maison, deux pièces en détail et la collection. Il s’ouvre dans cette fenêtre, avec un retour au portfolio.' },
      { type: 'type', families: [['Space Grotesk', 'Nom, titres, prix', 'PORTANT'], ['Inter', 'Descriptions, tailles, interface', 'Aa']] },
      { type: 'palette', colors: [['Crème', '#efe9df'], ['Encre', '#16140f'], ['Camel', '#b58b5e'], ['Rouille', '#a4522f']] },
    ],
  },

  {
    slug: 'stride',
    tags: ['web', '3d'], // filtres de la page Projets
    selected: true, // affiché sur l'accueil
    num: '05',
    title: 'Stride',
    subtitle: "Expérience de lancement d'une chaussure de running en maille",
    category: 'Expérience produit · WebGL',
    status: 'Concept — 2026',
    layout: 'a',
    cover: img('stride', 'shoe_cover', '16 / 10', L, 'Chaussure noire en maille flottant au-dessus de son ombre'),
    card: img('screens', 'ui_stride_d', '16 / 10', D, "Site Stride (concept) : page de lancement de la chaussure, version ordinateur"), // vignette des grilles : le site, pas seulement l'objet
    coverPos: '50% 55%',
    showcase: { layout: 'object', thumbs: [t('stride', 'shoe_cover'), t('stride', 'shoe_beach'), t('stride', 'shoe_midnight'), t('stride', 'shoe_profile')] },
    theme: { bg: '#0c0c0d', fg: '#edebe5', muted: '#8f949b', line: 'rgb(237 235 229 / 0.14)', accent: '#ff5a4e', title: 'display' },
    meta: [
      ['Type', 'Concept personnel'],
      ['Année', '2026'],
      ['Disciplines', 'Direction artistique, interface, WebGL, motion'],
      ['En direct', 'Section « L’objet » de ce site'],
    ],
    lead: "Et si une page produit donnait l'impression de tenir le produit ? Stride est une expérience de lancement construite autour d'un seul objet : une chaussure en maille que l'on fait pivoter, inspecte et change de coloris en temps réel, avec le rythme d'un film de campagne.",
    blocks: [
      { type: 'text', kicker: 'Le brief', title: 'Un objet, une scène.', body: "Les pages sneakers empilent souvent des photos en grille. Je voulais l'inverse : un seul objet, une seule scène, et une interface qui s'efface. Chaque contrôle répond à une vraie question d'acheteur : à quoi ressemble le talon, de quoi est faite la tige, que donne-t-elle dans un autre coloris ?" },
      { type: 'pair', items: [img('stride', 'shoe_detail', '4 / 5', P, 'Gros plan sur les lacets et les œillets'), img('stride', 'shoe_profile', '16 / 10', L, 'Profil de la chaussure')], caption: "Rendus studio. Chaque image utilise le même éclairage que la scène 3D en direct : photo et temps réel se répondent." },
      { type: 'screens', desktop: img('screens', 'ui_stride_d', '16 / 10', D, 'Page de lancement Stride, desktop'), mobile: img('screens', 'ui_stride_m', '9 / 19.5', M, 'Page de lancement Stride, mobile'), caption: "Page d'accueil : le produit au centre, la typographie et la navigation sur les bords." },
      { type: 'statement', text: "Trois coloris, une seule géométrie. Changer de coloris, c'est un balayage de lumière, pas un rechargement." },
      { type: 'pair', flip: true, items: [img('stride', 'shoe_beach', '16 / 10', L, 'Coloris Beach'), img('stride', 'shoe_midnight', '16 / 10', L, 'Coloris Midnight')] },
      { type: 'chapters', title: "Modèle d'interaction", items: [
        ['Pivoter', 'Rotation avec inertie. Sur mobile, le glissé horizontal fait tourner la chaussure, le glissé vertical fait défiler la page.'],
        ['Inspecter', 'Des repères ancrés sur la chaussure : la caméra vient se placer sur chaque détail, un panneau l’explique.'],
        ['Changer de coloris', 'Les coloris se remplacent par une ligne de lumière qui balaie la tige.'],
        ['Rayons X', 'Une vue en transparence et en maillage qui révèle la construction du modèle.'],
      ] },
      { type: 'live', module: 'object', title: "Essayer l'objet en direct", text: 'La scène interactive de ce concept tourne sur ce site.' },
      { type: 'palette', colors: [['Encre', '#0c0c0d'], ['Graphite', '#1b1d20'], ['Os', '#edebe5'], ['Corail', '#ff5a4e']] },
    ],
  },

  {
    slug: 'vanta',
    tags: ['3d', 'web'], // filtres de la page Projets
    num: '06',
    title: 'Vanta',
    subtitle: "Un configurateur cinématographique pour un grand tourisme concept",
    category: 'Automobile · Interface 3D',
    status: 'Concept — 2026',
    layout: 'b',
    cover: img('vanta', 'car_wheel', '4 / 5', P, "Roue et passage de roue d'une voiture concept graphite"),
    card: img('screens', 'ui_vanta_d', '16 / 10', D, "Site Vanta (concept) : configurateur, chapitre peinture, version ordinateur"), // vignette des grilles : le site, pas seulement l'objet
    coverPos: '35% 50%',
    hero: img('vanta', 'car_cover', '16 / 10', L, 'Voiture concept graphite dans un studio sombre'),
    showcase: { layout: 'cinema', thumbs: [t('vanta', 'car_side'), t('vanta', 'car_front'), t('vanta', 'car_top'), t('vanta', 'car_cover')] },
    theme: { bg: '#080708', fg: '#f1ece8', muted: '#958a86', line: 'rgb(241 236 232 / 0.12)', accent: '#d63a2c', title: 'display' },
    meta: [
      ['Type', 'Concept personnel'],
      ['Année', '2026'],
      ['Disciplines', 'UX, interface, direction 3D'],
      ['Support', 'Web, desktop en priorité'],
    ],
    lead: "La plupart des configurateurs ressemblent à un tableur avec une voiture à côté. Vanta traite la configuration comme un film : la caméra change de plan à chaque chapitre, et l'interface n'affiche que ce que le plan demande.",
    blocks: [
      { type: 'image', size: 'full', src: img('vanta', 'car_side', '16 / 9', L, 'Voiture concept en Carmine Candy, de profil') },
      { type: 'chapters', title: 'Quatre chapitres, quatre plans', items: [
        ['01 — Posture', "Un trois-quarts bas. La voiture est présentée avant qu'on vous demande quoi que ce soit."],
        ['02 — Peinture', 'La caméra recule jusqu’au profil, pour que la finition accroche les bandes de lumière.'],
        ['03 — Jantes', "Un cadrage serré sur le passage de roue. Les options de jantes et d'étriers occupent l'espace libre."],
        ['04 — Habitacle', 'Une vue plongeante à travers le toit vitré, les finitions intérieures disposées comme un plan.'],
      ] },
      { type: 'pair', items: [img('vanta', 'car_front', '16 / 10', L, 'Face avant en Carmine Candy'), img('vanta', 'car_top', '16 / 10', L, 'Vue trois-quarts plongeante en graphite')], caption: 'La peinture est traitée comme une matière, pas comme une pastille : chaque finition a son vernis et sa réponse aux paillettes.' },
      { type: 'screens', desktop: img('screens', 'ui_vanta_d', '16 / 10', D, 'Configurateur Vanta, chapitre peinture'), mobile: img('screens', 'ui_vanta_m', '9 / 19.5', M, 'Configurateur Vanta sur mobile'), caption: "Chapitre 02, la peinture. L'interface nomme la finition, le rendu la prouve." },
      { type: 'statement', text: 'L’interface doit ressembler au tableau de bord, pas à la brochure.' },
      { type: 'palette', colors: [['Vide', '#080708'], ['Carmin', '#9d1f17'], ['Nacre', '#d9d6d2'], ['Graphite', '#2b2c2f']] },
    ],
  },

  {
    slug: 'afterimage',
    tags: ['3d', 'identity'], // filtres de la page Projets
    num: '07',
    title: 'Afterimage',
    subtitle: 'Études de lumière génératives en GLSL',
    category: 'Art numérique · Shaders',
    status: 'Exploration personnelle — 2026',
    layout: 'e',
    cover: img('afterimage', 'art_cover', '21 / 9', L, 'Champ de lumière génératif en ambre et noir'),
    coverPos: '50% 50%',
    live: 'afterimage',
    showcase: { layout: 'art', thumbs: [t('afterimage', 'art_cover'), t('afterimage', 'art_a', P), t('afterimage', 'art_b', P), t('afterimage', 'art_c', P)] },
    theme: { bg: '#050506', fg: '#e9e8f0', muted: '#8a8a99', line: 'rgb(233 232 240 / 0.12)', accent: '#ffb547', title: 'mono' },
    meta: [
      ['Type', 'Exploration personnelle'],
      ['Année', '2026'],
      ['Médium', 'Shader en temps réel'],
      ['Interaction', 'Votre curseur ou votre doigt'],
    ],
    lead: "Une série de pièces en temps réel sur la trace qu'une lumière laisse derrière elle. Chaque image est calculée en direct : pas de vidéo, pas d'image, juste un shader et votre curseur.",
    blocks: [
      { type: 'live', module: 'afterimage', title: 'Pièce en direct', text: "Bougez pour perturber le champ. Changez d'étude pour en changer les règles." },
      { type: 'text', kicker: 'Processus', title: 'Des règles, pas des images.', body: "Chaque étude est un petit ensemble de règles : un bruit qui se déforme lui-même, une palette de lumière, et la mémoire de l'endroit où vous l'avez touché. Changez un chiffre et toute l'image change de caractère : c'est pour ça que le code me sert de carnet de croquis." },
      { type: 'gallery', items: [img('afterimage', 'art_a', '1 / 1', P, 'Étude A'), img('afterimage', 'art_b', '1 / 1', P, 'Étude B'), img('afterimage', 'art_c', '1 / 1', P, 'Étude C')], caption: 'Images capturées dans les trois études.' },
      { type: 'statement', text: "Une image qui n'existe que pendant qu'on la regarde." },
    ],
  },

  {
    slug: 'oscillo',
    tags: ['identity', 'web'], // filtres de la page Projets
    selected: true, // affiché sur l'accueil
    num: '08',
    title: 'Oscillo',
    subtitle: "Identité et expérience digitale d'un festival sonore imaginaire",
    category: 'Expérience de marque · Identité',
    status: 'Concept — 2026',
    layout: 'f',
    cover: img('oscillo', 'osc_cover', '16 / 10', L, "Logo du festival Oscillo modulé par une onde"),
    card: img('screens', 'ui_oscillo_d', '16 / 10', D, "Site du festival Oscillo (concept) : page d'accueil, version ordinateur"), // vignette des grilles : le site, pas seulement l'objet
    coverPos: '50% 50%',
    live: 'oscillo',
    showcase: { layout: 'signal', thumbs: [t('oscillo', 'osc_cover'), t('oscillo', 'osc_posters'), t('oscillo', 'osc_system')] },
    theme: { bg: '#1b2bff', fg: '#f3f1ea', muted: '#b9bdf5', line: 'rgb(243 241 234 / 0.22)', accent: '#e6ff3b', title: 'wide' },
    meta: [
      ['Type', 'Concept personnel'],
      ['Année', '2026'],
      ['Disciplines', 'Identité, système génératif, web'],
      ['Système', 'Logo piloté par un signal'],
    ],
    lead: "Une identité où le logo est un signal, pas une forme. Le nom est dessiné par une onde qui change à chaque saisie : affiches, billets, site et scène parlent tous sur la même fréquence.",
    blocks: [
      { type: 'live', module: 'oscillo', title: 'Le générateur', text: "Tapez un mot. Réglez la fréquence et l'amplitude. C'est le même moteur qui a dessiné toutes les affiches ci-dessous." },
      { type: 'image', size: 'full', src: img('oscillo', 'osc_posters', '16 / 9', L, 'Trois affiches du festival générées par le système') },
      { type: 'text', kicker: 'Système', title: 'Une règle, des sorties infinies.', body: "L'identité est une fonction : du texte en entrée, un signal appliqué, un logo en sortie. Annonces, billets et visuels de scène naissent des mêmes paramètres : la marque reste cohérente sans jamais se répéter." },
      { type: 'image', size: 'inset', src: img('oscillo', 'osc_system', '16 / 10', L, "Vue d'ensemble du système d'identité : états du logo, couleurs, typographies") },
      { type: 'screens', desktop: img('screens', 'ui_oscillo_d', '16 / 10', D, 'Site du festival Oscillo, desktop'), mobile: img('screens', 'ui_oscillo_m', '9 / 19.5', M, 'Site du festival Oscillo, mobile') },
      { type: 'palette', colors: [['Bleu signal', '#1b2bff'], ['Volt', '#e6ff3b'], ['Papier', '#f3f1ea'], ['Nuit', '#0a0b1e']] },
    ],
  },

  {
    slug: 'petit-prince',
    tags: ['web', '3d', 'identity'],
    selected: true, // affiché sur l'accueil
    num: '09',
    title: 'PETIT PRINCE',
    subtitle: 'Marque de streetwear noir et métal : une boutique où la quincaillerie chromée prend la première place',
    category: 'Mode · E-commerce · 3D',
    status: 'Concept — 2026',
    layout: 'c',
    cover: img('petit-prince', 'pp_cover', '16 / 10', L, 'Le Hoodie Coulée noir suspendu devant le mot PETIT PRINCE en chrome, entouré de huit pièces de quincaillerie'),
    card: img('screens', 'ui_petitprince_d', '16 / 10', D, 'Site PETIT PRINCE (concept) : le hoodie en 3D devant le logo chromé'),
    coverPos: '50% 45%',
    showcase: { layout: 'object', thumbs: [t('petit-prince', 'pp_cover'), t('petit-prince', 'pp_anatomy', D), t('petit-prince', 'pp_collection', D)] },
    theme: { bg: '#0b0b0c', fg: '#eceae4', muted: '#a9aeb4', line: 'rgb(236 234 228 / 0.14)', accent: '#a9aeb4', title: 'chrome' },
    meta: [
      ['Type', 'Concept personnel'],
      ['Année', '2026'],
      ['Disciplines', 'Identité de marque, direction artistique, 3D, UX e-commerce, développement'],
      ['Technique', 'Three.js, simulation de tissu, HTML, CSS et JavaScript'],
    ],
    credits: 'Vêtements, quincaillerie et images modélisés et rendus pour le projet : aucune photo de stock. Typographies Archivo, Geist Mono et Instrument Serif (SIL OFL).',
    lead: "Une marque de streetwear imaginée de A à Z : un nom, un lettrage, six pièces et leur boutique. PETIT PRINCE part d'un détail que personne ne regarde, la petite pièce de métal qui ferme, serre et accroche un vêtement, et en fait le sujet. Les vêtements restent noirs ; la quincaillerie chromée devient la lumière du site.",
    blocks: [
      { type: 'statement', text: 'Le métal tient le vêtement. Ici, il tient aussi la page.' },
      { type: 'text', kicker: 'Objectif', title: 'Une marque entière, pas une maquette.', body: "Le défi : créer une identité de mode crédible et la boutique qui va avec, avec une page d'accueil qui marque dès la première seconde, une vraie 3D maîtrisée et un parcours d'achat complet. Tout devait fonctionner, sans faux bouton ni fausse commande : la marque est fictive, et elle le dit sur chaque page." },
      { type: 'screens', desktop: img('screens', 'ui_petitprince_d', '16 / 10', D, 'Site PETIT PRINCE, version ordinateur : le hoodie en 3D devant le logo chromé'), mobile: img('screens', 'ui_petitprince_m', '9 / 19.5', M, 'Site PETIT PRINCE, version téléphone'), caption: 'Le hoodie est un vrai modèle 3D, pas une vidéo : il tourne doucement, suit la souris, et les huit pièces de métal s’écartent du curseur.' },
      { type: 'text', kicker: 'Direction artistique', title: 'Noir, chrome, et un lettrage dessiné.', body: "Fonderie, graphite, zinc et craie : une palette de métal brut, sans couleur à expliquer. Le logo est un lettrage dessiné pour la marque, haut, étroit et penché, aux angles vifs, dans l'esprit des logos pop des années 1980 ; il est tracé en code, ce qui permet de l'imprimer en chrome sur les vêtements, de le poinçonner sur la plaque du sac et de le refermer comme une presse à l'ouverture du site. Les titres sont en Archivo très large, les références et les prix en Geist Mono, l'accent en Instrument Serif italique." },
      { type: 'pair', items: [img('petit-prince', 'pp_manifest', '16 / 10', D, 'Le manifeste : le hoodie se décale et tourne pendant que le texte entre'), img('petit-prince', 'pp_anatomy', '16 / 10', D, 'L’anatomie : chaque pièce de métal se pose au-dessus de son nom')], caption: 'Une seule scène 3D pour tout le début de la page. Au défilement, le vêtement s’écarte pour le manifeste, puis remonte, et chaque pièce de quincaillerie quitte son orbite pour se poser dans sa case.' },
      { type: 'text', kicker: '3D', title: 'Patronné, cousu, simulé.', body: "Chaque vêtement est d'abord un patron à plat, en centimètres : devant, dos, manches, capuche, poches. Les panneaux sont cousus et drapés par une simulation de tissu, puis figés ; le site ne charge que le résultat, quelques centaines de kilo-octets par pièce. Les impressions, les coutures, le matelassage et le relief sont peints sur le patron lui-même. Le même modèle sert aux photos de la collection, à la scène d'accueil et à la vue 3D des fiches : les mesures affichées sont celles des patrons." },
      { type: 'gallery', items: [img('petit-prince/campagne', 'ensemble', '4 / 5', [640, 1200], 'Le coupe-vent Laminoir graphite au-dessus d’un sol de tôle perforée'), img('petit-prince/campagne', 'sac', '4 / 5', [640, 1200], 'Le Sac Poinçon suspendu à une patère chromée'), img('petit-prince/campagne', 'veste', '4 / 5', [640, 1200], 'La Veste Tôle matelassée, coloris zinc, sur un cintre chromé')], caption: 'La campagne : des images de synthèse rendues depuis les modèles du site. Aucun mannequin, les vêtements tiennent seuls, comme sortis du moule.' },
      { type: 'pair', items: [img('petit-prince', 'pp_viewer_hoodie', '4 / 5', [800, 1400], 'Vue 3D du Hoodie Coulée sur sa fiche'), img('petit-prince', 'pp_viewer_sac', '4 / 5', [800, 1400], 'Vue 3D du Sac Poinçon sur sa fiche')], caption: 'Sur chaque fiche, la pièce se tourne à la souris, au doigt ou au clavier. Changer de coloris repeint le modèle sans le recharger.' },
      { type: 'text', kicker: 'E-commerce', title: 'Un vrai panier, aucun faux paiement.', body: "Collection filtrable et triable, fiches avec coloris, taille obligatoire, guide des mesures et pièces associées, panier en tiroir et en page : quantités, retrait, total, état vide, enregistrement sur l'appareil et synchronisation entre onglets. Le bouton Commander n'ouvre pas de faux paiement : il explique que la marque est fictive. Le panier est construit pour Shopify : chaque ligne correspond déjà à une variante, et un adaptateur suffit pour passer au vrai paiement." },
      { type: 'gallery', items: [img('petit-prince', 'pp_collection', '16 / 10', D, 'La collection : filtres par catégorie et tri par prix'), img('petit-prince', 'pp_piece', '16 / 10', D, 'La fiche du Sac Poinçon'), img('petit-prince', 'pp_drawer', '16 / 10', D, 'Le panier en tiroir, après un ajout')], caption: 'Collection, fiche produit et panier : le site passe en clair, couleur craie, pour laisser les pièces au premier plan.' },
      { type: 'gallery', items: [img('petit-prince', 'pp_m_anatomy', '9 / 19.5', M, 'L’anatomie sur téléphone'), img('petit-prince', 'pp_m_piece', '9 / 19.5', M, 'Une fiche produit sur téléphone'), img('petit-prince', 'pp_m_cart', '9 / 19.5', M, 'Le panier sur téléphone')], caption: 'Sur téléphone : la scène 3D s’allège, les photos des fiches défilent à l’horizontale et le bouton d’achat reste à portée de pouce.' },
      { type: 'intentions', title: 'Ce que le site sait faire', items: [
        ['Ouverture « presse »', 'Les deux moitiés du logo se referment, un éclat de chrome, puis la scène. Une fois par visite, passable, absente en mouvement réduit.', 'livré'],
        ['Scène 3D pilotée par le défilement', 'Héros, manifeste, anatomie : une seule scène, en pause hors écran, plus légère sur téléphone.', 'livré'],
        ['Quincaillerie interactive', 'Huit pièces chromées en orbite, qui s’écartent du curseur puis se rangent dans la grille.', 'livré'],
        ['Collection', 'Filtres par catégorie et tri par prix, gardés dans l’adresse de la page.', 'livré'],
        ['Fiche produit et vue 3D', 'Photos par coloris, tailles, mesures, pièces associées, modèle 3D à tourner.', 'livré'],
        ['Panier', 'Ajout, quantités, retrait, total, état vide, enregistrement local, synchronisation entre onglets.', 'livré'],
        ['Paiement', 'Non ouvert : la marque est fictive. Architecture prête pour Shopify.', 'démo'],
        ['Sans 3D, clavier, mouvement réduit', 'Affiche à la place de la scène, focus maîtrisé dans le menu et le panier, aucune animation automatique si le système le demande.', 'livré'],
      ] },
      { type: 'concept', href: 'concepts/petit-prince/', title: 'Visiter la boutique PETIT PRINCE', text: 'Le site complet du concept : accueil en 3D, collection, fiches, maison et panier. Il s’ouvre dans cette fenêtre, avec un retour au portfolio.' },
      { type: 'type', families: [['Archivo', 'Titres, très larges ; interface', 'Aa'], ['Geist Mono', 'Références, prix, libellés', 'PP-01'], ['Instrument Serif', 'Accent italique', 'tout.']] },
      { type: 'palette', colors: [['Fonderie', '#0b0b0c'], ['Graphite', '#1c1d20'], ['Zinc', '#6e737a'], ['Zamak', '#a9aeb4'], ['Craie', '#eceae4']] },
    ],
  },
];
