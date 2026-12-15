/**
 * Captures du site PETIT PRINCE® (Drop 001) pour son étude de cas (outil d'atelier, non publié).
 *   npx vite --port 5199 --strictPort &
 *   node tools/capture/petit-prince.mjs [http://localhost:5199] [filtre]
 * Le filtre (facultatif) ne relance qu'une partie : ouverture, boutique, fiche, pages, repli, mobile.
 * Sortie : public/media/works/screens/ui_petitprince_d|m-*.webp
 *          public/media/works/petit-prince/pp_*-*.webp
 * Rendu logiciel (SwiftShader) : chaque série prend plusieurs minutes, les animations d'arrivée
 * de la boutique sont lentes, d'où les longues attentes.
 * Le panier montré sur certaines captures est rempli par le script (panier local du site) :
 * aucune commande, aucun paiement, aucune connexion Shopify.
 */
import { createRequire } from 'node:module';
import sharp from 'sharp';

const { chromium } = createRequire(import.meta.url)('playwright');
const ORIGIN = process.argv[2] || 'http://localhost:5199';
const ONLY = process.argv[3] || '';
const BASE = `${ORIGIN}/concepts/petit-prince/`;
const OUT = 'public/media/works/petit-prince';
const SCREENS = 'public/media/works/screens';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const run = (name) => !ONLY || ONLY.split(',').includes(name);

const CART = JSON.stringify([
  { id: 'windbreaker-set', colour: 'ivoire', size: 'M', qty: 1 },
  { id: 'ny-plate-cap', colour: 'ivoire', size: '58 cm', qty: 1 },
]);

async function save(buf, path, widths) {
  for (const w of widths) await sharp(buf).resize({ width: w }).webp({ quality: 84, effort: 6 }).toFile(`${path}-${w}.webp`);
  console.log('✓', path);
}
const desk = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };
const mob = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

async function open(ctxOpts, url, { cart = false } = {}) {
  const ctx = await browser.newContext({ ...ctxOpts, reducedMotion: 'no-preference' });
  await ctx.addInitScript((c) => {
    try {
      sessionStorage.setItem('petit-prince:intro', '1'); // l'ouverture a déjà été vue
      if (c) localStorage.setItem('petit-prince:cart:v2', c); else localStorage.removeItem('petit-prince:cart:v2');
    } catch { /* stockage indisponible */ }
  }, cart ? CART : null);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('  erreur :', e.message));
  await page.goto(BASE + url, { waitUntil: 'load' });
  await hideBar(page);
  return { ctx, page };
}
/** Sans le bandeau « boutique pas encore ouverte » ni le curseur : l'en-tête se recale (mesure au redimensionnement). */
async function hideBar(page) {
  await page.addStyleTag({ content: '.pp-bar{display:none!important}.pp-cursor{display:none!important}' });
  await page.evaluate(() => window.dispatchEvent(new Event('resize')));
  await page.waitForTimeout(300);
}
const inStore = (page) => page.waitForFunction(() => document.documentElement.classList.contains('pp-in-store'), null, { timeout: 180000 });
const viewer3d = (page) => page.waitForSelector('.pp-viewer.is-3d', { timeout: 180000 });

// 1. l'ouverture, figée à trois instants (studio : même scène, même chronologie que le site)
if (run('ouverture')) {
  for (const [t, name] of [[3.3, 'pp_press'], [6.7, 'pp_crushed'], [9.6, 'pp_shutter']]) {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 });
    await page.goto(`${ORIGIN}/tools/petit-prince/studio.html?shot=press&t=${t}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__done || window.__error, null, { timeout: 600000 });
    const err = await page.evaluate(() => window.__error);
    if (err) throw new Error(err);
    await save(await page.screenshot(), `${OUT}/${name}`, [800, 1400]);
    await page.close();
  }
}

// 2. la boutique sur ordinateur : vue d'arrivée, pièce survolée, fiche immersive, tiroir du panier
if (run('boutique')) {
  // depuis la refonte du 15/12 (thème clair, fiche 3D par coloris), la boutique 3D est l'atelier
  const { ctx, page } = await open(desk, 'atelier/?intro=0');
  await inStore(page);
  await page.waitForTimeout(9000); // les pièces descendent sur le portant
  await save(await page.screenshot(), `${SCREENS}/ui_petitprince_d`, [800, 1400]);
  // survol du pantalon (pièce voisine) : il avance et son étiquette « Découvrir » apparaît
  let hovered = false;
  for (const [x, y] of [[1060, 540], [1060, 600], [1040, 480], [1080, 650]]) {
    await page.mouse.move(x, y, { steps: 4 });
    await page.waitForTimeout(2500);
    if ((hovered = await page.evaluate(() => document.querySelector('[data-tag]')?.classList.contains('is-on')))) break;
  }
  if (!hovered) console.log('  survol non détecté : capture pp_hover sans étiquette');
  await page.waitForTimeout(2500);
  await save(await page.screenshot(), `${OUT}/pp_hover`, [800, 1400]);
  await page.mouse.move(40, 860);
  await page.click('[data-discover]');
  await page.waitForTimeout(6000);
  await save(await page.screenshot(), `${OUT}/pp_sheet`, [800, 1400]);
  await page.click('[data-sheet] .pp-size >> nth=1');
  await page.click('[data-sheet] [data-add]');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(2500);
  await page.click('[data-cart-open]');
  await page.waitForTimeout(1500);
  await save(await page.screenshot(), `${OUT}/pp_drawer`, [800, 1400]);
  await ctx.close();
}

// 3. la fiche produit : la veste de trois-quarts face, avant que la rotation au repos ne commence
//    (première version de la fiche : à réécrire pour la fiche actuelle, piece/?p=…&c=…, si l'étude de cas est refaite)
if (run('fiche')) {
  const { ctx, page } = await open(desk, 'piece/?p=windbreaker-set&m=ws-jacket');
  await viewer3d(page);
  await page.waitForTimeout(1800);
  await save(await page.screenshot(), `${OUT}/pp_piece`, [800, 1400]);
  await ctx.close();
}

// 4. pages intérieures : le Drop 001 et la maison
if (run('pages')) {
  const { ctx, page } = await open(desk, 'collection/');
  await page.waitForTimeout(2000);
  await page.evaluate(() => window.scrollTo(0, document.querySelector('.pp-product')?.getBoundingClientRect().top + scrollY - 96));
  await page.waitForTimeout(1500);
  await save(await page.screenshot(), `${OUT}/pp_collection`, [800, 1400]);
  await page.goto(BASE + 'maison/', { waitUntil: 'load' });
  await hideBar(page);
  await page.waitForTimeout(1500);
  // la palette avec son titre de section, sous l'en-tête
  await page.evaluate(() => {
    const el = document.querySelector('.pp-palette');
    const head = el?.previousElementSibling?.classList.contains('pp-section-head') ? el.previousElementSibling : el;
    window.scrollTo(0, head.getBoundingClientRect().top + scrollY - 110);
  });
  await page.waitForTimeout(1500);
  await save(await page.screenshot(), `${OUT}/pp_maison`, [800, 1400]);
  await ctx.close();
}

// 5. repli sans 3D : l'affiche de la boutique et le portant en images
if (run('repli')) {
  const { ctx, page } = await open(desk, '?mode=2d');
  await page.waitForTimeout(2500);
  await save(await page.screenshot(), `${OUT}/pp_2d`, [800, 1400]);
  await ctx.close();
}

// 6. téléphone : boutique, fiche immersive, fiche produit, panier
if (run('mobile')) {
  const { ctx, page } = await open(mob, '?intro=0', { cart: true });
  await inStore(page);
  await page.waitForTimeout(9000);
  await save(await page.screenshot(), `${SCREENS}/ui_petitprince_m`, [800]);
  await page.click('[data-discover]');
  await page.waitForTimeout(6000);
  await save(await page.screenshot(), `${OUT}/pp_m_sheet`, [800]);
  await page.goto(BASE + 'piece/?p=windbreaker-set&m=ws-pants', { waitUntil: 'load' });
  await hideBar(page);
  await viewer3d(page);
  await page.waitForTimeout(3500);
  await save(await page.screenshot(), `${OUT}/pp_m_piece`, [800]);
  await page.goto(BASE + 'panier/', { waitUntil: 'load' });
  await hideBar(page);
  await page.waitForTimeout(1500);
  await save(await page.screenshot(), `${OUT}/pp_m_cart`, [800]);
  await ctx.close();
}

await browser.close();
