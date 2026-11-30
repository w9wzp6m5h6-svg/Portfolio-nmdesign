const { chromium } = require('playwright');
const OUT = process.argv[2];
const HIDE = (keep) => `html,body,*{background:transparent!important;background-color:transparent!important;box-shadow:none!important}
 body *{visibility:hidden!important} ${keep}, ${keep} *{visibility:visible!important} .p-can__fallback{display:none!important}`;
(async () => {
  const b = await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  if (process.argv[3] !== 'rackonly') {
  // ---------- CAN ----------
  {
    const ctx = await b.newContext({viewport:{width:1440,height:1000},deviceScaleFactor:2,bypassCSP:true}); const p = await ctx.newPage();
    await p.clock.install();
    await p.goto('https://nmdesignportfolio.netlify.app/#/work/elan');
    await p.clock.runFor(3000); await p.waitForLoadState('networkidle');
    const el = await p.$('.p-can__stage'); await el.scrollIntoViewIfNeeded();
    for (let i=0;i<25;i++){ await p.clock.runFor(200); await p.waitForTimeout(60);} 
    const box = await (await p.$('.p-can__canvas')).boundingBox();
    await p.addStyleTag({content:HIDE('.p-can__canvas')});
    const N = 118, SW = 30;
    for (let f=0; f<N; f++){
      if (f===SW) await p.evaluate(()=>document.querySelector('[data-can-variant=myrtille]').click());
      await p.clock.runFor(1000/60); await p.waitForTimeout(25);
      await p.screenshot({path:`${OUT}/can/c${String(f).padStart(3,'0')}.png`, omitBackground:true, clip:box});
    }
    console.log('can done'); await ctx.close();
  }
  }
  // ---------- RACK ----------
  {
    const ctx = await b.newContext({viewport:{width:1440,height:1000},deviceScaleFactor:2,bypassCSP:true}); const p = await ctx.newPage();
    await p.clock.install();
    await p.goto('https://nmdesignportfolio.netlify.app/#/work/portant');
    await p.clock.runFor(3000); await p.waitForLoadState('networkidle');
    const el = await p.$('.pt-rack__stage'); await el.scrollIntoViewIfNeeded();
    for (let i=0;i<25;i++){ await p.clock.runFor(200); await p.waitForTimeout(60);} 
    await p.evaluate(()=>Promise.all([...document.querySelectorAll('.pt-rack img')].map(i=>i.decode().catch(()=>{}))));
    const box = await el.boundingBox();
    await p.addStyleTag({content:`html,body,body *:not(.pt-rack__stage *){background:none!important;box-shadow:none!important} body *{visibility:hidden!important} .pt-rack__stage, .pt-rack__stage *{visibility:visible!important} .pt-rack__caption,.pt-rack__hint,.pt-rack__caption *,.pt-rack__hint *{visibility:hidden!important} *{outline:none!important}`});
    await p.clock.runFor(50); await p.waitForTimeout(100);
    const N = 146;
    const next = () => p.evaluate(()=>{ const btn=[...document.querySelectorAll('[data-rack-root] button, .p-rack button')].find(x=>/suivant|next/i.test(x.getAttribute('aria-label')||'')); if(btn){ btn.click(); btn.blur(); } return !!btn; });
    for (let f=0; f<N; f++){
      if (f===6 || f===64) console.log('next', await next());
      await p.clock.runFor(1000/60); await p.waitForTimeout(25);
      await p.screenshot({path:`${OUT}/rack/r${String(f).padStart(3,'0')}.png`, omitBackground:true, clip:box});
    }
    console.log('rack done'); await ctx.close();
  }
  await b.close();
})();
