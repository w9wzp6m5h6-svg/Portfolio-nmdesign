// Extract every piece of content and every image from the original site, verbatim.
// node extract.cjs <original.html> <outdir>
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const [, , SRC, OUT] = process.argv;

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ javaScriptEnabled: false });
  const p = await ctx.newPage();
  await p.goto('file://' + path.resolve(SRC), { waitUntil: 'load' });
  const d = await p.evaluate(() => {
    const T = el => el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
    const L = el => { if (!el) return ''; const c = el.cloneNode(true); c.querySelectorAll('br').forEach(br => br.replaceWith('\n')); return c.textContent.replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').trim(); };
    const img = el => el ? { alt: el.getAttribute('alt') || '', src: el.getAttribute('src') || el.getAttribute('data-src') || '', w: +el.getAttribute('width') || 0, h: +el.getAttribute('height') || 0 } : null;
    const q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)];
    return {
      meta: { title: document.title, description: q('meta[name=description]').content },
      logoRimo: img(q('.hl img')),
      logoEmpreinte: img(q('footer img')),
      hero: { img: img(q('.hero .bg img')), name: T(q('.htitle .d')), subtitle: T(q('.htitle span:last-child')), cta: T(q('.hin a')) },
      menu: qa('#menu a.m').map(a => ({ n: T(a.querySelector('b')), label: T(a).replace(T(a.querySelector('b')), ''), href: a.getAttribute('href') })),
      socials: qa('#menu .soc a:not(.mx)').map(a => ({ label: T(a), href: a.getAttribute('href') })),
      manifesto: { label: T(q('.mf .lab')), lines: qa('.mf p:not(.lab)').map(x => ({ kind: x.classList.contains('d') ? 'statement' : 'lead', text: L(x) })) },
      gallery: { label: T(q('.ghead .lab')), title: T(q('.ghead h2')) },
      works: qa('#rail article.sl').map(a => ({
        id: a.id, num: T(a.querySelector('.n b')), title: T(a.querySelector('h3')), dims: T(a.querySelector('.n span')),
        technique: T(a.querySelector('.mt')), price: T(a.querySelector('.pr')), description: T(a.querySelector('.ds')),
        buyLabel: T(a.querySelector('.buy')), buyUrl: a.querySelector('.buy').getAttribute('href'), img: img(a.querySelector('.fr img')),
        viewLabel: a.querySelector('.fr').getAttribute('aria-label'),
      })),
      finder: { label: T(q('#trouver .lab')), title: T(q('#trouver h2')) },
      artist: { label: T(q('#artiste .tx .lab')), name: T(q('#artiste h2')), tagline: T(q('#artiste .it')), paragraphs: qa('#artiste .tx > p:not(.lab):not(.it)').map(T), materials: [...new Set(qa('#artiste .mq span').map(T))], portrait: img(q('#artiste .ph img')) },
      vernissages: { note: T(q('#vernissages .note')), title: T(q('#vernissages h2')), text: T(q('#vernissages .pt > p')), ctas: qa('#vernissages .row a').map(a => ({ label: T(a), href: a.getAttribute('href') })), img: img(q('#vernissages .pb img')) },
      portfolio: { label: T(q('#portfolio > .lab')), title: T(q('#portfolio h2')), ctas: qa('#portfolio > .row a').map(a => ({ label: T(a), href: a.getAttribute('href') })), email: T(q('#portfolio .mfb a')) },
      visit: { label: T(q('#visiter .lab')), title: T(q('#visiter h2')), address: L(q('#visiter address')).split('\n'), hours: qa('#hours tr').map(tr => ({ day: T(tr.cells[0]), hours: T(tr.cells[1]), closed: tr.classList.contains('cl') })), maps: { label: T(q('#visiter .cta')), href: q('#visiter .cta').getAttribute('href') } },
      contact: { label: T(q('#contact .lab')), title: T(q('#contact h2')), links: qa('#contact a.k').map(a => ({ label: T(a), href: a.getAttribute('href') })) },
      footer: T(q('footer span')),
      events: {
        back: T(q('.ev-back')), kick: T(q('.ev-kick')), title: qa('.ev-title h2 i').map(T).join(' '), meta: qa('.ev-meta span').map(T), heroImg: img(q('.ev-plane img')), scroll: T(q('.ev-scr')),
        note: { label: T(q('.ev-note .ev-cl')), text: T(q('.ev-nt')) },
        chapters: qa('.ev-ch').map(c => ({ n: T(c.querySelector('.ev-n')), label: T(c.querySelector('.ev-cl')), title: T(c.querySelector('h3')), text: T(c.querySelector('.ev-cd')), photos: [...c.querySelectorAll('figure.evp')].map(f => ({ ...img(f.querySelector('img')), caption: T(f.querySelector('figcaption')), zoom: f.querySelector('.evp-b').getAttribute('aria-label'), mise: f.getAttribute('style') })) })),
        end: { sig: T(q('.ev-sig')), meta: T(q('.ev-meta2')), sign: T(q('.ev-sign')), buttons: qa('.ev-btns button').map(T) },
      },
      // Comments: the hidden "collectif" section, kept as the only existing copy about the collective
      hiddenCollectif: (() => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_COMMENT); let n; while ((n = w.nextNode())) if (n.data.includes('collectif')) return n.data; return ''; })(),
    };
  });
  await b.close();

  // ---- images: write each distinct data URI once, with a readable name
  const imgDir = path.join(OUT, 'assets/img');
  fs.mkdirSync(path.join(imgDir, 'oeuvres'), { recursive: true });
  fs.mkdirSync(path.join(imgDir, 'site'), { recursive: true });
  fs.mkdirSync(path.join(imgDir, 'vernissage'), { recursive: true });
  const seen = new Map();
  const save = (im, rel) => {
    if (!im || !im.src.startsWith('data:')) return null;
    const m = im.src.match(/^data:image\/([a-z+]+);base64,(.*)$/);
    const buf = Buffer.from(m[2], 'base64');
    const h = crypto.createHash('sha1').update(buf).digest('hex');
    if (!seen.has(h)) { const file = rel + '.' + m[1].replace('svg+xml', 'svg'); fs.writeFileSync(path.join(imgDir, file), buf); seen.set(h, 'assets/img/' + file); }
    const out = { ...im, src: seen.get(h), sha1: h.slice(0, 12), bytes: buf.length }; return out;
  };
  const slug = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’']/g, '-').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  d.works = d.works.map(w => ({ ...w, slug: slug(w.title), img: save(w.img, 'oeuvres/' + slug(w.title)) }));
  d.hero.img = save(d.hero.img, 'site/couverture');
  d.logoRimo = save(d.logoRimo, 'site/logo-cynthia-rimo');
  d.logoEmpreinte = save(d.logoEmpreinte, 'site/logo-lempreinte');
  d.artist.portrait = save(d.artist.portrait, 'site/portrait-cynthia-rimo');
  d.vernissages.img = save(d.vernissages.img, 'site/vernissages');
  d.events.heroImg = save(d.events.heroImg, 'vernissage/00-salle');
  let k = 0; d.events.chapters.forEach(c => c.photos = c.photos.map(ph => save(ph, 'vernissage/' + String(++k).padStart(2, '0'))));
  fs.writeFileSync(path.join(OUT, 'extracted.json'), JSON.stringify(d, null, 1));
  console.log('works', d.works.length, '| images written', seen.size, '| chapters', d.events.chapters.length, '| photos', k);
})();
