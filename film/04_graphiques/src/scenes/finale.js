/**
 * SIGNATURE. Retour au minimalisme : la tête de lecture devient le premier
 * jambage du N, et le monogramme se trace d'un seul trait continu (comme
 * l'intro du site). NM DESIGN, puis « Ideas into experiences. »
 * Le point orange de l'idée revient se poser au bout du trait.
 */
import { W, H, C, E, inv, clamp, lerp, font, CUE, CHAP, NM_POINTS, strokePartial, polyLength, rgba, TAU } from '../lib.js';

const CH = CHAP.finale;
export const span = [CH.start, CH.end + 0.1];
const S = 3.667, OX = 320, OY = 700, SW = 22;
const [M0, M1] = CUE.monogram;

export function draw(g, t, p) {
  g.fillStyle = C.ink; g.fillRect(0, 0, W, H);
  // la corde pincée : les sommets vibrent sur la dernière note de piano
  const pluck = Math.exp(-Math.max(0, t - 51.4) * 3.2) * (t > 51.4 ? 1 : 0);
  const pts = NM_POINTS.map(([x, y], i) => {
    const v = (i % 2 ? -1 : 1) * Math.sin((t - 51.4) * 28 + i) * 3.2 * pluck * (y === 0 || y === 60 ? 1 : 0.2);
    return [OX + x * S, OY + y * S + v];
  });
  // tracé : le premier jambage existe déjà (c'était la tête de lecture)
  const L = polyLength(NM_POINTS);
  const first = 100 / L;
  const prog = lerp(first, 1, E.inOut3(inv(M0 + 0.05, M1, t)));
  g.strokeStyle = C.bone; g.lineWidth = SW; g.lineJoin = 'miter'; g.lineCap = 'square'; g.miterLimit = 10;
  strokePartial(g, pts, prog);
  // le point de l'idée
  const dp = E.outBack(inv(M1 - 0.05, M1 + 0.4, t));
  if (dp > 0) {
    const [ex, ey] = pts[pts.length - 1];
    const dx = ex + 42, dy = ey - 6;
    const gr = g.createRadialGradient(dx, dy, 0, dx, dy, 70);
    gr.addColorStop(0, rgba(C.accent, 0.4 * dp)); gr.addColorStop(1, rgba(C.accent, 0));
    g.fillStyle = gr; g.fillRect(dx - 70, dy - 70, 140, 140);
    g.fillStyle = C.accent; g.beginPath(); g.arc(dx, dy, 10 * dp, 0, TAU); g.fill();
  }
  // NM DESIGN
  const la = E.out(inv(CUE.logo, CUE.logo + 1.2, t));
  if (la > 0) {
    font(g, { size: 56, family: 'display', weight: 700, stretch: 'expanded', spacing: lerp(40, 19, la) });
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillStyle = rgba(C.bone, la);
    g.fillText('NM DESIGN', W / 2 + 10, 1250);
  }
  // signature
  const sa = E.out(inv(CUE.tagline, CUE.tagline + 1.4, t));
  if (sa > 0) {
    g.save();
    g.filter = `blur(${(1 - sa) * 10}px)`;
    font(g, { size: 64, family: 'serif', italic: true });
    g.textAlign = 'center';
    g.fillStyle = rgba(C.boneDim, sa);
    g.fillText('Ideas into experiences.', W / 2, 1345 + (1 - sa) * 10);
    g.restore();
  }
  // filet + mention, très discrets
  const ma = inv(CUE.tagline + 0.8, CUE.tagline + 1.8, t);
  if (ma > 0) {
    g.fillStyle = rgba(C.bone, 0.18 * ma); g.fillRect(W / 2 - 30, 1415, 60, 2);
    font(g, { size: 18, family: 'mono', spacing: 4 });
    g.textAlign = 'center'; g.fillStyle = rgba(C.fog, 0.9 * ma);
    g.fillText('DIGITAL DESIGN — CREATIVE DEVELOPMENT', W / 2, 1462);
  }
  g.textAlign = 'left';
  const [f0, f1] = CUE.fade_out;
  p.fade = E.inOut(inv(f0, f1, t));
  p.bloom = 0.14; p.vig = 0.3; p.ca = 0.8; p.grain = 0.045;
  p.flash = 0.08 * Math.exp(-Math.max(0, t - CUE.logo) * 6) * (t >= CUE.logo ? 1 : 0);
}
