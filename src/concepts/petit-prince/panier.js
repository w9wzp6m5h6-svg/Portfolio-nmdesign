/**
 * PETIT PRINCE — page panier : lignes (quantités, retrait), récapitulatif, vider, état vide,
 * suggestions. Le bouton « Commander » ouvre l'explication honnête (aucun paiement).
 */
import { initShell, $, lineHTML, bindLines, emptyHTML, cardHTML, paint, toast } from './shell.js';
import { PRODUCTS, euro } from './data.js';
import { cart } from './cart.js';

initShell();

const lines = $('[data-page-lines]');
const summary = $('[data-summary]');
const wrap = $('[data-cart]');
const headCount = $('[data-cart-heading-count]');
const suggestSection = $('[data-suggest-section]');
const suggest = $('[data-suggest]');
const clearBtn = $('[data-clear]');
let confirming = false;

function render() {
  const ls = cart.lines;
  const n = cart.count;
  headCount.textContent = n ? `(${n})` : 'vide.';
  wrap.classList.toggle('is-empty', !ls.length);
  lines.innerHTML = ls.length ? ls.map(lineHTML).join('') : emptyHTML();
  summary.hidden = !ls.length;
  $('[data-sum-count]').textContent = String(n);
  $('[data-sum-subtotal]').textContent = euro(cart.subtotal);
  $('[data-sum-total]').textContent = euro(cart.subtotal);
  if (!cart.persisted) $('[data-persist-note]').textContent = 'Ce navigateur refuse l\'enregistrement local : le panier disparaîtra en quittant la page. Concept fictif, aucun paiement.';

  // suggestions : les pièces qui ne sont pas déjà dans le panier
  const inCart = new Set(ls.map((l) => l.id));
  const rest = PRODUCTS.filter((p) => !inCart.has(p.id)).slice(0, 3);
  suggestSection.hidden = !rest.length;
  suggest.innerHTML = rest.map((p) => cardHTML(p)).join('');
  paint(suggest);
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
