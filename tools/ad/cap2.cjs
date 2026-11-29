const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const p = await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:3, reducedMotion:'reduce'});
  await p.goto('http://localhost:5173/',{waitUntil:'networkidle'}); await p.waitForTimeout(2500);
  const H = await p.evaluate(()=>document.documentElement.scrollHeight);
  for (let y=0;y<H;y+=300){ await p.evaluate(y=>window.scrollTo(0,y),y); await p.waitForTimeout(120); }
  await p.evaluate(()=>{document.querySelectorAll('img[loading=lazy]').forEach(i=>i.loading='eager')});
  await p.waitForLoadState('networkidle'); await p.evaluate(()=>window.scrollTo(0,0)); await p.waitForTimeout(1500);
  await p.screenshot({path:process.argv[2], fullPage:true});
  await b.close();
})();
