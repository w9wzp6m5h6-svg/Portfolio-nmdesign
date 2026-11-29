/**
 * Panier Shopify réel (Cart API de la Storefront API).
 *  - Le panier vit chez Shopify : lignes, quantités, montants et lien de
 *    paiement viennent de ses réponses, jamais d'un calcul local.
 *  - Seul l'identifiant du panier est gardé dans le navigateur (localStorage)
 *    pour le retrouver d'une page à l'autre.
 *  - Les opérations passent l'une après l'autre (file d'attente) : deux clics
 *    rapides ne se marchent jamais dessus.
 */
import { SHOP, ShopError, storefront, assertNoUserErrors } from './client.js';
import { CART, CART_CREATE, CART_ADD, CART_UPDATE, CART_REMOVE } from './queries.js';

const KEY = `nm.cart:${SHOP.origin || ''}`;
const subscribers = new Set();
let cart = null;
let queue = Promise.resolve();

const readId = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const writeId = (id) => { try { if (id) localStorage.setItem(KEY, id); else localStorage.removeItem(KEY); } catch { /* navigation privée : panier limité à la page */ } };

function setCart(next) {
  cart = next || null;
  writeId(cart?.id);
  subscribers.forEach((fn) => { try { fn(cart); } catch (err) { console.error('[NM] panier :', err); } });
}

export const getCart = () => cart;
export function subscribe(fn) { subscribers.add(fn); fn(cart); return () => subscribers.delete(fn); }

/** Enchaîne les opérations ; une erreur n'empêche pas les suivantes. */
function run(task) {
  const next = queue.then(task, task);
  queue = next.catch(() => {});
  return next;
}

/** Récupère le panier enregistré (s'il existe encore chez Shopify). */
export function loadCart() {
  return run(async () => {
    const id = readId();
    if (!id) return null;
    const data = await storefront(CART, { id });
    // panier expiré ou déjà payé : Shopify ne le renvoie plus
    setCart(data.cart && data.cart.totalQuantity > 0 ? data.cart : null);
    if (!data.cart) writeId(null);
    return cart;
  });
}

const missingCart = (err) => err instanceof ShopError && err.kind === 'user'
  && (err.detail || []).some((e) => (e.field || []).includes('cartId') || /cart.*(not exist|introuvable|n'existe)/i.test(e.message || ''));

/** Ajoute une variante au panier (le crée au premier ajout). */
export function addLine(merchandiseId, quantity = 1) {
  return run(async () => {
    const lines = [{ merchandiseId, quantity }];
    const create = async () => assertNoUserErrors((await storefront(CART_CREATE, { lines })).cartCreate);
    let payload;
    if (cart?.id) {
      try {
        payload = assertNoUserErrors((await storefront(CART_ADD, { cartId: cart.id, lines })).cartLinesAdd);
      } catch (err) {
        if (!missingCart(err)) throw err;
        payload = await create(); // ancien panier expiré : on repart d'un panier neuf
      }
    } else {
      payload = await create();
    }
    setCart(payload.cart);
    return cart;
  });
}

/** Change la quantité d'une ligne (0 = retirer). */
export function updateLine(lineId, quantity) {
  if (quantity <= 0) return removeLine(lineId);
  return run(async () => {
    if (!cart?.id) throw new ShopError('Panier introuvable.', 'user');
    const payload = assertNoUserErrors((await storefront(CART_UPDATE, { cartId: cart.id, lines: [{ id: lineId, quantity }] })).cartLinesUpdate);
    setCart(payload.cart);
    return cart;
  });
}

export function removeLine(lineId) {
  return run(async () => {
    if (!cart?.id) throw new ShopError('Panier introuvable.', 'user');
    const payload = assertNoUserErrors((await storefront(CART_REMOVE, { cartId: cart.id, lineIds: [lineId] })).cartLinesRemove);
    setCart(payload.cart);
    return cart;
  });
}

/** Adresse du paiement sécurisé Shopify pour ce panier. */
export function checkoutUrl() {
  const url = cart?.checkoutUrl;
  if (!url || !/^https:\/\//.test(url)) return null;
  return url;
}
