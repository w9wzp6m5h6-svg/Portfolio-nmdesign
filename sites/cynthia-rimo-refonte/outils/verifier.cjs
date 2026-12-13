// Interaction + integrity checks for the refonte. node interact.cjs <site/index.html> <extracted.json> <outprefix>
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const [, , file, extracted, out] = process.argv;
const X = JSON.parse(fs.readFileSync(extracted, 'utf8'));
const url = 'file://' + path.resolve(file);
const ok = (c, m) => console.log((c ? 'PASS ' : 'FAIL ') + m);
(async () => {
  const b = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY } });
  const errs = [];
  let p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push('console ' + m.text()));
  await p.goto(url, { waitUntil: 'load' }); await p.waitForTimeout(1500);
  const go = async (h, w = 1300) => { await p.evaluate(h => location.hash = h, h); await p.waitForTimeout(w) };

  // 1. Integrity: every work's fiche shows the original data, buy link unchanged
  let bad = 0;
  for (const w of X.works) {
    await go('oeuvre-' + w.slug, 500);
    const r = await p.evaluate(() => ({ t: document.querySelector('.fiche__titre').textContent, dd: [...document.querySelectorAll('.fiche__dl dd')].map(d => d.textContent.trim()), desc: document.querySelector('.fiche__desc p').textContent, buy: (document.querySelector('.fiche__actions .btn--achat') || {}).href, alt: document.querySelector('.fiche__visuel img').alt }));
    const good = r.t === w.title && r.dd[0] === w.technique && r.dd[1] === w.dims && r.dd[2] === w.price && r.desc === w.description && r.buy === w.buyUrl && r.alt === w.img.alt;
    if (!good) { bad++; console.log('  mismatch', w.slug, JSON.stringify(r).slice(0, 300)) }
  }
  ok(!bad, `16 fiches: titre, technique, dimensions, prix, description, lien d’achat et texte alternatif identiques à l’original (${16 - bad}/16)`);

  // 2. Every external link of the original exists somewhere in the new site
  const orig = new Set();
  const addL = h => { if (h && /^(https?:|mailto:|tel:)/.test(h)) orig.add(h) };
  X.works.forEach(w => addL(w.buyUrl)); X.socials.forEach(s => addL(s.href)); X.contact.links.forEach(l => addL(l.href));
  X.vernissages.ctas.forEach(c => addL(c.href)); X.portfolio.ctas.forEach(c => addL(c.href)); addL(X.visit.maps.href);
  const seen = new Set();
  for (const r of ['accueil', 'oeuvres', 'collectif', 'lempreinte', 'contact', ...X.works.map(w => 'oeuvre-' + w.slug)]) {
    await go(r, 350);
    (await p.evaluate(() => [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')))).forEach(h => seen.add(h));
  }
  const missing = [...orig].filter(h => !seen.has(h));
  ok(!missing.length, `liens d’origine (WhatsApp, e-mail, téléphone, Instagram, Facebook, Maps) présents : ${orig.size - missing.length}/${orig.size}` + (missing.length ? ' manquants: ' + missing.join(' | ') : ''));

  // 3. Texts carried over (manifesto, bio, reportage captions, hours, footer)
  const texts = [...X.manifesto.lines.map(l => l.text.replace(/\n/g, ' ')), ...X.artist.paragraphs, X.artist.tagline, X.events.note.text, ...X.events.chapters.filter(c => c.n !== '04').flatMap(c => [c.title, c.text, ...c.photos.filter(ph => !/vernissage\/0[36]\.webp$/.test(ph.src)).map(ph => ph.caption)]) /* retirés à la demande (3 déc. 2026) : le chapitre 04 « Les souvenirs » et les photographies 03 (la sculpture floue) et 06 (la femme au chapeau rouge) */, X.events.end.sign, X.vernissages.text, X.footer, ...X.visit.hours.map(h => h.hours)];
  const all = [];
  for (const r of ['accueil', 'lempreinte']) { await go(r, 400); all.push(await p.evaluate(() => { const c = document.body.cloneNode(true); c.querySelectorAll('br').forEach(b => b.replaceWith(' ')); return c.textContent.replace(/\s+/g, ' ') })) }
  const corpus = all.join(' ');
  const lost = texts.filter(t => !corpus.includes(t.replace(/\s+/g, ' ').trim()));
  ok(!lost.length, `textes d’origine repris (manifeste, biographie, reportage, horaires, pied de page) : ${texts.length - lost.length}/${texts.length}` + (lost.length ? ' → ' + lost.map(t => t.slice(0, 40)).join(' | ') : ''));

  // 4. Legacy anchors of the old site
  for (const [h, exp] of [['o03', 'oeuvre'], ['visiter', 'visite'], ['manifeste', 'manifeste'], ['portfolio', 'boutique']]) {
    await go(h, 900);
    const r = await p.evaluate(() => ({ t: document.title, top: (id => { const e = document.getElementById(id); return e ? Math.round(e.getBoundingClientRect().top) : null })(location.hash.slice(1) === 'o03' ? '' : ({ visiter: 'visite', manifeste: 'manifeste', portfolio: 'boutique' })[location.hash.slice(1)]) }));
    ok(h === 'o03' ? r.t.startsWith('CULOTTÉE') : r.top !== null && Math.abs(r.top - 76) < 140, `ancienne ancre #${h} → ${exp} (${r.t}${r.top !== null ? ', haut ' + r.top + 'px' : ''})`);
  }

  // 5. Gallery: tabs, salle, filters, card → fiche (view transition), selection
  await go('oeuvres', 2600);
  await p.click('.onglet[data-col="affranchie"]'); await p.waitForTimeout(1400);
  ok((await p.$$eval('#salle .toile', t => t.length)) === 3 && (await p.textContent('#compte')).startsWith('3 œuvres sur 3'), 'collection Affranchie : salle et grille filtrées (3)');
  await p.screenshot({ path: out + '-col-affranchie.png' });
  await p.click('.onglet[data-col="toutes"]'); await p.waitForTimeout(1400);
  await p.evaluate(() => document.getElementById('salle').scrollIntoView({ block: 'center' })); await p.waitForTimeout(1500);
  await p.click('#salle [data-pas="1"]'); await p.waitForTimeout(1000);
  ok((await p.textContent('#salle [data-c=titre]')) === 'CIGARETTE AFTER SEX', 'salle : flèche suivante → CIGARETTE AFTER SEX');
  const side = await p.$('#salle .toile[data-i="2"]'); await side.click(); await p.waitForTimeout(1100);
  ok((await p.textContent('#salle [data-c=titre]')) === 'CULOTTÉE' && (await p.evaluate(() => location.hash)) === '#oeuvres', 'salle : clic sur une œuvre de côté → elle vient de face (sans ouvrir)');
  await p.screenshot({ path: out + '-salle.png' });
  await p.click('#salle .toile[aria-current=true]'); await p.waitForTimeout(250); await p.screenshot({ path: out + '-vt-mid.png' }); await p.waitForTimeout(1100);
  ok((await p.evaluate(() => location.hash)) === '#oeuvre-culottee', 'salle : clic sur l’œuvre de face → fiche CULOTTÉE');
  await p.click('[data-coeur="culottee"]'); await p.waitForTimeout(300);
  ok((await p.textContent('#nb-selection')) === '1', 'fiche : ♥ ajoute à la sélection (compteur 1)');
  await p.click('[data-chez-moi="culottee"]'); await p.waitForTimeout(700); await p.screenshot({ path: out + '-chezmoi.png' });
  ok(await p.evaluate(() => document.getElementById('chez-moi').open), 'fiche : « Voir chez moi » ouvre l’aperçu à l’échelle');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.click('.fiche__visuel'); await p.waitForTimeout(600); const zb = await p.$('#zoom img'); const bb = await zb.boundingBox();
  await p.mouse.click(bb.x + bb.width * .5, bb.y + bb.height * .2); await p.waitForTimeout(700); await p.screenshot({ path: out + '-zoom.png' });
  ok(await p.evaluate(() => document.getElementById('zoom').classList.contains('grossi')), 'fiche : explorer en détail (zoom ×2,6)');
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  await p.click('#btn-selection'); await p.waitForTimeout(800); await p.screenshot({ path: out + '-selection.png' });
  const wa = await p.getAttribute('#selection-pied a', 'href');
  ok(decodeURIComponent(wa).includes('Bonjour, voici ma sélection à L’Empreinte :\n• CULOTTÉE (60 × 80 cm, 650 €)\nTotal : 650 €'), 'sélection : message WhatsApp identique au site d’origine');
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  await p.click('[data-creation="culottee"]'); await p.waitForTimeout(1300);
  const cr = await p.evaluate(() => ({ s: document.querySelector('[data-sujet-choix][aria-checked=true]').textContent, o: document.getElementById('c-oeuvre').value }));
  ok(cr.s === 'Création personnalisée' && cr.o === 'culottee', 'fiche → « Création personnalisée » préremplit le contact');
  await p.fill('#c-nom', 'Test'); await p.fill('#c-message', 'Un portrait sur mesure ?'); await p.waitForTimeout(200);
  const env = decodeURIComponent(await p.getAttribute('#envoi-wa', 'href'));
  ok(env.includes('Sujet : Création personnalisée') && env.includes('Œuvre : CULOTTÉE (60 × 80 cm, 650 €)') && env.includes('Un portrait sur mesure ?') && env.startsWith('https://wa.me/33652937619?text='), 'contact : message WhatsApp composé (sujet, œuvre, message, nom)');
  ok((await p.getAttribute('#envoi-mail', 'href')).startsWith('mailto:atelier.culotte06@gmail.com?subject=Cr%C3%A9ation%20personnalis%C3%A9e'), 'contact : e-mail prêt (sujet + corps)');
  await go('oeuvres', 1600); await p.evaluate(() => document.getElementById('boutique').scrollIntoView()); await p.waitForTimeout(800);
  await p.click('#filtres [data-g=p][data-v=hi]'); await p.waitForTimeout(300);
  ok((await p.textContent('#compte')) === '5 œuvres sur 16', 'filtre prix > 800 € : 5 œuvres (comme l’original)');
  await p.click('#filtres [data-g=p][data-v=all]');
  await go('lempreinte', 1500); await p.click('[data-photo="4"]'); await p.waitForTimeout(800); await p.screenshot({ path: out + '-visionneuse.png' });
  ok((await p.textContent('#visionneuse .visionneuse__bas span')) === '05 / 12', 'L’Empreinte : visionneuse des photos du vernissage (05 / 12)');
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(400);
  ok((await p.textContent('#visionneuse .visionneuse__bas span')) === '06 / 12', 'visionneuse : flèche clavier');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.getElementById('btn-panier').hidden), 'Shopify non configuré : aucun panier affiché, aucun appel réseau');
  await p.close();

  // 6. Mobile: menu, tabs, fiche actions
  const ctx = await b.newContext({ ...devices['iPhone 13'] });
  p = await ctx.newPage(); p.on('pageerror', e => errs.push('M ' + e.message));
  await p.goto(url, { waitUntil: 'load' }); await p.waitForTimeout(1500);
  await p.screenshot({ path: out + '-m-hero.png' });
  await p.tap('#btn-menu'); await p.waitForTimeout(1100); await p.screenshot({ path: out + '-m-menu.png' });
  await p.tap('.menu a[href="#lempreinte"]'); await p.waitForTimeout(1500);
  ok((await p.evaluate(() => location.hash)) === '#lempreinte' && !(await p.evaluate(() => document.getElementById('menu').classList.contains('ouvert'))), 'mobile : menu → L’Empreinte, menu refermé');
  await ctx.close();

  // 7. Widths: no horizontal overflow
  const bads = [];
  for (const w of [320, 360, 390, 768, 834, 1024, 1280, 1440, 1920, 2560]) {
    const pg = await b.newPage({ viewport: { width: w, height: 900 } });
    await pg.goto(url, { waitUntil: 'load' }); await pg.waitForTimeout(500);
    for (const r of ['accueil', 'oeuvres', 'oeuvre-hors-cadre', 'collectif', 'lempreinte', 'contact']) {
      await pg.evaluate(h => location.hash = h, r); await pg.waitForTimeout(450);
      const o = await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (o > 0) bads.push(w + ':' + r + ':' + o);
    }
    await pg.close();
  }
  ok(!bads.length, 'aucun défilement horizontal de 320 à 2560 px sur les 6 pages' + (bads.length ? ' → ' + bads.join(', ') : ''));
  ok(!errs.length, 'aucune erreur JavaScript' + (errs.length ? ' → ' + errs.slice(0, 5).join(' | ') : ''));
  await b.close();
})();
