/**
 * Moteur du film : une timeline, des scènes, une image = render(frame).
 * Piloté image par image par render.mjs (Playwright) : rendu déterministe.
 */
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/geist-mono/wght.css';
import '@fontsource-variable/inter-tight/wght.css';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import { W, H, FPS, TL } from './lib.js';
import { Post, defaults } from './post.js';
import { drawBoard, loadBoard, BW, BH } from './board.js';
import * as act1 from './scenes/act1.js';
import * as transition from './scenes/transition.js';
import * as spark from './scenes/spark.js';
import * as inspiration from './scenes/inspiration.js';
import * as type from './scenes/type.js';
import * as iface from './scenes/interface.js';
import * as form from './scenes/form.js';
import * as colour from './scenes/colour.js';
import * as motion from './scenes/motion.js';
import * as finale from './scenes/finale.js';

const SCENES = [act1, transition, spark, inspiration, type, iface, form, colour, motion, finale];
const q = new URLSearchParams(location.search);

async function fontsReady() {
  const specs = [
    '800 100px "Archivo Variable"', '700 100px "Archivo Variable"', '400 100px "Geist Mono Variable"',
    '500 100px "Inter Tight Variable"', '400 100px "Instrument Serif"', 'italic 400 100px "Instrument Serif"',
  ];
  await Promise.all(specs.map((s) => document.fonts.load(s)));
  await document.fonts.ready;
}

async function main() {
  await fontsReady();
  const out = document.getElementById('out');
  if (q.get('mode') === 'board') {
    // image fixe du moodboard pour l'incrustation dans l'écran de l'iMac
    await loadBoard();
    out.width = BW; out.height = BH; out.style.width = `${BW}px`; out.style.height = `${BH}px`;
    const g = out.getContext('2d');
    drawBoard(g);
    window.__ready = true;
    return;
  }
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d', { willReadFrequently: false });
  const post = new Post(canvas, out);
  await loadBoard();
  for (const s of SCENES) if (s.init) await s.init();

  window.film = {
    duration: TL.duration,
    frames: Math.round(TL.duration * FPS),
    async render(frame) {
      const t = frame / FPS;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
      g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      const p = defaults();
      for (const s of SCENES) {
        const [a, b] = s.span;
        if (t >= a && t < b) {
          g.save();
          await s.draw(g, t, p, frame);
          g.restore();
        }
      }
      post.render(p, frame);
      return true;
    },
  };
  window.__ready = true;
}

main().catch((e) => { console.error(e); window.__error = String(e && e.stack || e); });
