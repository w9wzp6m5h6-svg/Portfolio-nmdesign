/**
 * Page Boutique : catalogue chargé depuis Shopify, filtré par collection.
 * Rien n'est écrit en dur : ajouter, retirer ou modifier un produit dans
 * l'administration Shopify suffit.
 */
import { esc } from '../core/escape.js';
import { ScrollTrigger } from '../core/scroll.js';
import { storefront } from './client.js';
import { CATALOG, COLLECTION } from './queries.js';
import { priceRange, money, imageTag, productHref } from './format.js';

const MARK = '<svg class="mark" viewBox="-6 -6 132 112" fill="none" aria-hidden="true"><polyline class="mark__line" points="0,100 0,0 60,100 60,0 90,60 120,0 120,100" /></svg>';

export function cardTemplate(p, { eager = false } = {}) {
  const compare = p.compareAtPriceRange?.minVariantPrice;
  const onSale = compare && Number(compare.amount) > Number(p.priceRange?.minVariantPrice?.amount || 0);
  const media = p.featuredImage
    ? imageTag(p.featuredImage, { sizes: '(max-width: 620px) 50vw, (max-width: 1100px) 33vw, 25vw', alt: p.title, cls: 'shop-card__img', eager })
    : `<span class="shop-card__placeholder">${MARK}</span>`;
  return `
    <li class="shop-card${p.availableForSale ? '' : ' is-soldout'}">
      <a class="shop-card__link" href="${esc(productHref(p.handle))}">
        <span class="shop-card__media">${media}${p.availableForSale ? '' : '<span class="shop-card__flag label">Épuisé</span>'}</span>
        <span class="shop-card__meta">
          ${p.productType ? `<span class="shop-card__type label">${esc(p.productType)}</span>` : ''}
          <span class="shop-card__title">${esc(p.title)}</span>
          <span class="shop-card__price">${priceRange(p)}${onSale ? ` <s class="shop-price__was">${esc(money(compare))}</s>` : ''}</span>
        </span>
      </a>
    </li>`;
}

/** Boutique fermée ou sans produit : le bloc « ouvre bientôt » remplace le catalogue. */
export function showClosed() {
  const catalog = document.querySelector('[data-shop-catalog]');
  const closed = document.querySelector('[data-shop-closed]');
  if (catalog) catalog.hidden = true;
  if (closed) closed.hidden = false;
  requestAnimationFrame(() => ScrollTrigger.refresh());
}

export function initCatalog() {
  const root = document.querySelector('[data-shop-catalog]');
  if (!root) return;
  const grid = root.querySelector('[data-shop-grid]');
  const filters = root.querySelector('[data-shop-filters]');
  const status = root.querySelector('[data-shop-status]');
  const cache = new Map();

  const show = (products) => {
    grid.setAttribute('aria-busy', 'false');
    if (!products.length) {
      grid.innerHTML = '';
      status.innerHTML = 'Aucun produit en ligne pour le moment. Pour un projet sur mesure, <button class="link" type="button" data-open-brief>décrivez-le ici</button>.';
      return;
    }
    status.textContent = '';
    grid.innerHTML = products.map((p, i) => cardTemplate(p, { eager: i < 4 })).join('');
    requestAnimationFrame(() => ScrollTrigger.refresh());
  };
  const fail = (err, retry) => {
    grid.setAttribute('aria-busy', 'false');
    grid.innerHTML = '';
    status.innerHTML = `${esc(err.message)} <button class="link" type="button" data-shop-retry>Réessayer</button>`;
    status.querySelector('[data-shop-retry]').addEventListener('click', retry, { once: true });
  };
  const loading = () => { grid.setAttribute('aria-busy', 'true'); grid.classList.add('is-loading'); };

  const select = async (handle) => {
    filters.querySelectorAll('[data-collection]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.collection === handle)));
    const url = new URL(location.href);
    if (handle) url.searchParams.set('c', handle); else url.searchParams.delete('c');
    history.replaceState(history.state, '', url);
    if (cache.has(handle)) { show(cache.get(handle)); return; }
    loading();
    try {
      const data = await storefront(COLLECTION, { handle });
      const products = data.collection?.products?.nodes || [];
      cache.set(handle, products);
      show(products);
    } catch (err) { fail(err, () => select(handle)); } finally { grid.classList.remove('is-loading'); }
  };

  const start = async () => {
    loading();
    status.textContent = '';
    try {
      const data = await storefront(CATALOG);
      const all = data.products?.nodes || [];
      if (!all.length) { showClosed(); return; }
      cache.set('', all);
      const collections = (data.collections?.nodes || []).filter((c) => c.products?.nodes?.length && c.handle !== 'frontpage');
      if (collections.length > 1) {
        filters.innerHTML = [`<button class="chip" type="button" data-collection="" aria-pressed="true">Tout</button>`,
          ...collections.map((c) => `<button class="chip" type="button" data-collection="${esc(c.handle)}" aria-pressed="false">${esc(c.title)}</button>`)].join('');
        filters.hidden = false;
        filters.addEventListener('click', (e) => {
          const b = e.target.closest('[data-collection]');
          if (b) select(b.dataset.collection);
        });
      }
      const wanted = new URLSearchParams(location.search).get('c');
      if (wanted && collections.some((c) => c.handle === wanted)) await select(wanted);
      else show(all);
    } catch (err) {
      fail(err, start);
    } finally {
      grid.classList.remove('is-loading');
    }
  };
  start();
}
