/**
 * AZURÉA YACHTING — site de la marque (concept NM Design).
 *  - Ouverture cinématographique : écran sombre et marque (0–2 s), le film drone
 *    se révèle (2–5 s), le titre (5–8 s), puis l'invitation (8 s). Écourtée à la
 *    seconde visite, interrompue par le moindre geste, absente en mouvement réduit.
 *  - Film : vraie séquence drone (MP4), version verticale sur téléphone, image
 *    du film en attendant ; bouton pause (WCAG 2.2.2) ; jamais de lecture si
 *    l'économie de données est demandée.
 *  - Flotte → fiche : l'image voyage de la carte jusqu'au plein écran.
 *  - Réservation : estimation immédiate ; rien n'est envoyé (marque fictive).
 */
import '../concept.css';
import './azurea.css';
import Lenis from 'lenis';
import { env } from '../../core/env.js';
import { esc } from '../../core/escape.js';
import { asset } from '../../core/asset.js';
import { initConcept } from '../concept.js';
import { YACHTS, DURATIONS, euro } from './data.js';

const root = document.documentElement;
root.classList.add('az-js');
const reduce = env.reducedMotion;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const media = (name, w) => asset(`media/works/azurea/${name}-${w}.webp`);
const widthsFor = (w) => (w >= 2200 ? [800, 1400, 2200] : [800, 1400]);
const srcset = (name, w) => widthsFor(w).map((x) => `${media(name, x)} ${x}w`).join(', ');

/* Défilement doux ----------------------------------------------------------- */
let lenis = null;
if (!reduce) {
  lenis = new Lenis({ duration: 1.25, smoothWheel: true });
  const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
  requestAnimationFrame(raf);
}
const lockScroll = () => { lenis?.stop(); root.style.overflow = 'hidden'; };
const unlockScroll = () => { root.style.overflow = ''; lenis?.start(); };
function scrollToEl(el) {
  if (!el) return;
  if (lenis) lenis.scrollTo(el, { offset: el.id === 'top' ? 0 : -64, duration: 1.8 });
  else el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: true });
}

/* Ouverture ------------------------------------------------------------------ */
const timers = [];
const stage = (n) => { for (let i = 1; i <= n; i += 1) root.classList.add(`az-s${i}`); };
function finishIntro() { timers.forEach(clearTimeout); stage(4); }
let seen = false;
try { seen = sessionStorage.getItem('az-intro') === '1'; sessionStorage.setItem('az-intro', '1'); } catch { /* navigation privée */ }
if (reduce || location.hash.length > 1) finishIntro();
else {
  (seen ? [60, 500, 1100, 1900] : [120, 2000, 5000, 8000]).forEach((t, i) => timers.push(setTimeout(() => stage(i + 1), t)));
  const skip = () => { finishIntro(); ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((ev) => removeEventListener(ev, skip)); };
  // laisser le film commencer : un geste après 1,2 s termine l'ouverture
  setTimeout(() => ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((ev) => addEventListener(ev, skip, { passive: true })), 1200);
}

/* Film du hero ----------------------------------------------------------------- */
const hero = $('.az-hero');
const video = $('.az-hero__video');
const toggle = $('[data-film-toggle]');
const toggleLabel = $('[data-film-label]');
const portraitMQ = matchMedia('(orientation: portrait) and (max-width: 900px)');
const conn = navigator.connection;
const saveData = Boolean(conn?.saveData) || /(^|-)2g$/.test(conn?.effectiveType || '');
let userPaused = false;
// H.264 partout où il est lu (Safari, Chrome, Edge, Firefox) ; sinon VP9/WebM (Chromium sans codecs propriétaires)
const mp4 = video.canPlayType('video/mp4; codecs="avc1.640028"') !== '';
const wantedSrc = () => {
  const d = video.dataset;
  if (portraitMQ.matches) return mp4 ? d.srcPortrait : d.webmPortrait;
  return mp4 ? d.srcWide : d.webmWide;
};
const setToggle = (playing) => {
  toggle.hidden = false;
  toggle.setAttribute('aria-pressed', String(!playing));
  toggleLabel.textContent = playing ? 'Pause film' : 'Play film';
};
function loadFilm() {
  const src = wantedSrc();
  if (video.getAttribute('src') === src) return;
  const t = video.currentTime || 0;
  video.src = src;
  video.load();
  if (t) video.currentTime = t;
}
function playFilm() {
  loadFilm();
  const p = video.play();
  if (p) p.catch(() => setToggle(false)); // lecture automatique refusée (mode économie d'énergie…) : l'image du film reste
}
video.addEventListener('playing', () => { hero.classList.add('is-playing'); setToggle(true); });
video.addEventListener('pause', () => setToggle(false));
toggle.addEventListener('click', () => {
  if (video.paused) { userPaused = false; playFilm(); } else { userPaused = true; video.pause(); }
});
if (reduce || saveData) setToggle(false); // le visiteur lance le film s'il le souhaite
else playFilm();
portraitMQ.addEventListener('change', () => { if (video.getAttribute('src')) { const playing = !video.paused; loadFilm(); if (playing) video.play().catch(() => {}); } });
// hors écran, le film s'arrête (batterie) et reprend au retour
new IntersectionObserver(([e]) => {
  if (!video.getAttribute('src') || userPaused || reduce || saveData) return;
  if (e.isIntersecting) video.play().catch(() => {}); else video.pause();
}, { threshold: 0.05 }).observe(hero);

/* Navigation : sous le bandeau, puis bleu nuit translucide au défilement ------ */
const nav = $('[data-az-nav]');
const bar = $('.concept-bar');
let ticking = false;
function onScroll() {
  ticking = false;
  const y = scrollY;
  const barH = bar ? bar.offsetHeight : 0;
  nav.style.setProperty('--az-bar', `${Math.max(0, barH - y)}px`);
  root.style.setProperty('--az-bar-h', `${barH}px`);
  const o = Math.min(1, Math.max(0, (y - barH) / (innerHeight * 0.45)));
  nav.style.setProperty('--az-nav-o', o.toFixed(3));
  nav.classList.toggle('is-solid', o > 0.6);
}
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
addEventListener('resize', onScroll);
onScroll();

/* Pièges de focus (menu, fiche) ----------------------------------------------- */
const focusables = (el) => $$('a[href], button:not([disabled]), input:not([disabled]), select, [tabindex]:not([tabindex="-1"])', el).filter((x) => x.offsetParent !== null || x === document.activeElement);
function trap(e, el) {
  if (e.key !== 'Tab') return;
  const f = focusables(el);
  if (!f.length) return;
  if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
  else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
}

/* Menu mobile ------------------------------------------------------------------ */
const menuBtn = $('.az-nav__menu');
const menu = $('#az-menu');
const menuLabel = $('.az-nav__menu-label');
function openMenu() {
  menu.hidden = false;
  requestAnimationFrame(() => menu.classList.add('is-open'));
  menuBtn.setAttribute('aria-expanded', 'true');
  menuLabel.textContent = 'Close';
  nav.style.setProperty('--az-nav-o', '0');
  lockScroll();
  $('a', menu)?.focus();
}
function closeMenu({ focus = false } = {}) {
  if (menu.hidden) return;
  menu.classList.remove('is-open');
  menu.hidden = true;
  menuBtn.setAttribute('aria-expanded', 'false');
  menuLabel.textContent = 'Menu';
  unlockScroll();
  onScroll();
  if (focus) menuBtn.focus();
}
menuBtn.addEventListener('click', () => (menu.hidden ? openMenu() : closeMenu({ focus: true })));
// menu ouvert : Échap le ferme, Tab circule entre le bouton Fermer et les liens du menu
addEventListener('keydown', (e) => {
  if (menu.hidden) return;
  if (e.key === 'Escape') { closeMenu({ focus: true }); return; }
  if (e.key !== 'Tab') return;
  const f = [menuBtn, ...focusables(menu)];
  const i = f.indexOf(document.activeElement);
  e.preventDefault();
  f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
});

/* Liens internes : défilement doux, menu refermé ----------------------------- */
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || a.hasAttribute('data-open-yacht') || a.closest('[data-detail]')) return;
  const id = a.getAttribute('href').slice(1);
  const el = id && document.getElementById(id);
  if (!el) return;
  e.preventDefault();
  closeMenu();
  finishIntro();
  scrollToEl(el);
});

/* Fiches yacht ------------------------------------------------------------------ */
const detail = $('[data-detail]');
const scrollBox = $('[data-detail-scroll]');
let opener = null;
let current = null;

function detailHTML(y) {
  const i = YACHTS.indexOf(y);
  const next = YACHTS[(i + 1) % YACHTS.length];
  const [w, h] = y.ratio;
  return `
    <button class="az-detail__close" type="button" data-close-detail>Close <span aria-hidden="true">✕</span></button>
    <header class="az-detail__hero">
      <img src="${media(y.image, 1400)}" srcset="${srcset(y.image, w)}" sizes="100vw" alt="" width="${w}" height="${h}" data-detail-hero />
      <div class="az-detail__heading az-detail__fade">
        <p class="az-kicker"><span>0${i + 1} / 0${YACHTS.length}</span> The Fleet · ${esc(y.base)}</p>
        <h2 class="az-detail__title" id="az-detail-title">${esc(y.name)}</h2>
        <p class="az-detail__line">${esc(y.line)}</p>
      </div>
    </header>
    <div class="az-detail__body az-detail__fade">
      <p class="az-detail__text">${esc(y.text)}</p>
      <dl class="az-detail__specs">
        <div><dt>Length</dt><dd>${y.lengthM} m · ${y.lengthFt} ft</dd></div>
        <div><dt>Guests</dt><dd>${y.guests}</dd></div>
        <div><dt>Cabins</dt><dd>${y.cabins}</dd></div>
        <div><dt>Crew</dt><dd>${y.crew}</dd></div>
        <div><dt>Cruising speed</dt><dd>${y.speed} knots</dd></div>
        <div><dt>Home port</dt><dd>${esc(y.base)}</dd></div>
      </dl>
      <div class="az-detail__gallery">
        ${y.gallery.map(([name, alt, [gw, gh]]) => `<figure><img src="${media(name, 1400)}" srcset="${srcset(name, gw)}" sizes="(max-width: 900px) 100vw, 58vw" alt="${esc(alt)}" width="${gw}" height="${gh}" loading="lazy" decoding="async" /><figcaption>${esc(alt)}</figcaption></figure>`).join('')}
      </div>
      <div class="az-detail__cta">
        <p class="az-detail__price">From ${euro(y.day)} <small>/ day · excl. VAT, fuel &amp; APA</small></p>
        <a class="az-btn az-btn--solid" href="#book" data-book-yacht="${y.id}">Book the ${esc(y.name)}<span class="az-btn__arrow" aria-hidden="true">→</span></a>
      </div>
    </div>
    <nav class="az-detail__next az-detail__fade" aria-label="Next yacht">
      <p class="az-kicker">Next yacht</p>
      <a href="#${next.id}" data-open-yacht="${next.id}">${esc(next.name)} <span aria-hidden="true">→</span></a>
    </nav>`;
}

function flip(fromImg, toImg) {
  const r1 = fromImg.getBoundingClientRect();
  const r2 = toImg.getBoundingClientRect();
  if (r1.bottom < 0 || r1.top > innerHeight || !r2.width) return Promise.resolve();
  const clone = fromImg.cloneNode();
  clone.removeAttribute('loading');
  clone.className = 'az-flip';
  Object.assign(clone.style, { left: `${r1.left}px`, top: `${r1.top}px`, width: `${r1.width}px`, height: `${r1.height}px` });
  document.body.append(clone);
  const anim = clone.animate([
    { left: `${r1.left}px`, top: `${r1.top}px`, width: `${r1.width}px`, height: `${r1.height}px` },
    { left: `${r2.left}px`, top: `${r2.top}px`, width: `${r2.width}px`, height: `${r2.height}px` },
  ], { duration: 1100, easing: 'cubic-bezier(0.65, 0, 0.15, 1)', fill: 'forwards' });
  return anim.finished.then(() => clone.remove(), () => clone.remove());
}

function openYacht(id, { push = true, from = null } = {}) {
  const y = YACHTS.find((x) => x.id === id);
  if (!y) return;
  const switching = !detail.hidden;
  current = y;
  if (!switching) opener = from || document.activeElement;
  closeMenu();
  finishIntro();
  scrollBox.innerHTML = detailHTML(y);
  scrollBox.scrollTop = 0;
  if (push) history.pushState({ yacht: id }, '', `#${id}`);
  document.title = `${y.name} — AZURÉA Yachting`;
  if (switching) {
    detail.classList.remove('is-in');
    requestAnimationFrame(() => requestAnimationFrame(() => detail.classList.add('is-in')));
    $('[data-close-detail]', detail).focus();
    return;
  }
  detail.hidden = false;
  lockScroll();
  const fromImg = from?.closest('.az-yacht')?.querySelector('.az-yacht__img');
  const heroImg = $('[data-detail-hero]', detail);
  if (!reduce && fromImg && fromImg.complete) {
    detail.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: 'ease-out' });
    heroImg.style.visibility = 'hidden';
    flip(fromImg, heroImg).then(() => { heroImg.style.visibility = ''; detail.classList.add('is-in'); });
  } else {
    detail.classList.add('is-in');
  }
  $('[data-close-detail]', detail).focus();
}

function hideDetail() {
  if (detail.hidden) return;
  const done = () => {
    detail.hidden = true;
    detail.classList.remove('is-in');
    scrollBox.innerHTML = '';
    unlockScroll();
    document.title = 'AZURÉA Yachting — The Art of Escaping · concept NM Design';
    if (opener?.isConnected) opener.focus({ preventScroll: true });
  };
  if (reduce) { done(); return; }
  detail.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, easing: 'ease-in' }).finished.then(done, done);
}
function closeDetail() {
  if (history.state?.yacht) history.back(); // le retour du navigateur ferme aussi la fiche
  else hideDetail();
}

document.addEventListener('click', (e) => {
  const open = e.target.closest('[data-open-yacht]');
  if (open) { e.preventDefault(); openYacht(open.dataset.openYacht, { from: open }); return; }
  if (e.target.closest('[data-close-detail]')) { closeDetail(); return; }
  const book = e.target.closest('[data-book-yacht]');
  if (book) {
    e.preventDefault();
    selectYacht(book.dataset.bookYacht);
    const go = () => scrollToEl($('#book'));
    if (history.state?.yacht) { history.back(); setTimeout(go, 650); } else { hideDetail(); setTimeout(go, 550); }
  }
});
detail.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDetail(); trap(e, detail); });
addEventListener('popstate', () => {
  const id = location.hash.slice(1);
  if (YACHTS.some((y) => y.id === id)) openYacht(id, { push: false });
  else hideDetail();
});
if (YACHTS.some((y) => y.id === location.hash.slice(1))) openYacht(location.hash.slice(1), { push: false });

/* Réservation ------------------------------------------------------------------- */
const form = $('[data-book-form]');
const confirmBox = $('[data-book-confirm]');
const choices = $('[data-yacht-choices]');
const durationSel = $('[data-duration]');
const dateInput = $('#az-date');
const guestsOut = $('[data-guests-value]');
const guestsHint = $('[data-guests-hint]');
const estimate = $('[data-estimate]');
const estimateDetail = $('[data-estimate-detail]');
const error = $('[data-book-error]');
let guests = 4;
let experience = '';

choices.innerHTML = YACHTS.map((y, i) => `
  <label class="az-choice">
    <input type="radio" name="yacht" value="${y.id}"${i === 1 ? ' checked' : ''} />
    <img class="az-choice__img" src="${media(y.image, 800)}" alt="" width="800" height="${Math.round(800 * y.ratio[1] / y.ratio[0])}" loading="lazy" decoding="async" />
    <span class="az-choice__name">${esc(y.name)}</span>
    <span class="az-choice__meta">Up to ${y.guests} guests · from ${euro(y.day)}</span>
  </label>`).join('');
durationSel.innerHTML = DURATIONS.map((d) => `<option value="${d.id}"${d.id === 'day' ? ' selected' : ''}>${esc(d.label)}</option>`).join('');
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
const maxDate = new Date(); maxDate.setMonth(maxDate.getMonth() + 18);
dateInput.min = iso(tomorrow);
dateInput.max = iso(maxDate);

const yacht = () => YACHTS.find((y) => y.id === form.elements.yacht.value) || YACHTS[0];
const duration = () => DURATIONS.find((d) => d.id === durationSel.value) || DURATIONS[1];
function selectYacht(id) { const input = form.elements.yacht; [...input].forEach((r) => { r.checked = r.value === id; }); update(); }

function update() {
  const y = yacht();
  const d = duration();
  guests = Math.min(Math.max(1, guests), y.guests);
  guestsOut.textContent = String(guests);
  $('[data-guests="-1"]').disabled = guests <= 1;
  $('[data-guests="1"]').disabled = guests >= y.guests;
  guestsHint.textContent = `The ${y.name} welcomes up to ${y.guests} guests.`;
  const total = Math.round(y.day * d.days);
  estimate.textContent = euro(total);
  estimateDetail.textContent = d.id === 'half' ? `Half day · 60% of the ${euro(y.day)} day rate`
    : d.id === 'week' ? `Weekly rate · 6.5 × ${euro(y.day)}`
      : `${d.days} day${d.days > 1 ? 's' : ''} × ${euro(y.day)}`;
}
form.addEventListener('change', update);
$$('[data-guests]').forEach((b) => b.addEventListener('click', () => { guests += Number(b.dataset.guests); update(); }));
dateInput.addEventListener('input', () => { dateInput.removeAttribute('aria-invalid'); error.textContent = ''; });

document.addEventListener('click', (e) => {
  const exp = e.target.closest('[data-book-exp]');
  if (!exp) return;
  experience = exp.dataset.bookExp;
  durationSel.value = { 'Private Escape': 'day', 'Sunset Experience': 'half', 'Riviera Discovery': '3d' }[experience] || 'day';
  update();
});

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const v = dateInput.value;
  if (!v || v < dateInput.min || v > dateInput.max) {
    dateInput.setAttribute('aria-invalid', 'true');
    error.textContent = v ? 'Please choose a date between tomorrow and the next 18 months.' : 'Please choose a date for your charter.';
    dateInput.focus();
    return;
  }
  const y = yacht();
  const d = duration();
  const when = new Date(`${v}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const rows = [
    ['Yacht', y.name], ['Date', when], ['Duration', d.label], ['Guests', String(guests)],
    ...(experience ? [['Experience', experience]] : []),
    ['Estimate', `${euro(Math.round(y.day * d.days))} excl. VAT`],
  ];
  $('[data-confirm-list]').innerHTML = rows.map(([k, val]) => `<div><dt>${esc(k)}</dt><dd>${esc(val)}</dd></div>`).join('');
  form.hidden = true;
  confirmBox.hidden = false;
  confirmBox.focus();
});
$('[data-book-again]').addEventListener('click', () => { confirmBox.hidden = true; form.hidden = false; $('input[name="yacht"]:checked', form)?.focus(); });
update();

/* Apparitions ------------------------------------------------------------------- */
initConcept();
