/**
 * 02 — INTO THE SCREEN. La caméra réelle avance vers l'iMac ; la pièce
 * s'éteint, l'écran devient la seule lumière. On continue sans couture
 * (caméra déduite du suivi de la dalle), le moodboard passe en « mode nuit »
 * et l'on plonge dans le point orange de l'idée… jusqu'à voir les
 * sous-pixels R, V, B de l'écran. La dalle bascule alors en perspective :
 * les colonnes de sous-pixels deviennent des lignes de lumière qui filent —
 * et au drop, ce sont les lampes d'un tunnel, la nuit.
 */
import * as THREE from 'three';
import { W, H, C, E, inv, clamp, lerp, rgba, mixHex, TAU } from '../lib.js';
import { srcFrameAt, drawSrc } from '../scenes/act1.js';
import { quadAt, camFromQuad } from '../screen.js';
import { CARDS, IDEA, BW, BH, drawCard, drawBoardBackground } from '../board.js';
import { CUE } from './util.js';

export const span = [CUE.dive_lock, CUE.drop];
const T_LOCK = CUE.dive_lock, T_END = CUE.footage_end, T_TILT = CUE.tilt, T_BREATH = CUE.breath, T_DROP = CUE.drop;
const T_3D = 8.9, T_X = 8.99;
const S_TILT = 42;                       // px écran par px de dalle au début de la bascule
const FOV = 50, TANF = Math.tan((FOV / 2) * Math.PI / 180);
const CELL = 9, REG = 256;               // texels par pixel de dalle, taille de la région (px de dalle)

/* ---------- caméra 2D (suivi de l'écran, puis poussée accélérée) ---------- */
const camEnd = camFromQuad(quadAt(srcFrameAt(T_END - 1e-4)));
const camPrev = camFromQuad(quadAt(srcFrameAt(T_END - 0.1)));
const V0 = Math.max(0.2, (Math.log(camEnd.s) - Math.log(camPrev.s)) / 0.1);
const UT = T_TILT - T_END;
const ACC = (2 * (Math.log(S_TILT / camEnd.s) - V0 * UT)) / (UT * UT);

function cam2d(t) {
  if (t <= T_END) return camFromQuad(quadAt(srcFrameAt(t)));
  const u = Math.min(t, T_TILT) - T_END;
  const s = camEnd.s * Math.exp(V0 * u + 0.5 * ACC * u * u);
  const k = Math.exp(-u / 0.16);
  return { cx: IDEA.cx + (camEnd.cx - IDEA.cx) * k, cy: IDEA.cy + (camEnd.cy - IDEA.cy) * k, s, th: camEnd.th * Math.exp(-u / 0.2) };
}
function boardTransform(g, cam) {
  const cs = Math.cos(cam.th) * cam.s, sn = Math.sin(cam.th) * cam.s;
  g.setTransform(cs, sn, -sn, cs, W / 2 - (cs * cam.cx - sn * cam.cy), H / 2 - (sn * cam.cx + cs * cam.cy));
}

/* ---------- dalle en sous-pixels (texture) + scène 3D ---------- */
let R3 = null;
export async function init() {
  // la région de la carte « idée », 1 px de dalle = 1 px, puis chaque pixel → 3 bandes R V B
  const src = document.createElement('canvas'); src.width = REG; src.height = REG;
  const s = src.getContext('2d');
  s.fillStyle = '#050506'; s.fillRect(0, 0, REG, REG);
  s.translate(REG / 2 - IDEA.w / 2, REG / 2 - IDEA.h / 2);
  drawCard(s, IDEA, { label: false });
  const px = s.getImageData(0, 0, REG, REG).data;
  const N = REG * CELL;
  const mos = document.createElement('canvas'); mos.width = N; mos.height = N;
  const mg = mos.getContext('2d');
  const img = mg.createImageData(N, N); const d = img.data;
  const lin = (v) => Math.pow(v / 255, 1.6);
  for (let j = 0; j < REG; j++) {
    for (let i = 0; i < REG; i++) {
      const o = (j * REG + i) * 4;
      const r = Math.max(lin(px[o]), 0.075), gg = Math.max(lin(px[o + 1]), 0.065), b = Math.max(lin(px[o + 2]), 0.075);
      for (let y = 0; y < CELL - 1; y++) {
        const row = ((j * CELL + y) * N + i * CELL) * 4;
        const put = (x, cr, cg, cb) => { const q = row + x * 4; d[q] = cr; d[q + 1] = cg; d[q + 2] = cb; d[q + 3] = 255; };
        put(0, 255 * r, 14 * r, 8 * r); put(1, 255 * r, 14 * r, 8 * r);
        put(3, 12 * gg, 255 * gg, 26 * gg); put(4, 12 * gg, 255 * gg, 26 * gg);
        put(6, 16 * b, 30 * b, 255 * b); put(7, 16 * b, 30 * b, 255 * b);
      }
    }
  }
  for (let q = 3; q < d.length; q += 4) d[q] = 255;
  mg.putImageData(img, 0, 0);

  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  renderer.toneMapping = THREE.NoToneMapping;
  const tex = new THREE.CanvasTexture(mos);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const REP = 40;
  tex.repeat.set(REP, REP); tex.offset.set(0.5, 0.5);
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
  const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(REG * REP, REG * REP), mat);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000000);
  scene.fog = new THREE.Fog(0x000000, 2600, 9000);
  scene.add(plane);
  const camera = new THREE.PerspectiveCamera(FOV, W / H, 0.5, 20000);
  R3 = { renderer, scene, camera, mat, canvas };
}

function render3d(t) {
  const { renderer, scene, camera, mat } = R3;
  const dT = (H / 2) / (S_TILT * TANF);
  let h, y, pitch, expo;
  if (t <= T_TILT) {
    const s = cam2d(t).s;
    h = (H / 2) / (s * TANF); y = 0; pitch = 0; expo = 1.7;
  } else {
    const u = inv(T_TILT, T_BREATH, t);
    pitch = 1.43 * E.inOut(u);                     // ≈ 82° : la dalle devient le sol
    h = lerp(dT, 14, E.out3(u));
    y = 1500 * E.in3(u) + 2200 * Math.max(0, t - T_BREATH);
    expo = 1.9 + 1.6 * E.in2(u);
    if (t > T_BREATH) expo *= 1 - 0.55 * E.out(inv(T_BREATH, T_BREATH + 0.08, t));   // respiration
  }
  camera.position.set(0, y, h);
  camera.rotation.order = 'XYZ';                     // Rz (roulis) appliqué dans le repère caméra
  camera.rotation.set(pitch, 0, 0.07 * Math.sin(Math.PI * inv(T_TILT, T_DROP, t)));
  mat.color.setScalar(expo);
  renderer.render(scene, camera);
  return pitch;
}

/* ---------- dessin ---------- */
export async function draw(g, t, p, frame) {
  const cam = cam2d(t);
  const q = quadAt(srcFrameAt(Math.min(t, T_END - 1e-4)));
  const qc = q.reduce((a, b) => [a[0] + b[0] / 4, a[1] + b[1] / 4], [0, 0]);

  if (t < T_X) {
    // 1) la pièce : au-delà des rushes, la dernière image continue d'approcher
    if (t > T_END) {
      const k = cam.s / camEnd.s, dth = cam.th - camEnd.th;
      const cs = Math.cos(cam.th) * cam.s, sn = Math.sin(cam.th) * cam.s;
      const ox = cs * (camEnd.cx - cam.cx) - sn * (camEnd.cy - cam.cy);
      const oy = sn * (camEnd.cx - cam.cx) + cs * (camEnd.cy - cam.cy);
      await drawSrc(g, srcFrameAt(T_END - 1e-4) / 30, 1, (gg) => {
        gg.translate(W / 2 + ox, H / 2 + oy); gg.rotate(dth); gg.scale(k, k); gg.translate(-W / 2, -H / 2);
      });
    }
    // la lumière : la pièce s'éteint autour de l'écran
    const dim = E.inOut(inv(T_LOCK, T_END + 0.15, t));
    if (dim > 0) {
      g.save();
      const R = 520 + 1600 * inv(T_END, T_X, t);
      const gr = g.createRadialGradient(qc[0], qc[1], R * 0.35, qc[0], qc[1], R * 1.6);
      gr.addColorStop(0, 'rgba(2,2,4,0)'); gr.addColorStop(1, `rgba(2,2,4,${0.82 * dim})`);
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.restore();
    }
    // 2) le moodboard vivant, posé sur la dalle filmée, qui passe en mode nuit
    const ba = E.inOut(inv(8.42, 8.6, t));
    const night = E.inOut(inv(8.56, 8.84, t));
    if (ba > 0) {
      g.save();
      boardTransform(g, cam);
      g.globalAlpha = ba;
      g.save(); g.beginPath(); g.rect(0, 0, BW, BH); g.clip();
      drawBoardBackground(g);
      if (night > 0) { g.fillStyle = rgba('#050507', night); g.fillRect(0, 0, BW, BH); }
      for (const c of CARDS) {
        if (c === IDEA) continue;
        g.save(); g.translate(c.x, c.y); g.globalAlpha = ba * (1 - 0.82 * night); drawCard(g, c); g.restore();
      }
      g.restore();
      g.translate(IDEA.x, IDEA.y);
      g.globalAlpha = ba;
      drawCard(g, IDEA, { dot: 1, label: false });
      g.restore();
      // l'idée s'allume
      const dx = W / 2 + (IDEA.cx - cam.cx) * cam.s, dy = H / 2 + (IDEA.cy - cam.cy) * cam.s;
      const glowR = Math.max(40, 46 * cam.s) * (1 + 0.6 * night);
      g.save(); g.globalCompositeOperation = 'lighter';
      const gr = g.createRadialGradient(dx, dy, 0, dx, dy, glowR);
      gr.addColorStop(0, rgba(C.accent, 0.55 * ba)); gr.addColorStop(0.4, rgba(C.accent, 0.16 * ba)); gr.addColorStop(1, rgba(C.accent, 0));
      g.fillStyle = gr; g.fillRect(dx - glowR, dy - glowR, 2 * glowR, 2 * glowR);
      g.restore();
      // la trame de l'écran apparaît (effet « moustiquaire » des pixels)
      const grid = inv(8.72, T_3D, t);
      if (grid > 0 && cam.s > 2.5) {
        g.save();
        g.strokeStyle = `rgba(0,0,0,${0.55 * grid})`; g.lineWidth = Math.max(1, cam.s * 0.12);
        const x0 = W / 2 - ((cam.cx % 1) * cam.s) - Math.ceil(W / 2 / cam.s) * cam.s;
        const y0 = H / 2 - ((cam.cy % 1) * cam.s) - Math.ceil(H / 2 / cam.s) * cam.s;
        g.beginPath();
        for (let x = x0; x < W; x += cam.s) { g.moveTo(x, 0); g.lineTo(x, H); }
        for (let y = y0; y < H; y += cam.s) { g.moveTo(0, y); g.lineTo(W, y); }
        g.stroke(); g.restore();
      }
    }
    // reflet de la vitre qui traverse l'image
    const sw = inv(8.6, 8.84, t);
    if (sw > 0 && sw < 1) {
      g.save(); g.globalCompositeOperation = 'lighter';
      g.translate(lerp(-500, W + 500, E.inOut(sw)), H / 2); g.rotate(-0.38);
      const lg = g.createLinearGradient(-200, 0, 200, 0);
      lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, `rgba(255,246,236,${0.2 * Math.sin(Math.PI * sw)})`); lg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = lg; g.fillRect(-200, -1700, 400, 3400);
      g.restore();
    }
  }

  // 3) les sous-pixels, puis la bascule
  let pitch = 0;
  if (t >= T_3D) {
    pitch = render3d(t);
    g.save();
    g.globalAlpha = E.inOut(inv(T_3D, T_X, t));
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(R3.canvas, 0, 0);
    g.restore();
  }

  // optique
  const push = inv(T_END, T_DROP, t);
  const hy = 0.5 - 0.5 * Math.tan(Math.PI / 2 - Math.max(pitch, 0.0001)) / TANF;   // horizon (point de fuite)
  p.center = pitch > 0.05 ? [0.5, clamp(hy, 0.08, 0.5)] : [clamp(qc[0] / W), clamp(qc[1] / H)];
  p.zoom = 0.03 * push + 0.16 * Math.sin(Math.PI * inv(T_TILT, T_BREATH + 0.05, t));
  p.ca = 1.2 + 6 * push + 6 * Math.sin(Math.PI * inv(T_TILT, T_BREATH, t));
  const tl = inv(T_TILT, T_BREATH, t);
  p.bloom = 0.2 + 0.35 * inv(T_END, T_X, t) + 0.5 * tl;
  p.bloomThr = 0.5 - 0.2 * tl;
  p.vig = 0.36 + 0.2 * push;
  p.grain = 0.05;
}
