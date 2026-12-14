/**
 * PETIT PRINCE — socle commun à toutes les pages : en-tête, menu, panier (compteur, tiroir, lignes),
 * fenêtre « paiement », curseur, notifications, apparitions au défilement.
 */
import '../concept.css';
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/geist-mono/wght.css';
import '@fontsource/instrument-serif/400-italic.css';
import './petit-prince.css';
import { env } from '../../core/env.js';
import { esc } from '../../core/escape.js';
import { asset, pageUrl } from '../../core/asset.js';
import { initConcept } from '../concept.js';
import { cart, MAX_QTY } from './cart.js';
import { euro, shot } from './data.js';

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const reduce = env.reducedMotion;
export const media = (path) => asset(path);
export const pieceUrl = (id, colour) => `${pageUrl('concepts/petit-prince/piece')}?p=${encodeURIComponent(id)}${colour ? `&c=${encodeURIComponent(colour)}` : ''}`;
export const srcset = (p, colour, view) => `${media(shot(p, colour, view, 640))} 640w, ${media(shot(p, colour, view, 1200))} 1200w`;

const root = document.documentElement;
root.classList.add('pp-js');

/* En-tête : suit le bandeau « concept », puis se fixe en haut ------------------------ */
function initHeader() {
  const header = $('[data-pp-header]');
  const bar = $('.pp-bar');
  if (!header) return;
  const page = document.body.dataset.page;
  $$(`[data-nav="${page}"]`).forEach((a) => a.setAttribute('aria-current', 'page'));
  let barH = 0;
  const measure = () => { barH = bar ? bar.offsetHeight : 0; root.style.setProperty('--pp-bar-h', `${barH}px`); update(); };
  const update = () => {
    const y = window.scrollY;
    header.style.setProperty('--pp-offset', `${Math.max(0, barH - y)}px`);
    header.classList.toggle('is-scrolled', y > barH + 8);
  };
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', measure);
  // le bandeau change de hauteur au chargement des polices ou au retour à la ligne
  if (bar && 'ResizeObserver' in window) new ResizeObserver(measure).observe(bar);
  measure();
}

/* Menu (petits écrans) ---------------------------------------------------------------- */
function trapFocus(container, e) {
  const f = $$('a[href], button:not([disabled]), input, select, [tabindex]:not([tabindex="-1"])', container).filter((el) => el.offsetParent !== null);
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}

function initMenu() {
  const btn = $('[data-menu-toggle]'), menu = $('[data-menu]');
  if (!btn || !menu) return;
  const label = $('.visually-hidden', btn);
  const set = (open) => {
    btn.setAttribute('aria-expanded', String(open));
    label.textContent = open ? 'Fermer le menu' : 'Ouvrir le menu';
    root.classList.toggle('pp-menu-open', open);
    if (open) { menu.hidden = false; requestAnimationFrame(() => menu.classList.add('is-open')); $('a', menu)?.focus(); }
    else { menu.classList.remove('is-open'); setTimeout(() => { if (!menu.classList.contains('is-open')) menu.hidden = true; }, reduce ? 0 : 420); }
  };
  btn.addEventListener('click', () => set(btn.getAttribute('aria-expanded') !== 'true'));
  menu.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { set(false); btn.focus(); }
    if (e.key === 'Tab') trapFocus(menu, e);
  });
  window.addEventListener('resize', () => { if (window.innerWidth > 900 && btn.getAttribute('aria-expanded') === 'true') set(false); });
}

/* Lignes de panier (tiroir et page) ---------------------------------------------------- */
export function lineHTML(l) {
  const p = l.product;
  const colour = p.colours.find((c) => c.id === l.colour);
  const href = pieceUrl(p.id, l.colour);
  return `<article class="pp-line" data-sku="${esc(l.sku)}">
    <a class="pp-line__img" href="${esc(href)}" tabindex="-1" aria-hidden="true"><img src="${esc(media(shot(p, l.colour, 'face', 640)))}" alt="" width="640" height="800" loading="lazy" decoding="async" /></a>
    <div class="pp-line__info">
      <h3 class="pp-line__name"><a href="${esc(href)}">${esc(p.name)}</a></h3>
      <p class="pp-line__meta pp-mono">${esc(p.ref)} · ${esc(colour.name)} · ${esc(l.size === 'Unique' ? 'Taille unique' : `Taille ${l.size}`)}</p>
      <div class="pp-qty" role="group" aria-label="Quantité, ${esc(p.name)}">
        <button type="button" class="pp-qty__btn" data-qty="-1" aria-label="${l.qty === 1 ? `Retirer ${esc(p.name)} du panier` : 'Diminuer la quantité'}">−</button>
        <output class="pp-qty__value" aria-live="polite">${l.qty}</output>
        <button type="button" class="pp-qty__btn" data-qty="1" aria-label="Augmenter la quantité"${l.qty >= MAX_QTY ? ' disabled' : ''}>+</button>
      </div>
    </div>
    <div class="pp-line__side">
      <p class="pp-line__price pp-mono">${euro(p.price * l.qty)}</p>
      <button type="button" class="pp-line__remove" data-remove>Retirer<span class="visually-hidden"> ${esc(p.name)}</span></button>
    </div>
  </article>`;
}

/** Délégation : +, −, retirer. Rend le focus à un élément stable après rerendu. */
export function bindLines(container, onEmptyFocus) {
  container.addEventListener('click', (e) => {
    const line = e.target.closest('[data-sku]');
    if (!line) return;
    const key = line.dataset.sku;
    const q = e.target.closest('[data-qty]');
    if (q) {
      const cur = cart.lines.find((l) => l.sku === key);
      if (!cur) return;
      const next = cur.qty + Number(q.dataset.qty);
      cart.setQty(key, next);
      const again = container.querySelector(`[data-sku="${CSS.escape(key)}"] [data-qty="${q.dataset.qty}"]`);
      if (again && !again.disabled) again.focus();
      else if (!again) (container.querySelector('[data-qty]') || onEmptyFocus?.())?.focus?.();
      if (next <= 0) toast('Pièce retirée du panier.');
      return;
    }
    if (e.target.closest('[data-remove]')) {
      cart.remove(key);
      toast('Pièce retirée du panier.');
      (container.querySelector('[data-remove]') || onEmptyFocus?.())?.focus?.();
    }
  });
}

/* Carte produit (accueil, collection, « à porter avec ») --------------------------------- */
export function cardHTML(p, { colour = p.colours[0].id, sizes = '(max-width: 560px) 50vw, (max-width: 1100px) 50vw, 33vw', eager = false } = {}) {
  const c = p.colours.find((x) => x.id === colour) || p.colours[0];
  const href = pieceUrl(p.id, c.id === p.colours[0].id ? '' : c.id);
  const second = c.views.includes('trois-quarts') ? 'trois-quarts' : null;
  const load = eager ? 'eager' : 'lazy';
  const n = p.colours.length;
  return `<article class="pp-card" data-id="${esc(p.id)}" data-category="${esc(p.category)}" data-price="${p.price}">
    <div class="pp-card__media">
      <span class="pp-card__ref pp-mono">${esc(p.ref)}</span>
      <img src="${esc(media(shot(p, c.id, 'face', 640)))}" srcset="${esc(srcset(p, c.id, 'face'))}" sizes="${esc(sizes)}" alt="${esc(`${p.name}, coloris ${c.name}, de face`)}" width="1200" height="1500" loading="${load}" decoding="async" />
      ${second ? `<img src="${esc(media(shot(p, c.id, second, 640)))}" srcset="${esc(srcset(p, c.id, second))}" sizes="${esc(sizes)}" alt="" width="1200" height="1500" loading="lazy" decoding="async" />` : ''}
    </div>
    <div class="pp-card__body">
      <h3 class="pp-card__name"><a href="${esc(href)}" data-cursor="Voir">${esc(p.name)}</a></h3>
      <p class="pp-card__price">${euro(p.price)}</p>
      <p class="pp-card__meta"><span class="pp-dots" aria-hidden="true">${p.colours.map((x) => `<span class="pp-dot" data-c="${esc(x.hex)}"></span>`).join('')}</span><span class="pp-mono">${n} coloris${p.sizes.length === 1 ? ' · taille unique' : ''}</span></p>
    </div>
  </article>`;
}

/** Les couleurs de pastilles passent par le CSSOM (la CSP refuse les attributs style). */
export function paint(root = document) {
  $$('[data-c]', root).forEach((el) => el.style.setProperty('--c', el.dataset.c));
}

export function emptyHTML() {
  return `<div class="pp-empty">
    <p class="pp-empty__title">Ton panier est vide.</p>
    <p class="pp-empty__text">Six pièces, une seule coulée. Commence par la collection.</p>
    <a class="pp-btn" href="${esc(pageUrl('concepts/petit-prince/collection'))}">Voir la collection<span class="pp-btn__arrow" aria-hidden="true">→</span></a>
  </div>`;
}

/* Compteur + tiroir --------------------------------------------------------------------- */
function initCart() {
  const counts = $$('[data-cart-count]');
  const sr = $('[data-cart-count-sr]');
  const drawer = $('[data-drawer]');
  const panel = drawer && $('.pp-drawer__panel', drawer);
  const list = drawer && $('[data-cart-lines]', drawer);
  const foot = drawer && $('[data-cart-foot]', drawer);
  const label = drawer && $('[data-cart-count-label]', drawer);
  let opener = null;

  const render = () => {
    const n = cart.count;
    counts.forEach((c) => { c.textContent = String(n); c.classList.toggle('is-empty', n === 0); });
    if (sr) sr.textContent = n ? `, ${n} article${n > 1 ? 's' : ''}` : ', vide';
    if (!drawer) return;
    label.textContent = n ? `(${n})` : '';
    const lines = cart.lines;
    list.innerHTML = lines.length ? lines.map(lineHTML).join('') : emptyHTML();
    foot.hidden = !lines.length;
    $('[data-cart-subtotal]', drawer).textContent = euro(cart.subtotal);
  };
  cart.subscribe((c, change) => {
    render();
    if (change?.type === 'add') {
      counts.forEach((el) => { el.classList.remove('is-bump'); void el.offsetWidth; el.classList.add('is-bump'); });
    }
  });
  render();
  if (!drawer) return;
  bindLines(list, () => $('.pp-empty a', list) || panel);

  const open = (from) => {
    opener = from || document.activeElement;
    drawer.hidden = false;
    root.classList.add('pp-drawer-open');
    requestAnimationFrame(() => { drawer.classList.add('is-open'); panel.focus(); });
  };
  const close = () => {
    drawer.classList.remove('is-open');
    root.classList.remove('pp-drawer-open');
    setTimeout(() => { if (!drawer.classList.contains('is-open')) drawer.hidden = true; }, reduce ? 0 : 450);
    opener?.focus?.();
  };
  // sur la page panier, le lien mène à la page elle-même : pas de tiroir
  if (document.body.dataset.page !== 'panier') {
    $$('[data-cart-open]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); open(a); }));
  }
  $$('[data-drawer-close]', drawer).forEach((b) => b.addEventListener('click', close));
  drawer.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') trapFocus(panel, e);
  });
  shell.openDrawer = open;
}

/* Paiement : explication honnête -------------------------------------------------------- */
function initCheckout() {
  const dlg = $('[data-checkout-dialog]');
  if (!dlg) return;
  document.addEventListener('click', (e) => {
    if (!e.target.closest('[data-checkout]')) return;
    if (typeof dlg.showModal === 'function') dlg.showModal();
    else toast('Concept fictif : le paiement n\'est pas ouvert.');
  });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
}

/* Notifications --------------------------------------------------------------------------- */
let toastTimer = 0;
export function toast(message) {
  const el = $('[data-toast]');
  if (!el) return;
  el.textContent = message;
  el.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-on'), 3200);
}

/* Curseur : anneau qui suit le pointeur, libellé sur les éléments [data-cursor] ------------ */
function initCursor() {
  const el = $('.pp-cursor');
  if (!el || !env.finePointer || reduce) { el?.remove(); return; }
  root.classList.add('pp-cursor-on');
  const label = $('[data-cursor-label]', el);
  let x = -100, y = -100, cx = x, cy = y, raf = 0, shown = false;
  const loop = () => {
    cx += (x - cx) * 0.22; cy += (y - cy) * 0.22;
    el.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
    raf = Math.abs(x - cx) + Math.abs(y - cy) > 0.2 ? requestAnimationFrame(loop) : 0;
  };
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    x = e.clientX; y = e.clientY;
    if (!shown) { shown = true; cx = x; cy = y; el.classList.add('is-on'); }
    if (!raf) raf = requestAnimationFrame(loop);
    const t = e.target.closest?.('[data-cursor], a, button, label, select, input, [role="button"]');
    const text = t?.dataset?.cursor || '';
    el.classList.toggle('is-link', !!t);
    el.classList.toggle('has-label', !!text);
    if (label.textContent !== text) label.textContent = text;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { el.classList.remove('is-on'); shown = false; });
  window.addEventListener('pointerdown', () => el.classList.add('is-down'));
  window.addEventListener('pointerup', () => el.classList.remove('is-down'));
}

export const shell = { openDrawer: null };

export function initShell() {
  initHeader();
  initMenu();
  initCart();
  initCheckout();
  initCursor();
  initConcept();
  return shell;
}
