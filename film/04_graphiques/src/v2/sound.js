/**
 * 05 — SIDE A. La roue devient un vinyle (même centre, même rayon) :
 * l'aiguille se pose sur la coupe, quatre doubles-croches de craquements,
 * la batterie revient. Puis les pads d'un sampler s'allument au rythme
 * exact de la bande-son (événements kick / snare / hats / 808 du score).
 */
import { W, H, C, E, inv, clamp, lerp, rgba, font, hash1, TAU } from '../lib.js';
import { EV, S16, bt, hit, chap, energyAt } from './util.js';
import { WHEEL } from './car.js';

const CH = chap('sound');
export const span = [CH.start, CH.end];
const T0 = CH.start, T_DRUMS = bt(5, 4), T_PADS = bt(5, 8), T1 = CH.end;
const RPS = 33.333 / 60;

let label = null;
export async function init() {
  // étiquette du disque, dessinée une fois
  const R = 160, S = 2 * R + 8;
  label = document.createElement('canvas'); label.width = S; label.height = S;
  const g = label.getContext('2d');
  g.translate(S / 2, S / 2);
  const lg = g.createRadialGradient(0, 0, 0, 0, 0, R);
  lg.addColorStop(0, '#ff6a3d'); lg.addColorStop(1, C.accent);
  g.fillStyle = lg; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(11,11,12,0.35)'; g.lineWidth = 1.5;
  g.beginPath(); g.arc(0, 0, R - 14, 0, TAU); g.stroke();
  g.fillStyle = C.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  font(g, { size: 38, family: 'display', weight: 800, stretch: 'expanded' });
  g.fillText('NM', 0, -78);
  font(g, { size: 15, family: 'mono', spacing: 4 });
  g.fillText('DESIGN', 0, -44);
  font(g, { size: 30, family: 'serif', italic: true });
  g.fillText('Vol. 01', 0, 62);
  font(g, { size: 12, family: 'mono', spacing: 3 });
  g.fillText('SIDE A · 33⅓', 0, 96);
  // texte circulaire
  font(g, { size: 11, family: 'mono', spacing: 2 });
  const txt = 'CREATIVE UNIVERSE · DESIGN · MOTION · 3D · SOUND · ';
  const r2 = R - 28;
  for (let i = 0; i < txt.length; i++) {
    const a = (i / txt.length) * TAU;
    g.save(); g.rotate(a); g.translate(0, -r2); g.fillText(txt[i], 0, 0); g.restore();
  }
  g.fillStyle = '#0b0b0c'; g.beginPath(); g.arc(0, 0, 9, 0, TAU); g.fill();
}

/* ------------------------------ vinyle ------------------------------ */
function drawVinyl(g, t) {
  const u = t - T0;
  const { x: X, y: Y, r: R } = WHEEL;
  g.fillStyle = '#060607'; g.fillRect(0, 0, W, H);
  // caméra : vue zénithale (raccord avec la roue), puis bascule en plongée quand la batterie revient
  const tl = E.inOut(inv(T_DRUMS - 0.1, T_PADS - 0.05, t));
  g.save();
  g.translate(X, Y - 60 * tl); g.rotate(-0.25 * tl); g.scale(1 + 0.25 * tl, 1 - 0.5 * tl); g.translate(-X, -Y);
  const ang = (u + 0.4) * RPS * TAU;
  const drums = E.out(inv(T_DRUMS, T_DRUMS + 0.5, t));
  const kick = hit(t, EV.kick, 10);

  // plateau / socle
  const bg = g.createRadialGradient(X, Y, R, X, Y, 1300);
  bg.addColorStop(0, '#17171a'); bg.addColorStop(1, '#060607');
  g.fillStyle = bg; g.fillRect(-W, -H, 3 * W, 3 * H);
  // plateau métallique et points stroboscopiques
  g.fillStyle = '#26262a'; g.beginPath(); g.arc(X, Y, R + 26, 0, TAU); g.fill();
  g.save(); g.translate(X, Y); g.rotate(ang);
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * TAU;
    g.fillStyle = i % 2 ? '#3a3a40' : '#4a4a52';
    g.fillRect(Math.cos(a) * (R + 16) - 2, Math.sin(a) * (R + 16) - 2, 4, 4);
  }
  g.restore();
  // lueur rouge de la lampe strobo (en bas à gauche)
  g.save(); g.globalCompositeOperation = 'lighter';
  const sl = g.createRadialGradient(X - R * 0.86, Y + R * 0.86, 0, X - R * 0.86, Y + R * 0.86, 120);
  sl.addColorStop(0, rgba('#ff3a1a', 0.22)); sl.addColorStop(1, rgba('#ff3a1a', 0));
  g.fillStyle = sl; g.fillRect(0, 0, W, H);
  g.restore();

  // disque : sillons
  g.fillStyle = '#070708'; g.beginPath(); g.arc(X, Y, R, 0, TAU); g.fill();
  g.lineWidth = 1;
  for (let r = 172; r < R - 6; r += 2.2) {
    const gap = [258, 320, 384, 436].some((q) => Math.abs(r - q) < 3);
    g.strokeStyle = gap ? 'rgba(255,255,255,0.0)' : `rgba(255,255,255,${0.025 + 0.02 * hash1(Math.floor(r))})`;
    g.beginPath(); g.arc(X, Y, r, 0, TAU); g.stroke();
  }
  // reflets anisotropes fixes (la lumière de la pièce) : la rotation se lit dedans
  g.save();
  g.beginPath(); g.arc(X, Y, R - 4, 0, TAU); g.arc(X, Y, 168, 0, TAU, true); g.clip('evenodd');
  g.globalCompositeOperation = 'lighter';
  const cg = g.createConicGradient(-0.6, X, Y);
  const amp = 0.16 + 0.1 * kick;
  cg.addColorStop(0.0, `rgba(255,255,255,0)`); cg.addColorStop(0.06, `rgba(255,236,220,${amp})`); cg.addColorStop(0.12, 'rgba(255,255,255,0)');
  cg.addColorStop(0.5, 'rgba(255,255,255,0)'); cg.addColorStop(0.56, `rgba(170,200,255,${amp * 0.8})`); cg.addColorStop(0.62, 'rgba(255,255,255,0)');
  cg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = cg; g.fillRect(X - R, Y - R, 2 * R, 2 * R);
  g.restore();
  // étiquette qui tourne
  g.save(); g.translate(X, Y); g.rotate(ang);
  g.drawImage(label, -label.width / 2, -label.height / 2);
  g.restore();
  g.fillStyle = '#bfbfc4'; g.beginPath(); g.arc(X, Y, 6, 0, TAU); g.fill();

  // bras de lecture : posé à la coupe, puis suit le sillon
  const PX = X + 400, PY = Y - 560;                 // pivot
  const lift = 1 - E.out(inv(T0 - 0.2, T0 + 0.06, t));
  const needleA = -0.5 + 0.02 * u;                  // angle du point de lecture sur le disque
  const NX = X + (R - 30) * Math.cos(needleA), NY = Y + (R - 30) * Math.sin(needleA);
  const arm = Math.atan2(NY - PY, NX - PX), L = Math.hypot(NX - PX, NY - PY);
  // ombre
  g.save(); g.translate(PX + 22 + 30 * lift, PY + 30 + 30 * lift); g.rotate(arm);
  g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(-90, -9, L + 90, 18); g.restore();
  g.save(); g.translate(PX, PY); g.rotate(arm);
  const mg = g.createLinearGradient(0, -9, 0, 9);
  mg.addColorStop(0, '#d9d9de'); mg.addColorStop(0.5, '#8a8a92'); mg.addColorStop(1, '#3d3d44');
  g.fillStyle = mg; g.fillRect(-60, -6, L + 60, 12);       // tube
  g.fillStyle = '#2b2b30'; g.fillRect(-130, -22, 70, 44);   // contrepoids
  g.fillStyle = '#18181b'; g.fillRect(L - 20, -16, 64, 32); // coquille
  g.fillStyle = C.accent; g.fillRect(L + 30, -16, 6, 32);   // repère orange
  g.restore();
  g.fillStyle = '#3a3a40'; g.beginPath(); g.arc(PX, PY, 46, 0, TAU); g.fill();
  g.fillStyle = '#9a9aa2'; g.beginPath(); g.arc(PX, PY, 16, 0, TAU); g.fill();

  // la batterie revient : souffle de lumière
  if (drums > 0) {
    g.save(); g.globalCompositeOperation = 'lighter';
    const lg = g.createRadialGradient(X, Y, 0, X, Y, R * 1.4);
    lg.addColorStop(0, rgba(C.accent, 0.12 * kick)); lg.addColorStop(1, rgba(C.accent, 0));
    g.fillStyle = lg; g.fillRect(0, 0, W, H);
    g.restore();
  }
  g.restore();
}

/* ------------------------------ pads ------------------------------ */
const PAD_OF = { kick: [12], b808: [13], snare: [14, 9], hat: [3, 7], bell: [0, 1, 2, 5] };
function padLevels(t) {
  const L = new Array(16).fill(0), col = new Array(16).fill(C.bone);
  const add = (list, pads, decay, c) => {
    list.forEach((e, n) => {
      const d = t - (typeof e === 'number' ? e : e.t);
      if (d < 0 || d > 1.2) return;
      const pi = pads[n % pads.length];
      const v = Math.exp(-d * decay);
      if (v > L[pi]) { L[pi] = v; col[pi] = c; }
    });
  };
  add(EV.kick, PAD_OF.kick, 7, C.accent);
  add(EV.b808, PAD_OF.b808, 5, '#ff8a3c');
  add(EV.snare, PAD_OF.snare, 8, C.bone);
  add(EV.hat, PAD_OF.hat, 14, '#9fb6ff');
  add(EV.bell, PAD_OF.bell, 6, '#ffd2a8');
  return { L, col };
}

function drawPads(g, t) {
  const u = t - T_PADS;
  // fond : la ville la nuit à travers la vitre, floue
  g.fillStyle = '#05060a'; g.fillRect(0, 0, W, H);
  g.save(); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 46; i++) {
    const x = (hash1(i * 3.3) * 1.3 - 0.15) * W + u * 26 * (0.5 + hash1(i)), y = (0.05 + 0.4 * hash1(i * 7.9)) * H;
    const r = 30 + 70 * hash1(i * 1.7);
    const c = ['#ff9a3c', '#9fc4ff', '#ff5a3c', '#ffe0b0'][i % 4];
    const bg = g.createRadialGradient(x, y, 0, x, y, r);
    bg.addColorStop(0, rgba(c, 0.16)); bg.addColorStop(0.7, rgba(c, 0.07)); bg.addColorStop(1, rgba(c, 0));
    g.fillStyle = bg; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  g.restore();
  // plan de travail
  const dg = g.createLinearGradient(0, H * 0.42, 0, H);
  dg.addColorStop(0, '#0e0e10'); dg.addColorStop(1, '#030304');
  g.fillStyle = dg; g.fillRect(0, H * 0.42, W, H);

  // projection : machine posée à plat, vue en plongée, légère dérive de caméra
  const tilt = 0.86 + 0.04 * Math.sin(u * 0.8), F = 1500, Dd = 1700 - 120 * E.out(inv(0, 1.5, u));
  const cx = W / 2 + 40 * Math.sin(u * 0.6), cy = H * 0.6, yaw = -0.12 + 0.05 * u;
  const P = (x, y) => {
    const xr = x * Math.cos(yaw) - y * Math.sin(yaw), yr = x * Math.sin(yaw) + y * Math.cos(yaw);
    const z = Dd - yr * Math.sin(tilt);          // rangées du bas = plus proches
    return [cx + (F * xr) / z, cy + (F * yr * Math.cos(tilt)) / z];
  };
  const poly = (pts, fill) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = fill; g.fill(); };
  // boîtier
  poly([P(-460, -700), P(460, -700), P(460, 560), P(-460, 560)], '#161619');
  poly([P(-460, 560), P(460, 560), P(460, 600), P(-460, 600)], '#0b0b0d');
  // écran OLED + forme d'onde (énergie réelle du morceau)
  poly([P(-400, -640), P(400, -640), P(400, -430), P(-400, -430)], '#050506');
  g.save();
  g.strokeStyle = rgba(C.accent, 0.9); g.lineWidth = 2; g.beginPath();
  for (let i = 0; i <= 120; i++) {
    const x = -380 + (760 * i) / 120;
    const e = energyAt(t - 1.2 + (1.2 * i) / 120);
    const yy = -535 + Math.sin(i * 1.7) * 60 * e;
    const [sx, sy] = P(x, yy); i ? g.lineTo(sx, sy) : g.moveTo(sx, sy);
  }
  g.stroke();
  const [tx, ty] = P(-380, -615);
  font(g, { size: 18, family: 'mono', spacing: 2 }); g.fillStyle = rgba(C.bone, 0.85); g.textBaseline = 'top';
  g.fillText('NM-01 · SIDE A · 152 BPM', tx, ty);
  g.restore();
  // pads 4×4
  const { L, col } = padLevels(t);
  const PS = 190, GAP = 22, X0 = -(4 * PS + 3 * GAP) / 2, Y0 = -360;
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const n = j * 4 + i, x = X0 + i * (PS + GAP), y = Y0 + j * (PS + GAP);
    const lv = L[n];
    const press = 6 * lv;
    poly([P(x, y + press), P(x + PS, y + press), P(x + PS, y + PS + press), P(x, y + PS + press)], lv > 0.02 ? mixCol('#222226', col[n], 0.85 * lv) : '#222226');
    poly([P(x, y + PS + press), P(x + PS, y + PS + press), P(x + PS, y + PS + 10), P(x, y + PS + 10)], '#0c0c0e');
    if (lv > 0.05) {
      const [gx, gy] = P(x + PS / 2, y + PS / 2);
      g.save(); g.globalCompositeOperation = 'lighter';
      const rg = g.createRadialGradient(gx, gy, 0, gx, gy, 260);
      rg.addColorStop(0, rgba(col[n], 0.35 * lv)); rg.addColorStop(1, rgba(col[n], 0));
      g.fillStyle = rg; g.fillRect(gx - 260, gy - 260, 520, 520);
      g.restore();
    }
  }
  // petits numéros de pads
  font(g, { size: 13, family: 'mono' }); g.fillStyle = 'rgba(237,235,229,0.35)';
  for (let n = 0; n < 16; n++) { const [px, py] = P(X0 + (n % 4) * (PS + GAP) + 12, Y0 + Math.floor(n / 4) * (PS + GAP) + 14); g.fillText(String(n + 1).padStart(2, '0'), px, py); }
}
function mixCol(a, b, k) {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
  const m = (s) => Math.round(((A >> s) & 255) + ((((B >> s) & 255) - ((A >> s) & 255)) * clamp(k)));
  return `rgb(${m(16)},${m(8)},${m(0)})`;
}

export async function draw(g, t, p) {
  const kick = hit(t, EV.kick, 12), snare = hit(t, EV.snare, 10);
  if (t < T_PADS) {
    drawVinyl(g, t);
    // la caméra : immobile pendant les craquements, puis poussée quand la batterie revient
    const k = E.out(inv(T_DRUMS, T_PADS, t));
    p.center = [0.5, WHEEL.y / H];
    p.zoom = 0.04 * k * (0.5 + kick);
    p.ca = 1.2 + 2 * kick;
    p.flash = 0.12 * Math.exp(-(t - T0) * 14) + 0.08 * Math.exp(-Math.max(0, t - T_DRUMS) * 12) * (t >= T_DRUMS ? 1 : 0);
  } else {
    drawPads(g, t);
    const cut = Math.exp(-(t - T_PADS) * 16);
    p.zoom = 0.06 * cut + 0.02 * kick;
    p.ca = 1.4 + 5 * cut + 2 * snare;
    p.flash = 0.1 * cut;
  }
  p.bloom = 0.34; p.bloomThr = 0.5; p.vig = 0.44; p.grain = 0.05;
  // sortie : l'image se fige un instant avant l'obturateur (chapitre photo)
  const out = inv(T1 - 0.06, T1, t);
  if (out > 0) { g.fillStyle = `rgba(0,0,0,${out})`; g.fillRect(0, 0, W, H); }
}
