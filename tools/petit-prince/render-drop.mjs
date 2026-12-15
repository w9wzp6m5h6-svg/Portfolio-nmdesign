/**
 * PETIT PRINCE® — rendus HD du Drop 001 (fond transparent, ratio 4:5) pour les cartes, le panier,
 * la galerie de la fiche et le repli sans WebGL.
 *
 *   npm run dev -- --port 5199        (dans un autre terminal)
 *   node tools/petit-prince/render-drop.mjs [outfit|cap] [ids de coloris séparés par des virgules]
 *
 * Sortie : public/media/works/petit-prince/drop001/ens-<code>-<vue>-<largeur>.webp
 *          public/media/works/petit-prince/drop001/casquette-<vue>-<largeur>.webp
 * Largeurs 640, 1200 et 1600 (rendu à 2400 × 3000 puis réduit : contours et broderies nets).
 */
import { createRequire } from 'node:module';
import sharp from 'sharp';
import { PRODUCTS } from '../../src/concepts/petit-prince/data.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const OUT = 'public/media/works/petit-prince/drop001';
const [kind = 'outfit', only = ''] = process.argv.slice(2);
const p = PRODUCTS.find((x) => x.model === kind);
if (!p) throw new Error(`produit inconnu : ${kind}`);
const colours = p.colours.filter((c) => !only || only.split(',').includes(c.id));

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 2000 } });
page.on('pageerror', (e) => console.error('erreur :', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.error(m.text().slice(0, 400)); });
await page.goto(`http://localhost:5199/tools/petit-prince/drop-studio.html?product=${kind}&ss=1.5`);
await page.waitForFunction(() => window.__done || window.__error, null, { timeout: 600000 });
const err = await page.evaluate(() => window.__error);
if (err) { console.error(err); process.exit(1); }

for (const c of colours) {
  for (const v of p.renders.views) {
    const t0 = Date.now();
    const url = await page.evaluate(([cw, view]) => window.__render(cw, view), [c.id, v]);
    const png = Buffer.from(url.split(',')[1], 'base64');
    const name = kind === 'outfit' ? `${p.renders.prefix}-${c.code}-${v}` : `${p.renders.prefix}-${v}`;
    for (const w of [640, 1200, 1600]) {
      await sharp(png).resize({ width: w, kernel: 'lanczos3' }).webp({ quality: w >= 1600 ? 84 : 82, alphaQuality: 90, effort: 6, smartSubsample: true }).toFile(`${OUT}/${name}-${w}.webp`);
    }
    console.log(`${name} : ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  }
}
await browser.close();
