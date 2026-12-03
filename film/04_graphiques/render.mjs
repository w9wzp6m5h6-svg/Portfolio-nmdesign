/**
 * Rendu image par image du film (Chromium headless + WebGL logiciel).
 *
 *   npx vite --port 5199 &                     (serveur de dev, racine du dépôt)
 *   node film/04_graphiques/render.mjs board  film/05_montage/build/board.png
 *   node film/04_graphiques/render.mjs frames <from> <to> <out.mp4>      (intervalle [from, to))
 *   node film/04_graphiques/render.mjs stills <f1,f2,…> <dir>             (contrôle qualité)
 *   PAGE=v2.html node film/04_graphiques/render.mjs …                   (V2 « Creative Universe »)
 */
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE || 'http://localhost:5199';
const PAGE = process.env.PAGE || 'index.html';     // PAGE=v2.html pour la V2
const [mode, a, b, c] = process.argv.slice(2);

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-vsync'] });
const page = await browser.newPage({ viewport: mode === 'board' ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.error('[pageerror]', e.message));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.error('[console]', m.text()); });
await page.goto(`${BASE}/film/04_graphiques/${PAGE}${mode === 'board' ? '?mode=board' : ''}`);
await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 300000 });
const err = await page.evaluate(() => window.__error);
if (err) { console.error(err); process.exit(1); }

if (mode === 'board') {
  mkdirSync(dirname(a), { recursive: true });
  await page.locator('#out').screenshot({ path: a });
  console.log('board →', a);
} else if (mode === 'stills') {
  mkdirSync(b, { recursive: true });
  for (const f of a.split(',').map(Number)) {
    const t0 = Date.now();
    await page.evaluate((f) => window.film.render(f), f);
    await page.screenshot({ path: join(b, `f${String(f).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 92 });
    console.log('still', f, `${Date.now() - t0} ms`);
  }
} else if (mode === 'frames') {
  const from = +a, to = +b;
  mkdirSync(dirname(c), { recursive: true });
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '11', '-pix_fmt', 'yuv420p', '-r', '30', c], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now();
  for (let f = from; f < to; f++) {
    await page.evaluate((f) => window.film.render(f), f);
    const buf = await page.screenshot({ type: 'jpeg', quality: 96 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if ((f - from) % 30 === 0) {
      const el = (Date.now() - t0) / 1000;
      console.log(`[${from}-${to}] frame ${f}  ${(el / Math.max(1, f - from + 1)).toFixed(2)} s/frame`);
    }
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  writeFileSync(c + '.done', String(Date.now()));
  console.log('segment →', c);
}
await browser.close();
