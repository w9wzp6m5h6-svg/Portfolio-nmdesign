/**
 * PETIT PRINCE — accueil.
 *  1. ouverture « presse » (une fois par session, passable, absente en mouvement réduit) ;
 *  2. scène 3D collée à l'écran : héros → manifeste → anatomie, pilotée par le défilement ;
 *     sans WebGL (ou si le chargement échoue), l'affiche reste et l'anatomie devient une liste ;
 *  3. rail de la collection.
 */
import { initShell, $, $$, reduce, media, cardHTML, paint } from './shell.js';
import { PRODUCTS } from './data.js';
import { wordmarkSVG } from './brand.js';
import { env } from '../../core/env.js';

const root = document.documentElement;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

initShell();

/* 1. Ouverture ------------------------------------------------------------------------- */
function seen() { try { return sessionStorage.getItem('petit-prince:intro') === '1'; } catch { return false; } }
function markSeen() { try { sessionStorage.setItem('petit-prince:intro', '1'); } catch { /* stockage indisponible */ } }

function intro() {
  return new Promise((resolve) => {
    const el = $('[data-intro]');
    if (!el || reduce || seen()) { el?.remove(); resolve(); return; }
    markSeen();
    const mark = $('[data-intro-mark]', el);
    mark.innerHTML = wordmarkSVG({ cut: 0.07 });
    mark.setAttribute('aria-hidden', 'true');
    el.hidden = false;
    root.classList.add('pp-intro-on');
    let done = false;
    const timers = [];
    const finish = () => {
      if (done) return;
      done = true;
      timers.forEach(clearTimeout);
      el.classList.add('is-done');
      root.classList.remove('pp-intro-on');
      window.removeEventListener('keydown', onKey, true);
      resolve();
      setTimeout(() => el.remove(), 950);
    };
    const onKey = (e) => {
      // n'importe quelle touche (Tab compris) rend la main : la page n'attend personne
      if (e.key === 'Tab') e.preventDefault();
      finish();
    };
    window.addEventListener('keydown', onKey, true);
    $('[data-intro-skip]', el).addEventListener('click', finish);
    el.addEventListener('pointerdown', (e) => { if (!e.target.closest('[data-intro-skip]')) finish(); });
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-press')));
    timers.push(setTimeout(finish, 2300));
  });
}

/* 2. Scène ------------------------------------------------------------------------------- */
function noStage(stageEl) {
  root.classList.add('pp-no3d');
  // l'anatomie quitte l'écran collé et devient une vraie section, lisible sans 3D
  const step = $('.pp-step--anatomy', stageEl);
  const anatomy = $('[data-anatomy]', stageEl);
  if (step && anatomy) { step.append(anatomy); step.removeAttribute('aria-hidden'); }
}

function initStage() {
  const stageEl = $('[data-stage]');
  if (!stageEl) return;
  const canvas = $('[data-stage-canvas]', stageEl);
  let stage = null;
  let p = -1;

  // progression du défilement dans la scène : 0 (héros) → 1 (anatomie)
  const read = () => {
    const r = stageEl.getBoundingClientRect();
    const range = Math.max(1, r.height - window.innerHeight);
    return clamp01(-r.top / range);
  };
  const apply = () => {
    raf = 0;
    const v = read();
    if (Math.abs(v - p) < 0.0005) return;
    p = v;
    stageEl.style.setProperty('--pp-p1', clamp01(p / 0.3).toFixed(4));
    stageEl.style.setProperty('--pp-p2', smooth(0.08, 0.3, p).toFixed(4));
    stageEl.style.setProperty('--pp-p3', smooth(0.56, 0.72, p).toFixed(4));
    stageEl.classList.toggle('is-past-hero', p > 0.12);
    stageEl.classList.toggle('is-anatomy', p > 0.5);
    stage?.setProgress(p);
  };
  let raf = 0;
  const onScroll = () => { if (!raf) raf = requestAnimationFrame(apply); };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', () => { p = -1; onScroll(); });
  apply();

  // reflet du mot chromé (et de la scène) qui suit le pointeur
  if (env.finePointer && !reduce) {
    stageEl.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const r = canvas.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * 2 - 1;
      const y = -(((e.clientY - r.top) / r.height) * 2 - 1);
      stageEl.style.setProperty('--pp-shine', `${(40 - y * 22).toFixed(1)}%`);
      stage?.setPointer(x, y);
    }, { passive: true });
    stageEl.addEventListener('pointerleave', () => { stage?.clearPointer(); stageEl.style.removeProperty('--pp-shine'); });
  }

  const saveData = navigator.connection?.saveData === true;
  if (!env.webgl || saveData) { noStage(stageEl); return; }

  import('./stage.js')
    .then(({ createStage }) => createStage(canvas, {
      base: media('media/works/petit-prince/garments/'),
      lite: env.lite,
      reduced: reduce,
      dpr: env.dpr,
    }))
    .then((s) => {
      stage = s;
      stage.setSlots($$('[data-slot]', stageEl));
      stage.setProgress(p);
      stageEl.classList.add('is-3d');
      stage.start();
      // les cases de l'anatomie bougent avec la mise en page (polices, barre d'adresse mobile)
      if ('ResizeObserver' in window) new ResizeObserver(() => stage.refreshSlots()).observe($('[data-anatomy-grid]', stageEl));
      document.fonts?.ready.then(() => stage.refreshSlots());
    })
    .catch((err) => {
      console.warn('[PETIT PRINCE] scène 3D indisponible, affiche conservée.', err);
      noStage(stageEl);
    });
}

/* 3. Rail de la collection ------------------------------------------------------------------ */
function initRail() {
  const list = $('[data-rail-list]');
  if (!list) return;
  list.innerHTML = PRODUCTS.map((p) => cardHTML(p, { sizes: '(max-width: 560px) 80vw, 27vw' })).join('');
  paint(list);
  const prev = $('[data-rail="-1"]'), next = $('[data-rail="1"]');
  const update = () => {
    const max = list.scrollWidth - list.clientWidth - 2;
    prev.disabled = list.scrollLeft <= 2;
    next.disabled = list.scrollLeft >= max;
  };
  const step = () => {
    const card = $('.pp-card', list);
    const gap = parseFloat(getComputedStyle(list).columnGap) || 16;
    return card ? card.getBoundingClientRect().width + gap : list.clientWidth * 0.8;
  };
  $$('[data-rail]').forEach((b) => b.addEventListener('click', () => {
    list.scrollBy({ left: Number(b.dataset.rail) * step(), behavior: reduce ? 'auto' : 'smooth' });
  }));
  list.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
}

initRail();
initStage();
intro().then(() => root.classList.add('pp-ready'));
