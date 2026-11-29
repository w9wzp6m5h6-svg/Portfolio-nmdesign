/**
 * Page Offres reliée à Shopify : une carte qui porte data-shop-product="identifiant"
 * reçoit un bouton « Commander en ligne » avec le prix réel — uniquement si ce
 * produit existe dans la boutique. Sinon la carte reste telle quelle (demande de projet).
 */
import { esc } from '../core/escape.js';
import { storefront } from './client.js';
import { productsByHandle } from './queries.js';
import { money, productHref } from './format.js';

export async function enhanceOffers() {
  const cards = [...document.querySelectorAll('[data-shop-product]')];
  const handles = [...new Set(cards.map((c) => c.dataset.shopProduct).filter((h) => /^[a-z0-9][a-z0-9-]*$/.test(h)))].slice(0, 10);
  if (!handles.length) return;
  let data;
  try {
    data = await storefront(productsByHandle(handles.length), Object.fromEntries(handles.map((h, i) => [`h${i}`, h])));
  } catch (err) {
    console.warn('[NM] offres en ligne indisponibles :', err.message);
    return; // les cartes gardent leur bouton de demande de projet
  }
  handles.forEach((handle, i) => {
    const p = data[`p${i}`];
    if (!p) return;
    const min = p.priceRange?.minVariantPrice;
    const from = Number(p.priceRange?.maxVariantPrice?.amount) > Number(min?.amount);
    cards.filter((c) => c.dataset.shopProduct === handle).forEach((card) => {
      const slot = card.querySelector('[data-shop-slot]') || card;
      if (p.availableForSale) {
        slot.insertAdjacentHTML('beforeend', `<a class="btn btn--ghost shop-buy" href="${esc(productHref(handle))}">
          <span>Commander en ligne<span class="shop-buy__price">${from ? 'dès ' : ''}${esc(money(min))}</span></span><span class="btn__arrow" aria-hidden="true">→</span></a>`);
      } else {
        slot.insertAdjacentHTML('beforeend', '<p class="shop-buy shop-buy--out label">Complet en ligne pour le moment</p>');
      }
    });
  });
}
