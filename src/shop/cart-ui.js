/**
 * Panier latéral (feuille NM Design) et compteur de l'en-tête.
 * Tout ce qui s'affiche vient de la réponse de Shopify : lignes, quantités,
 * prix unitaires, totaux, lien de paiement.
 */
import { makeSheet } from '../sections/commerce.js';
import { esc } from '../core/escape.js';
import { storefront } from './client.js';
import { SHOP_INFO } from './queries.js';
import { subscribe, loadCart, updateLine, removeLine, checkoutUrl } from './cart.js';
import { money, imageTag, productHref } from './format.js';

let sheet = null;
export const openCart = () => sheet?.open();

const plural = (n) => `${n} article${n > 1 ? 's' : ''}`;
const variantLabel = (v) => (v.selectedOptions || [])
  .filter((o) => !(o.name === 'Title' && o.value === 'Default Title'))
  .map((o) => `${o.name} : ${o.value}`).join(' · ');

function lineTemplate(line) {
  const v = line.merchandise || {};
  const title = v.product?.title || 'Article';
  const href = v.product?.handle ? productHref(v.product.handle, v.id) : null;
  const detail = variantLabel(v);
  const media = v.image ? imageTag(v.image, { sizes: '88px', widths: [120, 240], alt: title, cls: 'cart-line__img' }) : '';
  return `
    <li class="cart-line" data-line="${esc(line.id)}" data-qty="${line.quantity}">
      ${href ? `<a class="cart-line__media" href="${esc(href)}" tabindex="-1" aria-hidden="true">${media}</a>` : `<span class="cart-line__media">${media}</span>`}
      <div class="cart-line__body">
        <p class="cart-line__title">${href ? `<a href="${esc(href)}">${esc(title)}</a>` : esc(title)}</p>
        ${detail ? `<p class="cart-line__variant">${esc(detail)}</p>` : ''}
        <p class="cart-line__unit">${esc(money(line.cost?.amountPerQuantity))} l’unité</p>
        <div class="cart-line__actions">
          <div class="qty" role="group" aria-label="Quantité de ${esc(title)}">
            <button class="qty__btn" type="button" data-line-action="dec" aria-label="Diminuer la quantité">−</button>
            <span class="qty__value">${line.quantity}</span>
            <button class="qty__btn" type="button" data-line-action="inc" aria-label="Augmenter la quantité">+</button>
          </div>
          <button class="cart-line__remove" type="button" data-line-action="remove">Retirer<span class="visually-hidden"> ${esc(title)}</span></button>
        </div>
      </div>
      <p class="cart-line__total">${esc(money(line.cost?.totalAmount))}</p>
    </li>`;
}

export function initCartUI() {
  const dialog = document.getElementById('cart');
  if (!dialog) return;
  sheet = makeSheet(dialog);
  const $ = (s) => dialog.querySelector(s);
  const linesEl = $('[data-cart-lines]');
  const emptyEl = $('[data-cart-empty]');
  const footEl = $('[data-cart-foot]');
  const statusEl = $('[data-cart-status]');
  const subtotalEl = $('[data-cart-subtotal]');
  const totalRow = $('[data-cart-total-row]');
  const totalEl = $('[data-cart-total]');
  const checkout = $('[data-cart-checkout]');
  const counts = document.querySelectorAll('[data-cart-count]');
  const openers = document.querySelectorAll('[data-cart-open]');

  const setStatus = (text, isError = false) => {
    statusEl.textContent = text || '';
    statusEl.classList.toggle('is-error', Boolean(text) && isError);
  };
  const setBusy = (busy) => {
    dialog.querySelector('.sheet__panel').setAttribute('aria-busy', String(busy));
    linesEl.querySelectorAll('button').forEach((b) => { b.disabled = busy; });
  };

  const render = (cart) => {
    const n = cart?.totalQuantity || 0;
    counts.forEach((el) => { el.textContent = String(n); el.classList.toggle('is-empty', n === 0); });
    openers.forEach((b) => b.setAttribute('aria-label', `Panier, ${plural(n)}`));
    const lines = cart?.lines?.nodes || [];
    linesEl.innerHTML = lines.map(lineTemplate).join('');
    emptyEl.hidden = lines.length > 0;
    footEl.hidden = lines.length === 0;
    if (!lines.length) return;
    const sub = cart.cost?.subtotalAmount;
    const total = cart.cost?.totalAmount;
    subtotalEl.textContent = money(sub);
    const differs = total && sub && Number(total.amount) !== Number(sub.amount);
    totalRow.hidden = !differs;
    if (differs) totalEl.textContent = money(total);
    const url = checkoutUrl();
    checkout.hidden = !url;
    if (url) checkout.href = url;
  };

  openers.forEach((b) => b.addEventListener('click', () => sheet.open()));
  subscribe(render);
  loadCart().catch((err) => setStatus(err.message, true));

  linesEl.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-line-action]');
    if (!btn) return;
    const line = btn.closest('[data-line]');
    const qty = Number(line.dataset.qty);
    const action = btn.dataset.lineAction;
    setBusy(true);
    setStatus('Mise à jour du panier…');
    try {
      if (action === 'remove') await removeLine(line.dataset.line);
      else await updateLine(line.dataset.line, action === 'inc' ? qty + 1 : qty - 1);
      setStatus(action === 'remove' || (action === 'dec' && qty <= 1) ? 'Article retiré du panier.' : 'Quantité mise à jour.');
    } catch (err) {
      setStatus(err.message, true);
    } finally {
      setBusy(false);
    }
  });

  // le paiement se fait sur la page sécurisée de Shopify (même onglet)
  checkout.addEventListener('click', (e) => {
    const url = checkoutUrl();
    if (!url) { e.preventDefault(); setStatus('Le paiement n’est pas disponible pour le moment. Réessayez dans un instant.', true); return; }
    checkout.classList.add('is-busy');
    checkout.setAttribute('aria-busy', 'true');
  });
  // retour arrière depuis le paiement (cache du navigateur) : bouton de nouveau utilisable
  window.addEventListener('pageshow', () => { checkout.classList.remove('is-busy'); checkout.removeAttribute('aria-busy'); });

  fillPolicies(document);
}

/* Conditions de vente et politiques publiées dans Shopify (liens réels uniquement).
   Une seule requête ; les blocs ajoutés plus tard (fiche produit) sont remplis à leur tour. */
let policies = null;
export function fillPolicies(scope = document) {
  policies ||= storefront(SHOP_INFO).then(({ shop }) => ['termsOfService', 'refundPolicy', 'shippingPolicy', 'privacyPolicy']
    .map((k) => shop?.[k]).filter((p) => p?.url && /^https:\/\//.test(p.url))).catch(() => []);
  policies.then((links) => scope.querySelectorAll('[data-shop-policies]').forEach((el) => {
    el.innerHTML = links.map((p) => `<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.title)}</a>`).join('');
    el.hidden = links.length === 0;
  }));
}
