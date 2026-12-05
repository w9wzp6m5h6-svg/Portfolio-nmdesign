/**
 * Rendu du Reel : le compositeur est dessiné image par image (temps t exact), chaque image part
 * directement dans FFmpeg (aucun fichier intermédiaire).
 *   node render.mjs [sortie.mp4] [--subs] [--clean] [--from=0] [--to=38] [--stills=1,5.5,…]
 *   --clean : sans les titres (le bandeau « concept NM Design » reste toujours affiché)
 *   --scale=2 --plans=plans4k --site=site4k : master 4K (2160 × 3840), même montage dessiné à double densité
 *   --from/--to : un segment (rendu parallèle, voir rendu-4k.sh), --crf / --preset : réglages H.264 (15, slow)
 */
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
const { chromium } = createRequire(process.env.PORTFOLIO_DIR ? `${process.env.PORTFOLIO_DIR}/package.json` : new URL('../../../package.json', import.meta.url).pathname)('playwright') // Playwright du portfolio;
const ROOT = new globalThis.URL('.', import.meta.url).pathname;
const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith('--')) || 'out/video.mp4';
const opt = (k, d) => { const a = args.find((x) => x.startsWith(`--${k}=`)); return a ? a.split('=')[1] : d; };
const SUBS = args.includes('--subs');
const CLEAN = args.includes('--clean');
const SCALE = Number(opt('scale', 1));
const PLANS = opt('plans', 'plans'), SITE = opt('site', 'site');
const QUERY = [SUBS && 'subs=1', CLEAN && 'clean=1', PLANS !== 'plans' && `plans=${PLANS}`, SITE !== 'site' && `site=${SITE}`].filter(Boolean).join('&');
const TL = JSON.parse(await readFile(join(ROOT, 'timeline.json')));
const FPS = TL.FPS;
const from = Number(opt('from', 0)), to = Number(opt('to', TL.DURATION));
const stills = opt('stills', '') ? opt('stills').split(',').map(Number) : null;

const TYPES = { '.html': 'text/html', '.json': 'application/json', '.mp4': 'video/mp4', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.js': 'text/javascript' };
const server = createServer(async (req, res) => {
  try {
    const p = join(ROOT, decodeURIComponent(new globalThis.URL(req.url, 'http://x').pathname));
    if (!p.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    const data = await readFile(p);
    const range = req.headers.range && /bytes=(\d+)-(\d*)/.exec(req.headers.range);
    if (range) {
      const s = Number(range[1]), e = range[2] ? Number(range[2]) : data.length - 1;
      res.writeHead(206, { 'Content-Type': TYPES[extname(p)] || 'application/octet-stream', 'Content-Range': `bytes ${s}-${e}/${data.length}`, 'Accept-Ranges': 'bytes', 'Content-Length': e - s + 1 });
      return res.end(data.subarray(s, e + 1));
    }
    res.writeHead(200, { 'Content-Type': TYPES[extname(p)] || 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Content-Length': data.length });
    res.end(data);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: SCALE });
page.on('pageerror', (e) => console.error('erreur page :', e.message));
await page.goto(`http://127.0.0.1:${port}/compositor.html${QUERY ? `?${QUERY}` : ''}`);
await page.waitForFunction(() => window.ready === true, null, { timeout: 60000 });

if (stills) {
  for (const t of stills) { await page.evaluate((t) => window.renderAt(t), t); await page.screenshot({ path: join(ROOT, `out/still-${t.toFixed(2)}.jpg`), type: 'jpeg', quality: 80 }); }
  console.log(`${stills.length} images fixes`);
} else {
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv', '-c:v', 'libx264', '-preset', opt('preset', 'slow'), '-crf', opt('crf', '15'), '-pix_fmt', 'yuv420p', '-r', String(FPS), '-movflags', '+faststart', join(ROOT, out)], { stdio: ['pipe', 'inherit', 'inherit'] });
  const n0 = Math.round(from * FPS), n1 = Math.round(to * FPS);
  const t0 = Date.now();
  for (let k = n0; k < n1; k += 1) {
    await page.evaluate((t) => window.renderAt(t), k / FPS);
    const buf = await page.screenshot({ type: 'png' });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (k % 150 === 0) console.log(`image ${k}/${n1} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  console.log(`✓ ${out} (${n1 - n0} images)`);
}
await browser.close();
server.close();
