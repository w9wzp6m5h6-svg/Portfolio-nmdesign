const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const out = process.argv[2] || 'rendu'; require('fs').mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY } });
  const p = await (await b.newContext({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 })).newPage();
  p.on('console', m => console.log('console', m.text())); p.on('requestfailed', r => console.log('ÉCHEC', r.url().slice(0, 120)));
  await p.goto('file://' + path.resolve('story.html'), { waitUntil: 'networkidle' });
  await p.waitForSelector('body[data-pret="1"]');
  await p.evaluate(() => Promise.all([...document.images].map(i => i.decode().catch(() => console.log('img KO ' + i.src)))));
  const info = await p.evaluate(() => ({ polices: [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family + ' ' + f.style + ' ' + f.weight + ' ' + f.stretch).slice(0, 6), titres: [...document.querySelectorAll('.fit')].map(e => { const r = e.getBoundingClientRect(); return e.closest('section').id + ' ' + e.style.fontSize + ' top ' + Math.round(r.top - e.closest('section').getBoundingClientRect().top) + ' bas ' + Math.round(r.bottom - e.closest('section').getBoundingClientRect().top) }) }));
  console.log(JSON.stringify(info, null, 1));
  for (const id of ['f1', 'f2', 'f3', 'f4', 'f5']) await p.locator('#' + id).screenshot({ path: `${out}/${id}.png` });
  await b.close();
})();
