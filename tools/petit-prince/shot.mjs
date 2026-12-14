/** Capture d'écran d'une page locale (outil d'atelier). node tools/petit-prince/shot.mjs url out.png [w h] */
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [url, out, w = 900, h = 1100] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on('console', (m) => m.type() === 'error' && console.log('console:', m.text()));
p.on('pageerror', (e) => console.log('pageerror:', e.message));
await p.goto(url);
await p.waitForFunction(() => window.__done === true, null, { timeout: 120000 });
await p.screenshot({ path: out });
await b.close();
