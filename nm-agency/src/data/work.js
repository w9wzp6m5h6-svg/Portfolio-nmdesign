/**
 * Projets NM Agency = les projets du portfolio NM Design, sans réécriture.
 * Source unique : src/data/projects.js (textes, images, statuts « projet réel » / « concept »).
 *
 * Deux disciplines : 'web' (Web Design) et 'video' (Production vidéo).
 * Tous les projets publiés aujourd'hui sont des projets web. Pour ajouter un film :
 *   1. l'ajouter dans src/data/projects.js avec `discipline: 'video'` (et ses vraies images) ;
 *   2. il apparaît dans la sélection, le filtre « Vidéo » et sa page projet.
 * Rien n'est inventé ici : sans film publié, le filtre Vidéo l'indique simplement.
 */
import { projects } from '../../../src/data/projects.js';

export const DISCIPLINES = { web: 'Web Design', video: 'Production vidéo' };

/**
 * Projets présents dans le dépôt mais pas encore publiés sur le portfolio en ligne : absents de NM Agency
 * (accueil, pages projet, et leurs images ne sont pas copiées au build).
 * PETIT PRINCE® : Noah veut d'abord un aperçu privé avant toute publication (docs/ETAT-DU-PROJET.md).
 * Pour le publier : retirer son slug de cette liste.
 */
export const UNPUBLISHED = ['petit-prince'];

export const work = projects.filter((p) => !UNPUBLISHED.includes(p.slug)).map((p) => ({
  ...p,
  discipline: p.discipline || 'web',
  kind: p.real ? 'Projet client' : /exploration/i.test(p.status || '') ? 'Exploration personnelle' : 'Concept personnel',
}));

export const bySlug = (slug) => work.find((p) => p.slug === slug);

// Ordre de la sélection d'accueil : le projet réel d'abord, puis le yacht (Azuréa) et la canette (ÉLAN).
const ORDER = ['cynthia-rimo', 'azurea', 'elan', 'petit-prince', 'portant', 'stride', 'vanta', 'oscillo', 'afterimage'];
export const ordered = [...work].sort((a, b) => (ORDER.indexOf(a.slug) + 99) % 99 - (ORDER.indexOf(b.slug) + 99) % 99);

/** Image principale d'une vignette : l'écran du site (`card`) ou la couverture. */
export const cardImage = (p) => p.card || p.cover;
