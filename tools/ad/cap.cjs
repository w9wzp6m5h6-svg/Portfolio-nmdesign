const { chromium } = require('playwright');
const out = process.argv[2];
(async () => {
  const b = await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  for (const n of ['stride','vanta','opale','rooms','oscillo']) {
    for (const [s, vp, dsf, full] of [['d',{width:1440,height:900},2.5,false],['m',{width:390,height:844},3,true]]) {
      const p = await b.newPage({viewport:vp,deviceScaleFactor:dsf});
      await p.goto(`http://localhost:5173/tools/mockups/${n}.html`,{waitUntil:'networkidle'});
      await p.waitForFunction(()=>window.__ready); await p.waitForTimeout(400);
      await p.screenshot({path:`${out}/ui_${n}_${s}.png`, fullPage:full});
      await p.close(); console.log(n,s);
    }
  }
  // the real portfolio home, mobile, full page
  const p = await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:3, reducedMotion:'reduce'});
  p.on('pageerror',e=>console.log('err',e.message));
  await p.goto('http://localhost:5173/',{waitUntil:'networkidle'}); await p.waitForTimeout(3000);
  await p.screenshot({path:`${out}/home_m.png`, fullPage:true});
  await b.close();
})();
