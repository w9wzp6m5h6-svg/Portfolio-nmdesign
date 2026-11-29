/**
 * La boutique est-elle ouverte ? Une petite requête à Shopify, gardée 5 minutes.
 *  - 'open'   : la boutique répond et a au moins un produit publié → liens, panier, catalogue ;
 *  - 'empty'  : elle répond mais aucun produit n'est publié → boutique « bientôt » ;
 *  - 'locked' : Shopify refuse (boutique protégée par mot de passe…) → boutique « bientôt » ;
 *  - 'error'  : réseau indisponible → rien n'est affiché, nouvel essai à la page suivante.
 * Ainsi, dès que Noah ouvre sa boutique et publie un produit, le site l'affiche
 * tout seul, sans modification du code ni redéploiement.
 */
import { SHOP, ShopError, storefront } from './client.js';

const KEY = `nm.shop.status:${SHOP.origin || ''}`;
const TTL = { open: 5 * 60 * 1000, empty: 15 * 60 * 1000, locked: 15 * 60 * 1000 };

export async function shopStatus() {
  try {
    const cached = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    if (cached && Date.now() - cached.at < (TTL[cached.status] || 0)) return cached.status;
  } catch { /* stockage indisponible */ }
  let status;
  try {
    const data = await storefront('query Open { products(first: 1) { nodes { id } } }');
    status = data.products?.nodes?.length ? 'open' : 'empty';
  } catch (err) {
    status = err instanceof ShopError && (err.kind === 'http' || err.kind === 'graphql') ? 'locked' : 'error';
    if (status === 'locked') console.info('[NM] boutique Shopify fermée pour le moment (protégée ou indisponible).');
  }
  if (status !== 'error') { try { sessionStorage.setItem(KEY, JSON.stringify({ status, at: Date.now() })); } catch { /* */ } }
  return status;
}
