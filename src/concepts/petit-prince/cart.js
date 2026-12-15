/**
 * PETIT PRINCE® — panier.
 *
 * Une ligne = une variante (produit × coloris × taille) et sa quantité (1 → 10), enregistrée dans le
 * navigateur (localStorage, synchronisée entre onglets) : le panier survit au rechargement et à la
 * navigation entre les pages.
 *
 * Paiement : il passe uniquement par Shopify. Tant que les pièces ne sont pas créées dans la boutique
 * (data.js → SHOPIFY.variants vide), `checkoutReady` est faux et aucun bouton de commande n'apparaît.
 * Une fois les variantes associées, `checkout()` crée un vrai panier Shopify (Storefront API,
 * mutation cartCreate) avec les mêmes lignes et renvoie l'adresse du paiement sécurisé Shopify.
 */
import { PRODUCTS, byId, sku as skuOf, hasPrice, SHOPIFY } from './data.js';
import { SHOP, storefront, ShopError } from '../../shop/client.js';
import { CART_CREATE } from '../../shop/queries.js';

const KEY = 'petit-prince:cart:v2';
export const MAX_QTY = 10;

const store = {
  load() {
    try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
  },
  save(lines) {
    try { localStorage.setItem(KEY, JSON.stringify(lines)); return true; } catch { return false; }
  },
};

/** Ne garde que des lignes valides (produit, coloris et taille existants, quantité 1 → 10). */
function sanitize(raw) {
  const out = [];
  if (!Array.isArray(raw)) return out;
  for (const l of raw) {
    const p = byId(l?.id);
    if (!p || !p.colours.some((c) => c.id === l.colour) || !p.sizes.includes(l.size)) continue;
    const qty = Math.min(MAX_QTY, Math.max(1, Math.floor(Number(l.qty) || 1)));
    const key = skuOf(p, l.colour, l.size);
    const prev = out.find((x) => x.sku === key);
    if (prev) prev.qty = Math.min(MAX_QTY, prev.qty + qty);
    else out.push({ sku: key, id: p.id, colour: l.colour, size: l.size, qty });
  }
  return out;
}

function createCart() {
  let lines = sanitize(store.load());
  let persisted = true;
  const subs = new Set();
  const emit = (change) => subs.forEach((fn) => fn(api, change));
  const commit = (change) => { persisted = store.save(lines); emit(change); };

  const api = {
    get lines() { return lines.map((l) => ({ ...l, product: byId(l.id) })); },
    get count() { return lines.reduce((n, l) => n + l.qty, 0); },
    /** Total chiffré, ou null si un prix n'est pas encore fixé (aucun total inventé). */
    get subtotal() {
      if (!lines.every((l) => hasPrice(byId(l.id)))) return null;
      return lines.reduce((n, l) => n + l.qty * byId(l.id).price, 0);
    },
    /** false si le navigateur refuse l'enregistrement (navigation privée stricte) : le panier vit le temps de la page. */
    get persisted() { return persisted; },
    /** Vrai seulement si la boutique Shopify est configurée et que chaque ligne a sa variante Shopify. */
    get checkoutReady() { return !!SHOP.enabled && lines.length > 0 && lines.every((l) => SHOPIFY.variants[l.sku]); },
    add({ id, colour, size, qty = 1 }) {
      const p = byId(id);
      if (!p) throw new Error(`produit inconnu : ${id}`);
      if (!p.colours.some((c) => c.id === colour)) throw new Error(`coloris inconnu : ${colour}`);
      if (!p.sizes.includes(size)) throw new Error(`taille inconnue : ${size}`);
      const key = skuOf(p, colour, size);
      const line = lines.find((l) => l.sku === key);
      const want = Math.max(1, Math.floor(Number(qty) || 1));
      let added;
      if (line) { added = Math.min(MAX_QTY, line.qty + want) - line.qty; line.qty += added; }
      else { added = Math.min(MAX_QTY, want); lines.push({ sku: key, id, colour, size, qty: added }); }
      commit({ type: 'add', sku: key, added });
      return added;
    },
    setQty(key, qty) {
      const line = lines.find((l) => l.sku === key);
      if (!line) return;
      const q = Math.floor(Number(qty));
      if (!(q > 0)) { api.remove(key); return; }
      line.qty = Math.min(MAX_QTY, q);
      commit({ type: 'qty', sku: key });
    },
    remove(key) {
      const before = lines.length;
      lines = lines.filter((l) => l.sku !== key);
      if (lines.length !== before) commit({ type: 'remove', sku: key });
    },
    clear() { lines = []; commit({ type: 'clear' }); },
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },

    /** Crée le panier Shopify et renvoie l'adresse du paiement (https) — uniquement si checkoutReady. */
    async checkout() {
      if (!api.checkoutReady) throw new ShopError('La boutique n’est pas encore ouverte.', 'config');
      const input = lines.map((l) => ({ merchandiseId: SHOPIFY.variants[l.sku], quantity: l.qty }));
      const data = await storefront(CART_CREATE, { lines: input });
      const errs = data?.cartCreate?.userErrors || [];
      if (errs.length) throw new ShopError(errs[0].message || 'La boutique a refusé le panier.', 'user', errs);
      const url = data?.cartCreate?.cart?.checkoutUrl;
      if (!url || !/^https:\/\//.test(url)) throw new ShopError('Adresse de paiement introuvable.', 'graphql');
      return url;
    },
  };

  // autre onglet : on relit le panier
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    lines = sanitize(store.load());
    emit({ type: 'sync' });
  });
  return api;
}

export const cart = createCart();
export { PRODUCTS };
