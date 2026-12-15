/**
 * Contrôle visuel des drapés cuits : node tools/petit-prince/preview.mjs sortie.png [noms] [base]
 * (serveur de dev sur le port 5199). Quatre vues côte à côte, matière neutre, occlusion cuite.
 */
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [out = 'preview.png', names = 'wb-jacket,wb-pants', base = '/media/works/petit-prince/garments/', extra = ''] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
page.on('pageerror', (e) => console.error('erreur :', e.message));
await page.goto(`http://localhost:5199/tools/petit-prince/preview.html?names=${names}&base=${encodeURIComponent(base)}${extra}`);
await page.waitForFunction(() => window.__done || window.__error, null, { timeout: 120000 });
const err = await page.evaluate(() => window.__error);
if (err) console.error(err);
await page.locator('canvas').screenshot({ path: out });
await browser.close();
