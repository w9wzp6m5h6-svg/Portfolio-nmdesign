/**
 * PETIT PRINCE® — page panier : lignes (quantités, retrait), récapitulatif honnête (pas de total
 * chiffré tant que les prix ne sont pas configurés), commande Shopify seulement si elle est branchée,
 * « vider » avec confirmation dans la page.
 */
import { initShell, $, lineHTML, bindLines, emptyHTML, totalsHTML, checkoutHTML, toast } from './shell.js';
import { cart } from './cart.js';
import { initScroll } from '../../core/scroll.js';

initShell();
initScroll();

const lines = $('[data-page-lines]');
const summary = $('[data-summary]');
const headCount = $('[data-cart-heading-count]');
const clearBtn = $('[data-clear]');
let confirming = false;

function render() {
  const ls = cart.lines;
  const n = cart.count;
  headCount.textContent = n ? `(${n})` : '';
  lines.innerHTML = ls.length ? ls.map(lineHTML).join('') : emptyHTML();
  summary.hidden = !ls.length;
  $('[data-sum-count]').textContent = String(n);
  $('[data-sum-totals]').innerHTML = totalsHTML();
  $('[data-sum-checkout]').innerHTML = checkoutHTML();
  resetClear();
}

// « Vider le panier » demande une confirmation dans la page (deux clics)
function resetClear() { confirming = false; clearBtn.textContent = 'Vider le panier'; }
clearBtn.addEventListener('click', () => {
  if (!confirming) { confirming = true; clearBtn.textContent = 'Confirmer : tout retirer'; return; }
  cart.clear();
  toast('Panier vidé.');
  $('.pp-empty a', lines)?.focus();
});
clearBtn.addEventListener('blur', () => setTimeout(resetClear, 200));

bindLines(lines, () => $('.pp-empty a', lines));
cart.subscribe(render);
render();
