/**
 * PETIT PRINCE — collection : filtres par catégorie (dans l'adresse : ?cat=hauts), tri par prix.
 */
import { initShell, $, $$, reduce, cardHTML, paint } from './shell.js';
import { PRODUCTS, CATEGORIES } from './data.js';
import { esc } from '../../core/escape.js';

initShell();

const grid = $('[data-grid]');
const chips = $('[data-filters]');
const sortSel = $('[data-sort]');
const count = $('[data-count]');
const empty = $('[data-grid-empty]');

const params = new URLSearchParams(location.search);
let cat = CATEGORIES.some((c) => c.id === params.get('cat')) ? params.get('cat') : 'tout';
let sort = ['asc', 'desc'].includes(params.get('tri')) ? params.get('tri') : 'collection';
sortSel.value = sort;

const inCat = (id) => (id === 'tout' ? PRODUCTS : PRODUCTS.filter((p) => p.category === id));
chips.innerHTML = CATEGORIES.map((c) => `<button class="pp-chip" type="button" data-cat="${esc(c.id)}" aria-pressed="${c.id === cat}">${esc(c.label)}<sup aria-hidden="true">${inCat(c.id).length}</sup></button>`).join('');
grid.innerHTML = PRODUCTS.map((p, i) => cardHTML(p, { eager: i < 3 })).join('');
paint(grid);
const cards = $$('.pp-card', grid);

function syncUrl() {
  const q = new URLSearchParams();
  if (cat !== 'tout') q.set('cat', cat);
  if (sort !== 'collection') q.set('tri', sort);
  const s = q.toString();
  try { history.replaceState(null, '', location.pathname + (s ? `?${s}` : '')); } catch { /* cadre restreint */ }
}

function apply({ animate = false } = {}) {
  const order = [...cards].sort((a, b) => {
    if (sort === 'asc') return a.dataset.price - b.dataset.price;
    if (sort === 'desc') return b.dataset.price - a.dataset.price;
    return PRODUCTS.findIndex((p) => p.id === a.dataset.id) - PRODUCTS.findIndex((p) => p.id === b.dataset.id);
  });
  order.forEach((c) => grid.append(c));
  let n = 0;
  order.forEach((c) => {
    const show = cat === 'tout' || c.dataset.category === cat;
    c.classList.toggle('is-hidden', !show);
    if (show && animate && !reduce) {
      c.style.setProperty('--i', String(n));
      c.classList.remove('is-entering'); void c.offsetWidth; c.classList.add('is-entering');
    }
    if (show) n++;
  });
  const label = CATEGORIES.find((c) => c.id === cat)?.label || '';
  count.textContent = `${n} pièce${n > 1 ? 's' : ''}${cat === 'tout' ? '' : ` · ${label}`}`;
  empty.hidden = n > 0;
  $$('[data-cat]', chips).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cat === cat)));
}

chips.addEventListener('click', (e) => {
  const b = e.target.closest('[data-cat]');
  if (!b || b.dataset.cat === cat) return;
  cat = b.dataset.cat;
  apply({ animate: true });
  syncUrl();
});
sortSel.addEventListener('change', () => { sort = sortSel.value; apply({ animate: true }); syncUrl(); });
$('[data-reset]')?.addEventListener('click', () => { cat = 'tout'; apply({ animate: true }); syncUrl(); $('[data-cat="tout"]', chips)?.focus(); });

apply();
