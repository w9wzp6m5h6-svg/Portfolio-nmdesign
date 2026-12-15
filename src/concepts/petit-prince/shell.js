/**
 * PETIT PRINCE® — socle commun à toutes les pages : polices et styles, en-tête, menu, son,
 * panier (compteur, tiroir, lignes, totaux honnêtes, commande Shopify si configurée),
 * bloc d'achat (taille, quantité, ajout), agrandissement des planches, notifications.
 */
import '../concept.css';
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/geist-mono/wght.css';
import '@fontsource/yellowtail/400.css';
import './petit-prince.css';
import { env } from '../../core/env.js';
import { esc } from '../../core/escape.js';
import { asset, pageUrl } from '../../core/asset.js';
import { initConcept } from '../concept.js';
import { cart, MAX_QTY } from './cart.js';
import { euro, hasPrice, viewSrc, renderSrc, RENDERS, PRODUCTS, boardSrc, BOARD_WIDTHS } from './data.js';
import { createSound } from './sound.js';

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const reduce = env.reducedMotion;
export const media = (path) => asset(path);
export const pieceUrl = (id, model) => `${pageUrl('concepts/petit-prince/piece')}?p=${encodeURIComponent(id)}${model ? `&m=${encodeURIComponent(model)}` : ''}`;
export const sound = createSound();

const root = document.documentElement;
root.classList.add('pp-js');

/** Image d'un rendu 3D de pièce (640 / 1200 px, 4:5). */
export function renderImg(model, { sizes = '(max-width: 700px) 80vw, 33vw', eager = false, cls = '', alt } = {}) {
  const r = RENDERS[model];
  return `<img class="${esc(cls)}" src="${esc(media(renderSrc(model, 640)))}" srcset="${esc(`${media(renderSrc(model, 640))} 640w, ${media(renderSrc(model, 1200))} 1200w`)}" sizes="${esc(sizes)}" alt="${esc(alt ?? r.alt)}" width="1200" height="1500" loading="${eager ? 'eager' : 'lazy'}" decoding="async" />`;
}

/** Vignette d'une vue de planche (×1 / ×2). */
export function viewImg(v, { sizes = '160px', cls = '', alt = v.alt, eager = false } = {}) {
  return `<img class="${esc(cls)}" src="${esc(media(viewSrc(v)))}" srcset="${esc(`${media(viewSrc(v))} ${v.w}w, ${media(viewSrc(v, 2))} ${v.w * 2}w`)}" sizes="${esc(sizes)}" alt="${esc(alt)}" width="${v.w}" height="${v.h}" loading="${eager ? 'eager' : 'lazy'}" decoding="async" />`;
}

/**
 * Carte produit éditoriale (accueil, page Drop 001) : rendus des pièces, textes de la planche,
 * caractéristiques, prix honnête, liens. `railIndex(model)` ajoute « Voir sur le portant » (accueil 3D).
 */
export function productHTML(p, { railIndex = null, heading = 'h3' } = {}) {
  const sizes = p.models.length > 1 ? '(max-width: 700px) 45vw, 22vw' : '(max-width: 700px) 90vw, 44vw';
  return `<article class="pp-product" id="${esc(p.id)}" data-c-reveal>
    <div class="pp-product__media pp-product__media--${p.models.length}">
      ${p.models.map(([m, lab]) => `<figure class="pp-product__fig">${renderImg(m, { sizes })}<figcaption class="pp-label">${esc(lab)}</figcaption></figure>`).join('')}
    </div>
    <div class="pp-product__body">
      <p class="pp-label">${esc(p.kicker)}</p>
      <${heading} class="pp-product__name">${esc(p.name)}</${heading}>
      <p class="pp-product__pieces">${esc(p.pieces)} · ${esc(p.colours[0].name)}</p>
      <p class="pp-product__desc">${esc(p.description)}</p>
      <dl class="pp-specs">${p.specs.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      <p class="pp-product__price">${esc(euro(p.price))}</p>
      <div class="pp-product__ctas">
        <a class="pp-btn" href="${esc(pieceUrl(p.id))}">Voir la fiche<span class="visually-hidden"> ${esc(p.name)}</span><span class="pp-btn__arrow" aria-hidden="true">→</span></a>
        ${railIndex ? `<button class="pp-link pp-only-3d" type="button" data-to-rail="${railIndex(p.models[0][0])}">Voir sur le portant<span class="visually-hidden"> : ${esc(p.name)}</span></button>` : ''}
      </div>
    </div>
  </article>`;
}

/** Les deux planches officielles, agrandissables (accueil, Drop 001, Maison). */
export function mountBoards(grid, list = PRODUCTS) {
  if (!grid) return;
  const items = list.map((p) => ({ src: media(boardSrc(p.board, p.board.w)), alt: p.board.alt, caption: `${p.name} — planche produit, Drop 001` }));
  grid.innerHTML = list.map((p, i) => {
    const [w1, w2] = BOARD_WIDTHS(p.board);
    return `<figure class="pp-board" data-c-reveal>
      <button class="pp-board__btn" type="button" data-board="${i}"><img src="${esc(media(boardSrc(p.board, w1)))}" srcset="${esc(`${media(boardSrc(p.board, w1))} ${w1}w, ${media(boardSrc(p.board, w2))} ${w2}w`)}" sizes="(max-width: 900px) 92vw, 46vw" alt="${esc(p.board.alt)}" width="${p.board.w}" height="${p.board.h}" loading="lazy" decoding="async" /><span class="pp-board__zoom" aria-hidden="true">＋</span><span class="visually-hidden">Agrandir la planche ${esc(p.name)}</span></button>
      <figcaption class="pp-board__cap"><span class="pp-label">${esc(p.name)}</span> planche produit officielle</figcaption>
    </figure>`;
  }).join('');
  grid.addEventListener('click', (e) => {
    const b = e.target.closest('[data-board]');
    if (b) openLightbox(items, Number(b.dataset.board), b);
  });
}

/** Libellé de taille lisible. */
export const sizeLabel = (s) => (/cm$/.test(s) ? `Tour de tête ${s}` : `Taille ${s}`);

/* En-tête : suit le bandeau du haut, puis se fixe ------------------------------------- */
function initHeader() {
  const header = $('[data-pp-header]');
  const bar = $('.pp-bar');
  if (!header) return;
  const page = document.body.dataset.page;
  $$(`[data-nav="${page}"]`).forEach((a) => a.setAttribute('aria-current', 'page'));
  let barH = 0;
  const update = () => {
    const y = window.scrollY;
    header.style.setProperty('--pp-offset', `${Math.max(0, barH - y)}px`);
    header.classList.toggle('is-scrolled', y > barH + 8);
  };
  const measure = () => { barH = bar ? bar.offsetHeight : 0; root.style.setProperty('--pp-bar-h', `${barH}px`); update(); };
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', measure);
  if (bar && 'ResizeObserver' in window) new ResizeObserver(measure).observe(bar);
  measure();
}

/* Menu (petits écrans) ------------------------------------------------------------------ */
export function trapFocus(container, e) {
  const f = $$('a[href], button:not([disabled]), input:not([disabled]), select, [tabindex]:not([tabindex="-1"])', container).filter((el) => el.offsetParent !== null || el === document.activeElement);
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

/* Son ------------------------------------------------------------------------------------ */
function initSound() {
  const btns = $$('[data-sound-toggle]');
  sound.subscribe((on) => btns.forEach((b) => {
    b.setAttribute('aria-pressed', String(on));
    b.classList.toggle('is-on', on);
    const l = $('[data-sound-label]', b);
    if (l) l.textContent = on ? 'Son activé' : 'Son coupé';
  }));
  btns.forEach((b) => b.addEventListener('click', () => sound.toggle()));
}

/* Lignes de panier (tiroir et page) ----------------------------------------------------- */
const lineModel = (p) => p.models[0][0];
export function lineHTML(l) {
  const p = l.product;
  const colour = p.colours.find((c) => c.id === l.colour);
  const href = pieceUrl(p.id);
  const price = hasPrice(p) ? euro(p.price * l.qty) : euro(null);
  return `<article class="pp-line" data-sku="${esc(l.sku)}">
    <a class="pp-line__img" href="${esc(href)}" tabindex="-1" aria-hidden="true">${renderImg(lineModel(p), { sizes: '96px', alt: '' })}</a>
    <div class="pp-line__info">
      <h3 class="pp-line__name"><a href="${esc(href)}">${esc(p.name)}</a></h3>
      <p class="pp-line__meta">${esc(p.pieces)} · ${esc(colour.name)} · ${esc(sizeLabel(l.size))}</p>
      <div class="pp-qty pp-qty--sm" role="group" aria-label="Quantité, ${esc(p.name)} ${esc(l.size)}">
        <button type="button" class="pp-qty__btn" data-qty="-1" aria-label="${l.qty === 1 ? `Retirer ${esc(p.name)} du panier` : 'Diminuer la quantité'}">−</button>
        <output class="pp-qty__value" aria-live="polite">${l.qty}</output>
        <button type="button" class="pp-qty__btn" data-qty="1" aria-label="Augmenter la quantité"${l.qty >= MAX_QTY ? ' disabled' : ''}>+</button>
      </div>
    </div>
    <div class="pp-line__side">
      <p class="pp-line__price">${esc(price)}</p>
      <button type="button" class="pp-line__remove" data-remove>Retirer<span class="visually-hidden"> ${esc(p.name)}, ${esc(sizeLabel(l.size))}</span></button>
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
      sound.play('tick');
      return;
    }
    if (e.target.closest('[data-remove]')) {
      cart.remove(key);
      toast('Pièce retirée du panier.');
      sound.play('tick');
      (container.querySelector('[data-remove]') || onEmptyFocus?.())?.focus?.();
    }
  });
}

export function emptyHTML() {
  return `<div class="pp-empty">
    <p class="pp-empty__title">Ton panier est vide.</p>
    <p class="pp-empty__text">Le Drop 001 est sur le portant : le Windbreaker Set et la NY Plate Cap.</p>
    <a class="pp-btn" href="${esc(pageUrl('concepts/petit-prince'))}">Entrer dans la boutique<span class="pp-btn__arrow" aria-hidden="true">→</span></a>
  </div>`;
}

export function totalsHTML() {
  const t = cart.subtotal;
  return `<div><dt>Total</dt><dd>${t === null ? 'Communiqué au lancement' : esc(euro(t))}</dd></div>`;
}

export function checkoutHTML() {
  if (cart.checkoutReady) {
    return `<button class="pp-btn pp-btn--full" type="button" data-checkout>Commander<span class="pp-btn__arrow" aria-hidden="true">→</span></button>
      <p class="pp-note">Paiement sécurisé par Shopify.</p>`;
  }
  return `<p class="pp-note pp-note--status"><span class="pp-label">Boutique en préparation</span>La commande et le paiement (Shopify) ouvriront au lancement du Drop 001${cart.lines.some((l) => !hasPrice(l.product)) ? ', avec les prix' : ''}. Ton panier est ${cart.persisted ? 'enregistré sur cet appareil' : 'gardé le temps de ta visite (ton navigateur refuse l’enregistrement)'}.</p>`;
}

function initCheckout() {
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-checkout]');
    if (!b || b.disabled) return;
    b.disabled = true;
    const label = b.innerHTML;
    b.textContent = 'Ouverture du paiement…';
    try {
      const url = await cart.checkout();
      window.location.assign(url);
    } catch (err) {
      toast(err?.message || 'Le paiement n’a pas pu s’ouvrir. Réessaie dans un instant.');
      b.disabled = false;
      b.innerHTML = label;
    }
  });
}

/* Compteur + tiroir ------------------------------------------------------------------------ */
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
    $('[data-cart-totals]', drawer).innerHTML = totalsHTML();
    $('[data-cart-checkout]', drawer).innerHTML = checkoutHTML();
  };
  cart.subscribe((c, change) => {
    render();
    if (change?.type === 'add') counts.forEach((el) => { el.classList.remove('is-bump'); void el.offsetWidth; el.classList.add('is-bump'); });
  });
  render();
  if (!drawer) return;
  bindLines(list, () => $('.pp-empty a', list) || panel);

  const open = (from) => {
    opener = from || document.activeElement;
    drawer.hidden = false;
    root.classList.add('pp-drawer-open');
    requestAnimationFrame(() => { drawer.classList.add('is-open'); panel.focus(); });
    sound.play('open');
  };
  const close = () => {
    drawer.classList.remove('is-open');
    root.classList.remove('pp-drawer-open');
    setTimeout(() => { if (!drawer.classList.contains('is-open')) drawer.hidden = true; }, reduce ? 0 : 450);
    opener?.focus?.();
  };
  if (document.body.dataset.page !== 'panier') {
    $$('[data-cart-open]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); open(a); }));
  }
  $$('[data-drawer-close]', drawer).forEach((b) => b.addEventListener('click', close));
  drawer.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
    if (e.key === 'Tab') trapFocus(panel, e);
  });
  shell.openDrawer = open;
}

/* Bloc d'achat : taille, quantité, ajout (fiche immersive et page produit) ------------------- */
let uid = 0;
export function buyHTML(p) {
  const id = `pp-buy-${++uid}`;
  const priced = hasPrice(p);
  const cap = p.sizes[0].endsWith('cm');
  return `<form class="pp-buy" data-buy="${esc(p.id)}" novalidate>
    <p class="pp-buy__price"><span class="pp-buy__amount">${esc(euro(p.price))}</span>${priced ? '' : '<span class="pp-buy__when">annoncé à l’ouverture de la boutique</span>'}</p>
    <fieldset class="pp-sizes"${p.sizesConfirmed ? '' : ` aria-describedby="${id}-note"`}>
      <legend class="pp-label">${cap ? 'Tour de tête' : 'Taille'}</legend>
      <div class="pp-sizes__grid${cap ? ' pp-sizes__grid--cm' : ''}">
        ${p.sizes.map((s) => `<label class="pp-size"><input type="radio" name="${id}-size" value="${esc(s)}" /><span>${esc(s)}</span></label>`).join('')}
      </div>
      ${p.sizesConfirmed ? '' : `<p class="pp-sizes__note" id="${id}-note">Grille indicative, confirmée au lancement.</p>`}
      <p class="pp-buy__error" data-size-error hidden>Choisis ${cap ? 'ton tour de tête' : 'une taille'}.</p>
    </fieldset>
    <div class="pp-buy__row">
      <div class="pp-qty" role="group" aria-label="Quantité">
        <button type="button" class="pp-qty__btn" data-step="-1" aria-label="Diminuer la quantité" disabled>−</button>
        <output class="pp-qty__value" data-qty-value aria-live="polite">1</output>
        <button type="button" class="pp-qty__btn" data-step="1" aria-label="Augmenter la quantité">+</button>
      </div>
      <button class="pp-btn pp-btn--add" type="submit" data-add>Ajouter au panier</button>
    </div>
  </form>`;
}

export function bindBuy(form, p, { onAdd } = {}) {
  let qty = 1;
  const out = $('[data-qty-value]', form);
  const [minus, plus] = $$('[data-step]', form);
  const err = $('[data-size-error]', form);
  const addBtn = $('[data-add]', form);
  const sync = () => { out.textContent = String(qty); minus.disabled = qty <= 1; plus.disabled = qty >= MAX_QTY; };
  $$('[data-step]', form).forEach((b) => b.addEventListener('click', () => { qty = Math.min(MAX_QTY, Math.max(1, qty + Number(b.dataset.step))); sync(); sound.play('tick'); }));
  form.addEventListener('change', (e) => {
    if (e.target.type !== 'radio') return;
    err.hidden = true;
    form.classList.remove('has-error');
    sound.play('tick');
  });
  let timer = 0;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const size = form.querySelector('input[type="radio"]:checked')?.value;
    if (!size) {
      err.hidden = false;
      form.classList.add('has-error');
      form.querySelector('input[type="radio"]')?.focus();
      return;
    }
    const added = cart.add({ id: p.id, colour: p.colours[0].id, size, qty });
    sound.play('add');
    if (added > 0) toast(`${p.name} (${sizeLabel(size).toLowerCase()}) ajouté au panier${added > 1 ? ` × ${added}` : ''}.`);
    else toast(`Quantité maximale atteinte pour ${p.name} (${MAX_QTY}).`);
    addBtn.classList.add('is-done');
    addBtn.textContent = added > 0 ? 'Ajouté au panier' : 'Quantité maximale';
    clearTimeout(timer);
    timer = setTimeout(() => { addBtn.classList.remove('is-done'); addBtn.textContent = 'Ajouter au panier'; }, 1800);
    onAdd?.({ size, qty: added });
  });
  sync();
}

/* Agrandissement des planches et de leurs vues ----------------------------------------------- */
const lightbox = { open: null };
function initLightbox() {
  const dlg = $('[data-lightbox]');
  if (!dlg || typeof dlg.showModal !== 'function') return;
  const img = $('[data-lightbox-img]', dlg), cap = $('[data-lightbox-caption]', dlg), stage = $('[data-lightbox-stage]', dlg);
  const zoomBtn = $('[data-lightbox-zoom]', dlg);
  let list = [], i = 0, zoom = false, opener = null;
  const pan = (e) => {
    const r = stage.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 100, y = ((e.clientY - r.top) / r.height) * 100;
    img.style.setProperty('--ox', `${Math.max(0, Math.min(100, x))}%`);
    img.style.setProperty('--oy', `${Math.max(0, Math.min(100, y))}%`);
  };
  const setZoom = (z, e) => {
    zoom = z;
    zoomBtn.setAttribute('aria-pressed', String(z));
    stage.classList.toggle('is-zoomed', z);
    if (z && e) pan(e);
    if (!z) { img.style.setProperty('--ox', '50%'); img.style.setProperty('--oy', '50%'); }
  };
  const show = (k) => {
    i = (k + list.length) % list.length;
    const it = list[i];
    setZoom(false);
    img.src = it.src;
    img.alt = it.alt;
    cap.textContent = it.caption || it.alt;
    $('[data-lightbox-prev]', dlg).hidden = $('[data-lightbox-next]', dlg).hidden = list.length < 2;
  };
  lightbox.open = (items, k = 0, from = null) => {
    list = items; opener = from || document.activeElement;
    show(k);
    dlg.showModal();
    sound.play('open');
  };
  stage.addEventListener('click', (e) => setZoom(!zoom, e));
  stage.addEventListener('pointermove', (e) => { if (zoom) pan(e); });
  zoomBtn.addEventListener('click', () => setZoom(!zoom));
  $('[data-lightbox-prev]', dlg).addEventListener('click', () => show(i - 1));
  $('[data-lightbox-next]', dlg).addEventListener('click', () => show(i + 1));
  $('[data-lightbox-close]', dlg).addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' && list.length > 1) show(i - 1);
    else if (e.key === 'ArrowRight' && list.length > 1) show(i + 1);
    else if (e.key === '+' || e.key === '=') setZoom(true);
    else if (e.key === '-') setZoom(false);
  });
  dlg.addEventListener('close', () => { setZoom(false); opener?.focus?.(); });
}
/** items : [{ src, alt, caption }] */
export const openLightbox = (items, k, from) => lightbox.open?.(items, k, from);
/** Une vue de planche en grand (×2). */
export const viewItem = (v, caption) => ({ src: media(viewSrc(v, 2)), alt: v.alt, caption: caption || v.label });

/* Notifications ------------------------------------------------------------------------------- */
let toastTimer = 0;
export function toast(message) {
  const el = $('[data-toast]');
  if (!el) return;
  el.textContent = message;
  el.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-on'), 3400);
}

export const shell = { openDrawer: null };

export function initShell() {
  initHeader();
  initMenu();
  initSound();
  initCart();
  initCheckout();
  initLightbox();
  initConcept();
  return shell;
}
