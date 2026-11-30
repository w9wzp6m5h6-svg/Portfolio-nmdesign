const { chromium } = require('playwright');
const [,, OUT, job] = process.argv;
const B = 'https://nmdesignportfolio.netlify.app';
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - Math.pow(-2 * t + 2, 3) / 2);
const JOBS = {
  stills: [
    ['portant', 3600, 'm_coat'], ['portant', 4200, 'm_dress'], ['elan', 3600, 'm_cantop'], ['elan', 7200, 'm_elanpal'],
    ['stride', 1800, 'm_laces'], ['stride', 3000, 'm_pink'], ['oscillo', 2400, 'm_posters'], ['afterimage', 1200, 'm_orb'],
    ['elan', 0, 'elan_cover'], ['stride', 0, 'stride_cover'], ['oscillo', 0, 'osc_cover_m'], ['portant', 0, 'portant_cover'],
  ],
  rec: [
    ['portant', (f) => 1650 + 260 * ease(f / 80), 80, 'r_portant_prod'],
    ['oscillo', (f) => 260 * ease(f / 100), 100, 'r_oscillo'],
    ['portant', (f) => 140 * ease(f / 70), 70, 'r_portant_cover'],
  ],
};
async function openCase(b, n) {
  const ctx = await b.newContext({viewport:{width:390,height:693},deviceScaleFactor:1080/390,bypassCSP:true});
  const p = await ctx.newPage();
  await p.clock.install();
  await p.goto(`${B}/#/work/${n}`, { waitUntil: 'load', timeout: 60000 }).catch(()=>{});
  await p.addStyleTag({content:'#nl-badge-frame,.project__bar{display:none!important}'}).catch(()=>{});
  for (let i=0;i<40;i++){ await p.clock.runFor(100); await p.waitForTimeout(40);} 
  await p.evaluate(()=>{ document.querySelectorAll('img[loading=lazy]').forEach(i=>i.loading='eager'); });
  return { ctx, p };
}
const setY = (p, y) => p.evaluate((y)=>{ const s=document.querySelector('.project__scroller'); if (s) s.scrollTop=y; }, y);
(async () => {
  const b = await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  if (job === 'stills') {
    for (const [n, y, name] of JOBS.stills) {
      const { ctx, p } = await openCase(b, n);
      await setY(p, y);
      for (let i=0;i<25;i++){ await p.clock.runFor(100); await p.waitForTimeout(40);} 
      await p.evaluate(()=>Promise.race([Promise.all([...document.images].filter(i=>i.getBoundingClientRect().top<800&&i.getBoundingClientRect().bottom>0).map(i=>i.decode().catch(()=>{}))), new Promise(r=>setTimeout(r,3000))]));
      await p.waitForTimeout(300);
      await p.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 92 });
      console.log('still', name); await ctx.close();
    }
  } else {
    const [n, yf, N, name] = JOBS.rec[+job];
    const { ctx, p } = await openCase(b, n);
    require('fs').mkdirSync(`${OUT}/${name}`, { recursive: true });
    await setY(p, yf(0)); for (let i=0;i<20;i++){ await p.clock.runFor(100); await p.waitForTimeout(40);} 
    for (let f=0; f<N; f++) { await setY(p, Math.round(yf(f))); await p.clock.runFor(1000/60); await p.waitForTimeout(15);
      await p.screenshot({ path: `${OUT}/${name}/${String(f).padStart(3,'0')}.jpg`, type: 'jpeg', quality: 90 }); }
    console.log('rec', name); await ctx.close();
  }
  await b.close();
})();
