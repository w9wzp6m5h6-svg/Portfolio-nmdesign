/**
 * Typographie « luxe » du site Azuréa, appliquée UNIQUEMENT à la capture du Reel : le site en ligne ne change pas.
 *   titres : Cormorant (graisse 500, plus nette que Cormorant Garamond 300 à l'écran d'un téléphone filmé)
 *   texte, boutons, formulaires : Jost (géométrique, élégante, plus aérée qu'Inter)
 *   chiffres alignés (prix, durées) pour une lecture propre des montants.
 * Polices sous licence SIL Open Font License (paquets npm @fontsource-variable/cormorant et /jost, 5.3.0),
 * attendues dans fonts/ : cormorant-latin-wght-normal.woff2, cormorant-latin-wght-italic.woff2, jost-latin-wght-normal.woff2
 */
import { readFileSync } from 'node:fs';
const D = new URL('./fonts/', import.meta.url).pathname;
const b64 = (f) => readFileSync(D + f).toString('base64');
const face = (family, file, weight, style = 'normal') => `@font-face{font-family:'${family}';src:url(data:font/woff2;base64,${b64(file)}) format('woff2');font-weight:${weight};font-style:${style};font-display:block}`;
const TITRES = '.az-h2,.az-hero__title,.az-yacht__name,.az-detail__title,.az-exp__title,.az-estimate__total,.az-confirm__title,.az-detail__next a,.az-menu__nav a,.az-intro__word,.az-wake__quote';
export const POLICE_LUXE = [
  face('NM Cormorant', 'cormorant-latin-wght-normal.woff2', '300 700'),
  face('NM Cormorant', 'cormorant-latin-wght-italic.woff2', '300 700', 'italic'),
  face('NM Jost', 'jost-latin-wght-normal.woff2', '100 900'),
  `html .azurea{--az-serif:'NM Cormorant',Georgia,serif;--az-sans:'NM Jost',system-ui,sans-serif;--f-text:'NM Jost',system-ui,sans-serif;font-variant-numeric:lining-nums}`,
  `.azurea :is(button,input,select,textarea){font-family:inherit}`,
  `${TITRES}{font-weight:500}.az-yacht__line,.az-detail__line{font-style:normal;font-weight:500}`,
].join('\n');
export const FAMILLES = ["500 40px 'NM Cormorant'", "italic 500 40px 'NM Cormorant'", "400 16px 'NM Jost'", "600 16px 'NM Jost'"];
