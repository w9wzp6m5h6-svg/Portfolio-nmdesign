/**
 * PETIT PRINCE® — collection du Drop 001 : le Windbreaker Set en quatre coloris (cartes : rendu de
 * face, de dos au survol), la NY Plate Cap, les cinq planches officielles agrandissables.
 * Prix : celui de data.js, sinon « Prix au lancement » (aucun prix inventé).
 */
import { initShell, $, lookCardHTML, mountBoards, boardsOf, fillFeature } from './shell.js';
import { BRAND, PRODUCTS, byId, lookOf, euro } from './data.js';
import { initScroll } from '../../core/scroll.js';

const set = byId('windbreaker-set');
const cap = byId('ny-plate-cap');
const material = lookOf(set, set.colours[0].id).specs.find(([k]) => k === 'Matière')?.[1];

$('[data-brand-intro]').textContent = BRAND.intro;
$('[data-ws-line]').textContent = [set.pieces, `${set.colours.length} coloris, une même coupe`, material].filter(Boolean).join(' · ');
$('[data-coll-looks]').innerHTML = set.colours.map((c) => lookCardHTML(set, c.id, { heading: 'h3', eager: true })).join('');
fillFeature($('[data-feature]'), cap);
$('[data-cap-price]').textContent = euro(cap.price);
mountBoards($('[data-boards]'), boardsOf(PRODUCTS));
initShell();
initScroll();
