/**
 * PETIT PRINCE® — rendu des visuels du Drop 001 depuis les modèles 3D de la boutique.
 * Prérequis : serveur de dev Vite lancé (npx vite --port 5199).
 *   node tools/petit-prince/render.mjs [http://localhost:5199] [filtre]
 * Sorties (public/media/works/petit-prince/) :
 *   drop001/rendu-{veste,pantalon,casquette}-{640,1200}.webp   pièces sur la tringle, 4:5
 *   drop001/boutique-{960,1920}.webp                           affiche de l'accueil, 16:9
 *   drop001/boutique-mobile-{640,1080}.webp                    affiche de l'accueil, 9:16
 *   og-petit-prince.jpg                                        image de partage, 1200 × 630
 * Le rendu passe par SwiftShader (processeur) : quelques minutes au total.
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = resolve(ROOT, 'public/media/works/petit-prince');
const base = (process.argv[2] || 'http://localhost:5199').replace(/\/$/, '');
const filter = process.argv[3] || '';

const piece = (name, model, extra = '') => ({ name, w: 1200, h: 1500, q: `shot=piece&model=${model}${extra}`, out: [['drop001', 1200], ['drop001', 640]] });
const SHOTS = [
  piece('rendu-veste', 'ws-jacket'),
  piece('rendu-pantalon', 'ws-pants'),
  piece('rendu-casquette', 'cap'),
  { name: 'boutique', w: 1920, h: 1080, q: 'shot=store&pos=1', out: [['drop001', 1920], ['drop001', 960]] },
  { name: 'boutique-mobile', w: 1080, h: 1920, q: 'shot=store&pos=1', out: [['drop001', 1080], ['drop001', 640]] },
  { name: 'og-petit-prince', w: 1200, h: 630, q: 'shot=store&pos=1', jpg: true },
].filter((s) => s.name.includes(filter));

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
mkdirSync(resolve(OUT, 'drop001'), { recursive: true });
let failed = 0;
for (const s of SHOTS) {
  const t0 = Date.now();
  const page = await browser.newPage({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.error('  erreur :', e.message));
  await page.goto(`${base}/tools/petit-prince/studio.html?${s.q}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__done || window.__error, null, { timeout: 600000 });
  const err = await page.evaluate(() => window.__error);
  if (err) { console.error(`✗ ${s.name}\n${err}`); failed++; await page.close(); continue; }
  const png = await page.locator('canvas').screenshot({ type: 'png' });
  await page.close();
  if (s.jpg) {
    const file = resolve(OUT, `${s.name}.jpg`);
    await sharp(png).jpeg({ quality: 86, mozjpeg: true }).toFile(file);
    console.log(`✓ ${s.name}.jpg (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    continue;
  }
  for (const [dir, w] of s.out) {
    const file = resolve(OUT, dir, `${s.name}-${w}.webp`);
    await sharp(png).resize({ width: w }).webp({ quality: 82, effort: 6 }).toFile(file);
  }
  console.log(`✓ ${s.name} → ${s.out.map(([, w]) => w).join(', ')} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
}
await browser.close();
process.exit(failed ? 1 : 0);
