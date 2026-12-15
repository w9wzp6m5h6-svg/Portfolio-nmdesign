/**
 * PETIT PRINCE® — l'atelier 3D : la presse, le portant, les premiers prototypes du Drop 001
 * (premières planches). La collection définitive est sur l'accueil, la collection et les fiches.
 *
 *  1. Ouverture : chargement de l'atelier, puis la presse écrase le T-shirt (légendes et son calés
 *     sur la scène 3D), la caméra contourne la presse et entre dans la boutique. Une fois par session,
 *     passable à tout moment, absente en mouvement réduit.
 *  2. Boutique : la section est collée à l'écran ; le défilement (molette, doigt, clavier, flèches,
 *     glisser) fait avancer le portant-convoyeur, avec arrêt magnétique sur chaque pièce.
 *     Survol : la pièce s'avance sous sa lumière, une étiquette suit le pointeur.
 *     Clic : la pièce se décroche et tourne devant la caméra, la fiche immersive s'ouvre.
 *  3. Sans WebGL (ou si la 3D échoue, ou si le contexte est perdu) : l'affiche de la boutique reste,
 *     le portant devient une rangée d'images ; la fiche, le panier et tout le reste fonctionnent.
 */
import { initShell, $, $$, reduce, sound, media, renderImg, viewImg, openLightbox, viewItem, pieceUrl, trapFocus, productHTML, mountBoards, swatchLinksHTML } from './shell.js';
import { byId, euro, RAIL_ITEMS, PRODUCTS, ATELIER } from './data.js';
import { env } from '../../core/env.js';
import { esc } from '../../core/escape.js';
import { initScroll, lockScroll, unlockScroll, getLenis } from '../../core/scroll.js';

const root = document.documentElement;
const N = RAIL_ITEMS.length;
const pad = (n) => String(n).padStart(2, '0');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const params = new URLSearchParams(location.search);
const railOf = (model) => RAIL_ITEMS.findIndex((it) => it.model === model);
const label = (it) => `${it.label}, ${byId(it.product).name}`;

/* ---------------------------------------------------------------------------------------- */
/* Sections sous la boutique (indépendantes de la 3D) : rendues avant les apparitions          */
/* ---------------------------------------------------------------------------------------- */
function renderDrop() {
  const list = $('[data-drop-list]');
  if (list) list.innerHTML = PRODUCTS.map((p) => productHTML(p, { railIndex: railOf, railModel: ATELIER[p.id].models[0][0] })).join('');
}

renderDrop();
mountBoards($('[data-boards]'), PRODUCTS.map((p) => ({ board: ATELIER[p.id].board, title: `${p.name} — première planche` })));
initShell();
initScroll();

/* ---------------------------------------------------------------------------------------- */
/* Éléments                                                                                  */
/* ---------------------------------------------------------------------------------------- */
const canvas = $('[data-world]');
const poster = $('[data-poster]');
const intro = $('[data-intro]');
const status = $('[data-intro-status]');
const storeEl = $('[data-store]');
const hud = $('[data-hud]');
const tag = $('[data-tag]');
const sheet = $('[data-sheet]');
let world = null;
let cur = 0;            // pièce au centre du portant
let sheetOpen = false;
let skipAsked = false;

/* HUD : pièce courante, repères, flèches ------------------------------------------------------- */
const ticks = $('[data-ticks]');
ticks.innerHTML = RAIL_ITEMS.map((it, i) => `<button class="pp-tick" type="button" data-tick="${i}"><span class="visually-hidden">${pad(i + 1)} — ${esc(label(it))}</span></button>`).join('');
$('[data-hud-total]').textContent = pad(N);

function setHud(i, animate = true) {
  cur = i;
  const it = RAIL_ITEMS[i];
  const p = byId(it.product);
  const item = $('[data-hud-item]');
  $('[data-hud-index]').textContent = pad(i + 1);
  $('[data-hud-piece]').textContent = it.label;
  $('[data-hud-name]').textContent = p.name;
  $('[data-hud-price]').textContent = euro(p.price);
  $('[data-discover-sr]').textContent = ` : ${it.label.toLowerCase()}, ${p.name}`;
  $$('[data-tick]').forEach((b, k) => b.setAttribute('aria-current', k === i ? 'true' : 'false'));
  $('[data-prev]').disabled = i <= 0;
  $('[data-next]').disabled = i >= N - 1;
  if (animate && !reduce) { item.classList.remove('is-swap'); void item.offsetWidth; item.classList.add('is-swap'); }
}
setHud(0, false);

/* ---------------------------------------------------------------------------------------- */
/* Défilement → portant                                                                       */
/* ---------------------------------------------------------------------------------------- */
function railGeom() {
  const r = storeEl.getBoundingClientRect();
  const range = Math.max(1, storeEl.offsetHeight - window.innerHeight);
  return { p: clamp(-r.top / range, 0, 1), range, top: window.scrollY + r.top, inside: r.top <= 1 && -r.top <= range + 1 };
}
function scrollToY(y, { immediate = false, duration = 0.9 } = {}) {
  const lenis = getLenis();
  if (lenis) lenis.scrollTo(y, immediate ? { immediate: true, force: true } : { duration, easing: ease, force: true });
  else window.scrollTo({ top: y, behavior: 'auto' });
}
function goTo(i, opts) {
  const k = clamp(i, 0, N - 1);
  const g = railGeom();
  scrollToY(g.top + (k / (N - 1)) * g.range, opts);
}
let snapTimer = 0;
let dragging = false;
function snap() {
  if (dragging || sheetOpen || world?.mode !== 'store') return;
  const g = railGeom();
  if (!g.inside || g.p <= 0 || g.p >= 1) return;
  const pos = g.p * (N - 1);
  const i = Math.round(pos);
  if (Math.abs(pos - i) > 0.01) goTo(i, { duration: 0.7 });
}
function onScroll() {
  if (!world || world.mode !== 'store' || sheetOpen) return;
  const g = railGeom();
  world.setRail(g.p * (N - 1));
  hud.classList.toggle('is-past', !g.inside && g.p >= 1);
  if (g.p > 0.02) root.classList.add('pp-rail-touched');
  clearTimeout(snapTimer);
  snapTimer = setTimeout(snap, 200);
}
window.addEventListener('scroll', onScroll, { passive: true });

$('[data-prev]').addEventListener('click', () => goTo(cur - 1));
$('[data-next]').addEventListener('click', () => goTo(cur + 1));
ticks.addEventListener('click', (e) => { const b = e.target.closest('[data-tick]'); if (b) goTo(Number(b.dataset.tick)); });
$('[data-discover]').addEventListener('click', (e) => openSheet(cur, e.currentTarget));
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-to-rail]');
  if (!b) return;
  const i = Number(b.dataset.toRail);
  const g = railGeom();
  scrollToY(g.top + (i / (N - 1)) * g.range, { duration: 1.4 });
  setTimeout(() => $('[data-discover]').focus({ preventScroll: true }), 1500);
});
document.addEventListener('keydown', (e) => {
  if (sheetOpen || !world || world.mode !== 'store' || e.defaultPrevented) return;
  if (e.target.closest?.('input, textarea, select, [contenteditable], dialog, .pp-drawer, .pp-menu')) return;
  if (!railGeom().inside) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); goTo(cur + 1); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(cur - 1); }
});

/* ---------------------------------------------------------------------------------------- */
/* Pointeur sur la scène : survol, glisser, clic                                               */
/* ---------------------------------------------------------------------------------------- */
const ndc = (e) => [(e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1];
let down = null;
// l'étiquette passe à gauche du curseur quand elle déborderait de l'écran
let tagX = 0;
function flipTag() {
  tag.classList.toggle('is-flip', tagX > window.innerWidth - Math.max(300, tag.offsetWidth + 40));
}

function bindPointer() {
  canvas.addEventListener('pointermove', (e) => {
    const [nx, ny] = ndc(e);
    if (e.pointerType === 'mouse') world.setPointer(nx, ny, true);
    tag.style.setProperty('--x', `${e.clientX}px`);
    tag.style.setProperty('--y', `${e.clientY}px`);
    tagX = e.clientX;
    flipTag();
    if (!down) return;
    const dx = e.clientX - down.lx;
    down.lx = e.clientX;
    if (!down.moved && Math.abs(e.clientX - down.x) > 6) { down.moved = true; dragging = true; root.classList.add('pp-dragging'); }
    if (!down.moved) return;
    const now = performance.now();
    down.v = dx / Math.max(1, now - down.t);
    down.t = now;
    if (sheetOpen) { world.dragPresent(dx); return; }
    const g = railGeom();
    const perItem = g.range / (N - 1);
    const lenis = getLenis();
    const y = (lenis ? lenis.targetScroll : window.scrollY) - (dx / (window.innerWidth * 0.42)) * perItem;
    scrollToY(clamp(y, g.top, g.top + g.range), { immediate: true });
  });
  canvas.addEventListener('pointerleave', () => world.setPointer(0, 0, false));
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    down = { x: e.clientX, y: e.clientY, lx: e.clientX, t: performance.now(), v: 0, moved: false };
    if (e.pointerType === 'mouse') canvas.setPointerCapture?.(e.pointerId);
    if (sheetOpen) world.setDragging(true);
  });
  const end = (e, cancelled) => {
    if (!down) return;
    const d = down;
    down = null;
    root.classList.remove('pp-dragging');
    if (sheetOpen) { world.setDragging(false); dragging = false; return; }
    dragging = false;
    if (cancelled) return;
    if (!d.moved) {
      const [nx, ny] = ndc(e);
      const i = world.pickAt(nx, ny);
      if (i >= 0) openSheet(i, null);
      return;
    }
    // élan : un geste vif passe à la pièce suivante
    const pos = railGeom().p * (N - 1);
    const target = Math.abs(d.v) > 0.35 ? (d.v < 0 ? Math.ceil(pos) : Math.floor(pos)) : Math.round(pos);
    goTo(target, { duration: 0.6 });
  };
  canvas.addEventListener('pointerup', (e) => end(e, false));
  canvas.addEventListener('pointercancel', (e) => end(e, true));
  // fiche ouverte : glisser sur la zone de la pièce la fait tourner (souris, doigt)
  const stage = $('[data-sheet-stage]');
  let rot = null;
  stage.addEventListener('pointerdown', (e) => {
    if (!world || e.button !== 0) return;
    rot = { x: e.clientX };
    stage.setPointerCapture?.(e.pointerId);
    world.setDragging(true);
    $('[data-sheet-hint]').classList.add('is-used');
  });
  stage.addEventListener('pointermove', (e) => { if (!rot) return; world.dragPresent(e.clientX - rot.x); rot.x = e.clientX; });
  const stop = () => { if (rot) { rot = null; world.setDragging(false); } };
  stage.addEventListener('pointerup', stop);
  stage.addEventListener('pointercancel', stop);
}

/* ---------------------------------------------------------------------------------------- */
/* Fiche immersive                                                                            */
/* ---------------------------------------------------------------------------------------- */
let sheetProduct = null, sheetModel = null, opener = null;
// fiche d'un prototype : textes et vues des premières planches, lien vers la pièce du Drop 001
function renderSheet(p) {
  sheetProduct = p;
  const a = ATELIER[p.id];
  $('[data-sheet-kicker]', sheet).textContent = 'Atelier — premier prototype';
  $('[data-sheet-title]', sheet).textContent = p.name;
  $('[data-sheet-desc]', sheet).textContent = a.description;
  const seg = $('[data-sheet-pieces]', sheet);
  seg.hidden = a.models.length < 2;
  seg.innerHTML = a.models.map(([m, lab]) => `<button type="button" class="pp-seg__btn" data-piece="${esc(m)}" aria-pressed="false">${esc(lab)}</button>`).join('');
  $('[data-sheet-proto]', sheet).innerHTML = `<p class="pp-note pp-note--status"><span class="pp-label">Prototype</span>Première version, d’après la première planche. Le ${esc(p.name)} du Drop 001 ${p.colours.length > 1 ? `existe en ${p.colours.length} coloris` : 'a été redessiné'} : tailles, panier et 3D détaillée sur sa fiche.</p>
    ${swatchLinksHTML(p)}
    <a class="pp-btn" href="${esc(pieceUrl(p.id))}">Voir la fiche<span class="visually-hidden"> ${esc(p.name)}</span><span class="pp-btn__arrow" aria-hidden="true">→</span></a>`;
  $('[data-sheet-specs]', sheet).innerHTML = a.specs.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
  $('[data-sheet-details]', sheet).innerHTML = a.details.map((d) => `<li>${esc(d)}</li>`).join('');
  $('[data-sheet-thumbs]', sheet).innerHTML = a.views.map((v, k) => `<button type="button" class="pp-thumb" data-view="${k}">${viewImg(v, { sizes: '120px', alt: '' })}<span class="pp-thumb__label">${esc(v.label)}</span><span class="visually-hidden"> — agrandir</span></button>`).join('');
}
function setSheetModel(model) {
  sheetModel = model;
  $$('[data-piece]', sheet).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.piece === model)));
  $('[data-sheet-link]', sheet).href = pieceUrl(sheetProduct.id);
  if (!world) $('[data-sheet-still]', sheet).innerHTML = renderImg(model, { sizes: '(max-width: 900px) 70vw, 45vw', eager: true });
}
function openSheet(i, from) {
  const it = RAIL_ITEMS[i];
  const p = byId(it.product);
  if (sheetProduct !== p) renderSheet(p);
  setSheetModel(it.model);
  if (world && !world.presentItem(i)) return; // pièce encore en chargement
  opener = from || document.activeElement;
  sheetOpen = true;
  sheet.hidden = false;
  root.classList.add('pp-sheet-open');
  tag.classList.remove('is-on');
  lockScroll('sheet');
  requestAnimationFrame(() => { sheet.classList.add('is-open'); sheet.focus({ preventScroll: true }); });
  sound.play('open');
}
function closeSheet() {
  if (!sheetOpen) return;
  sheetOpen = false;
  world?.closePresent();
  sheet.classList.remove('is-open');
  root.classList.remove('pp-sheet-open');
  unlockScroll('sheet');
  setTimeout(() => { if (!sheetOpen) sheet.hidden = true; }, reduce ? 0 : 520);
  (opener && document.contains(opener) ? opener : $('[data-discover]'))?.focus({ preventScroll: true });
  sound.play('tick');
}
$('[data-sheet-close]', sheet).addEventListener('click', closeSheet);
sheet.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); closeSheet(); }
  if (e.key === 'Tab') trapFocus(sheet, e);
});
sheet.addEventListener('click', (e) => {
  const pieceBtn = e.target.closest('[data-piece]');
  if (pieceBtn && pieceBtn.dataset.piece !== sheetModel) {
    const i = railOf(pieceBtn.dataset.piece);
    setSheetModel(pieceBtn.dataset.piece);
    world?.presentItem(i);
    sound.play('tick');
  }
  const view = e.target.closest('[data-view]');
  if (view) openLightbox(ATELIER[sheetProduct.id].views.map((v) => viewItem(v, `${sheetProduct.name}, première planche — ${v.label}`)), Number(view.dataset.view), view);
});

/* ---------------------------------------------------------------------------------------- */
/* Ouverture                                                                                   */
/* ---------------------------------------------------------------------------------------- */
const seen = () => { try { return sessionStorage.getItem('petit-prince:intro') === '1'; } catch { return false; } };
const markSeen = () => { try { sessionStorage.setItem('petit-prince:intro', '1'); } catch { /* stockage indisponible */ } };
const cap = (name, on) => $(`[data-cap="${name}"]`, intro)?.classList.toggle('is-on', on);

function closeIntro() {
  intro.classList.add('is-done');
  root.classList.remove('pp-intro-on');
  unlockScroll('intro');
  setTimeout(() => { intro.hidden = true; }, reduce ? 0 : 900);
}

function enterStore() {
  closeIntro();
  root.classList.add('pp-in-store');
  sound.setAmbience(1);
  onScroll();
}

function bindWorld() {
  const slam = $('[data-slam]', intro), flash = $('[data-flash]', intro);
  world.on('flicker', () => { sound.play('flicker'); cap('atelier', true); });
  world.on('hydraulic', () => sound.play('hydraulic'));
  world.on('impact', () => {
    sound.play('impact');
    cap('atelier', false);
    slam.classList.add('is-on');
    flash.classList.remove('is-on'); void flash.offsetWidth; flash.classList.add('is-on');
  });
  world.on('lift', () => { sound.play('lift'); slam.classList.add('is-out'); });
  world.on('reveal', () => cap('reveal', true));
  world.on('shutter', () => { sound.play('shutter'); cap('reveal', false); });
  world.on('lights', () => { sound.play('lights'); sound.setAmbience(1); });
  world.on('store', () => { slam.classList.remove('is-on', 'is-out'); cap('atelier', false); cap('reveal', false); enterStore(); });
  world.on('focus', ({ index }) => { if (index !== cur) { setHud(index); sound.play('tick'); } });
  world.on('hover', (it) => {
    if (it && !sheetOpen) {
      $('[data-tag-name]', tag).textContent = label(it);
      flipTag();
      tag.classList.add('is-on');
      canvas.classList.add('is-pointing');
      sound.play('hover');
    } else {
      tag.classList.remove('is-on');
      canvas.classList.remove('is-pointing');
    }
  });
}

function fallback(message) {
  root.classList.remove('pp-3d', 'pp-intro-on');
  root.classList.add('pp-2d');
  intro.hidden = true;
  unlockScroll('intro');
  canvas.hidden = true;
  if (world) { try { world.dispose(); } catch { /* déjà détruit */ } world = null; }
  const rack = $('[data-rack]');
  rack.innerHTML = RAIL_ITEMS.map((it, i) => `<li class="pp-rack__item">
      <button type="button" class="pp-rack__btn" data-open="${i}">
        ${renderImg(it.model, { sizes: '(max-width: 700px) 70vw, 28vw', eager: i === 0 })}
        <span class="pp-rack__meta"><span class="pp-label">${pad(i + 1)} · ${esc(it.label)}</span><span class="pp-rack__name">${esc(byId(it.product).name)}</span><span class="pp-rack__cta">Découvrir <span aria-hidden="true">→</span></span></span>
      </button>
    </li>`).join('') + (message ? `<li class="pp-rack__note">${esc(message)}</li>` : '');
  rack.hidden = false;
  rack.addEventListener('click', (e) => { const b = e.target.closest('[data-open]'); if (b) openSheet(Number(b.dataset.open), b); });
}

async function start3D() {
  root.classList.add('pp-3d', 'pp-intro-on');
  intro.hidden = false;
  lockScroll('intro');
  $('[data-intro-skip]', intro).addEventListener('click', () => {
    skipAsked = true;
    markSeen();
    if (world && world.mode === 'intro') world.skipIntro();
  });
  const steps = { fonts: 'Lettrage chargé — atelier…', store: 'Atelier en place — presse…', press: 'Presse prête.' };
  try {
    const { createWorld } = await import('./world.js');
    world = await createWorld(canvas, {
      base: media('media/works/petit-prince/garments/'),
      lite: env.lite || params.get('lite') === '1',
      reduced: reduce,
      dpr: env.dpr,
      onStep: (s) => { if (steps[s]) status.textContent = steps[s]; },
    });
  } catch (err) {
    console.error('[PETIT PRINCE] 3D indisponible :', err);
    fallback('La boutique en 3D n’a pas pu s’afficher sur cet appareil : voici le portant en images.');
    return;
  }
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    if (sheetOpen) closeSheet();
    fallback('L’affichage 3D s’est interrompu : voici le portant en images.');
  });
  bindWorld();
  bindPointer();
  window.addEventListener('resize', () => world?.resize());
  // la scène ne tourne que si la boutique est à l'écran (ou la fiche ouverte)
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([en]) => {
      if (!world) return;
      if (en.isIntersecting || sheetOpen) world.start(); else world.stop();
    }).observe(storeEl);
  }
  document.addEventListener('visibilitychange', () => { if (!world) return; if (document.hidden) world.stop(); else if (railGeom().inside || sheetOpen || world.mode !== 'store') world.start(); });
  canvas.classList.add('is-on');
  poster.classList.add('is-off');
  intro.classList.add('is-ready');
  if (reduce || skipAsked || seen() || params.get('intro') === '0') {
    world.showStore();
    enterStore();
  } else {
    markSeen();
    world.playIntro();
  }
}

if (env.webgl && params.get('mode') !== '2d') start3D();
else fallback(env.webgl ? '' : 'Ton navigateur n’affiche pas la 3D : voici le portant en images.');
