/**
 * PETIT PRINCE® — fiche produit du Drop 001 (?p=windbreaker-set&c=black-ivory&v=dos).
 *
 * Au centre, la pièce : d'abord l'affiche (rendu HD du coloris, même plateau et même cadrage que la
 * 3D), puis la pièce en 3D dès qu'elle est prête — fondu sans saut. Rotation 360° (glisser, flèches,
 * inertie), zoom (pincer, Ctrl + molette, ±, double-clic), vues face / trois-quarts / profil / dos,
 * coloris instantanés (balayage de la matière), points de détail : la caméra se place face à la
 * broderie ou à la couture, la vue correspondante de la planche s'affiche à côté.
 *
 * Sans WebGL (ou ?mode=2d, ou contexte perdu) : les mêmes commandes pilotent les rendus HD.
 * À droite : coloris, taille, ajout au panier animé, texte et fiche du coloris (planche), détails,
 * construction, coupe et dimensions. Dessous : galerie HD, planche officielle, reste de la collection.
 */
import { initShell, $, $$, reduce, media, lookImg, viewImg, buyHTML, bindBuy, flyToCart, openLightbox, viewItem, pieceUrl, mountBoards, boardsOf, lookCardHTML, sound } from './shell.js';
import { PRODUCTS, byId, colourOf, lookOf, textOf, renderOf, colorway, HOTSPOTS, cropOf, RENDER_WIDTHS } from './data.js';
import { env } from '../../core/env.js';
import { esc } from '../../core/escape.js';
import { initScroll } from '../../core/scroll.js';

const params = new URLSearchParams(location.search);
const p = byId(params.get('p')) || PRODUCTS[0];
let colour = colourOf(p, params.get('c')).id;
const VIEW_ORDER = ['face', 'trois-quarts', 'profil', 'dos'];
const VIEW_NAMES = { face: 'Face', 'trois-quarts': '3/4', profil: 'Profil', dos: 'Dos' };
const VIEW_LONG = { face: 'Face', 'trois-quarts': 'Trois-quarts', profil: 'Profil', dos: 'Dos' };
let view = VIEW_ORDER.includes(params.get('v')) ? params.get('v') : p.renders.views[0];
const spots = HOTSPOTS[p.model] || [];
// sans 3D, chaque détail a sa vue de rendu (celle qui le montre le mieux)
const SPOT_VIEW = p.model === 'cap'
  ? { heart: 'profil', snapback: 'dos', band: 'trois-quarts' }
  : { back: 'dos', backpocket: 'dos', crown: 'dos', hood: 'trois-quarts', band: 'profil', sleeve: 'trois-quarts', cuff: 'trois-quarts' };

const stageEl = $('[data-stage]');
const posterEl = $('[data-poster]');
const canvas = $('[data-stage-canvas]');
const statusEl = $('[data-stage-status]');
const statusText = $('[data-stage-status-text]');
const hint = $('[data-stage-hint]');
// sur ordinateur, une légende de trois lignes (white-space: pre-line)
const hintText = env.finePointer ? 'Glisser\u00a0: tourner\nDouble-clic\u00a0: gros plan\nCtrl + molette\u00a0: zoom' : 'Glisser pour tourner · pincer ou toucher deux fois pour zoomer';
let hintTimer = 0;
const zoomBox = $('[data-zoom]');
const spotsEl = $('[data-spots]');
let stage = null; // pièce 3D (product-stage.js), une fois prête
// la casquette, large et basse, remplit mieux un cadre plus large que 4:5 : l'affiche et la 3D
// sont agrandies du même facteur (le fondu de l'une à l'autre reste sans saut)
const fitOf = (w, h) => (p.model === 'cap' ? Math.min(1.3, Math.max(1, w / h / 0.8)) : 1);
// même cadre que la 3D : la zone de l'affiche (la scène moins la bande des vues)
const syncFit = () => posterEl.style.setProperty('--fit', fitOf(posterEl.clientWidth, posterEl.clientHeight).toFixed(3));
if ('ResizeObserver' in window) new ResizeObserver(syncFit).observe(stageEl);
syncFit();

/* Textes du coloris ------------------------------------------------------------------------ */
function fill() {
  const c = colourOf(p, colour);
  const look = lookOf(p, colour);
  const multi = p.colours.length > 1;
  document.title = `${p.name}${multi ? ` ${c.name}` : ''} — PETIT PRINCE® Drop 001`;
  $('meta[name="description"]')?.setAttribute('content', `${p.name} ${c.name}, PETIT PRINCE® Drop 001 : ${textOf(p, colour)}`);
  $('[data-crumb]').textContent = multi ? `${p.name} — ${c.name}` : p.name;
  $('[data-piece-kicker]').textContent = p.kicker;
  $('[data-piece-title]').textContent = p.name;
  $('[data-piece-code]').textContent = c.code;
  $('[data-piece-colour]').textContent = c.name;
  $('[data-piece-pieces]').textContent = `· ${p.pieces}`;
  $('[data-stage-code]').textContent = `${c.code} — ${c.name}`;
  $('[data-colour-legend]').textContent = `— ${c.code} ${c.name}`;
  $('[data-piece-desc]').textContent = textOf(p, colour);
  $('[data-piece-specs]').innerHTML = look.specs.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
  $('[data-piece-details]').innerHTML = look.details.map((d) => `<li>${esc(d)}</li>`).join('');
  $('[data-details-source]').textContent = multi ? `planche ${c.name}` : 'planche';
  mountBoards($('[data-piece-board]'), boardsOf([p], colour));
  fillGallery();
  // le reste de la collection : les autres coloris, puis l'autre produit
  const more = [];
  for (const o of [p, ...PRODUCTS.filter((x) => x !== p)]) for (const oc of o.colours) if (!(o === p && oc.id === colour)) more.push([o, oc.id]);
  $('[data-piece-more]').innerHTML = more.map(([o, id]) => lookCardHTML(o, id, { heading: 'h3' })).join('');
  if (detail.id) showDetail(detail.id, { move: false });
}

function fillStatic() {
  $('[data-piece-construction]').innerHTML = p.construction.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
  const m = p.measures;
  const measures = $('[data-piece-measures]');
  if (m) {
    measures.innerHTML = `<div class="pp-measures">${m.groups.map(([g, rows]) => `<table class="pp-measures__table"><caption class="pp-label">${esc(g)} <span class="pp-mono">taille ${esc(m.ref)}</span></caption><tbody>${rows.map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td class="pp-mono">${esc(v)}</td></tr>`).join('')}</tbody></table>`).join('')}</div>
      <p class="pp-acc__text">Mesures relevées sur la ${esc(m.source)}, à plat, en taille ${esc(m.ref)}. ${p.sizesConfirmed ? '' : 'La grille complète des tailles est communiquée au lancement.'}</p>`;
  } else {
    measures.innerHTML = `<p class="pp-acc__text">${p.sizes.length === 1 ? 'Taille unique, réglable par la fermeture snapback.' : ''} La planche ne donne pas de dimensions chiffrées.</p>`;
  }
  $('[data-piece-3d-note]').textContent = p.model === 'cap'
    ? 'Casquette modélisée d’après la planche officielle : calotte six panneaux, visière plate, laine rasée, broderies en relief, œillets, bouton et patte snapback. La planche montre les bandes camouflage à des places qui varient d’une vue à l’autre : la 3D suit la majorité des vues (coutures arrière des côtés). Couleurs relevées sur la planche ; la teinte réelle de la pièce peut varier.'
    : 'Veste et pantalon cousus panneau par panneau puis drapés en simulation de tissu sur une silhouette invisible, d’après la planche. Matière : molleton coton à grain visible ; broderies en relief simulé ; zip métal à tirette couronne, cordons et bloqueurs modélisés. Les baskets sont des baskets blanches génériques. Couleurs relevées sur chaque planche ; la teinte réelle des pièces peut varier.';
}

/* Galerie HD ------------------------------------------------------------------------------- */
function galleryItems() {
  const look = lookOf(p, colour);
  const c = colourOf(p, colour);
  const renders = VIEW_ORDER.map((v) => {
    const r = renderOf(p, colour, v);
    return { src: media(r.src(1600)), alt: r.alt, caption: `${p.name} ${c.name} — rendu 3D, ${VIEW_LONG[v].toLowerCase()}` };
  });
  return [...renders, ...look.views.map((v) => viewItem(v, `${p.name} ${c.name} — ${v.label} (planche)`))];
}
function fillGallery() {
  const g = $('[data-gallery]');
  g.innerHTML = VIEW_ORDER.map((v, k) => `<button class="pp-gallery__item" type="button" data-gal="${k}">${lookImg(p, colour, v, { sizes: '(max-width: 700px) 46vw, 24vw', widths: RENDER_WIDTHS })}<span class="pp-gallery__label pp-label">${esc(VIEW_LONG[v])}</span><span class="visually-hidden"> — agrandir</span></button>`).join('');
  const look = lookOf(p, colour);
  $('[data-crops]').innerHTML = look.views.map((v, k) => `<button type="button" class="pp-thumb" data-gal="${VIEW_ORDER.length + k}">${viewImg(v, { sizes: '120px', alt: '' })}<span class="pp-thumb__label">${esc(v.label)}</span><span class="visually-hidden"> — agrandir</span></button>`).join('');
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-gal]');
  if (b) openLightbox(galleryItems(), Number(b.dataset.gal), b);
});

/* Affiche (rendus) -------------------------------------------------------------------------- */
let posterToken = 0;
function setPoster({ eager = false } = {}) {
  const token = ++posterToken;
  const wrap = document.createElement('div');
  wrap.className = 'pp-stage__img';
  wrap.innerHTML = lookImg(p, colour, view, { sizes: '(max-width: 900px) 100vw, 56vw', eager: true, widths: RENDER_WIDTHS });
  const img = wrap.firstElementChild;
  const old = $$('.pp-stage__img', posterEl);
  posterEl.append(wrap);
  const done = () => {
    if (token !== posterToken) return;
    wrap.classList.add('is-on');
    setTimeout(() => old.forEach((o) => o.remove()), reduce ? 0 : 520);
  };
  if (eager || img.complete) requestAnimationFrame(done);
  else { img.addEventListener('load', done, { once: true }); img.addEventListener('error', done, { once: true }); }
}

/* Coloris ---------------------------------------------------------------------------------- */
const coloursEl = $('[data-colours]');
if (p.colours.length > 1) {
  coloursEl.hidden = false;
  $('[data-colours-grid]').innerHTML = p.colours.map((c) => `<label class="pp-colour"><input type="radio" name="pp-colour" value="${esc(c.id)}"${c.id === colour ? ' checked' : ''} /><span class="pp-colour__chip" data-cw="${esc(c.id)}" aria-hidden="true"></span><span class="pp-colour__code pp-mono">${esc(c.code)}</span><span class="pp-colour__name">${esc(c.name)}</span></label>`).join('');
  coloursEl.addEventListener('change', (e) => { if (e.target.name === 'pp-colour') setColour(e.target.value); });
}
function setColour(id) {
  const next = colourOf(p, id).id;
  if (next === colour) return;
  colour = next;
  history.replaceState(null, '', `${pieceUrl(p.id, colour)}${view !== p.renders.views[0] ? `&v=${view}` : ''}`);
  document.body.dataset.cw = colour;
  sound.play('tick');
  if (stage) stage.setColour(colour);
  setPoster();
  fill();
  stageEl.classList.remove('is-swap'); void stageEl.offsetWidth; stageEl.classList.add('is-swap');
}

/* Vues ------------------------------------------------------------------------------------- */
const viewsEl = $('[data-views]');
viewsEl.innerHTML = VIEW_ORDER.map((v) => `<button class="pp-seg__btn" type="button" data-view="${v}" aria-pressed="${v === view}"><span aria-hidden="true">${esc(VIEW_NAMES[v])}</span><span class="visually-hidden">${esc(VIEW_LONG[v])}</span></button>`).join('');
const markView = (v) => $$('[data-view]', viewsEl).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === v)));
function setView(v) {
  closeDetail({ reset: false });
  view = v;
  markView(v);
  sound.play('tick');
  if (stage) stage.setView(v);
  else setPoster();
}
viewsEl.addEventListener('click', (e) => { const b = e.target.closest('[data-view]'); if (b) setView(b.dataset.view); });

/* Points de détail --------------------------------------------------------------------------- */
const detail = { id: null };
const detailEl = $('[data-detail]');
$('[data-spot-list]').innerHTML = spots.map((h) => `<li><button class="pp-chip" type="button" data-spot="${esc(h.id)}">${esc(h.label)}</button></li>`).join('');
spotsEl.innerHTML = spots.map((h, k) => `<button class="pp-spot" type="button" tabindex="-1" data-spot="${esc(h.id)}" hidden><span class="pp-spot__dot"></span><span class="pp-spot__label">${String(k + 1).padStart(2, '0')} ${esc(h.label)}</span></button>`).join('');
const spotBtns = new Map($$('[data-spot]', spotsEl).map((b) => [b.dataset.spot, b]));

function showDetail(id, { move = true } = {}) {
  const k = spots.findIndex((h) => h.id === id);
  if (k < 0) return;
  const h = spots[k];
  detail.id = id;
  const crop = cropOf(p, colour, h);
  $('[data-detail-crop]').innerHTML = crop ? `<button type="button" class="pp-detail__zoom" data-detail-view>${viewImg(crop, { sizes: '220px', alt: crop.alt, eager: true })}<span class="pp-detail__src pp-label">Planche · ${esc(crop.label)}</span></button>` : '';
  $('[data-detail-crop]').hidden = !crop;
  $('[data-detail-title]').textContent = h.label;
  $('[data-detail-text]').textContent = h.text(colorway(colour));
  detailEl.hidden = false;
  requestAnimationFrame(() => detailEl.classList.add('is-on'));
  $$('[data-spot]').forEach((b) => b.classList.toggle('is-active', b.dataset.spot === id));
  stageEl.classList.add('has-detail');
  if (!move) return;
  sound.play('tick');
  if (stage) stage.focus(id);
  else { const v = SPOT_VIEW[id] || 'face'; if (v !== view) { view = v; markView(v); setPoster(); } }
}
function closeDetail({ reset = true } = {}) {
  if (!detail.id) return;
  detail.id = null;
  detailEl.classList.remove('is-on');
  setTimeout(() => { if (!detail.id) detailEl.hidden = true; }, reduce ? 0 : 300);
  $$('[data-spot]').forEach((b) => b.classList.remove('is-active'));
  stageEl.classList.remove('has-detail');
  if (reset && stage) stage.reset();
}
document.addEventListener('click', (e) => {
  const s = e.target.closest('[data-spot]');
  if (s) { showDetail(s.dataset.spot); if (s.closest('.pp-chips') && window.innerWidth <= 900) stageEl.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); return; }
  const st = e.target.closest('[data-detail-step]');
  if (st) { const k = spots.findIndex((h) => h.id === detail.id); showDetail(spots[(k + Number(st.dataset.detailStep) + spots.length) % spots.length].id); return; }
  if (e.target.closest('[data-detail-close]')) { closeDetail(); return; }
  const dv = e.target.closest('[data-detail-view]');
  if (dv) {
    const h = spots.find((x) => x.id === detail.id);
    const crop = h && cropOf(p, colour, h);
    if (crop) openLightbox([viewItem(crop, `${p.name} ${colourOf(p, colour).name} — ${crop.label} (planche)`)], 0, dv);
  }
});

/* Projection des points sur la pièce 3D ------------------------------------------------------ */
function placeSpots(list, st) {
  for (const h of list) {
    const b = spotBtns.get(h.id);
    if (!b) continue;
    const on = h.inView && h.facing > 0.18 && !(st.zoomed && !detail.id && st.zoom > 2.6);
    b.hidden = !on;
    if (!on) continue;
    b.style.transform = `translate3d(${h.x.toFixed(1)}px, ${h.y.toFixed(1)}px, 0)`;
    b.classList.toggle('is-left', h.x > stageEl.clientWidth * 0.58); // étiquette à gauche près du bord droit
  }
}

/* 3D ------------------------------------------------------------------------------------------ */
const want3d = env.webgl && params.get('mode') !== '2d';
const saveData = navigator.connection?.saveData === true;
const setStatus = (t) => { statusText.textContent = t; };
const STEPS = { modèle: 'la pièce', vêtements: 'les vêtements', matières: 'les matières', broderies: 'les broderies', finitions: 'les finitions', lumière: 'la lumière', 'premier rendu': 'le premier rendu' };

async function load3d() {
  $('[data-stage-load]').hidden = true;
  stageEl.classList.add('is-loading');
  setStatus('Préparation de la 3D…');
  try {
    const { createProductStage } = await import('./product-stage.js');
    canvas.hidden = false;
    const s = await createProductStage(canvas, {
      model: p.model, colour, view, surface: stageEl, fit: fitOf,
      base: media('media/works/petit-prince/garments/'),
      lite: env.lite, dpr: env.dpr, reduced: reduce,
      onProgress: (k) => setStatus(`3D : ${STEPS[k] || k}…`),
      onFrame: placeSpots,
      onChange: (st) => {
        zoomBox.querySelector('[data-zoom-step="reset"]').disabled = !st.zoomed;
        stageEl.classList.toggle('is-zoomed', st.zoomed);
        if (!detail.id) {
          // vue nommée la plus proche (la pièce a pu être tournée à la main)
          const deg = ((((st.yaw * 180) / Math.PI) % 360) + 540) % 360 - 180;
          const near = Object.entries(stage?.viewAngles || {}).find(([, a]) => Math.abs((((deg - a) % 360) + 540) % 360 - 180) < 4);
          markView(near && !st.zoomed ? near[0] : '');
        }
      },
      onHint: () => {
        // molette seule : la page défile ; rappel bref du geste de zoom, puis la légende revient
        clearTimeout(hintTimer);
        hint.textContent = 'Ctrl + molette (ou pincer) pour zoomer';
        hint.classList.add('is-flash');
        hintTimer = setTimeout(() => { hint.classList.remove('is-flash'); hint.textContent = hintText; }, 1800);
      },
      onLost: () => fallback('La 3D s’est interrompue : rendus HD (touche l’image pour l’agrandir).'),
    });
    stage = s;
    if (import.meta.env.DEV) window.__ppStage = s; // tests (serveur de développement uniquement)
    if (s.colour !== colour) s.setColour(colour);
    stageEl.classList.remove('is-loading');
    stageEl.classList.add('is-3d');
    statusEl.hidden = true;
    zoomBox.hidden = false;
    hint.textContent = hintText;
    if (detail.id) s.focus(detail.id);
  } catch (err) {
    console.error(err);
    fallback('3D indisponible sur cet appareil : rendus HD (touche l’image pour l’agrandir).');
  }
}
function fallback(message) {
  stage?.dispose?.();
  stage = null;
  canvas.hidden = true;
  stageEl.classList.remove('is-3d', 'is-loading', 'is-zoomed');
  spotBtns.forEach((b) => { b.hidden = true; });
  zoomBox.hidden = true;
  statusEl.hidden = false;
  stageEl.classList.add('is-2d');
  setStatus(message);
  markView(view);
  hint.textContent = 'Rendus HD · toucher l’image pour l’agrandir';
}

/* Commandes ------------------------------------------------------------------------------------ */
zoomBox.addEventListener('click', (e) => {
  const b = e.target.closest('[data-zoom-step]');
  if (!b || !stage) return;
  const k = b.dataset.zoomStep;
  if (k === 'reset') { closeDetail(); stage.reset(); } else stage.zoomBy(k === 'in' ? 0.7 : 1 / 0.7);
});
canvas.addEventListener('keydown', (e) => {
  if (!stage) return;
  const k = e.key;
  if (k === 'ArrowLeft' || k === 'ArrowRight') stage.nudge(k === 'ArrowLeft' ? -15 : 15, 0);
  else if (k === 'ArrowUp' || k === 'ArrowDown') stage.nudge(0, k === 'ArrowUp' ? 1 : -1);
  else if (k === '+' || k === '=') stage.zoomBy(0.75);
  else if (k === '-' || k === '_') stage.zoomBy(1 / 0.75);
  else if (k === '0' || k === 'Home' || k === 'Escape') { closeDetail(); stage.reset(); }
  else return;
  e.preventDefault();
});
// sans 3D : l'affiche s'agrandit (zoom de la visionneuse d'images)
posterEl.addEventListener('click', () => {
  if (stage) return;
  openLightbox(galleryItems(), VIEW_ORDER.indexOf(view), posterEl);
});
$('[data-stage-load]').addEventListener('click', load3d);

/* Achat ------------------------------------------------------------------------------------------ */
const buy = $('[data-piece-buy]');
buy.innerHTML = buyHTML(p);
bindBuy($('form', buy), p, {
  colour: () => colour,
  onAdd: ({ qty, button }) => {
    if (qty <= 0) return;
    const from = window.innerWidth > 900 && stageEl.getBoundingClientRect().bottom > 0 ? stageEl : button;
    flyToCart(from, media(renderOf(p, colour, p.renders.views[0]).src(640)));
  },
});

/* Départ -------------------------------------------------------------------------------------------- */
initShell();
initScroll();
document.body.dataset.cw = colour;
fillStatic();
fill();
setPoster({ eager: true });
if (want3d && !saveData) {
  // la 3D se construit une fois l'affiche et la page affichées
  const go = () => load3d();
  if (document.readyState === 'complete') (window.requestIdleCallback || setTimeout)(go, { timeout: 600 });
  else window.addEventListener('load', () => (window.requestIdleCallback || setTimeout)(go, { timeout: 600 }), { once: true });
} else if (want3d) {
  setStatus('Économie de données : rendus HD.');
  $('[data-stage-load]').hidden = false;
  hint.textContent = 'Rendus HD · toucher l’image pour l’agrandir';
} else {
  fallback('Rendus HD de la pièce · touche l’image pour l’agrandir');
}
