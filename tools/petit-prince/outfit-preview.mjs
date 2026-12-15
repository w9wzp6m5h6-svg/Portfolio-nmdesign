/**
 * Contrôle des matières : node tools/petit-prince/outfit-preview.mjs sortie.png "cw=ivory-red&views=0,180,90,35" [1600x900]
 * (serveur de dev sur le port 5199 ; outil d'atelier, non publié).
 */
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [out = 'outfit.png', query = '', size = '1600x900'] = process.argv.slice(2);
const [w, h] = size.split('x').map(Number);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: w, height: h } });
page.on('pageerror', (e) => console.error('erreur :', e.message));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.error(m.type(), m.text().slice(0, 600)); });
const t0 = Date.now();
await page.goto(`http://localhost:5199/tools/petit-prince/outfit-preview.html?${query}`);
await page.waitForFunction(() => window.__done || window.__error, null, { timeout: 300000 });
const err = await page.evaluate(() => window.__error);
if (err) console.error(err);
await page.locator('canvas').screenshot({ path: out });
console.log(`ok ${((Date.now() - t0) / 1000).toFixed(1)} s`);
await browser.close();
