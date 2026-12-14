/**
 * PETIT PRINCE — rendu des visuels produits et campagne depuis le studio 3D (outil d'atelier).
 * Prérequis : serveur de dev Vite lancé (npm run dev -- --port 5199).
 *   node tools/petit-prince/render.mjs [http://localhost:5199] [filtre]
 * Sortie : public/media/works/petit-prince/{produits,campagne}/*.webp (deux largeurs par image).
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = resolve(ROOT, 'public/media/works/petit-prince');
const base = process.argv[2] || 'http://localhost:5199';
const filter = process.argv[3] || '';

const C = {
  fonderie: '#151517', zinc: '#6a6f76', craie: '#e7e4dd', graphite: '#2e3034', graphiteN: '#25272b', zincJ: '#5f646b', fonderieJ: '#18191b',
};
const P = { w: 1200, h: 1500, sizes: [1200, 640] }; // packshot 4:5
const shots = [];
const pack = (id, g, colour, hex, angles, extra = '') => {
  for (const [angle, q] of angles) {
    shots.push({ dir: 'produits', name: `${id}-${colour}-${angle}`, ...P, q: `g=${g}&c=${encodeURIComponent(hex)}&mode=craie&${q}${extra}` });
  }
};
const FACE = ['face', 'yaw=0'], TQ = ['trois-quarts', 'yaw=30'], DOS = ['dos', 'yaw=180'];
pack('pp01', 'hoodie', 'fonderie', C.fonderie, [FACE, TQ, DOS, ['detail', 'yaw=10&zoom=2.7&ty=0.08']]);
pack('pp01', 'hoodie', 'zinc', C.zinc, [FACE, TQ]);
pack('pp02', 'windbreaker', 'graphite', C.graphiteN, [FACE, TQ, DOS, ['detail', 'yaw=12&zoom=2.6&ty=0.1']]);
pack('pp02', 'trackpants', 'graphite', C.graphiteN, [['bas-face', 'yaw=0'], ['bas-trois-quarts', 'yaw=30']]);
pack('pp03', 'pants', 'graphite', C.graphite, [FACE, TQ, DOS, ['detail', 'yaw=20&zoom=2.4&ty=-0.18']]);
pack('pp03', 'pants', 'fonderie', C.fonderie, [FACE, TQ]);
pack('pp04', 'tee', 'fonderie', C.fonderie, [FACE, TQ, DOS, ['detail', 'yaw=8&zoom=2.4&ty=0.02']]);
pack('pp04', 'tee', 'craie', C.craie, [FACE, TQ]);
pack('pp05', 'jacket', 'zinc', C.zincJ, [FACE, TQ, DOS, ['detail', 'yaw=14&zoom=2.8&ty=0.2']]);
pack('pp05', 'jacket', 'fonderie', C.fonderieJ, [FACE, TQ]);
pack('pp06', 'bag', 'fonderie', '#111214', [['face', 'yaw=0&pitch=4'], ['trois-quarts', 'yaw=32&pitch=6'], ['detail', 'yaw=14&pitch=8&zoom=2.6&ty=-0.17']]);

// campagne : fonderie, sol perforé, quincaillerie en orbite
const camp = (name, q, w, h) => shots.push({ dir: 'campagne', name, w, h, sizes: w > h ? [1920, 960] : [1200, 640], q: `mode=fonderie&${q}` });
camp('hoodie-orbite', 'g=hoodie&yaw=14&pieces=1&orbit=0.5', 1200, 1500);
camp('hoodie-orbite-large', 'g=hoodie&yaw=14&pieces=1&orbit=0.62&margin=1.3', 1920, 1080);
camp('hoodie-orbite-mobile', 'g=hoodie&yaw=14&pieces=1&orbit=0.42&margin=1.05', 1080, 1920);
camp('ensemble', `g=windbreaker&c=${encodeURIComponent(C.graphiteN)}&yaw=-18`, 1200, 1500);
camp('veste', `g=jacket&c=${encodeURIComponent(C.zincJ)}&yaw=22`, 1200, 1500);
camp('sac', 'g=bag&yaw=-24&pitch=8', 1200, 1500);
camp('tee', 'g=tee&yaw=-12&pieces=1&orbit=0.48', 1200, 1500);

const todo = shots.filter((s) => !filter || s.name.includes(filter));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let next = 0, done = 0;
async function worker() {
  while (next < todo.length) {
    const s = todo[next++];
    const page = await browser.newPage({ viewport: { width: s.w, height: s.h } });
    page.on('pageerror', (e) => console.log(`  ${s.name} : ${e.message}`));
    await page.goto(`${base}/tools/petit-prince/studio.html?${s.q}&w=${s.w}&h=${s.h}&tex=2048`);
    await page.waitForFunction(() => window.__done === true, null, { timeout: 240000 });
    const png = await page.screenshot({ type: 'png' });
    await page.close();
    const dir = resolve(OUT, s.dir);
    mkdirSync(dir, { recursive: true });
    for (const width of s.sizes) {
      await sharp(png).resize({ width }).webp({ quality: 84, effort: 5 }).toFile(resolve(dir, `${s.name}-${width}.webp`));
    }
    console.log(`${++done}/${todo.length} ${s.dir}/${s.name}`);
  }
}
await Promise.all([worker(), worker(), worker()]);
await browser.close();
