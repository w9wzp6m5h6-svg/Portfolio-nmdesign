import '@fontsource-variable/archivo/standard.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/geist-mono/index.css';
import './styles/main.css';

import { ordered, cardImage, DISCIPLINES } from './data/work.js';
import { offers, PRICES_VALIDATED, eur } from './data/offers.js';
import { form as FORM, site } from './data/site.js';
import { detectTier, reducedMotion, initNav, initReveal, initCurtain, initToggle3D, imgTag, esc, projectHref, PREVIEW } from './ui/common.js';

const body = document.body;
const $ = (s, r = document) => r.querySelector(s);

/* =====================================================================
   1. Plateau 3D, chargement et séquence d'ouverture
   ===================================================================== */
let studio = null;
let live = false;

const goLive = () => {
  if (live) return;
  live = true;
  body.classList.add('is-ready', 'is-live');
  body.classList.remove('is-loading', 'is-intro');
  document.documentElement.style.overflow = '';
  const enter = $('[data-enter]');
  enter?.classList.add('is-gone');
  setTimeout(() => { if (enter) enter.hidden = true; }, 600);
  try { sessionStorage.setItem('nm-intro-seen', '1'); } catch { /* navigation privée */ }
};

const setProgress = (p, label) => {
  const pct = Math.round(p * 100);
  const bar = $('[data-progress]'); if (bar) bar.style.width = pct + '%';
  const t = $('[data-progress-pct]'); if (t) t.textContent = pct + ' %';
  if (label) { const l = $('[data-progress-label]'); if (l) l.textContent = label; }
};

const fallbackStill = () => {
  body.classList.add('no-3d');
  body.classList.remove('has-3d');
  body.classList.add('is-ready');
  goLive();
};

/* Arrivée directement sous l'accueil (lien « Tous les projets », #contact, retour arrière, rechargement en bas de page) :
   l'accueil n'est pas à l'écran, rien ne justifie d'attendre le plateau. */
const arrivedDeep = () => {
  const h = location.hash;
  try { if (h && h !== '#top' && document.querySelector(h)) return true; } catch { /* ancre invalide */ }
  return scrollY > innerHeight * 0.5;
};
/* Résolu dès que l'accueil réapparaît sous la barre de navigation (en remontant). Arrivé sur #projects,
   le bas de l'accueil reste caché sous la barre : il ne compte pas. */
const heroNear = () => new Promise((resolve) => {
  const hero = $('.hero'), nav = $('.nav');
  const check = () => {
    if (hero.offsetHeight - scrollY > (nav?.offsetHeight || 0) + 24) { removeEventListener('scroll', check); resolve(); }
  };
  // le navigateur descend d'abord vers l'ancre (défilement animé) : on attend qu'il soit arrivé
  // (300 ms sans mouvement), puis seul un vrai retour vers l'accueil déclenche la construction
  let quietTimer = 0;
  const settle = () => { clearTimeout(quietTimer); quietTimer = setTimeout(arm, 300); };
  const arm = () => { removeEventListener('scroll', settle); addEventListener('scroll', check, { passive: true }); check(); };
  const begin = () => { addEventListener('scroll', settle, { passive: true }); settle(); };
  if (document.readyState === 'complete') begin(); else addEventListener('load', begin, { once: true });
});
const twoFrames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

async function startStudio() {
  const tier = detectTier();
  if (!tier) { fallbackStill(); return; }
  let seen = false;
  try { seen = sessionStorage.getItem('nm-intro-seen') === '1'; } catch { /* rien */ }
  const deep = arrivedDeep();
  // Première visite : ouverture complète, l'écran de chargement couvre la préparation.
  // Retour sur l'accueil pendant la session, ou arrivée sur une section : l'interface tout de suite,
  // l'image fixe du plateau en attendant, puis le plateau en fondu quand il est prêt (jamais de blocage).
  const quiet = seen || deep;
  if (quiet) goLive();
  else {
    body.classList.add('is-intro');
    document.documentElement.style.overflow = 'hidden'; // pas de défilement pendant l'ouverture
  }
  // arrivée plus bas dans la page : le plateau n'est construit qu'à l'approche de l'accueil
  if (deep) await heroNear();
  if (body.classList.contains('no-3d')) return; // 3D coupée par le bouton pendant l'attente
  // le dessin du logo se télécharge pendant que three.js arrive (seulement si le plateau 3D démarre)
  document.head.append(Object.assign(document.createElement('link'), { rel: 'preload', as: 'fetch', crossOrigin: 'anonymous', href: 'brand/nm-agency-logo-layers.png' }));
  setProgress(0.05, 'Préparation du plateau');
  try {
    const { createStudio } = await import('./studio/scene.js');
    setProgress(0.2, 'Montage des projecteurs');
    const params = new URLSearchParams(location.search);
    studio = await createStudio($('#studio'), {
      tier,
      adaptive: params.get('adapt') !== '0', // ?adapt=0 : résolution figée (comparaisons de mesures)
      debug: { perf: params.has('perf'), shot: params.get('shot'), bake: params.get('bake') !== '0', envcap: params.get('env') !== '0' }, // ?perf : relevé des images/s réelles dans la console ; ?shot= : plan fixe (mouvement réduit) ; ?bake=0 : sans l'éclairage précalculé, ?env=0 : reflets sans capture du plateau (comparaisons)
      onProgress: (p) => setProgress(0.2 + p * 0.8, p > 0.8 ? 'Mise en lumière' : 'Construction du décor'),
    });
  } catch (err) {
    console.warn('[NM Agency] plateau 3D indisponible, image fixe affichée', err);
    document.documentElement.style.overflow = '';
    fallbackStill();
    return;
  }
  if (body.classList.contains('no-3d')) { studio.dispose(); studio = null; return; }
  if (new URLSearchParams(location.search).has('perf')) window.__nmStudio = studio; // mesures (aucun affichage)
  stageSync?.();

  if (quiet) {
    // même cadre que l'image fixe, lumières allumées : le fondu de l'image vers la 3D est presque invisible
    studio.still();
    await twoFrames();
    body.classList.add('has-3d');
    return;
  }

  body.classList.add('has-3d');
  // laisser le temps au premier rendu avant d'enlever le noir
  await new Promise((r) => setTimeout(r, 250));
  body.classList.add('is-ready');

  if (reducedMotion()) { studio.still(); goLive(); return; }

  const enter = $('[data-enter]');
  if (enter) enter.hidden = false;
  const skip = () => { if (live) return; studio.skip(); goLive(); };
  enter?.addEventListener('click', skip);
  addEventListener('keydown', (e) => { if (['Escape', 'Enter', ' ', 'ArrowDown', 'PageDown'].includes(e.key) && !live) skip(); });
  addEventListener('wheel', () => { if (!live) skip(); }, { passive: true });
  addEventListener('touchmove', () => { if (!live) skip(); }, { passive: true });
  const short = seen || tier === 'low';
  // filet de sécurité : si l'appareil peine, l'interface arrive quand même
  const timeout = new Promise((r) => setTimeout(() => r('timeout'), short ? 7000 : 11000));
  if ((await Promise.race([studio.intro({ short }), timeout])) === 'timeout') studio.skip();
  goLive();
}

/* Le plateau ne tourne que lorsqu'il est visible ; il avance doucement quand on quitte l'accueil.
   Pendant le défilement, seule la bande encore visible de l'accueil est dessinée (le reste est sous les sections opaques),
   et le rendu s'arrête dès que cette bande passe sous la barre de navigation. */
let stageSync = null;
function bindStage() {
  const hero = $('.hero');
  const nav = $('.nav');
  let heroH = hero.offsetHeight, navH = nav?.offsetHeight || 0, shown = true, ticking = false;
  const tc = $('[data-timecode]');
  const sync = () => {
    ticking = false;
    const vh = Math.max(0, Math.min(innerHeight, heroH - scrollY)); // hauteur de l'accueil encore à l'écran
    shown = vh > navH + 4 && !document.hidden;
    body.classList.toggle('on-stage', vh > navH + 4);
    if (shown) startTimecode();
    if (!studio) return;
    studio.setScroll(scrollY / Math.max(1, heroH));
    studio.setView(vh / Math.max(1, innerHeight));
    if (shown) studio.resume(); else studio.pause();
  };
  stageSync = sync;
  new ResizeObserver(() => { heroH = hero.offsetHeight; navH = nav?.offsetHeight || 0; sync(); }).observe(hero);
  document.addEventListener('visibilitychange', sync);
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(sync); } }, { passive: true });

  // code temporel du viseur (24 images / seconde), arrêté quand l'accueil n'est plus visible
  const t0 = performance.now();
  const pad = (n) => String(n).padStart(2, '0');
  let shownTc = -1, tcOn = false;
  const tick = () => {
    if (!shown || !tc) { tcOn = false; return; }
    const f = Math.floor(((performance.now() - t0) / 1000) * 24);
    // texte réécrit seulement quand l'image du code temporel change (24 fois par seconde, pas à chaque rafraîchissement)
    if (f !== shownTc) { shownTc = f; tc.textContent = `${pad(Math.floor(f / 86400))}:${pad(Math.floor(f / 1440) % 60)}:${pad(Math.floor(f / 24) % 60)}:${pad(f % 24)}`; }
    requestAnimationFrame(tick);
  };
  function startTimecode() { if (!tcOn && !reducedMotion()) { tcOn = true; requestAnimationFrame(tick); } }
  sync();
}

/* =====================================================================
   2. Projets
   ===================================================================== */
function renderWork() {
  const list = $('[data-work]');
  const empty = $('[data-work-empty]');
  const count = (d) => ordered.filter((p) => d === 'all' || p.discipline === d).length;
  $('[data-count]').textContent = `(${String(ordered.length).padStart(2, '0')})`;
  for (const d of ['all', 'web', 'video']) { const n = $(`[data-n="${d}"]`); if (n) n.textContent = String(count(d)).padStart(2, '0'); }

  list.innerHTML = ordered.map((p, i) => {
    const im = cardImage(p);
    const feature = i === 0 && p.real;
    return `<li class="card reveal${feature ? ' card--feature' : ''}${p.real ? ' card--real' : ''}" data-discipline="${p.discipline}">
      <a href="${esc(projectHref(p.slug))}" data-transition>
        <div class="card__media">
          ${imgTag(im, { sizes: feature ? '100vw' : '(max-width: 860px) 100vw, 50vw' })}
          <span class="card__tag"><i aria-hidden="true"></i>${esc(p.kind)}</span>
        </div>
        <div class="card__body">
          <span class="card__n">${String(i + 1).padStart(2, '0')}</span>
          <h3 class="card__title">${esc(p.title)}</h3>
          <span class="card__cat">${esc(DISCIPLINES[p.discipline])} · ${esc(p.category)}</span>
          <p class="card__sub">${esc(p.subtitle)} <span class="sr">— ${esc(p.status)}</span></p>
          <span class="card__go">Voir le projet <span aria-hidden="true">→</span></span>
        </div>
      </a>
    </li>`;
  }).join('');

  const buttons = [...document.querySelectorAll('[data-filter]')];
  const apply = (d) => {
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filter === d)));
    let shown = 0;
    list.querySelectorAll('.card').forEach((c) => {
      const on = d === 'all' || c.dataset.discipline === d;
      c.hidden = !on; if (on) { shown++; c.classList.add('is-in'); }
    });
    empty.hidden = shown > 0;
  };
  buttons.forEach((b) => b.addEventListener('click', () => apply(b.dataset.filter)));
}

/* =====================================================================
   3. Offres
   ===================================================================== */
const CONTACT_TYPE = { '01': 'Web Design', '02': 'Web Design', '03': 'Clip musical', '04': 'Publicité / Film de marque' };

function renderOffers() {
  const panel = $('[data-offers]');
  const tabs = [...document.querySelectorAll('[data-family]')];
  const notice = $('[data-price-notice]');
  if (!PRICES_VALIDATED && notice) {
    notice.hidden = false;
    notice.textContent = 'Tarifs proposés, en cours de validation — montants « à partir de », régime de TVA à préciser. Chaque projet fait l’objet d’un devis.';
  }
  const li = (arr) => arr.map((x) => `<li>${esc(x)}</li>`).join('');
  const draw = (family) => {
    panel.innerHTML = offers.filter((o) => o.family === family).map((o) => `
      <article class="offer" aria-labelledby="offer-${o.id}">
        <div class="offer__top"><span class="offer__n">${o.id}</span><span class="offer__delay">Délai indicatif : ${esc(o.delay)}</span></div>
        <h3 class="offer__name" id="offer-${o.id}">${esc(o.name)}</h3>
        <p class="offer__tag">${esc(o.tagline)}</p>
        <p class="offer__price"><small>À partir de</small><strong>${esc(eur(o.from))}</strong>${PRICES_VALIDATED ? '' : '<em>À valider</em>'}</p>
        <div><h4>Inclus</h4><ul>${li(o.includes)}</ul></div>
        <div class="offer__limits"><h4>Cadre</h4><ul>${li(o.limits)}</ul></div>
        <div class="offer__opts"><h4>Options</h4><ul>${o.options.map(([n, v]) => `<li><span>${esc(n)}</span><span>${esc(typeof v === 'number' ? '+ ' + eur(v) : v)}</span></li>`).join('')}</ul></div>
        <a class="offer__cta" href="#contact" data-quote="${o.id}">Demander un devis <span aria-hidden="true">→</span></a>
      </article>`).join('');
  };
  const select = (family, focus = false) => {
    tabs.forEach((t) => {
      const on = t.dataset.family === family;
      t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
      if (on) { panel.setAttribute('aria-labelledby', t.id); if (focus) t.focus(); }
    });
    if (reducedMotion()) { draw(family); return; }
    panel.classList.add('is-switching');
    setTimeout(() => { draw(family); requestAnimationFrame(() => panel.classList.remove('is-switching')); }, 200);
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(t.dataset.family));
    t.addEventListener('keydown', (e) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
      select(n.dataset.family, true);
    });
  });
  draw('web');

  // portes de l'accueil et liens « voir l'offre » : ouvrir la bonne famille
  document.querySelectorAll('[data-family-link]').forEach((a) => a.addEventListener('click', () => select(a.dataset.familyLink)));
  // « Demander un devis » : présélectionner le type de projet
  panel.addEventListener('click', (e) => {
    const a = e.target.closest('[data-quote]'); if (!a) return;
    const v = CONTACT_TYPE[a.dataset.quote];
    const r = document.querySelector(`input[name="type"][value="${v}"]`); if (r) r.checked = true;
  });
}

/* =====================================================================
   4. Formulaire : envoi réel, jamais de faux « message envoyé »
   ===================================================================== */
function initForm() {
  const f = $('[data-form]');
  const status = $('[data-form-status]');
  const btn = $('[data-submit]');
  const show = (state, html) => { status.dataset.state = state; status.innerHTML = html; };
  const err = (name, on) => {
    const p = f.querySelector(`[data-error-for="${name}"]`); if (p) p.hidden = !on;
    const field = f.elements[name];
    if (field && field.setAttribute) field.setAttribute('aria-invalid', String(on));
  };
  const validate = () => {
    const d = new FormData(f);
    const checks = {
      type: !!d.get('type'),
      name: String(d.get('name') || '').trim().length > 1,
      email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(d.get('email') || '').trim()),
      description: String(d.get('description') || '').trim().length >= 20,
    };
    Object.entries(checks).forEach(([k, ok]) => err(k, !ok));
    const first = Object.keys(checks).find((k) => !checks[k]);
    if (first) (first === 'type' ? f.querySelector('input[name="type"]') : f.elements[first])?.focus();
    return !first;
  };
  f.addEventListener('input', (e) => { if (e.target.name && e.target.getAttribute('aria-invalid') === 'true') err(e.target.name, false); });
  f.addEventListener('change', (e) => { if (e.target.name === 'type') err('type', false); });

  const mailto = (d) => {
    const subject = `Demande de projet — ${d.get('type') || ''}`;
    const text = `Nom : ${d.get('name')}\nEmail : ${d.get('email')}\nType : ${d.get('type')}\nBudget : ${d.get('budget') || 'à préciser'}\nDélais : ${d.get('delais') || 'flexible'}\n\n${d.get('description')}`;
    return `mailto:${site.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
  };

  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!validate()) { show('error', 'Certains champs sont à compléter.'); return; }
    const d = new FormData(f);
    if (d.get('bot-field')) return; // robot : on ignore sans rien dire
    if (PREVIEW) { // aperçu privé : aucun service d'envoi branché, on le dit au lieu de simuler
      show('error', `Aperçu privé : ce formulaire n’est relié à aucun service ici, rien n’a été transmis. Pour écrire à NM Agency&nbsp;: ${esc(site.email)}.`);
      return;
    }
    btn.disabled = true; show('pending', 'Envoi en cours…');
    try {
      let res;
      if (FORM.provider === 'endpoint') {
        res = await fetch(FORM.endpoint, { method: 'POST', body: d, headers: { Accept: 'application/json' } });
      } else {
        res = await fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(d).toString() });
      }
      if (!res.ok) throw new Error('HTTP ' + res.status);
      // Netlify retire l'attribut data-netlify des pages publiées : si on le retrouve dans la réponse,
      // c'est qu'un simple serveur de fichiers a renvoyé la page sans traiter la demande.
      if (FORM.provider === 'netlify' && (await res.text()).includes('data-netlify="true"')) throw new Error('formulaire non traité par Netlify');
      f.reset();
      show('ok', 'Merci, votre demande a bien été transmise. Vous recevrez une réponse par e-mail.');
    } catch (error) {
      console.warn('[NM Agency] envoi du formulaire impossible', error);
      show('error', `La demande n’a pas pu être envoyée (le service d’envoi n’a pas répondu). Rien n’a été transmis : vous pouvez <a href="${esc(mailto(d))}">l’envoyer par e-mail</a> à ${esc(site.email)}.`);
    } finally {
      btn.disabled = false;
    }
  });
}

/* =====================================================================
   Démarrage
   ===================================================================== */
initNav();
initCurtain();
renderWork();
renderOffers();
initForm();
initReveal();
bindStage();
initToggle3D(() => { studio?.dispose(); studio = null; fallbackStill(); });
startStudio();
