const { chromium } = require('playwright');
const { spawn } = require('child_process');
const [,, out, fps, a, b] = process.argv;
(async () => {
  const br = await chromium.launch();
  const p = await br.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://localhost:8765/' + (process.env.PAGE || 'film.html')); await p.evaluate(() => window.__ready);
  const ff = spawn('ffmpeg', ['-loglevel','error','-y','-f','image2pipe','-framerate',fps,'-c:v','mjpeg','-i','-','-c:v','libx264','-preset','slow','-crf','14','-pix_fmt','yuv420p',out], { stdio: ['pipe','inherit','inherit'] });
  const t0 = Date.now();
  for (let f = +a; f < +b; f++) {
    await p.evaluate(([t, f]) => window.seek(t, f), [f / +fps, f]); await p.evaluate(() => window.__settle());
    const buf = await p.screenshot({ type: 'jpeg', quality: 96 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (f % 100 === 0) console.log(out.split('/').pop(), f, ((Date.now()-t0)/(f-+a+1)).toFixed(0)+'ms/f');
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r)); await br.close();
})();
