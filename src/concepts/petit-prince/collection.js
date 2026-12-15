/**
 * PETIT PRINCE® — page Drop 001 : les deux produits (rendus 3D, textes et caractéristiques des
 * planches, prix honnête, liens vers les fiches) et les planches officielles agrandissables.
 */
import { initShell, $, productHTML, mountBoards } from './shell.js';
import { PRODUCTS } from './data.js';
import { initScroll } from '../../core/scroll.js';

$('[data-drop-list]').innerHTML = PRODUCTS.map((p) => productHTML(p, { heading: 'h2' })).join('');
mountBoards($('[data-boards]'));
initShell();
initScroll();
