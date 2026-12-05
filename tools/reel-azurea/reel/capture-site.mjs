/**
 * Séquence « digital » du Reel : le vrai site Azuréa, capturé image par image (iPhone, double densité).
 *   node capture-site.mjs http://localhost:4173/concepts/azurea/
 * Sortie : site/f_0000.jpg … (780×1688) + site/plan.json (moment de chaque image, gestes « toucher »)
 * Déterministe : le film du hero est positionné image par image, le défilement est calculé.
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
// Playwright : celui du dépôt du portfolio (PORTFOLIO_DIR=/chemin/du/portfolio) ou installé à côté de ce script
const { chromium } = createRequire(process.env.PORTFOLIO_DIR ? `${process.env.PORTFOLIO_DIR}/package.json` : import.meta.url)('playwright');
const PAGE = process.argv[2] || 'http://localhost:4173/concepts/azurea/';
const OUT = new URL('./site/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const FPS = 30;
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const lerp = (a, b, x) => a + (b - a) * x;

const browser = await chromium.launch({ args: ['--lang=en-GB'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce', bypassCSP: true, locale: 'en-GB' });
const page = await ctx.newPage();
await page.goto(PAGE, { waitUntil: 'networkidle' });
await page.addStyleTag({ content: '.concept-bar{display:none!important}.az-nav{transform:none!important}.az-hero__toggle{display:none!important}::-webkit-scrollbar{display:none}' });
await page.evaluate(() => window.dispatchEvent(new Event('resize'))); // hauteur du hero recalculée sans le bandeau
// le film du hero : chargé et piloté image par image
await page.evaluate(async () => {
  const v = document.querySelector('.az-hero__video');
  v.src = v.dataset.srcPortrait; v.load();
  await new Promise((r) => v.addEventListener('loadeddata', r, { once: true }));
  document.querySelector('.az-hero').classList.add('is-playing');
});
const raf2 = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const setFilm = (t) => page.evaluate((t) => new Promise((r) => { const v = document.querySelector('.az-hero__video'); v.pause(); v.addEventListener('seeked', r, { once: true }); v.currentTime = t; }), t);
const scrollTo = (y) => page.evaluate((y) => window.scrollTo(0, y), y);
const topOf = (sel, off = 0) => page.evaluate(([s, o]) => document.querySelector(s).getBoundingClientRect().top + window.scrollY + o, [sel, off]);

const frames = [];
const taps = [];
let n = 0;
async function shot(u, scene) {
  await raf2();
  await page.screenshot({ path: `${OUT}f_${String(n).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92 });
  frames.push({ i: n, u: +u.toFixed(4), scene });
  n += 1;
}
const range = (u0, u1) => { const out = []; for (let k = Math.round(u0 * FPS); k < Math.round(u1 * FPS); k += 1) out.push(k / FPS); return out; };

// 1. hero : 0 → 2 s, le film avance
for (const u of range(0, 2)) { await scrollTo(0); await setFilm(6 + u); await shot(u, 'hero'); }
// 2. défilement jusqu'à l'Azuréa 62 : 2 → 4,3 s
const y62 = await topOf('.az-yacht:nth-child(2)', -110);
for (const u of range(2, 4.3)) { const x = ease((u - 2) / 2.3); await scrollTo(lerp(0, y62, x)); if (u < 3.2) await setFilm(6 + u); await shot(u, 'fleet'); }
// 3. arrêt sur la carte, geste « toucher » sur Explore yacht : 4,3 → 4,8 s
await scrollTo(y62);
const btn = await page.evaluate(() => { const r = document.querySelector('.az-yacht:nth-child(2) .az-btn').getBoundingClientRect(); return { x: r.left + r.width * 0.35, y: r.top + r.height / 2 }; });
taps.push({ u: 4.5, ...btn });
for (const u of range(4.3, 4.8)) await shot(u, 'fleet');
// 4. fiche Azuréa 62 : 4,8 → 7,3 s (le passage carte → fiche est animé au montage)
await page.click('.az-yacht:nth-child(2) .az-btn');
await page.waitForTimeout(400);
for (const u of range(4.8, 7.3)) {
  const x = u < 5.6 ? 0 : ease((u - 5.6) / 1.7);
  await page.evaluate((y) => { document.querySelector('[data-detail-scroll]').scrollTop = y; }, lerp(0, 1150, x));
  await shot(u, 'detail');
}
// 5. réservation : 7,3 → 10 s — choix de l'Azuréa 85, puis 3 jours : l'estimation se met à jour
await page.keyboard.press('Escape');
await page.waitForTimeout(300);
await page.fill('#az-date', '2027-07-07'); // une date d'été pour la démonstration
const yBook = await topOf('#book', 40);
const yEst = await topOf('.az-estimate', -420);
let chose85 = false, chose3d = false;
for (const u of range(7.3, 10)) {
  const x = u < 8.6 ? ease(Math.min(1, (u - 7.3) / 0.9)) * 0.35 : 0.35 + ease(Math.min(1, (u - 8.6) / 0.9)) * 0.65;
  await scrollTo(lerp(yBook, yEst, x));
  if (!chose85 && u >= 8.2) {
    const r = await page.evaluate(() => { const el = document.querySelectorAll('.az-choice')[2]; const b = el.getBoundingClientRect(); return { x: b.left + 60, y: b.top + b.height / 2 }; });
    taps.push({ u: 8.2, ...r });
    await page.locator('.az-choice').nth(2).click();
    chose85 = true;
  }
  if (!chose3d && u >= 9.2) { await page.selectOption('[data-duration]', '3d'); chose3d = true; }
  await shot(u, 'book');
}
writeFileSync(`${OUT}plan.json`, JSON.stringify({ fps: FPS, css: { w: 390, h: 844 }, frames, taps }, null, 1));
console.log(`${n} images, gestes :`, JSON.stringify(taps));
await browser.close();
