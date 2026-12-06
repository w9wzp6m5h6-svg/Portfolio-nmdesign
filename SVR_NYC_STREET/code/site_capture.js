// Frame-by-frame capture of the SVR ART site (svr-art/), mobile viewport, smooth scroll: real pages, nothing rebuilt.
const { chromium } = require('playwright');
const out = process.argv[2], N = parseInt(process.argv[3] || '135');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 405, height: 720 }, deviceScaleFactor: parseFloat(process.env.SVR_DPR || '2.6667'), isMobile: true, hasTouch: true });
  await p.goto('http://localhost:4173/?intro=0', { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  const H = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  // scroll path (fraction of page) keyed on frames: hold the hero, glide to the works, the index, the end
  const keys = [[0, 0], [20, 0], [60, 0.30], [95, 0.62], [N - 1, 0.86]];
  const ease = x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  for (let f = 0; f < N; f++) {
    let k = 0; while (k < keys.length - 2 && f > keys[k + 1][0]) k++;
    const [f0, y0] = keys[k], [f1, y1] = keys[k + 1];
    const u = Math.min(1, Math.max(0, (f - f0) / (f1 - f0)));
    const y = (y0 + (y1 - y0) * ease(u)) * H;
    await p.evaluate(y => window.scrollTo(0, y), y);
    await p.waitForTimeout(34);
    await p.screenshot({ path: `${out}/s${String(f).padStart(4, '0')}.png` });
  }
  console.log('H', H);
  await b.close();
})();
