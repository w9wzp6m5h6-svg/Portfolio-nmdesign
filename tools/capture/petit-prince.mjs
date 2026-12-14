/**
 * Captures du site PETIT PRINCE pour son étude de cas (outil d'atelier).
 *   npm run dev -- --port 5199 &
 *   node tools/capture/petit-prince.mjs [http://localhost:5199]
 * Sortie : public/media/works/screens/ui_petitprince_d|m-*.webp
 *          public/media/works/petit-prince/pp_*-*.webp
 * Le panier montré sur certaines captures est rempli par le script (panier local du concept,
 * marque fictive) : aucune commande, aucun paiement.
 */
import { createRequire } from 'node:module';
import sharp from 'sharp';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const BASE = (process.argv[2] || 'http://localhost:5199') + '/concepts/petit-prince/';
const OUT = 'public/media/works/petit-prince';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

const CART = JSON.stringify([
  { id: 'pp01', colour: 'fonderie', size: 'M', qty: 1 },
  { id: 'pp06', colour: 'fonderie', size: 'Unique', qty: 1 },
  { id: 'pp04', colour: 'craie', size: 'L', qty: 2 },
]);

async function save(buf, path, widths) {
  for (const w of widths) await sharp(buf).resize({ width: w }).webp({ quality: 84, effort: 6 }).toFile(`${path}-${w}.webp`);
  console.log('✓', path);
}
async function open(ctxOpts, url, { cart = false } = {}) {
  const ctx = await browser.newContext({ ...ctxOpts, reducedMotion: 'no-preference' });
  await ctx.addInitScript((c) => {
    sessionStorage.setItem('petit-prince:intro', '1'); // l'ouverture a déjà été vue
    if (c) localStorage.setItem('petit-prince:cart:v1', c); else localStorage.removeItem('petit-prince:cart:v1');
  }, cart ? CART : null);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('  erreur :', e.message));
  await page.goto(BASE + url, { waitUntil: 'networkidle' });
  await hideBar(page);
  return { ctx, page };
}
/** Sans le bandeau « concept » : l'en-tête et le héros se recalent (mesure au redimensionnement). */
async function hideBar(page) {
  await page.addStyleTag({ content: '.concept-bar{display:none!important}.pp-cursor{display:none!important}' });
  await page.evaluate(() => window.dispatchEvent(new Event('resize')));
  await page.waitForTimeout(300);
}
const stageReady = (page) => page.waitForFunction(() => document.querySelector('[data-stage]')?.classList.contains('is-3d'), null, { timeout: 180000 });
const scrollStage = async (page, k, wait = 3200) => {
  await page.evaluate((v) => window.scrollTo(0, v * innerHeight), k);
  await page.waitForTimeout(wait);
};
const desk = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };
const mob = { ...devices['iPhone 13'], viewport: { width: 390, height: 845 }, deviceScaleFactor: 2 };

// 1. couverture : la scène seule (mot chromé, hoodie, quincaillerie), sans interface
{
  const { ctx, page } = await open({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1.4 }, '');
  await page.addStyleTag({ content: '.pp-header,.pp-hero{display:none!important}' });
  await stageReady(page);
  await page.waitForTimeout(4000);
  await save(await page.screenshot(), `${OUT}/pp_cover`, [800, 1400, 2200]);
  await ctx.close();
}

// 2. accueil ordinateur : héros, manifeste, anatomie
{
  const { ctx, page } = await open(desk, '');
  await stageReady(page);
  await page.waitForTimeout(3500);
  await save(await page.screenshot(), 'public/media/works/screens/ui_petitprince_d', [800, 1400]);
  await scrollStage(page, 1);
  await save(await page.screenshot(), `${OUT}/pp_manifest`, [800, 1400]);
  await scrollStage(page, 2.6);
  await save(await page.screenshot(), `${OUT}/pp_anatomy`, [800, 1400]);
  await ctx.close();
}

// 3. collection, fiche, tiroir du panier
{
  const { ctx, page } = await open(desk, 'collection/');
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.scrollTo(0, document.querySelector('.pp-filters').getBoundingClientRect().top + scrollY - 96));
  await page.waitForTimeout(1200);
  await save(await page.screenshot(), `${OUT}/pp_collection`, [800, 1400]);
  await page.goto(BASE + 'piece/?p=pp06', { waitUntil: 'networkidle' });
  await hideBar(page);
  await page.waitForTimeout(1500);
  await save(await page.screenshot(), `${OUT}/pp_piece`, [800, 1400]);
  await page.click('[data-add]');
  await page.waitForTimeout(1400);
  await save(await page.screenshot(), `${OUT}/pp_drawer`, [800, 1400]);
  await ctx.close();
}

// 4. vue 3D de la fiche (hoodie et sac)
for (const [id, name] of [['pp01', 'pp_viewer_hoodie'], ['pp06', 'pp_viewer_sac']]) {
  const { ctx, page } = await open({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }, `piece/?p=${id}`);
  await page.waitForTimeout(1000);
  await page.click('[data-tab="3d"]');
  await page.waitForFunction(() => document.querySelector('[data-viewer-status]').hidden, null, { timeout: 180000 });
  // un quart de tour au clavier, puis on attend que la rotation se pose
  await page.focus('[data-viewer-canvas]');
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(1200);
  await save(await page.locator('[data-viewer]').screenshot(), `${OUT}/${name}`, [800, 1400]);
  await ctx.close();
}

// 5. téléphone : héros, anatomie, fiche, panier
{
  const { ctx, page } = await open(mob, '', { cart: true });
  await stageReady(page);
  await page.waitForTimeout(3500);
  await page.waitForTimeout(4000);
  await save(await page.screenshot(), 'public/media/works/screens/ui_petitprince_m', [800]);
  await scrollStage(page, 2.6, 6000);
  await save(await page.screenshot(), `${OUT}/pp_m_anatomy`, [800]);
  await page.goto(BASE + 'piece/?p=pp01', { waitUntil: 'networkidle' });
  await hideBar(page);
  await page.waitForTimeout(1500);
  await save(await page.screenshot(), `${OUT}/pp_m_piece`, [800]);
  await page.goto(BASE + 'panier/', { waitUntil: 'networkidle' });
  await hideBar(page);
  await page.waitForTimeout(1500);
  await save(await page.screenshot(), `${OUT}/pp_m_cart`, [800]);
  await ctx.close();
}

await browser.close();
