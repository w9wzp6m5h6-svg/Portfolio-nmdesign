/**
 * PETIT PRINCE® — fiche produit complète (?p=windbreaker-set&m=ws-pants).
 * Visionneuse 3D chargée à l'approche (repli : rendu fixe de la même pièce), choix de la pièce
 * pour l'ensemble, vues et détails de la planche agrandissables, bloc d'achat (taille obligatoire,
 * quantité, panier), planche officielle et reste du drop.
 */
import { initShell, $, $$, reduce, media, renderImg, viewImg, buyHTML, bindBuy, openLightbox, viewItem, pieceUrl, productHTML, mountBoards } from './shell.js';
import { PRODUCTS, byId } from './data.js';
import { env } from '../../core/env.js';
import { esc } from '../../core/escape.js';
import { initScroll } from '../../core/scroll.js';

const params = new URLSearchParams(location.search);
const p = byId(params.get('p')) || PRODUCTS[0];
let model = p.models.some(([m]) => m === params.get('m')) ? params.get('m') : p.models[0][0];

/* Contenu ----------------------------------------------------------------------------------- */
document.title = `${p.name} — PETIT PRINCE® Drop 001`;
$('meta[name="description"]')?.setAttribute('content', `${p.name}, PETIT PRINCE® Drop 001 : ${p.description}`);
$('[data-crumb]').textContent = p.name;
$('[data-piece-kicker]').textContent = p.kicker;
$('[data-piece-title]').textContent = p.name;
$('[data-piece-pieces]').textContent = `${p.pieces} · ${p.colours[0].name}`;
$('[data-piece-desc]').textContent = p.description;
$('[data-piece-specs]').innerHTML = p.specs.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
$('[data-piece-details]').innerHTML = p.details.map((d) => `<li>${esc(d)}</li>`).join('');
const buy = $('[data-piece-buy]');
buy.innerHTML = buyHTML(p);
bindBuy($('form', buy), p);

const thumbs = $('[data-piece-thumbs]');
thumbs.innerHTML = p.views.map((v, k) => `<button type="button" class="pp-thumb" data-view="${k}">${viewImg(v, { sizes: '110px', alt: '' })}<span class="pp-thumb__label">${esc(v.label)}</span><span class="visually-hidden"> — agrandir</span></button>`).join('');
thumbs.addEventListener('click', (e) => {
  const b = e.target.closest('[data-view]');
  if (b) openLightbox(p.views.map((v) => viewItem(v, `${p.name} — ${v.label}`)), Number(b.dataset.view), b);
});

mountBoards($('[data-piece-board]'), [p]);
$('[data-piece-more]').innerHTML = PRODUCTS.filter((o) => o !== p).map((o) => productHTML(o, { heading: 'h3' })).join('');

/* Visionneuse --------------------------------------------------------------------------------- */
const box = $('[data-viewer]');
const still = $('[data-viewer-still]');
const canvas = $('[data-viewer-canvas]');
const seg = $('[data-viewer-pieces]');
const hint = $('[data-viewer-hint]');
const tools = $('[data-viewer-tools]');
let viewer = null;

function showStill() {
  still.innerHTML = renderImg(model, { sizes: '(max-width: 900px) 92vw, 50vw', eager: true });
}
function setModel(m, push = true) {
  model = m;
  $$('[data-piece]', seg).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.piece === m)));
  showStill();
  viewer?.setModel(m);
  if (push && p.models.length > 1) history.replaceState(null, '', pieceUrl(p.id, m));
}
if (p.models.length > 1) {
  seg.hidden = false;
  seg.innerHTML = p.models.map(([m, lab]) => `<button type="button" class="pp-seg__btn" data-piece="${esc(m)}" aria-pressed="false">${esc(lab)}</button>`).join('');
  seg.addEventListener('click', (e) => { const b = e.target.closest('[data-piece]'); if (b && b.dataset.piece !== model) setModel(b.dataset.piece); });
}
setModel(model, false);

async function start3D() {
  try {
    const { createViewer } = await import('./viewer.js');
    canvas.hidden = false;
    viewer = await createViewer(canvas, { model, base: media('media/works/petit-prince/garments/'), lite: env.lite, dpr: env.dpr, reduced: reduce });
    box.classList.add('is-3d');
    hint.textContent = 'Glisse pour tourner la pièce';
    tools.hidden = false;
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? viewer.start() : viewer.stop()));
    io.observe(box);
    addEventListener('resize', () => viewer.resize());
    document.addEventListener('visibilitychange', () => (document.hidden ? viewer.stop() : viewer.start()));
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      viewer.stop();
      viewer = null;
      canvas.hidden = true;
      box.classList.remove('is-3d');
      tools.hidden = true;
      hint.textContent = 'Rendu 3D de la pièce (la vue interactive s’est interrompue)';
    });
  } catch (err) {
    console.warn('Vue 3D indisponible :', err);
    viewer = null;
    canvas.hidden = true;
    hint.textContent = 'Rendu 3D de la pièce';
  }
}

// glisser pour tourner (souris, doigt, stylet)
let drag = null;
box.addEventListener('pointerdown', (e) => {
  if (!viewer || e.target.closest('button')) return;
  drag = { x: e.clientX, id: e.pointerId };
  box.setPointerCapture(e.pointerId);
  viewer.setDragging(true);
});
box.addEventListener('pointermove', (e) => { if (!drag || e.pointerId !== drag.id) return; viewer.drag(e.clientX - drag.x); drag.x = e.clientX; });
const end = () => { if (!drag) return; drag = null; viewer?.setDragging(false); };
box.addEventListener('pointerup', end);
box.addEventListener('pointercancel', end);
tools.addEventListener('click', (e) => { const b = e.target.closest('[data-rotate]'); if (b) viewer?.rotate(Number(b.dataset.rotate)); });

if (env.webgl && params.get('mode') !== '2d') {
  // la 3D se charge quand la visionneuse approche de l'écran (elle y est déjà en général)
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); start3D(); } }, { rootMargin: '200px' });
  io.observe(box);
}

initShell();
initScroll();
