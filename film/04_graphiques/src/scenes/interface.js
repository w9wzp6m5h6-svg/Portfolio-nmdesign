/**
 * 03 — INTERFACE. Du fil de fer à l'interface : la maquette mobile de Stride
 * se dessine (annotations), un balayage la « rend » réelle ; puis les vraies
 * interfaces mobiles des concepts défilent sur le temps, chacune dans sa
 * couleur ; micro-interaction e-commerce sur « Add to bag » (Maison Opale).
 * Sortie : on plonge dans la chaussure → la 3D.
 */
import { W, H, C, E, inv, clamp, lerp, font, chapterLabel, caption, CHAP, rrect, work, im, cover, rgba, mixHex, TAU } from '../lib.js';

const CH = CHAP.interface;
export const span = [CH.start, CH.end];
const T0 = CH.start;
const PW = 620, PH = Math.round(620 * 1688 / 780), PX = (W - PW) / 2, PY = 270, PR = 56;
const SCREENS = [
  { key: 'stride', at: 0, bg: '#0c0c0d', cap: 'Stride — Product experience · WebGL' },
  { key: 'vanta', at: 2.4, bg: '#140708', cap: 'Vanta — Automotive · 3D interface' },
  { key: 'oscillo', at: 2.9, bg: '#1b2bff', cap: 'Oscillo — Brand experience · Identity' },
  { key: 'rooms', at: 3.4, bg: '#e4ddd3', cap: 'Quiet Rooms — Architecture · Interior' },
  { key: 'opale', at: 3.9, bg: '#efe9df', cap: 'Maison Opale — Luxury · E-commerce' },
  { key: 'stride', at: 5.2, bg: '#0c0c0d', cap: 'Stride — Product experience · WebGL' },
];
const LIGHT = { rooms: 1, opale: 1 };

export async function init() {
  for (const k of ['stride', 'vanta', 'oscillo', 'rooms', 'opale']) {
    await work(`screens/ui_${k}_m`, 800);
    await work(`screens/ui_${k}_d`, 1400);
  }
}

/** fil de fer de la page Stride (proportions mesurées sur la capture) */
const WIRE = [
  { r: [0.05, 0.022, 0.25, 0.022], kind: 'bar', note: 'NAV', at: 0.25 },
  { r: [0.0, 0.1, 1.0, 0.48], kind: 'img', note: 'HERO — LIVE 3D STAGE', at: 0.4 },
  { r: [0.05, 0.712, 0.42, 0.016], kind: 'bar', note: 'KICKER', at: 0.6 },
  { r: [0.05, 0.742, 0.55, 0.09], kind: 'box', note: 'H1 — ARCHIVO 800', at: 0.72 },
  { r: [0.69, 0.71, 0.27, 0.03], kind: 'dots', note: 'COLOURWAYS', at: 0.8 },
  { r: [0.05, 0.85, 0.6, 0.05], kind: 'lines', note: 'BODY — INTER TIGHT', at: 0.88 },
  { r: [0.64, 0.92, 0.32, 0.05], kind: 'pill', note: 'CTA', at: 0.98 },
];

function phonePath(g, x = PX, y = PY, w = PW, h = PH) { rrect(g, x, y, w, h, PR); }

function drawWire(g, u) {
  g.save();
  g.strokeStyle = rgba(C.bone, 0.85); g.lineWidth = 2;
  // contour du téléphone, tracé comme au crayon
  const per = 2 * (PW + PH);
  g.setLineDash([per * E.inOut(inv(0.0, 0.55, u)), per]);
  phonePath(g); g.stroke();
  g.setLineDash([]);
  for (const b of WIRE) {
    const k = E.out(inv(b.at, b.at + 0.35, u));
    if (k <= 0) continue;
    const [rx, ry, rw, rh] = b.r;
    const x = PX + rx * PW, y = PY + ry * PH, w = rw * PW * (b.kind === 'img' ? 1 : k), h = rh * PH;
    g.globalAlpha = k;
    g.strokeStyle = rgba(C.bone, 0.7);
    g.lineWidth = 1.5;
    if (b.kind === 'img') {
      g.strokeRect(x + 1, y, PW - 2, h * k);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + PW * k, y + h * k); g.moveTo(x + PW, y); g.lineTo(x + PW * (1 - k), y + h * k); g.stroke();
    } else if (b.kind === 'pill') { rrect(g, x, y, w, h, h / 2); g.stroke(); }
    else if (b.kind === 'dots') { for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(x + 20 + i * 62, y + h / 2, 20 * k, 0, TAU); g.stroke(); } }
    else if (b.kind === 'lines') { for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x, y + i * 18); g.lineTo(x + w * (1 - i * 0.18), y + i * 18); g.stroke(); } }
    else { g.fillStyle = rgba(C.bone, 0.18); g.fillRect(x, y, w, h); g.strokeRect(x, y, w, h); }
    // annotation (marges extérieures)
    const left = b.r[0] < 0.5;
    font(g, { size: 15, family: 'mono', spacing: 1.5 });
    g.fillStyle = C.accent;
    const ny = y + Math.min(h, 40) / 2;
    g.textBaseline = 'middle';
    if (left) {
      g.textAlign = 'right'; g.fillText(b.note.split(' — ')[0], PX - 22, ny);
      g.strokeStyle = rgba(C.accent, 0.8); g.beginPath(); g.moveTo(PX - 16, ny); g.lineTo(x + 4, ny); g.stroke();
    } else {
      g.textAlign = 'left'; g.fillText(b.note.split(' — ')[0], PX + PW + 22, ny);
      g.strokeStyle = rgba(C.accent, 0.8); g.beginPath(); g.moveTo(PX + PW + 16, ny); g.lineTo(x + w - 4, ny); g.stroke();
    }
    g.textAlign = 'left';
  }
  g.restore();
}

function screenAt(u) { let s = SCREENS[0]; for (const x of SCREENS) if (u >= x.at) s = x; return s; }

export function draw(g, t, p) {
  const u = t - T0;
  const cur = screenAt(u);
  const idx = SCREENS.indexOf(cur);
  const prev = SCREENS[Math.max(0, idx - 1)];
  const sw = idx > 0 ? E.inOut(inv(cur.at, cur.at + 0.3, u)) : 1;     // glissement d'un écran à l'autre
  const bgCol = idx > 0 ? mixHex(prev.bg, cur.bg, sw) : C.graphite;
  const wireOnly = u < 1.6;
  g.fillStyle = wireOnly ? C.graphite : (u < 2.4 ? mixHex(C.graphite, '#0c0c0d', inv(1.6, 2.2, u)) : bgCol);
  g.fillRect(0, 0, W, H);

  // plongée finale dans la chaussure (sortie vers la 3D)
  const dive = E.in3(inv(5.45, 6.0, u));
  const zoom = 1 + 7 * dive;
  const fx = PX + PW * 0.5, fy = PY + PH * 0.33;
  g.save();
  g.translate(fx, fy); g.scale(zoom, zoom); g.translate(-fx, -fy);

  // capture bureau en arrière-plan, comme une profondeur de champ
  if (!wireOnly) {
    const d = im(`screens/ui_${cur.key}_d`, 1400);
    g.save();
    g.globalAlpha = 0.28 * inv(1.6, 2.4, u);
    g.filter = 'blur(10px)';
    cover(g, d, -120, 260, W + 240, 1300, { fx: 0.5 + 0.05 * Math.sin(u) });
    g.filter = 'none';
    g.restore();
  }

  // téléphone : ombre portée + écran
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 80; g.shadowOffsetY = 40;
  g.fillStyle = '#000'; phonePath(g, PX - 10, PY - 10, PW + 20, PH + 20); g.fill();
  g.restore();
  g.save();
  phonePath(g); g.clip();
  g.fillStyle = '#0c0c0d'; g.fillRect(PX, PY, PW, PH);
  if (u >= 1.25) {
    // balayage du rendu : le réel remplace le fil de fer
    const scan = E.inOut(inv(1.3, 1.95, u));
    const sy = PY + PH * scan;
    const drawScreen = (key, offY = 0) => g.drawImage(im(`screens/ui_${key}_m`, 800), PX, PY + offY, PW, PH);
    if (idx > 0 && sw < 1) {
      drawScreen(prev.key, -PH * sw);
      drawScreen(cur.key, PH * (1 - sw));
    } else {
      g.save(); g.beginPath(); g.rect(PX, PY, PW, sy - PY); g.clip(); drawScreen(cur.key); g.restore();
    }
    if (scan < 1) {
      g.fillStyle = C.accent; g.fillRect(PX, sy - 2, PW, 4);
      const gl = g.createLinearGradient(0, sy - 120, 0, sy);
      gl.addColorStop(0, rgba(C.accent, 0)); gl.addColorStop(1, rgba(C.accent, 0.25));
      g.fillStyle = gl; g.fillRect(PX, sy - 120, PW, 120);
    }
  }
  g.restore();
  if (u < 2.0) { g.save(); g.globalAlpha = 1 - inv(1.3, 1.95, u) * 0.9; g.save(); g.beginPath(); g.rect(0, PY + PH * E.inOut(inv(1.3, 1.95, u)), W, H); g.clip(); drawWire(g, u / 1.25); g.restore(); g.restore(); }
  // reflet du verre
  g.save(); phonePath(g); g.clip();
  const rg = g.createLinearGradient(PX, PY, PX + PW, PY + PH);
  rg.addColorStop(0, 'rgba(255,255,255,0.07)'); rg.addColorStop(0.4, 'rgba(255,255,255,0)'); rg.addColorStop(1, 'rgba(255,255,255,0.02)');
  g.fillStyle = rg; g.fillRect(PX, PY, PW, PH);
  g.restore();

  // micro-interaction e-commerce : « Add to bag » (Maison Opale)
  const tapT = 26.2 - T0;
  const tp = inv(tapT - 0.12, tapT + 0.7, u);
  if (cur.key === 'opale' && tp > 0 && tp < 1) {
    const bx = PX + PW * 0.5, by = PY + PH * 0.88;
    const press = Math.exp(-Math.max(0, u - tapT) * 10) * (u >= tapT ? 1 : 0);
    g.save();
    g.fillStyle = `rgba(255,255,255,${0.22 * press})`;
    rrect(g, PX + PW * 0.045, PY + PH * 0.848, PW * 0.91, PH * 0.066, 2); g.fill();
    const rr = 20 + 160 * E.out(inv(tapT, tapT + 0.6, u));
    g.strokeStyle = rgba(C.bone, 0.9 * (1 - inv(tapT, tapT + 0.6, u)) * (u >= tapT ? 1 : 0));
    g.lineWidth = 3; g.beginPath(); g.arc(bx, by, rr, 0, TAU); g.stroke();
    // le doigt (un simple disque, à la manière des prototypes)
    const fa = inv(tapT - 0.12, tapT - 0.02, u) * (1 - inv(tapT + 0.25, tapT + 0.45, u));
    g.fillStyle = `rgba(20,18,16,${0.35 * fa})`;
    g.beginPath(); g.arc(bx + 6, by + 4 - 12 * (1 - press), 34 - 6 * press, 0, TAU); g.fill();
    g.restore();
  }
  g.restore(); // fin du zoom de sortie

  const light = LIGHT[cur.key] && sw > 0.5;
  chapterLabel(g, CH.label, t, T0 + 0.2, CH.end - 0.5, { color: light ? C.ink : C.bone });
  if (u > 1.95) {
    const a0 = cur.at === 0 ? 1.95 : cur.at + 0.15;
    caption(g, cur.cap, u, a0, (SCREENS[idx + 1]?.at ?? 5.45) + 0.05, { color: light ? C.ink : C.bone, y: 216, x: 90, size: 19 });
  }

  p.bloom = 0.12; p.vig = 0.3; p.ca = 1 + 8 * dive; p.zoom = 0.18 * dive; p.center = [fx / W, fy / H];
  p.flash = 0.6 * dive * dive;
}
