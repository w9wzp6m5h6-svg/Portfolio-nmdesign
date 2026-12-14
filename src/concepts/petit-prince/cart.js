/**
 * PETIT PRINCE — panier.
 *
 * Le panier est un état local (une ligne = une variante : produit × coloris × taille, et sa quantité),
 * enregistré dans le navigateur par un « adaptateur » interchangeable :
 *   - localAdapter (utilisé ici) : localStorage, synchronisé entre onglets ;
 *   - pour une vraie boutique, un adaptateur Shopify reprendrait la même interface (load / save)
 *     en appelant la Storefront API (cartCreate, cartLinesAdd, cartLinesUpdate, cartLinesRemove)
 *     avec l'identifiant de variante Shopify associé à chaque sku, puis ouvrirait cart.checkoutUrl.
 *     Ce branchement n'est pas fait : PETIT PRINCE est une marque fictive, sans boutique ni paiement.
 */
import { PRODUCTS, byId, sku as skuOf } from './data.js';

const KEY = 'petit-prince:cart:v1';
export const MAX_QTY = 10;

export const localAdapter = {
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

function createCart(adapter) {
  let lines = sanitize(adapter.load());
  let persisted = true;
  const subs = new Set();
  const emit = (change) => subs.forEach((fn) => fn(api, change));
  const commit = (change) => { persisted = adapter.save(lines); emit(change); };

  const api = {
    get lines() { return lines.map((l) => ({ ...l, product: byId(l.id) })); },
    get count() { return lines.reduce((n, l) => n + l.qty, 0); },
    get subtotal() { return lines.reduce((n, l) => n + l.qty * byId(l.id).price, 0); },
    /** false si le navigateur refuse l'enregistrement (navigation privée stricte) : le panier vit alors le temps de la page. */
    get persisted() { return persisted; },
    add({ id, colour, size, qty = 1 }) {
      const p = byId(id);
      if (!p) throw new Error(`produit inconnu : ${id}`);
      if (!p.colours.some((c) => c.id === colour)) throw new Error(`coloris inconnu : ${colour}`);
      if (!p.sizes.includes(size)) throw new Error(`taille inconnue : ${size}`);
      const key = skuOf(p, colour, size);
      const line = lines.find((l) => l.sku === key);
      let added = qty;
      if (line) { added = Math.min(MAX_QTY, line.qty + qty) - line.qty; line.qty += added; }
      else lines.push({ sku: key, id, colour, size, qty: Math.min(MAX_QTY, qty) });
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
  };

  // autre onglet : on relit le panier
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    lines = sanitize(adapter.load());
    emit({ type: 'sync' });
  });
  return api;
}

export const cart = createCart(localAdapter);
export { PRODUCTS };
