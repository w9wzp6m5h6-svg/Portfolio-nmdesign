/**
 * Responsive sur 19 formats réels × toutes les pages (boutique comprise).
 *   node tools/qa/responsive.mjs [baseUrl=http://localhost:4180/] [outDir]
 *   SET=petit-prince node tools/qa/responsive.mjs …   (les 7 pages du concept PETIT PRINCE®)
 * Signale : défilement horizontal, éléments qui sortent de l'écran (hors zones
 * qui défilent ou rognent volontairement), zones tactiles trop petites sur
 * écran tactile, erreurs console. Une capture par page et par format.
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = process.argv[2] || 'http://localhost:4180/';
const OUT = process.argv[3] || 'tools/qa/out/responsive';
const PRODUCT = process.env.PRODUCT || 'sweatpants';
mkdirSync(OUT, { recursive: true });

const D = (name, width, height, touch = false) => ({ name, width, height, touch });
const ALL = [
  D('ecran-4k-2560', 2560, 1440), D('pc-1920', 1920, 1080), D('pc-1536', 1536, 864), D('mac-1440', 1440, 900),
  D('mac-13-1280', 1280, 800), D('pc-1366', 1366, 768), D('portable-1280', 1280, 720), D('tablette-paysage-1024', 1024, 768, true),
  D('ipad-pro-1024', 1024, 1366, true), D('ipad-air-820', 820, 1180, true), D('ipad-768', 768, 1024, true), D('android-tab-800', 800, 1280, true),
  D('iphone-pro-max-430', 430, 932, true), D('pixel-412', 412, 915, true), D('iphone-390', 390, 844, true), D('iphone-se-375', 375, 667, true),
  D('galaxy-360', 360, 740, true), D('petit-android-320', 320, 640, true), D('mobile-paysage-844', 844, 390, true),
];
// ONLY=touch : formats tactiles seulement (vérification rapide)
const FORMATS = process.env.ONLY === 'touch' ? ALL.filter((f) => f.touch) : ALL;
const PP = 'concepts/petit-prince/';
// SET=petit-prince : les pages du concept PETIT PRINCE® (accueil, collection, fiches ensemble et casquette,
// atelier 3D, maison, panier)
const SET_PAGES = process.env.SET === 'petit-prince'
  ? [`${PP}?intro=0`, `${PP}collection/`, `${PP}piece/?p=windbreaker-set&c=pink-ivory`, `${PP}piece/?p=ny-plate-cap`, `${PP}atelier/?intro=0`, `${PP}maison/`, `${PP}panier/`]
  : ['', 'projets/', 'a-propos/', 'offres/', 'boutique/', `boutique/produit/?p=${PRODUCT}`, 'concepts/elan/', 'concepts/portant/', 'concepts/azurea/'];
// PAGE=piece : seulement les pages dont l'adresse contient ce texte (vérification ciblée)
const PAGES = process.env.PAGE ? SET_PAGES.filter((p) => p.includes(process.env.PAGE)) : SET_PAGES;

const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined;
const browser = await chromium.launch(proxy ? { proxy } : {});
const report = [];

for (const f of FORMATS) {
  const ctx = await browser.newContext({ viewport: { width: f.width, height: f.height }, isMobile: f.touch && f.width < 900, hasTouch: f.touch, deviceScaleFactor: 1, reducedMotion: 'reduce', ignoreHTTPSErrors: Boolean(proxy) });
  for (const path of PAGES) {
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)); });
    try {
      await page.goto(BASE + path, { waitUntil: 'networkidle', timeout: 45000 });
    } catch { errors.push('chargement trop long'); }
    await page.waitForTimeout(900);
    // parcourir la page pour déclencher les contenus au défilement
    await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += innerHeight * 0.8) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } scrollTo(0, 0); });
    await page.waitForTimeout(400);
    const issues = await page.evaluate((touch) => {
      const out = [];
      const W = innerWidth;
      const over = document.documentElement.scrollWidth - W;
      if (over > 0) out.push(`défilement horizontal de ${over}px`);
      const clipped = (el) => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const cs = getComputedStyle(p); if (/(hidden|clip|auto|scroll)/.test(cs.overflowX + cs.overflow)) return true; } return false; };
      const visible = (el) => { const cs = getComputedStyle(el); return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05 && !el.closest('[aria-hidden="true"], [inert], dialog:not([open]), [hidden]'); };
      const seen = new Set();
      document.querySelectorAll('h1, h2, h3, p, a, button, li, label, input, select, textarea, img').forEach((el) => {
        if (!visible(el)) return;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return;
        if ((r.right > W + 1 || r.left < -1) && !clipped(el)) {
          const k = `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}`;
          if (!seen.has(k)) { seen.add(k); out.push(`sort de l'écran : ${k} (${Math.round(r.left)}→${Math.round(r.right)})`); }
        }
      });
      if (touch) {
        const small = new Set();
        document.querySelectorAll('a[href], button, input:not([type=hidden]), select, summary, [role=button]').forEach((el) => {
          if (!visible(el) || el.closest('p, li p, .footer__credits')) return; // liens dans un texte : exemptés (WCAG 2.5.8)
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0 || r.bottom < 0) return;
          if (el.matches('.option__pill input')) return; // la pastille entière (44 px) est la zone
          if (r.height < 40 || r.width < 40) small.add(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0] || (el.textContent || '').trim().slice(0, 18)} ${Math.round(r.width)}×${Math.round(r.height)}`);
        });
        [...small].slice(0, 6).forEach((s) => out.push(`zone tactile < 40px : ${s}`));
      }
      return out;
    }, f.touch);
    errors.forEach((e) => issues.push(`console : ${e}`));
    if (issues.length) report.push({ format: f.name, page: '/' + path, issues });
    const shot = `${OUT}/${f.name}__${(path || 'accueil').replace(/[/?=]+/g, '-').replace(/-$/, '')}.jpg`;
    await page.screenshot({ path: shot, type: 'jpeg', quality: 60 });
    await page.close();
  }
  await ctx.close();
  process.stdout.write(`${f.name} ✓  `);
}
await browser.close();

let total = 0;
console.log('\n');
for (const r of report) { console.log(`${r.format}  ${r.page}`); r.issues.forEach((i) => { console.log(`   - ${i}`); total += 1; }); }
console.log(`\n${FORMATS.length} formats × ${PAGES.length} pages — ${total} point(s) signalé(s)`);
writeFileSync(`${OUT}/rapport.json`, JSON.stringify(report, null, 2));
