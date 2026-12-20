/**
 * Étape 1 de la chaîne Blender : exporte le plateau NM Agency, tel que le site le construit, en GLB + lumières (JSON).
 * Prérequis : npm run agency:dev (http://localhost:5190).
 * Usage : node tools/agency-3d/export-set.mjs  → tools/agency-3d/build/plateau.glb, lumieres.json
 * Navigateur sans carte graphique accepté (rendu logiciel) : seule la géométrie est exportée.
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'); // Playwright installé globalement (NODE_PATH)
const OUT = join(dirname(fileURLToPath(import.meta.url)), 'build');
const BASE = process.env.BASE || 'http://localhost:5190/';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.on('pageerror', (e) => console.error('page :', e.message));
await page.goto(BASE + 'dev-studio.html?export&tier=high', { waitUntil: 'load' });
await page.waitForFunction(() => window.__ready && window.__export, null, { timeout: 180000 });
const res = await page.evaluate(async () => {
  const r = await window.__export();
  let bin = ''; for (let i = 0; i < r.glb.length; i += 0x8000) bin += String.fromCharCode(...r.glb.subarray(i, i + 0x8000));
  return { glb: btoa(bin), lights: r.lights, names: r.names };
});
writeFileSync(join(OUT, 'plateau.glb'), Buffer.from(res.glb, 'base64'));
writeFileSync(join(OUT, 'lumieres.json'), JSON.stringify(res.lights, null, 1));
console.log('objets :', res.names.join(', '));
console.log('lumières :', res.lights.map((l) => l.type).join(', '));
await browser.close();
