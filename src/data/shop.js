/**
 * Boutique Shopify — connexion directe à la Storefront API, sans serveur.
 *
 * Shopify reste la seule source du commerce : produits, prix, variantes,
 * disponibilité, images, panier et paiement viennent de la boutique. Le site
 * n'invente rien et ne garde aucun prix en dur.
 *
 * Activer la boutique (voir SHOPIFY.md) :
 *   1. renseigner `domain` avec l'adresse « ….myshopify.com » de la boutique ;
 *   2. reconstruire et redéployer le site.
 * Tant que `domain` est vide, aucun lien, bouton ou panier de boutique n'apparaît.
 *
 * Accès « sans jeton » (tokenless) : produits, collections, recherche et panier
 * fonctionnent sans clé. Le jeton public du canal Headless est facultatif ; il
 * est public par nature (visible dans le navigateur) : JAMAIS de jeton privé ici.
 */
export const shopConfig = {
  /** boutique « Ma boutique 2 » de Noah (adresse publique, pas un secret) — vide = boutique désactivée */
  domain: 'bsr16y-0d.myshopify.com',
  /** facultatif : jeton PUBLIC Storefront (canal Headless) */
  publicToken: '',
  /** version stable de l'API (shopify.dev/docs/api/usage/versioning) */
  apiVersion: '2026-10',
  /** prix, taxes et traductions pour la France */
  country: 'FR',
  language: 'FR',
};

const HOST = /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/;

/**
 * Configuration effective. Les variables d'environnement du build
 * (VITE_SHOP_DOMAIN, VITE_SHOP_TOKEN) priment sur ce fichier ;
 * VITE_SHOP_ENDPOINT sert uniquement aux tests (boutique de démo officielle mock.shop).
 */
export function resolveShop(env = {}) {
  const domain = String(env.VITE_SHOP_DOMAIN ?? shopConfig.domain ?? '').trim().toLowerCase()
    .replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (domain && !HOST.test(domain)) throw new Error(`Adresse de boutique invalide : « ${domain} » (attendu : ma-boutique.myshopify.com)`);
  const token = String(env.VITE_SHOP_TOKEN ?? shopConfig.publicToken ?? '').trim();
  if (token && !/^[A-Za-z0-9_-]{16,128}$/.test(token)) throw new Error('Jeton Storefront invalide.');
  if (/^shpat_|^shpss_|^shppa_/.test(token)) throw new Error('Jeton PRIVÉ détecté : seul un jeton public Storefront peut figurer dans le site.');
  const custom = String(env.VITE_SHOP_ENDPOINT || '').trim();
  const endpoint = custom || (domain ? `https://${domain}/api/${shopConfig.apiVersion}/graphql.json` : '');
  if (endpoint && !endpoint.startsWith('https://')) throw new Error('La boutique doit être appelée en https://');
  return {
    enabled: Boolean(endpoint),
    endpoint,
    token,
    origin: endpoint ? new URL(endpoint).origin : '',
    country: shopConfig.country,
    language: shopConfig.language,
    test: Boolean(custom),
  };
}
