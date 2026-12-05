// AZURÉA — REEL NM DESIGN : bande originale synthétisée à partir de score.js (aucun échantillon, aucun morceau tiers).
//   node song.js            → out/music.wav      (STEMS=1 : out/stem-*.wav ; LUFS=-14 : niveau cible)
// Ambient électronique cinématographique : nappe atmosphérique, basse profonde et progressive,
// montée pendant les plans du yacht, groove immersif pendant le site, conclusion sur un accord tenu.
const path = require('path');
const { SR, Bus, reverb, pingpong } = require('./engine/audio/dsp');
const I = require('./engine/audio/instruments');
const MIX = require('./engine/audio/mix');
const sc = require('./score');
const { T, BEAT, DURATION, ev, clock, S } = sc;

const N = Math.ceil(DURATION * SR);
const bus = () => new Bus(N);
const air = bus(), pad = bus(), strings = bus(), bass = bus(), arp = bus(), drums = bus(), fx = bus(), bells = bus();
const verb = bus(), dly = bus();
const inSec = (t, [a, b]) => t >= a && t < b;
const ramp = (t, t0, t1, v0, v1) => v0 + (v1 - v0) * Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));

// ---------- air : brise de mer (bruit rose filtré, très bas) ----------
air.addMono(I.noiseSweep(13, 260, 900, { q: 0.6, pink: true, seed: 41 }), 0, 0.22);
air.addMono(I.noiseSweep(11, 500, 1500, { q: 0.6, pink: true, seed: 42 }), T(4, 2), 0.16);
air.addMono(I.noiseSweep(7, 300, 700, { q: 0.6, pink: true, seed: 43 }), T(13), 0.16);

// ---------- nappes : le filtre s'ouvre au fil du film ----------
for (const c of sc.chords) {
  if (c.t0 >= DURATION) continue;
  const len = Math.min(c.t1, DURATION) - c.t0;
  let opts, g;
  if (inSec(c.t0, S.introduction)) { opts = { cutoff: 900, attack: 1.4, release: 1.8 }; g = 0.11; }
  else if (inSec(c.t0, S.experience)) { opts = { cutoff: ramp(c.t0, T(2), T(5), 950, 1400), attack: 0.9, release: 1.6 }; g = 0.085; }
  else if (inSec(c.t0, S.vision)) { opts = { cutoff: ramp(c.t0, T(5), T(9), 1500, 2300), attack: 0.6, release: 1.4 }; g = 0.08; }
  else if (inSec(c.t0, S.digital)) { opts = { cutoff: 2600, attack: 0.25, release: 1.2 }; g = 0.075; }
  else { opts = { cutoff: 1600, attack: 0.8, release: 2.6 }; g = 0.09; }
  const tail = c.t0 >= ev.logo ? 0 : 0.35; // léger chevauchement entre accords
  for (const n of c.notes) { const { L, R } = I.padNote(n, len + tail, { ...opts, seed: n }); pad.addStereo(L, R, c.t0, g); verb.addStereo(L, R, c.t0, g * 0.5); }
}

// ---------- cordes : nappe grave qui gonfle pendant la vision ----------
for (const c of sc.chords) {
  if (!(inSec(c.t0, S.vision) || inSec(c.t0, S.digital))) continue;
  const len = c.t1 - c.t0;
  const g = inSec(c.t0, S.vision) ? ramp(c.t0, T(5), T(8), 0.05, 0.11) : 0.08;
  for (const n of [c.notes[0], c.notes[c.notes.length - 1]]) { const s = I.strings(n, len, { attack: 0.9, release: 0.9, bright: 0.7, seed: n + 7 }); strings.addStereo(s.L, s.R, c.t0, g); verb.addStereo(s.L, s.R, c.t0, g * 0.6); }
}

// ---------- basse : profonde et progressive ----------
const kicks = [];
for (const c of sc.chords) {
  if (c.t0 < ev.bassIn || c.t0 >= ev.logo) continue;
  const root = c.bass + 12;
  if (inSec(c.t0, S.digital)) {
    // pulsations à la croche, compressées par la grosse caisse
    for (let i = 0; i < 8; i++) { const t = c.t0 + i * BEAT / 2; bass.addMono(I.bass(i % 2 ? root + 12 : root, BEAT / 2 * 0.85, { bright: 0.35, sub: 0.9, seed: i }), t, 0.42); }
  } else {
    const g = c.t0 < T(5) ? ramp(c.t0, T(2), T(4), 0.3, 0.5) : 0.55;
    bass.addMono(I.bass(root, (c.t1 - c.t0) * 0.97, { bright: 0.12, sub: 1, seed: 3 }), c.t0, g);
  }
}
// note finale tenue sous le logo
bass.addMono(I.bass(sc.m('F2'), DURATION - ev.logo, { bright: 0.1, sub: 1, seed: 5 }), ev.logo, 0.42);

// ---------- arpège : discret à l'entrée du yacht, plus présent sur le site ----------
clock.eachStep(2, 13, 8, (t, b, s) => {
  const c = sc.chordAt(t);
  if (!c) return;
  const tones = [...c.notes].sort((a, z) => a - z);
  const order = [0, 2, 1, 3, 2, 1, 3, 2];
  const n = tones[order[s] % tones.length] + 12;
  const digital = inSec(t, S.digital);
  const g = digital ? 0.12 : ramp(t, T(2), T(9), 0.035, 0.09);
  const p = I.pluck(n, { decay: digital ? 0.22 : 0.3, cutoff: digital ? 3600 : ramp(t, T(2), T(9), 1500, 3000), seed: s + b * 8 });
  arp.addMono(p, t, g, s % 2 ? 0.35 : -0.35);
  dly.addMono(p, t, g * 0.5);
  verb.addMono(p, t, g * 0.25);
});

// ---------- rythmique : pulsation discrète, puis groove immersif ----------
const K = I.kick({ punch: 0.8, tail: 0.45 }), CL = I.clap({ decay: 0.22 }), HC = [I.hat(false, 31), I.hat(false, 32)], HO = I.hat(true, 33), SH = [I.shaker(1, 34), I.shaker(1, 35)], RM = I.rim(1.1, 36);
clock.eachStep(5, 13, 16, (t, b, s) => {
  const vision = b < 9;
  // grosse caisse : 1 temps sur 4 (12,5 s), puis temps 1 et 3 (17,5 s), puis à chaque temps sur le site
  const kickOn = vision ? (b < 7 ? s === 0 : s === 0 || s === 8) : s % 4 === 0;
  if (kickOn) { drums.addMono(K, t, vision ? 0.55 : 0.7); kicks.push(t); }
  if (!vision && (s === 4 || s === 12)) { drums.addMono(CL, t, 0.28); verb.addMono(CL, t, 0.22); }
  if (b >= 7 && s % 4 === 2) drums.addMono(HC[(s >> 2) % 2], t, vision ? 0.1 : 0.16, 0.25);
  if (!vision && s % 2 === 1) drums.addMono(SH[s % 2], t, 0.07, -0.3);
  if (!vision && s === 14) drums.addMono(HO, t, 0.07, 0.3);
  if (vision && b >= 6 && s === 12) drums.addMono(RM, t, 0.12, -0.2);
});

// ---------- effets, chacun lié à un moment du montage ----------
fx.addMono(I.noiseSweep(ev.riser[1] - ev.riser[0], 220, 7000, { q: 0.9, shape: (x) => x * x * x, pink: true, seed: 50 }), ev.riser[0], 0.32); // montée vers le site
fx.addMono(I.subBoom(2.4, 58, 26), ev.siteDrop, 0.55);                                                                                       // entrée dans le site
drums.addMono(I.crash(51), ev.siteDrop, 0.16, -0.2);
fx.addMono(I.noiseSweep(1.1, 5200, 380, { q: 0.8, pink: true, seed: 52 }), ev.drumsOut - 0.35, 0.18);                                       // souffle vers le coucher de soleil
fx.addMono(I.subBoom(2.8, 52, 24), ev.logo, 0.42);                                                                                           // le logo se pose
// accord de cloches sur le logo (fa majeur 9)
['F4', 'A4', 'C5', 'E5', 'G5'].forEach((n, i) => {
  const f = 440 * Math.pow(2, (sc.m(n) - 69) / 12);
  const b = I.bell(f, 1.6 + i * 0.25, 1.6, 2.0);
  bells.addMono(b, ev.logo + 0.06 + i * 0.07, 0.08, (i - 2) * 0.25);
  verb.addMono(b, ev.logo + 0.06 + i * 0.07, 0.09);
  dly.addMono(b, ev.logo + 0.06 + i * 0.07, 0.04);
});

// ---------- mixage ----------
MIX.sidechain([pad, bass, strings], kicks.filter((t) => t >= ev.siteDrop && t < ev.drumsOut), { depth: 0.35, release: 0.16 });
const stems = {
  air, pad, strings, bass, arp, drums, fx, bells,
  verb: reverb(verb, { room: 0.9, damp: 0.35 }),
  dly: pingpong(dly, BEAT * 0.75, 0.42, 3200),
};
const GAIN = { air: 0.75, pad: 3.3, strings: 2.8, bass: 0.55, arp: 1.9, drums: 0.4, fx: 0.9, bells: 1.4, verb: 1, dly: 0.9 };
const out = path.join(__dirname, 'out');
const mix = MIX.mixdown(stems, GAIN, { stemDir: process.env.STEMS ? out : null });
MIX.highpass(mix, 24);
MIX.fadeOut(mix, DURATION - 1.4, DURATION);
const M = MIX.master(mix, parseFloat(process.env.DRIVE || '0.8'), undefined, { lufs: process.env.LUFS ? parseFloat(process.env.LUFS) : null });
MIX.writeWav(path.join(out, 'music.wav'), mix);
console.log(`wrote out/music.wav (${DURATION.toFixed(2)}s${M.lufs !== undefined ? `, ${M.lufs.toFixed(1)} LUFS at drive ${M.drive.toFixed(2)}` : ''})`);
