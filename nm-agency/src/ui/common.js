/** Éléments communs à toutes les pages NM Agency : préférences, navigation, apparitions, transitions. */
import { ALIASES } from '../studio/quality.js';

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------------- Liens entre pages ----------------
 * Aperçu privé sur claude.ai (build ARTIFACT=1) : l'hébergeur ne sert pas les index de dossier,
 * les liens pointent donc vers « index.html » ; le formulaire n'y est relié à aucun service. */
/* global __EXPLICIT_INDEX__ */
export const PREVIEW = typeof __EXPLICIT_INDEX__ !== 'undefined' && __EXPLICIT_INDEX__;
const ROOT = document.documentElement.dataset.root || './';
const INDEX = PREVIEW ? 'index.html' : '';
export const homeHref = (hash = '') => ROOT + INDEX + hash;
export const projectHref = (slug) => `${ROOT}projet/${INDEX}?p=${encodeURIComponent(slug)}`;

/* ---------------- Plateau 3D : préférence et niveau de qualité ---------------- */
const KEY = 'nm-agency-3d';
export const pref3D = {
  get: () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } },
  set: (on) => { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* navigation privée */ } },
};

/**
 * Choisit le niveau de qualité, ou null quand la 3D n'a pas sa place :
 * WebGL 2 absent, rendu logiciel (trop lent), économie de données, ou plateau désactivé.
 * high = ULTRA (ordinateur), mid = BALANCED (tablette, carte graphique intégrée), low = PERFORMANCE (téléphone).
 * La résolution s'ajuste ensuite en continu (studio/quality.js).
 */
export function detectTier() {
  const params = new URLSearchParams(location.search);
  // ?tier=ultra|balanced|performance (ou high|mid|low, ou off) force un niveau, pour les tests
  const asked = (params.get('tier') || '').toLowerCase();
  const forced = ALIASES[asked] || asked;
  if (forced === 'off') return null;
  if (!pref3D.get() && !forced) return null;
  // three.js (r181) ne fonctionne qu'en WebGL 2 : sans lui, image fixe tout de suite, sans télécharger le moteur
  let gl = null;
  try { gl = document.createElement('canvas').getContext('webgl2'); } catch { gl = null; }
  if (!gl) return null;
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
  gl.getExtension('WEBGL_lose_context')?.loseContext(); // contexte d'essai rendu aussitôt
  if (['high', 'mid', 'low'].includes(forced)) return forced;
  if (/swiftshader|llvmpipe|software|basic render/i.test(gpu)) return null;
  if (navigator.connection?.saveData) return null;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const small = Math.min(screen.width, screen.height) < 700;
  const mem = navigator.deviceMemory || 8;
  const cores = navigator.hardwareConcurrency || 8;
  if ((coarse && small) || mem <= 3) return 'low';
  if (coarse || cores <= 4 || mem <= 4 || /intel|mali|adreno [1-5]/i.test(gpu)) return 'mid';
  return 'high';
}

/* ---------------- Navigation ---------------- */
export function initNav() {
  const burger = document.querySelector('[data-burger]');
  const menu = document.getElementById('menu');
  const setMenu = (open) => {
    if (!burger || !menu) return;
    burger.setAttribute('aria-expanded', String(open));
    menu.hidden = !open;
    document.body.style.overflow = open ? 'hidden' : '';
  };
  burger?.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
  menu?.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

  const onScroll = () => document.body.classList.toggle('is-scrolled', scrollY > 40);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // section courante dans la navigation
  const links = [...document.querySelectorAll('.nav__links a[href^="#"]')];
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      links.forEach((a) => a.setAttribute('aria-current', String(a.getAttribute('href') === '#' + en.target.id)));
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  links.forEach((a) => { const s = document.querySelector(a.getAttribute('href')); if (s) io.observe(s); });
}

/* ---------------- Apparitions au défilement (titres de film) ---------------- */
export function initReveal(root = document) {
  const els = [...root.querySelectorAll('.reveal:not(.is-in)')];
  if (reducedMotion() || !('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('is-in')); return; }
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
  }, { rootMargin: '0px 0px -12% 0px' });
  els.forEach((e) => io.observe(e));
}

/* ---------------- Transition de page (rideau noir) ---------------- */
export function initCurtain() {
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-transition]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0 || reducedMotion()) return;
    e.preventDefault();
    document.body.classList.add('is-leaving');
    setTimeout(() => { location.href = a.href; }, 480);
  });
  // retour arrière depuis le cache : retirer le rideau
  addEventListener('pageshow', () => document.body.classList.remove('is-leaving'));
  // page suivante téléchargée dès l'intention (survol, focus, toucher) : elle est prête quand le rideau tombe
  const fetched = new Set();
  const prefetch = (e) => {
    const a = e.target.closest?.('a[data-transition]');
    if (!a || fetched.has(a.href) || navigator.connection?.saveData) return;
    fetched.add(a.href);
    document.head.append(Object.assign(document.createElement('link'), { rel: 'prefetch', href: a.href }));
  };
  for (const ev of ['pointerover', 'focusin', 'touchstart']) document.addEventListener(ev, prefetch, { passive: true });
}

/* ---------------- Boutons « 3D ON / OFF » ---------------- */
export function initToggle3D(onOff) {
  const on = pref3D.get();
  document.querySelectorAll('[data-3d-state]').forEach((s) => { s.textContent = on ? 'ON' : 'OFF'; });
  document.querySelectorAll('[data-toggle-3d]').forEach((b) => {
    b.setAttribute('aria-pressed', String(on));
    b.addEventListener('click', () => {
      const next = !pref3D.get();
      pref3D.set(next);
      if (next) location.reload();
      else {
        onOff?.();
        document.querySelectorAll('[data-3d-state]').forEach((s) => { s.textContent = 'OFF'; });
        document.querySelectorAll('[data-toggle-3d]').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      }
    });
  });
}

/* Image responsive à partir des objets image du portfolio ({ src, srcset, alt }) */
export function imgTag(im, { sizes = '100vw', lazy = true, cls = '' } = {}) {
  if (!im) return '';
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  return `<img${cls ? ` class="${cls}"` : ''} src="${esc(im.src)}"${im.srcset ? ` srcset="${esc(im.srcset)}" sizes="${esc(sizes)}"` : ''} alt="${esc(im.alt)}"${lazy ? ' loading="lazy" decoding="async"' : ''} />`;
}

export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
