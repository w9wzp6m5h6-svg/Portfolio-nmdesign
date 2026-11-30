const { chromium } = require('playwright');
const [,, out, ...times] = process.argv;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => console.log('LOG', m.text()));
  await p.goto('http://localhost:8765/' + (process.env.PAGE || 'film.html')); await p.evaluate(() => window.__ready);
  for (const t of times) { await p.evaluate(t => window.seek(+t, Math.round(t*30)), t); await p.evaluate(() => window.__settle()); await p.screenshot({ path: `${out}/f_${(+t).toFixed(2).padStart(6,'0')}.png` }); }
  await b.close();
})();
