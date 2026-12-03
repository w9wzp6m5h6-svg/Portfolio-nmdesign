/**
 * 08 — SIGNAL. On recule : la composition n'était qu'un plan de travail dans
 * son logiciel. La plume pose le monogramme NM point par point (un point par
 * croche, le 4e sur la caisse claire, le dernier sur le clic), le code du
 * shader s'écrit au rythme des frappes du clavier de la bande-son, les
 * calques portent les titres des pistes. Puis l'écran grésille… le moodboard.
 */
import { W, H, C, E, inv, clamp, lerp, rgba, font, NM_POINTS, TL, hash1, TAU } from '../lib.js';
import { EV, E8, hit, chap } from './util.js';
import { CAM0, drawBoardCam } from './ret.js';

const CH = chap('digital');
export const span = [CH.start, CH.end];
const T0 = CH.start, T1 = CH.end;
const KEYS = EV.key.map((e) => (typeof e === 'number' ? e : e.t)).filter((x) => x >= T0 - 0.01 && x < T1);
const CLICKS = EV.click.map((e) => (typeof e === 'number' ? e : e.t)).filter((x) => x >= T0 && x < T1);
const T_PEN = CLICKS[0] ?? T0 + 0.79, T_CLOSE = CLICKS[2] ?? T_PEN + 6 * E8 / 2;
const ANCHOR = NM_POINTS.map((_, i) => T_PEN + (i * (T_CLOSE - T_PEN)) / (NM_POINTS.length - 1));
const T_GLITCH = T0 + 0.75 * (T1 - T0), T_SWAP = T1 - E8;     // grésillement sur les craquements, bascule sur la dernière croche
const CODE = [
  'uniform float uBeat;      // 152 bpm',
  'vec3 glow(vec2 uv){',
  '  float d = length(uv - .5);',
  '  return vec3(1., .31, .17)',
  '       * smoothstep(.9, .2, d);',
  '}',
];
const CODE_STR = CODE.join('\n');

/* ---------- géométrie de l'interface (repère écran au repos) ---------- */
const TOP = 112, BOT = 1240, LEFT = 92;
const AB1 = { x: 128, y: 200, w: 300, h: 533 };          // la composition « Light is the material. »
const AB2 = { x: 470, y: 200, w: 560, h: 996 };          // le nouveau plan : le monogramme
const MONO = { x: AB2.x + 70, y: AB2.y + 330, s: 3.5 };  // NM_POINTS (120×100) → 420×350

function chrome(g, t) {
  // fond de l'app
  g.fillStyle = '#1b1c1f'; g.fillRect(0, 0, W, H);
  // barre supérieure
  g.fillStyle = '#121315'; g.fillRect(0, 0, W, TOP);
  ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(40 + i * 30, 40, 9, 0, TAU); g.fill(); });
  font(g, { size: 20, family: 'mono', spacing: 1.5 }); g.fillStyle = C.boneDim; g.textBaseline = 'middle';
  g.fillText('nm-vol-01 — Canvas', 150, 40);
  g.fillStyle = C.fog; g.fillText('152 BPM · 1080×1920', 150, 80);
  // bouton « Export »
  const pressed = hit(t, [T_CLOSE], 10);
  g.fillStyle = mixHex('#2b7bff', '#ffffff', 0.4 * pressed); g.beginPath(); g.roundRect(W - 190, 24, 160, 52, 10); g.fill();
  g.fillStyle = '#fff'; font(g, { size: 20, family: 'sans', weight: 500 }); g.fillText('Export', W - 150, 51);
  // barre d'outils
  g.fillStyle = '#141517'; g.fillRect(0, TOP, LEFT, BOT - TOP);
  const pen = t >= T_PEN - 0.2;
  ['select', 'frame', 'pen', 'text', 'shape'].forEach((k, i) => {
    const y = TOP + 50 + i * 78, on = (k === 'pen' && pen) || (k === 'select' && !pen);
    if (on) { g.fillStyle = '#2b7bff'; g.beginPath(); g.roundRect(16, y - 26, 60, 52, 10); g.fill(); }
    g.strokeStyle = on ? '#fff' : C.fog; g.fillStyle = on ? '#fff' : C.fog; g.lineWidth = 3;
    icon(g, k, 46, y);
  });
}
function icon(g, k, x, y) {
  g.beginPath();
  if (k === 'select') { g.moveTo(x - 9, y - 13); g.lineTo(x + 10, y + 3); g.lineTo(x + 1, y + 4); g.lineTo(x - 4, y + 14); g.closePath(); g.fill(); return; }
  if (k === 'frame') { g.moveTo(x - 8, y - 14); g.lineTo(x - 8, y + 14); g.moveTo(x + 8, y - 14); g.lineTo(x + 8, y + 14); g.moveTo(x - 14, y - 8); g.lineTo(x + 14, y - 8); g.moveTo(x - 14, y + 8); g.lineTo(x + 14, y + 8); }
  if (k === 'pen') { g.moveTo(x, y - 14); g.lineTo(x + 10, y + 4); g.lineTo(x, y + 14); g.lineTo(x - 10, y + 4); g.closePath(); }
  if (k === 'text') { g.moveTo(x - 11, y - 12); g.lineTo(x + 11, y - 12); g.moveTo(x, y - 12); g.lineTo(x, y + 13); }
  if (k === 'shape') { g.arc(x, y, 12, 0, TAU); }
  g.stroke();
}

function artboard1(g) {
  const { x, y, w, h } = AB1;
  font(g, { size: 15, family: 'mono' }); g.fillStyle = C.fog; g.textBaseline = 'alphabetic';
  g.fillText('Light / material', x, y - 12);
  g.fillStyle = C.bone; g.fillRect(x, y, w, h);
  g.fillStyle = C.ink;
  const k = w / W;
  font(g, { size: 168 * k, family: 'display', weight: 800, stretch: 'expanded', spacing: -8 * k }); g.fillText('Light', x + 66 * k, y + 700 * k);
  font(g, { size: 210 * k, family: 'serif', italic: true }); g.fillText('is the', x + 66 * k, y + 930 * k);
  font(g, { size: 168 * k, family: 'display', weight: 800, stretch: 'expanded', spacing: -8 * k }); g.fillText('material.', x + 66 * k, y + 1160 * k);
  g.fillStyle = C.accent; g.beginPath(); g.arc(x + (W - 120) * k, y + 1300 * k, 26 * k, 0, TAU); g.fill();
}

function artboard2(g, t) {
  const { x, y, w, h } = AB2;
  font(g, { size: 15, family: 'mono' }); g.fillStyle = C.fog; g.textBaseline = 'alphabetic';
  g.fillText('Monogram', x, y - 12);
  g.fillStyle = C.ink; g.fillRect(x, y, w, h);
  // grille du dessin
  g.strokeStyle = 'rgba(237,235,229,0.06)'; g.lineWidth = 1;
  for (let i = 1; i < 8; i++) { g.beginPath(); g.moveTo(x + (w * i) / 8, y); g.lineTo(x + (w * i) / 8, y + h); g.stroke(); }
  for (let j = 1; j < 14; j++) { g.beginPath(); g.moveTo(x, y + (h * j) / 14); g.lineTo(x + w, y + (h * j) / 14); g.stroke(); }
  const P = ([px, py]) => [MONO.x + px * MONO.s, MONO.y + py * MONO.s];
  const n = ANCHOR.filter((a) => t >= a).length;
  const closed = t >= T_CLOSE;
  // segment en cours : il suit la souris jusqu'au prochain point
  const pts = NM_POINTS.slice(0, n).map(P);
  const cur = cursorAt(t);
  g.lineCap = 'round'; g.lineJoin = 'round';
  if (pts.length) {
    g.strokeStyle = closed ? mixHex('#ffffff', C.bone, 1) : '#2b7bff';
    g.lineWidth = closed ? lerp(3, 26, E.out(inv(T_CLOSE, T_CLOSE + 0.25, t))) : 3;
    g.beginPath(); pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)));
    if (!closed && n < NM_POINTS.length) g.lineTo(cur[0], cur[1]);
    g.stroke();
  }
  // le point orange de l'idée, à la fin
  if (closed) {
    const [dx, dy] = P([120, 100]);
    const a = E.outBack(inv(T_CLOSE + 0.1, T_CLOSE + 0.4, t));
    g.fillStyle = C.accent; g.beginPath(); g.arc(dx + 40, dy - 12, 16 * a, 0, TAU); g.fill();
  }
  // points d'ancrage + poignée sur le dernier
  if (!closed || t < T_CLOSE + 0.3) {
    pts.forEach(([px, py], i) => {
      g.fillStyle = i === pts.length - 1 ? '#2b7bff' : '#fff'; g.strokeStyle = '#2b7bff'; g.lineWidth = 2;
      g.fillRect(px - 8, py - 8, 16, 16); g.strokeRect(px - 8, py - 8, 16, 16);
    });
    if (pts.length > 1 && !closed) {
      const [lx, ly] = pts[pts.length - 1], ang = 0.8 * Math.sin(t * 6);
      g.strokeStyle = 'rgba(43,123,255,0.8)'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(lx - 50 * Math.cos(ang), ly - 50 * Math.sin(ang)); g.lineTo(lx + 50 * Math.cos(ang), ly + 50 * Math.sin(ang)); g.stroke();
      g.fillStyle = '#2b7bff';
      g.beginPath(); g.arc(lx + 50 * Math.cos(ang), ly + 50 * Math.sin(ang), 5, 0, TAU); g.fill();
    }
  }
  font(g, { size: 18, family: 'mono', spacing: 2 }); g.fillStyle = 'rgba(237,235,229,0.5)';
  g.fillText(closed ? 'PATH · 7 PTS · CLOSED' : `PATH · ${n} PTS`, x + 30, y + h - 34);
}
function cursorAt(t) {
  const P = ([px, py]) => [MONO.x + px * MONO.s, MONO.y + py * MONO.s];
  if (t < T_PEN) {
    const k = E.inOut(inv(T0 + 0.5, T_PEN, t));
    return [lerp(46, P(NM_POINTS[0])[0], k), lerp(TOP + 50 + 2 * 78, P(NM_POINTS[0])[1], k)];
  }
  const i = ANCHOR.findIndex((a) => t < a);
  if (i < 0) { const k = E.inOut(inv(T_CLOSE, T_CLOSE + 0.35, t)); const [a, b] = P(NM_POINTS[6]); return [lerp(a, W - 110, k), lerp(b, 50, k)]; }
  const a = P(NM_POINTS[i - 1]), b = P(NM_POINTS[i]);
  const k = E.inOut(inv(ANCHOR[i - 1] + 0.02, ANCHOR[i] - 0.015, t));
  return [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
}

function panels(g, t) {
  // calques : les titres des pistes du film
  const y0 = BOT;
  g.fillStyle = '#141517'; g.fillRect(0, y0, W, H - y0);
  g.fillStyle = '#26282c'; g.fillRect(0, y0, W, 2); g.fillRect(430, y0, 2, H - y0);
  font(g, { size: 17, family: 'mono', spacing: 2.5 }); g.fillStyle = C.fog; g.textBaseline = 'middle';
  g.fillText('LAYERS', 34, y0 + 40); g.fillText('SHADER — glow.frag', 464, y0 + 40);
  const tracks = TL.tracks.slice(0, 9);
  const curIdx = 7;                                         // « Signal » : la piste en cours
  font(g, { size: 21, family: 'sans', weight: 500 });
  tracks.forEach(([name], i) => {
    const y = y0 + 92 + i * 52;
    if (i === curIdx) { g.fillStyle = 'rgba(43,123,255,0.28)'; g.fillRect(0, y - 24, 430, 48); }
    g.strokeStyle = i === curIdx ? '#fff' : C.fog; g.lineWidth = 2; g.strokeRect(34, y - 9, 18, 18);
    g.fillStyle = i === curIdx ? '#fff' : C.boneDim;
    g.fillText(`${String(i + 1).padStart(2, '0')}  ${name}`, 70, y);
  });
  // code : un caractère par frappe (entre deux frappes, l'auto-complétion avance)
  const typed = KEYS.filter((k) => k <= t).length;
  const nchar = Math.min(CODE_STR.length, Math.round(typed * (CODE_STR.length / Math.max(1, KEYS.length))));
  const shown = CODE_STR.slice(0, nchar).split('\n');
  font(g, { size: 21, family: 'mono' });
  shown.forEach((line, i) => {
    const y = y0 + 92 + i * 40;
    g.fillStyle = C.fog2; g.fillText(String(i + 1).padStart(2, ' '), 464, y);
    syntax(g, line, 510, y);
  });
  // curseur texte
  if (Math.floor(t * 4) % 2 === 0 || nchar < CODE_STR.length) {
    const last = shown[shown.length - 1] || '';
    g.fillStyle = C.accent; g.fillRect(510 + g.measureText(last).width + 2, y0 + 92 + (shown.length - 1) * 40 - 14, 3, 28);
  }
}
function syntax(g, line, x, y) {
  const parts = line.split(/(\/\/.*$|\b(?:uniform|float|vec2|vec3|return)\b|[0-9.]+)/);
  for (const s of parts) {
    if (!s) continue;
    g.fillStyle = s.startsWith('//') ? C.fog2 : /^(uniform|float|vec2|vec3|return)$/.test(s) ? '#ff8a5c' : /^[0-9.]+$/.test(s) ? '#e6ff3b' : C.bone;
    g.fillText(s, x, y); x += g.measureText(s).width;
  }
}
function drawCursor(g, x, y, pen) {
  g.save(); g.translate(x, y);
  g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 2;
  g.beginPath();
  if (pen) { g.moveTo(0, 0); g.lineTo(10, 26); g.lineTo(0, 36); g.lineTo(-10, 26); g.closePath(); }
  else { g.moveTo(0, 0); g.lineTo(0, 34); g.lineTo(9, 25); g.lineTo(16, 40); g.lineTo(22, 37); g.lineTo(15, 23); g.lineTo(27, 23); g.closePath(); }
  g.fill(); g.stroke(); g.restore();
}
function mixHex(a, b, k) {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
  const m = (s) => Math.round(((A >> s) & 255) + ((((B >> s) & 255) - ((A >> s) & 255)) * clamp(k)));
  return `rgb(${m(16)},${m(8)},${m(0)})`;
}

export async function draw(g, t, p) {
  const u = t - T0;
  // caméra : on part de la composition plein cadre (fin de compo.js), on recule
  const out = E.inOut(inv(T0, T0 + 0.55, t));
  const S0 = W / AB1.w;
  const ab1c = [AB1.x + AB1.w / 2, AB1.y + AB1.h / 2];
  const s = lerp(S0, 1, out) * (1 + 0.05 * E.inOut(inv(T_PEN, T_CLOSE, t)));
  const fx = lerp(ab1c[0], W / 2, out), fy = lerp(ab1c[1], H / 2, out);
  g.save();
  g.translate(W / 2, H / 2); g.scale(s, s); g.translate(-fx, -fy);
  chrome(g, t);
  g.save(); g.beginPath(); g.rect(LEFT, TOP, W - LEFT, BOT - TOP); g.clip();
  artboard1(g);
  if (out < 1) {
    // sélection héritée de la fin de compo.js
    g.strokeStyle = '#2b7bff'; g.lineWidth = 3 / s; g.strokeRect(AB1.x + 50 * AB1.w / W, AB1.y + 420 * AB1.h / H, (W - 110) * AB1.w / W, 940 * AB1.h / H);
  }
  artboard2(g, t);
  g.restore();
  panels(g, t);
  const [cx, cy] = cursorAt(t);
  if (out > 0.6) drawCursor(g, cx, cy, t >= T_PEN - 0.2 && t < T_CLOSE + 0.1);
  g.restore();

  // fin : l'écran grésille (craquements numériques de la bande-son) et bascule sur le moodboard
  const gl = inv(T_GLITCH, T1, t);
  if (gl > 0) {
    const swap = t >= T_SWAP;
    if (swap) { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); drawBoardCam(g, CAM0); }
    // tranches décalées
    const f = Math.floor(t * 30);
    const src = g.getImageData(0, 0, W, H);
    const n = Math.round(4 + 10 * gl);
    for (let i = 0; i < n; i++) {
      const y = Math.floor(hash1(f * 13.1 + i) * H), h = Math.floor(10 + 90 * hash1(f * 7.7 + i * 3));
      const dx = Math.round((hash1(f * 3.3 + i * 9) - 0.5) * 160 * gl);
      g.putImageData(src, dx, 0, 0, y, W, h);
    }
    p.ca = 2 + 16 * gl * (0.5 + 0.5 * hash1(f));
    p.flash = 0.18 * (hash1(f * 1.7) > 0.7 ? gl : 0);
  } else {
    p.ca = 1.2 + 2 * hit(t, EV.click, 14);
  }
  p.zoom = 0.04 * Math.exp(-u * 8);
  p.bloom = 0.16; p.bloomThr = 0.62; p.vig = 0.3; p.grain = 0.05;
}
