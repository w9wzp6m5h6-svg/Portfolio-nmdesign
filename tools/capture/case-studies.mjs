/**
 * Captures pour les études de cas Azuréa (site local) et Cynthia Rimo (vrai site en ligne).
 *   npm run build && npx vite preview --port 4173 &
 *   NODE_USE_ENV_PROXY=1 node tools/capture/case-studies.mjs [http://localhost:4173] [azurea|rimo|all]
 * Sortie : public/media/works/screens/ui_azurea_*, public/media/works/azurea/az_ui_*,
 *          public/media/works/rimo/rimo_live_* (WebP 800 / 1400).
 * Le site de Cynthia Rimo est seulement consulté : aucun ajout au panier, aucune donnée envoyée.
 */
import { createRequire } from 'node:module';
import sharp from 'sharp';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const BASE = process.argv[2] || 'http://localhost:4173';
const WHICH = process.argv[3] || 'all';
const RIMO = 'https://cynthirimo.myshopify.com/';
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined;
const browser = await chromium.launch(proxy ? { proxy } : {});

const desk = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };
const mob = { ...devices['iPhone 13'], viewport: { width: 390, height: 845 } };

async function save(buf, path, widths) {
  for (const w of widths) await sharp(buf).resize({ width: w }).webp({ quality: 82, effort: 6 }).toFile(`${path}-${w}.webp`);
  console.log('✓', path);
}
async function shoot(url, ctxOpts, prep, wait = 3500) {
  const ctx = await browser.newContext({ ...ctxOpts, ignoreHTTPSErrors: Boolean(proxy), bypassCSP: true }); // masquer le bandeau « concept » le temps de la capture
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: 'networkidle', timeout: 90000 });
  await page.waitForTimeout(wait);
  if (prep) await prep(page);
  const buf = await page.screenshot();
  await ctx.close();
  return buf;
}
const hideBar = (page) => page.addStyleTag({ content: '.concept-bar{display:none!important}.az-nav{transform:none!important}' });
const to = (sel, extra = 0) => async (page) => {
  await hideBar(page);
  await page.evaluate(([s, e]) => { const el = document.querySelector(s); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY + e); }, [sel, extra]);
  await page.waitForTimeout(1800);
};

if (WHICH === 'all' || WHICH === 'azurea') {
  const A = `${BASE}/concepts/azurea/`;
  const S = 'public/media/works/screens';
  const W = 'public/media/works/azurea';
  await save(await shoot(`${A}#top`, desk, async (p) => { await hideBar(p); await p.waitForTimeout(800); }, 5200), `${S}/ui_azurea_d`, [800, 1400]);
  await save(await shoot(`${A}#top`, mob, async (p) => { await hideBar(p); await p.waitForTimeout(800); }, 5200), `${S}/ui_azurea_m`, [800]);
  await save(await shoot(`${A}#top`, desk, to('#fleet', -40)), `${W}/az_ui_fleet`, [800, 1400]);
  await save(await shoot(`${A}#azurea-85`, desk, async (p) => { await hideBar(p); await p.waitForTimeout(1200); }), `${W}/az_ui_detail`, [800, 1400]);
  await save(await shoot(`${A}#top`, desk, to('#book', -20)), `${W}/az_ui_book`, [800, 1400]);
  await save(await shoot(`${A}#top`, desk, to('.az-exp--2', -120)), `${W}/az_ui_exp`, [800, 1400]);
  await save(await shoot(`${A}#azurea-62`, mob, async (p) => { await hideBar(p); await p.waitForTimeout(1200); }), `${W}/az_ui_detail_m`, [800]);
  await save(await shoot(`${A}#top`, mob, to('#book', -10)), `${W}/az_ui_book_m`, [800]);
}

if (WHICH === 'all' || WHICH === 'rimo') {
  const R = 'public/media/works/rimo';
  // couverture de l'étude de cas : double densité pour les grands écrans
  await save(await shoot(`${RIMO}#accueil`, { ...desk, deviceScaleFactor: 2 }), `${R}/rimo_live_d`, [800, 1400, 2200]);
  await save(await shoot(`${RIMO}#oeuvres`, desk, null, 4500), `${R}/rimo_live_oeuvres`, [800, 1400]);
  await save(await shoot(`${RIMO}#oeuvre-pin-up`, desk, null, 4500), `${R}/rimo_live_oeuvre`, [800, 1400]);
  await save(await shoot(`${RIMO}#collectif`, desk), `${R}/rimo_live_collectif`, [800, 1400]);
  await save(await shoot(`${RIMO}#lempreinte`, desk), `${R}/rimo_live_galerie`, [800, 1400]);
  await save(await shoot(`${RIMO}#accueil`, mob), `${R}/rimo_live_m`, [800]);
  await save(await shoot(`${RIMO}#oeuvre-blanche-neige`, mob, null, 4500), `${R}/rimo_live_oeuvre_m`, [800]);
}
await browser.close();
