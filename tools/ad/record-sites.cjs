const { chromium } = require('playwright');
const [,, OUT, name] = process.argv;
const RIMO = 'file://' + process.env.RIMO + '/sites/cynthia-rimo/index.html';
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - Math.pow(-2 * t + 2, 3) / 2);
const JOBS = {
  // scroll the hero down to the manifesto and gallery title
  rimo_scroll: { url: RIMO, warm: 2500, n: 300, y: (f) => 1690 * ease(Math.min(1, Math.max(0, (f - 30) / 250))) },
  // gallery: park on the 3D works, press "next" twice
  rimo_gal: { url: RIMO, warm: 2500, n: 240, y: () => 1658 + 150, clicks: { 40: 'next', 140: 'next' } },
  // NM live site: hero intro from load, then a gentle scroll
  nm_home: { url: 'https://nmdesignportfolio.netlify.app/', warm: 0, n: 360, y: (f) => 1150 * ease(Math.min(1, Math.max(0, (f - 150) / 200))) },
};
(async () => {
  const J = Object.assign({}, JOBS[name], process.env.N ? {n: +process.env.N} : {});
  const b = await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const ctx = await b.newContext({viewport:{width:390,height:693},deviceScaleFactor:1080/390,bypassCSP:true});
  const p = await ctx.newPage(); p.on('pageerror',e=>console.log('ERR',e.message));
  await p.clock.install();
  await p.goto(J.url, { waitUntil: 'domcontentloaded' });
  console.log('loaded'); await p.addStyleTag({content:'#nl-badge-frame{display:none!important}'}); await p.clock.runFor(500); console.log('ran');
  await p.evaluate(()=>{ document.documentElement.style.scrollBehavior='auto'; });
  if (J.warm) { for (let i=0;i<J.warm/100;i++){ await p.clock.runFor(100); await p.waitForTimeout(20);} }
  await p.evaluate(()=>{document.querySelectorAll('img[loading=lazy]').forEach(i=>i.loading='eager');}); for (let i=0;i<20;i++){ await p.clock.runFor(100); await p.waitForTimeout(50);} await p.evaluate(()=>Promise.race([Promise.all([...document.images].map(i=>i.decode().catch(()=>{}))), new Promise(r=>setTimeout(r,4000))])).catch(()=>{}); console.log('warm done');
  let lastY = -1;
  for (let f = 0; f < J.n; f++) {
    const y = Math.round(J.y(f)); if (y !== lastY) { await p.evaluate(y=>window.scrollTo(0,y), y); lastY = y; }
    if (J.clicks && J.clicks[f]) console.log('click', await p.evaluate(()=>{ const sec=document.getElementById('oeuvres'); const bs=[...sec.querySelectorAll('button')]; const nb=bs.find(b=>/suiv|next|→/i.test((b.getAttribute('aria-label')||'')+b.textContent)); if(nb){nb.click(); nb.blur(); return nb.getAttribute('aria-label')||nb.textContent;} return 'none:'+bs.map(b=>b.getAttribute('aria-label')).join('|'); }));
    await p.clock.runFor(1000/60); await p.waitForTimeout(f === 0 ? 300 : 15);
    await p.screenshot({ path: `${OUT}/${name}/${String(f).padStart(3,'0')}.jpg`, type: 'jpeg', quality: 90 });
  }
  console.log(name, 'done'); await b.close();
})();
