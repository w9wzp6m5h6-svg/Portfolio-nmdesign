import '@fontsource-variable/archivo/standard.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/geist-mono/index.css';
import './styles/main.css';
import './styles/project.css';

import { bySlug, ordered, DISCIPLINES } from './data/work.js';
import { site } from './data/site.js';
import { initNav, initReveal, initCurtain, imgTag, esc, homeHref } from './ui/common.js';

const main = document.querySelector('[data-case]');
const slug = new URLSearchParams(location.search).get('p');
const p = slug && bySlug(slug);

// liens vers le portfolio NM Design, où vivent les sites des concepts et les démos interactives
const PORTFOLIO = site.portfolio.replace(/\/?$/, '/');
const caseUrl = (s) => `${PORTFOLIO}#/work/${encodeURIComponent(s)}`;
const portfolioPage = (path) => PORTFOLIO + String(path).replace(/^\.?\//, '');
const ext = (href) => /^https?:/.test(href) ? href : portfolioPage(href);

const fig = (im, caption, cls = '') => `<figure class="b-fig ${cls} reveal">${imgTag(im, { sizes: '(max-width: 860px) 100vw, 80vw' })}${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}</figure>`;

const BLOCKS = {
  image: (b) => fig(b.src, b.caption, b.size === 'inset' ? 'b-fig--inset' : 'b-fig--full'),
  pair: (b) => `<div class="b-grid b-grid--2 reveal">${b.items.map((im) => `<figure class="b-fig">${imgTag(im, { sizes: '(max-width: 860px) 100vw, 45vw' })}</figure>`).join('')}${b.caption ? `<p class="b-cap">${esc(b.caption)}</p>` : ''}</div>`,
  gallery: (b) => `<div class="b-grid b-grid--3 reveal">${b.items.map((im) => `<figure class="b-fig">${imgTag(im, { sizes: '(max-width: 860px) 100vw, 30vw' })}</figure>`).join('')}${b.caption ? `<p class="b-cap">${esc(b.caption)}</p>` : ''}</div>`,
  screens: (b) => `<div class="b-screens reveal"><figure class="b-fig b-screens__d">${imgTag(b.desktop, { sizes: '(max-width: 860px) 100vw, 65vw' })}</figure>${b.mobile ? `<figure class="b-fig b-screens__m">${imgTag(b.mobile, { sizes: '(max-width: 860px) 45vw, 20vw' })}</figure>` : ''}${b.caption ? `<p class="b-cap">${esc(b.caption)}</p>` : ''}</div>`,
  text: (b) => `<section class="b-text reveal">${b.kicker ? `<p class="mono b-kicker">${esc(b.kicker)}</p>` : ''}<h2 class="display-s">${esc(b.title)}</h2><p>${esc(b.body)}</p></section>`,
  statement: (b) => `<blockquote class="b-statement reveal"><p>${esc(b.text)}</p></blockquote>`,
  intentions: (b) => `<section class="b-list reveal"><h2 class="display-s">${esc(b.title)}</h2><ul>${b.items.map(([n, d, s]) => `<li><strong>${esc(n)}</strong><span>${esc(d)}</span>${s ? `<em class="mono">${esc(s)}</em>` : ''}</li>`).join('')}</ul></section>`,
  chapters: (b) => `<section class="b-list b-list--chapters reveal"><h2 class="display-s">${esc(b.title)}</h2><ol>${b.items.map(([n, d], i) => `<li><span class="mono">${String(i + 1).padStart(2, '0')}</span><strong>${esc(n)}</strong><span>${esc(d)}</span></li>`).join('')}</ol></section>`,
  palette: (b) => `<div class="b-palette reveal" aria-label="Palette">${b.colors.map(([n, c]) => `<div><span data-swatch="${esc(c)}"></span><p class="mono">${esc(n)}<br />${esc(c)}</p></div>`).join('')}</div>`,
  type: (b) => `<div class="b-type reveal">${b.families.map(([f, use]) => `<div><p class="mono">${esc(f)}</p><p>${esc(use)}</p></div>`).join('')}</div>`,
  concept: (b) => {
    const href = ext(b.url || b.href);
    return `<aside class="b-link reveal"><div>${b.kicker ? `<p class="mono b-kicker">${esc(b.kicker)}</p>` : ''}<h2 class="display-s">${esc(b.title)}</h2><p>${esc(b.text)}</p></div><a class="offer__cta" href="${esc(href)}" target="_blank" rel="noopener">${esc(b.cta || 'Ouvrir le site')} <span aria-hidden="true">↗</span></a></aside>`;
  },
  site: (b) => `<aside class="b-link reveal"><div><h2 class="display-s">${esc(b.title)}</h2><p>${esc(b.text)}</p></div><a class="offer__cta" href="${esc(portfolioPage(b.src))}" target="_blank" rel="noopener">Explorer la version HTML <span aria-hidden="true">↗</span></a></aside>`,
  film: (b) => `<figure class="b-fig b-fig--full b-film reveal"><video controls playsinline preload="none" poster="${esc(b.poster?.src || '')}">${b.webm ? `<source src="${esc('../' + b.webm)}" type="video/webm" />` : ''}<source src="${esc('../' + b.mp4)}" type="video/mp4" /></video>${b.caption ? `<figcaption>${esc(b.caption)}</figcaption>` : ''}</figure>`,
  // démos interactives (canette, portant, scènes en direct) : elles tournent sur le portfolio
  can: (b) => demo(b), rack: (b) => demo(b), live: (b) => demo(b),
};
const demo = (b) => `<aside class="b-link b-link--demo reveal"><div><p class="mono b-kicker">Démo interactive</p><h2 class="display-s">${esc(b.title)}</h2><p>${esc(b.text)}</p></div><a class="offer__cta" href="${esc(caseUrl(slug))}" target="_blank" rel="noopener">Essayer sur le portfolio <span aria-hidden="true">↗</span></a></aside>`;

function render() {
  if (!p) { document.querySelector('[data-missing]').hidden = false; document.title = 'Projet introuvable — NM Agency'; return; }
  document.title = `${p.title} — NM Agency`;
  document.querySelector('meta[name="description"]')?.setAttribute('content', `${p.title} : ${p.subtitle}. ${p.status}.`);

  const i = ordered.findIndex((x) => x.slug === p.slug);
  const next = ordered[(i + 1) % ordered.length];
  const blocks = (p.blocks || []).map((b) => (BLOCKS[b.type] ? BLOCKS[b.type](b) : '')).join('\n');
  const live = p.liveUrl ? `<a class="submit" href="${esc(p.liveUrl)}" target="_blank" rel="noopener"><span>Voir le site en ligne</span> <span aria-hidden="true">↗</span></a>` : '';

  main.innerHTML = `
    <header class="case__head">
      <div class="slate mono" aria-hidden="true"><span>${String(i + 1).padStart(2, '0')}</span><span>${esc(DISCIPLINES[p.discipline])}</span><span>${esc(p.kind)}</span></div>
      <p class="case__status mono${p.real ? ' is-real' : ''}"><i aria-hidden="true"></i>${esc(p.status)}</p>
      <h1 class="display case__title">${esc(p.title)}</h1>
      <p class="lede lede--serif case__sub">${esc(p.subtitle)}</p>
      <div class="case__actions">${live}<a class="offer__cta" href="${esc(caseUrl(p.slug))}" target="_blank" rel="noopener">Étude complète sur le portfolio <span aria-hidden="true">↗</span></a></div>
    </header>
    <figure class="case__cover">${imgTag(p.cover, { sizes: '100vw', lazy: false })}</figure>
    <section class="case__intro">
      <dl class="case__meta">${(p.meta || []).map(([k, v]) => `<div><dt class="mono">${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}<div><dt class="mono">Catégorie</dt><dd>${esc(p.category)}</dd></div></dl>
      ${p.lead ? `<p class="case__lead">${esc(p.lead)}</p>` : ''}
    </section>
    <div class="case__blocks">${blocks}</div>
    ${p.real ? '' : '<p class="case__honest mono">Concept personnel : ce projet n’est pas une commande client.</p>'}
    <nav class="case__next" aria-label="Projet suivant">
      <a href="?p=${encodeURIComponent(next.slug)}" data-transition>
        <span class="mono">Projet suivant</span>
        <strong class="display">${esc(next.title)}</strong>
        <span class="card__go">${esc(next.category)} <span aria-hidden="true">→</span></span>
      </a>
      <a class="cta-line" href="${esc(homeHref('#projects'))}" data-transition>Tous les projets</a>
    </nav>`;
  // couleurs des palettes appliquées par le script (pas d'attribut style : compatible avec la CSP)
  main.querySelectorAll('[data-swatch]').forEach((el) => { el.style.background = el.dataset.swatch; });
}

render();
initNav();
initCurtain();
initReveal();
