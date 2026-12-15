/**
 * PETIT PRINCE® — accueil du Drop 001 (thème clair éditorial).
 *
 *  1. Ouverture (première visite seulement, rien en mouvement réduit) : rideau bordeaux, la couronne
 *     se trace, « Drop 001 », puis le rideau se lève. Tout est en CSS ; ce script décide seulement
 *     s'il joue, et permet de le passer d'un clic ou d'une touche.
 *  2. Hero : couronne tracée, PETIT PRINCE® qui monte, Made With Love, les quatre coloris du
 *     Windbreaker Set (rendus 3D du plateau de la fiche) qui se lèvent l'un après l'autre,
 *     « Discover the collection ».
 *  3. Manifeste, collection (4 coloris), casquette, la fiche 3D en quatre gestes, l'atelier 3D
 *     (presse et portant des premiers prototypes), les cinq planches officielles.
 */
import { initShell, $, reduce, lookImg, viewImg, lookCardHTML, mountBoards, boardsOf, pieceUrl, fillFeature } from './shell.js';
import { BRAND, PRODUCTS, byId, lookOf, renderOf } from './data.js';
import { esc } from '../../core/escape.js';
import { initScroll } from '../../core/scroll.js';

const body = document.body;
const set = byId('windbreaker-set');
const cap = byId('ny-plate-cap');

/* 1. Ouverture ------------------------------------------------------------------------------------ */
const KEY = 'petit-prince:opening';
let firstVisit = true;
try { firstVisit = sessionStorage.getItem(KEY) !== '1'; sessionStorage.setItem(KEY, '1'); } catch { /* stockage indisponible */ }
const curtain = $('[data-curtain]');
if (curtain && firstVisit && !reduce && !/[?&]intro=0\b/.test(location.search)) {
  curtain.hidden = false;
  // pp-late retarde le hero le temps du rideau ; elle reste en place (la retirer relancerait le hero)
  body.classList.add('pp-opening', 'pp-late');
  const end = () => {
    if (!body.classList.contains('pp-opening')) return;
    body.classList.remove('pp-opening', 'pp-opening--skip');
    curtain.hidden = true;
    removeEventListener('keydown', skip);
  };
  // passer l'ouverture (clic, toucher, touche) : le rideau file, le hero part maintenant
  const skip = () => {
    if (!body.classList.contains('pp-opening') || body.classList.contains('pp-opening--skip')) return;
    body.classList.add('pp-opening--skip');
    const tl = document.timeline?.currentTime ?? performance.now();
    const started = document.getAnimations?.().find((a) => a.animationName === 'pp-slot')?.startTime ?? 0;
    body.style.setProperty('--pp-t0', `${Math.max(0.1, (tl - started) / 1000 + 0.2).toFixed(2)}s`);
    setTimeout(end, 450);
  };
  curtain.addEventListener('animationend', (e) => { if (e.animationName === 'pp-curtain-up') end(); });
  curtain.addEventListener('pointerdown', skip, { once: true });
  addEventListener('keydown', skip, { once: true });
  setTimeout(end, 3400); // filet de sécurité si une animation n'aboutit pas
}

/* 2. Hero : les quatre coloris ------------------------------------------------------------------- */
$('[data-hero-looks]').innerHTML = set.colours.map((c) => `<li class="pp-hero__look" data-cw="${esc(c.id)}">
    <a class="pp-hero__link" href="${esc(pieceUrl(set.id, c.id))}">
      <span class="pp-hero__fig">${lookImg(set, c.id, 'face', { sizes: '(max-width: 700px) 42vw, 30vw', eager: true, cls: 'pp-hero__img', alt: renderOf(set, c.id, 'face').alt })}</span>
      <span class="pp-hero__cap"><span class="pp-mono pp-hero__code">${esc(c.code)}</span><span class="pp-hero__name" lang="en">${esc(c.en)}</span></span>
    </a>
  </li>`).join('');

/* 3. Manifeste ------------------------------------------------------------------------------------ */
$('[data-brand-intro]').textContent = BRAND.intro;

/* Collection : les quatre coloris ------------------------------------------------------------------ */
$('[data-home-looks]').innerHTML = set.colours.map((c) => lookCardHTML(set, c.id, { heading: 'h3' })).join('');

/* Casquette --------------------------------------------------------------------------------------- */
fillFeature($('[data-feature]'), cap);

/* La fiche 3D en quatre gestes -------------------------------------------------------------------- */
const plate = (colourId, suffix) => lookOf(set, colourId).views.find((v) => v.file.endsWith(`-${suffix}`));
const stepSizes = '(max-width: 560px) 92vw, (max-width: 1100px) 46vw, 23vw';
const steps = [
  {
    title: 'Tourner à 360°',
    text: 'Glisser, ou les flèches du clavier : la pièce tourne sur son plateau. Face, trois-quarts, profil et dos en un geste.',
    img: lookImg(set, 'black-ivory', 'trois-quarts', { sizes: stepSizes, alt: '' }),
    render: true,
  },
  {
    title: 'Zoomer sur les broderies',
    text: 'Pincer, Ctrl + molette ou double-clic : le relief du fil, le grain du molleton, les surpiqûres.',
    img: viewImg(plate('ivory-red', 'script'), { sizes: stepSizes, alt: '' }),
  },
  {
    title: 'Changer de coloris',
    text: 'Ivoire / Rouge, Noir / Ivoire, Bordeaux / Ivoire, Rose / Ivoire : la matière change, la coupe reste.',
    img: lookImg(set, 'pink-ivory', 'trois-quarts', { sizes: stepSizes, alt: '' }),
    render: true,
  },
  {
    title: 'Lire chaque détail',
    text: 'Zip à tirette couronne, cœurs brodés, bandes camouflage : la caméra vient se placer face au détail, la planche s’affiche à côté.',
    img: viewImg(plate('burgundy-ivory', 'zip'), { sizes: stepSizes, alt: '' }),
  },
];
$('[data-explore]').innerHTML = steps.map((s, i) => `<li class="pp-explore__step" data-c-reveal>
    <span class="pp-explore__fig${s.render ? ' pp-explore__fig--render' : ''}">${s.img}</span>
    <span class="pp-explore__n pp-mono">${String(i + 1).padStart(2, '0')}</span>
    <h3 class="pp-explore__title">${esc(s.title)}</h3>
    <p class="pp-explore__text">${esc(s.text)}</p>
  </li>`).join('');

/* Planches ---------------------------------------------------------------------------------------- */
mountBoards($('[data-boards]'), boardsOf(PRODUCTS));

initShell();
initScroll();
