/**
 * Boutique Shopify — chargée seulement quand une boutique est configurée
 * (src/data/shop.js). Elle ne s'affiche que si la boutique est réellement
 * ouverte (status.js) : liens Boutique, panier, catalogue, fiches, offres reliées.
 */
import { shopStatus } from './status.js';
import { initCartUI } from './cart-ui.js';
import { initCatalog, showClosed } from './catalog.js';
import { initProduct, productClosed } from './product.js';
import { enhanceOffers } from './offers.js';

export async function initShop() {
  const status = await shopStatus();
  const page = document.body.dataset.page;
  document.documentElement.dataset.shop = status;

  if (status !== 'open') {
    // boutique fermée ou vide : aucun lien ni panier ; les pages boutique l'expliquent
    if (page === 'shop') (status === 'error' ? initCatalog : showClosed)();
    if (page === 'product') productClosed(status);
    return;
  }

  document.querySelectorAll('[data-shop-link]').forEach((el) => { el.hidden = false; });
  initCartUI();
  if (page === 'shop') initCatalog();
  if (page === 'product') initProduct();
  if (page === 'offers') enhanceOffers();
}
