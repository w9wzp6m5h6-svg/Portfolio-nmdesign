/**
 * Client de la Storefront API Shopify (GraphQL, appelé depuis le navigateur).
 * Configuration publique injectée au build (src/data/shop.js → __SHOP__) :
 * adresse de la boutique et, au besoin, jeton PUBLIC. Aucun secret ici.
 *
 * Chaque requête est faite dans le contexte France (@inContext) : prix en
 * euros, taxes et traductions de la boutique pour la France quand elles existent.
 */
/* global __SHOP__ */
export const SHOP = (typeof __SHOP__ !== 'undefined' && __SHOP__) || { enabled: false };

export class ShopError extends Error {
  constructor(message, kind = 'api', detail = null) {
    super(message);
    this.kind = kind; // network | http | graphql | user
    this.detail = detail;
  }
}

const TIMEOUT_MS = 12000;

/**
 * Exécute une requête Storefront. `query` peut utiliser $country et $language :
 * ils sont fournis automatiquement.
 */
export async function storefront(query, variables = {}) {
  if (!SHOP.enabled) throw new ShopError('La boutique n’est pas configurée.', 'config');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
  if (SHOP.token) headers['X-Shopify-Storefront-Access-Token'] = SHOP.token;
  const body = JSON.stringify({ query, variables: { country: SHOP.country, language: SHOP.language, ...variables } });
  let res;
  try {
    res = await fetch(SHOP.endpoint, { method: 'POST', headers, body, signal: ctrl.signal, credentials: 'omit', mode: 'cors' });
  } catch (err) {
    throw new ShopError(err?.name === 'AbortError'
      ? 'La boutique met trop de temps à répondre. Réessayez dans un instant.'
      : 'Impossible de joindre la boutique. Vérifiez votre connexion puis réessayez.', 'network', err);
  } finally {
    clearTimeout(timer);
  }
  let json = null;
  try { json = await res.json(); } catch { /* réponse vide ou non JSON */ }
  if (!res.ok) {
    const message = res.status === 429 || res.status === 430
      ? 'La boutique est très sollicitée. Réessayez dans un instant.'
      : res.status === 401 || res.status === 403
        ? 'La boutique refuse l’accès au catalogue (réglages Shopify à vérifier).'
        : `La boutique a répondu par une erreur (${res.status}). Réessayez dans un instant.`;
    throw new ShopError(message, 'http', json);
  }
  if (json?.errors?.length) {
    console.error('[NM] Shopify :', json.errors);
    throw new ShopError('La boutique a renvoyé une erreur. Réessayez dans un instant.', 'graphql', json.errors);
  }
  if (!json?.data) throw new ShopError('Réponse inattendue de la boutique.', 'graphql');
  return json.data;
}

/** Erreurs métier renvoyées par les mutations du panier (stock, quantité, ligne inconnue…). */
export function assertNoUserErrors(payload) {
  const errors = payload?.userErrors || [];
  if (errors.length) throw new ShopError(errors.map((e) => e.message).join(' '), 'user', errors);
  return payload;
}
