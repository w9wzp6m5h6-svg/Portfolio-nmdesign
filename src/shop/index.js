/**
 * Boutique Shopify — chargée seulement quand une boutique est configurée
 * (src/data/shop.js). Panier sur toutes les pages, catalogue, fiche produit,
 * offres reliées aux produits.
 */
import { initCartUI } from './cart-ui.js';
import { initCatalog } from './catalog.js';
import { initProduct } from './product.js';
import { enhanceOffers } from './offers.js';

export function initShop() {
  initCartUI();
  const page = document.body.dataset.page;
  if (page === 'shop') initCatalog();
  if (page === 'product') initProduct();
  if (page === 'offers') enhanceOffers();
}
