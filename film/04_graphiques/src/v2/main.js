/**
 * NM DESIGN — CREATIVE UNIVERSE (V2) · moteur du film.
 * Même principe que la V1 (une image = render(frame), déterministe), monté
 * sur la grille de « Headlines » : 152 BPM, mesure de demi-tempo = 3,158 s.
 *
 * Les scènes V1 réutilisées (interface, forme 3D) tournent en temps
 * « virtuel » : t' = start + (t − start) × rate, rate = 152/120, pour que
 * leurs événements calés sur le 120 BPM tombent sur la grille du 152.
 */
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/geist-mono/wght.css';
import '@fontsource-variable/inter-tight/wght.css';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import { W, H, FPS, TL, CHAP } from '../lib.js';
import { Post, defaults } from '../post.js';
import { loadBoard } from '../board.js';
import * as act1 from '../scenes/act1.js';
import * as iface from '../scenes/interface.js';
import * as form from '../scenes/form.js';
import * as dive from './dive.js';
import * as night from './night.js';
import * as car from './car.js';
import * as sound from './sound.js';
import * as photo from './photo.js';
import * as compo from './compo.js';
import * as digital from './digital.js';
import * as ret from './ret.js';
import * as edit from './edit.js';
import * as finale from './finale.js';
import * as hud from './hud.js';

const remap = (scene, ch) => ({
  init: scene.init,
  span: [ch.start, ch.cut],
  draw: (g, t, p, f) => scene.draw(g, ch.start + (t - ch.start) * ch.rate, p, f),
});

const SCENES = [
  act1, dive, night, car, sound, photo, compo, digital, ret,
  remap(iface, CHAP.interface), remap(form, CHAP.form),
  edit, finale, hud,
];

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
