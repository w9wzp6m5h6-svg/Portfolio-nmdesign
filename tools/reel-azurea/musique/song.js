// AZURÉA — REEL NM DESIGN : bande originale synthétisée à partir de score.js (aucun échantillon, aucun morceau tiers),
// mixée avec la voix off enregistrée par Noah.
//   node song.js            → out/music.wav (musique seule) + out/mix-voix.wav (musique + voix) + out/voix.wav (voix calée)
//   STEMS=1                 → out/stem-*.wav (pré-master)   ·   LUFS=-14 : niveau cible des deux masters
//   VOIX=chemin.wav         → la voix traitée (par défaut ../voix/voix-traitee.wav, produite par voix/traiter-voix.sh)
//   VOIX_DB=4               → la voix au-dessus de la musique, en dB (mesuré en LUFS)
// Direction : ambient cinématographique « prestige ». La musique respire avec la voix : elle s'efface sous chaque phrase
// et lui répond au piano feutré dans chaque silence.
const path = require('path');
const fs = require('fs');
const { SR, Bus, OnePole, reverb, pingpong } = require('./engine/audio/dsp');
const I = require('./engine/audio/instruments');
const MIX = require('./engine/audio/mix');
const sc = require('./score');
const { T, BEAT, DURATION, ev, clock, S, VO_TAKES, voAt } = sc;

const N = Math.ceil(DURATION * SR);
const bus = () => new Bus(N);
const air = bus(), pad = bus(), strings = bus(), bass = bus(), arp = bus(), piano = bus(), drums = bus(), fx = bus(), bells = bus();
const verb = bus(), dly = bus();
const inSec = (t, [a, b]) => t >= a && t < b;
const ramp = (t, t0, t1, v0, v1) => v0 + (v1 - v0) * Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));

// ---------- air : brise de mer (bruit rose filtré, très bas) ----------
air.addMono(I.noiseSweep(13, 260, 900, { q: 0.6, pink: true, seed: 41 }), 0, 0.2);
air.addMono(I.noiseSweep(11, 500, 1500, { q: 0.6, pink: true, seed: 42 }), T(4, 2), 0.13);
air.addMono(I.noiseSweep(7, 300, 700, { q: 0.6, pink: true, seed: 43 }), T(13), 0.14);

// ---------- nappes : le filtre s'ouvre au fil du film ----------
for (const c of sc.chords) {
  if (c.t0 >= DURATION) continue;
  const len = Math.min(c.t1, DURATION) - c.t0;
  let opts, g;
  if (inSec(c.t0, S.introduction)) { opts = { cutoff: 900, attack: 1.4, release: 1.8 }; g = 0.11; }
  else if (inSec(c.t0, S.experience)) { opts = { cutoff: ramp(c.t0, T(2), T(5), 950, 1300), attack: 0.9, release: 1.6 }; g = 0.085; }
  else if (inSec(c.t0, S.vision)) { opts = { cutoff: ramp(c.t0, T(5), T(9), 1300, 2000), attack: 0.6, release: 1.4 }; g = 0.08; }
  else if (inSec(c.t0, S.digital)) { opts = { cutoff: 2100, attack: 0.4, release: 1.3 }; g = 0.075; }
  else { opts = { cutoff: 1400, attack: 0.8, release: 2.6 }; g = c.t0 >= ev.logo ? 0.075 : 0.09; }
  const tail = c.t0 >= ev.logo ? 0 : 0.35;
  for (const n of c.notes) { const { L, R } = I.padNote(n, len + tail, { ...opts, seed: n }); pad.addStereo(L, R, c.t0, g); verb.addStereo(L, R, c.t0, g * 0.5); }
}

// ---------- cordes : chaleur dès l'approche, ampleur sur la vision, envol sur le coucher de soleil ----------
for (const c of sc.chords) {
  if (c.t0 < T(3) || c.t0 >= DURATION) continue;
  const len = Math.min(c.t1, DURATION) - c.t0;
  let g;
  if (inSec(c.t0, S.experience)) g = 0.045;
  else if (inSec(c.t0, S.vision)) g = ramp(c.t0, T(5), T(8), 0.06, 0.11);
  else if (inSec(c.t0, S.digital)) g = 0.075;
  else g = c.t0 >= ev.logo ? 0.08 : 0.1; // signature
  const voices = inSec(c.t0, S.signature) ? c.notes : [c.notes[0], c.notes[c.notes.length - 1]];
  for (const n of voices) {
    const s = I.strings(n, len, { attack: inSec(c.t0, S.signature) ? 1.4 : 0.9, release: c.t0 >= ev.logo ? 2.2 : 0.9, bright: 0.6, seed: n + 7 });
    strings.addStereo(s.L, s.R, c.t0, g); verb.addStereo(s.L, s.R, c.t0, g * 0.7);
  }
}

// ---------- basse : profonde et progressive ----------
const kicks = [];
for (const c of sc.chords) {
  if (c.t0 < ev.bassIn || c.t0 >= ev.logo) continue;
  const root = c.bass + 12;
  if (inSec(c.t0, S.digital)) {
    // pulsation à la noire, ronde et posée (plus de pompe « club »)
    for (let i = 0; i < 4; i++) { const t = c.t0 + i * BEAT; bass.addMono(I.bass(root, BEAT * 0.92, { bright: 0.18, sub: 1, seed: i }), t, i % 2 ? 0.34 : 0.42); }
  } else {
    const g = c.t0 < T(5) ? ramp(c.t0, T(2), T(4), 0.3, 0.5) : 0.52;
    bass.addMono(I.bass(root, (c.t1 - c.t0) * 0.97, { bright: 0.1, sub: 1, seed: 3 }), c.t0, g);
  }
}
bass.addMono(I.bass(sc.m('F2'), DURATION - ev.logo, { bright: 0.08, sub: 1, seed: 5 }), ev.logo, 0.4);

// ---------- arpège : discret, il recule sous la voix ----------
clock.eachStep(2, 13, 8, (t, b, s) => {
  const c = sc.chordAt(t);
  if (!c) return;
  const tones = [...c.notes].sort((a, z) => a - z);
  const order = [0, 2, 1, 3, 2, 1, 3, 2];
  const n = tones[order[s] % tones.length] + 12;
  const digital = inSec(t, S.digital);
  let g = digital ? 0.1 : ramp(t, T(2), T(9), 0.03, 0.08);
  if (voAt(t, 0.25)) g *= 0.45;
  const p = I.pluck(n, { decay: digital ? 0.24 : 0.32, cutoff: digital ? 3000 : ramp(t, T(2), T(9), 1400, 2600), seed: s + b * 8 });
  arp.addMono(p, t, g, s % 2 ? 0.35 : -0.35);
  dly.addMono(p, t, g * 0.5);
  verb.addMono(p, t, g * 0.25);
});

// ---------- piano feutré : il répond à la voix, dans chaque respiration ----------
function feltPiano(midi, dur) {
  const a = I.epiano(midi, dur, { index: 0.42, decay: 2.6 });
  const lp = new OnePole(), lp2 = new OnePole();
  const f = 440 * Math.pow(2, (midi - 69) / 12);
  for (let i = 0; i < a.length; i++) {
    const t = i / SR;
    const rel = t > dur ? Math.max(0, 1 - (t - dur) / 0.6) : 1;
    a[i] = lp2.lp(lp.lp(a[i], 2400), 3200) + 0.35 * Math.sin(2 * Math.PI * f * t) * Math.exp(-t / 1.8) * Math.min(1, t / 0.006) * rel;
  }
  return a;
}
const PIANO = [
  // après « Le luxe ne se raconte pas… »
  [3.125, 'A4', 0.12], [3.75, 'F4', 0.1], [4.375, 'E4', 0.1],
  // après « … l'exceptionnel. »
  [10.0, 'G4', 0.11], [10.625, 'D5', 0.1], [11.25, 'C5', 0.1], [11.875, 'G4', 0.09],
  // entre la Riviera et l'entrée dans le site
  [19.375, 'E5', 0.1], [20.0, 'C5', 0.1], [20.625, 'D5', 0.09], [21.25, 'G4', 0.09],
  // après « … invite au voyage. », puis le coucher de soleil
  [30.0, 'Bb4', 0.11], [30.625, 'A4', 0.1], [31.25, 'F4', 0.1], [31.875, 'D4', 0.09],
  [32.5, 'F4', 0.11], [33.125, 'A4', 0.1], [33.75, 'D5', 0.1],
];
for (const [t, note, g] of PIANO) {
  const p = feltPiano(sc.m(note), 1.6);
  piano.addMono(p, t, g, (sc.m(note) - 66) / 24);
  verb.addMono(p, t, g * 0.55);
  dly.addMono(p, t, g * 0.12);
}

// ---------- rythmique : pulsation discrète, puis groove posé et élégant sur le site ----------
const K = I.kick({ punch: 0.7, tail: 0.5 }), SN = I.clap({ decay: 0.3 }), HC = [I.hat(false, 31), I.hat(false, 32)], HO = I.hat(true, 33), RM = I.rim(1.1, 36);
clock.eachStep(5, 13, 16, (t, b, s) => {
  const vision = b < 9;
  // grosse caisse : 1 temps sur 4 (12,5 s), puis temps 1 et 3 (17,5 s et pendant le site)
  const kickOn = vision ? (b < 7 ? s === 0 : s === 0 || s === 8) : s === 0 || s === 8 || (s === 10 && b % 2 === 1);
  if (kickOn) { drums.addMono(K, t, vision ? 0.5 : 0.6); kicks.push(t); }
  if (!vision && (s === 4 || s === 12)) { drums.addMono(SN, t, 0.13); verb.addMono(SN, t, 0.2); } // claquement doux, très réverbéré
  if (b >= 7 && s % 4 === 2) drums.addMono(HC[(s >> 2) % 2], t, vision ? 0.08 : 0.11, 0.25);
  if (!vision && s === 14 && b % 2 === 1) drums.addMono(HO, t, 0.05, 0.3);
  if (vision && b >= 6 && s === 12) drums.addMono(RM, t, 0.1, -0.2);
});

// ---------- effets, chacun lié à un moment du montage ----------
fx.addMono(I.noiseSweep(ev.riser[1] - ev.riser[0], 220, 6500, { q: 0.9, shape: (x) => x * x * x, pink: true, seed: 50 }), ev.riser[0], 0.28);
fx.addMono(I.subBoom(2.4, 58, 26), ev.siteDrop, 0.5);
drums.addMono(I.crash(51), ev.siteDrop, 0.12, -0.2);
fx.addMono(I.noiseSweep(1.1, 5200, 380, { q: 0.8, pink: true, seed: 52 }), ev.drumsOut - 0.35, 0.16);
fx.addMono(I.subBoom(2.8, 52, 24), ev.logoHit, 0.38);
['F4', 'A4', 'C5', 'E5', 'G5'].forEach((n, i) => {
  const f = 440 * Math.pow(2, (sc.m(n) - 69) / 12);
  const b = I.bell(f, 1.6 + i * 0.25, 1.6, 2.0);
  bells.addMono(b, ev.logoHit + 0.02 + i * 0.07, 0.06, (i - 2) * 0.25);
  verb.addMono(b, ev.logoHit + 0.02 + i * 0.07, 0.08);
  dly.addMono(b, ev.logoHit + 0.02 + i * 0.07, 0.035);
});

// ---------- voix off : prises calées (score.js → VO_TAKES), petite respiration avant, fin naturelle ----------
const VOIX = process.env.VOIX || path.join(__dirname, '..', 'voix', 'voix-traitee.wav');
const voice = bus(), vsend = bus();
const src = MIX.loadAudio(VOIX);
const PRE = 0.08, POST = 0.22;
for (const v of VO_TAKES) {
  const s0 = Math.round((v.src[0] - PRE) * SR), s1 = Math.round((v.src[1] + POST) * SR), d0 = Math.round((v.at - PRE) * SR);
  const fi = Math.round(PRE * SR), fo = Math.round(POST * SR);
  for (let i = 0; i < s1 - s0; i++) {
    const j = d0 + i;
    if (j < 0 || j >= N || s0 + i >= src.n) continue;
    const g = Math.min(1, i / fi) * Math.min(1, (s1 - s0 - i) / fo);
    const x = src.L[s0 + i] * g;
    voice.L[j] += x; voice.R[j] += x; vsend.L[j] += x; vsend.R[j] += x;
  }
}

// ---------- mixage ----------
MIX.sidechain([pad, bass, strings], kicks.filter((t) => t >= ev.siteDrop && t < ev.drumsOut), { depth: 0.22, release: 0.2 });
const stems = {
  air, pad, strings, bass, arp, piano, drums, fx, bells,
  verb: reverb(verb, { room: 0.9, damp: 0.35 }),
  dly: pingpong(dly, BEAT * 0.75, 0.38, 3000),
};
const GAIN = { air: 0.75, pad: 3.3, strings: 2.8, bass: 0.55, arp: 1.9, piano: 2.2, drums: 0.42, fx: 0.9, bells: 1.4, verb: 1, dly: 0.9 };
const out = path.join(__dirname, 'out');
fs.mkdirSync(out, { recursive: true });
const music = MIX.mixdown(stems, GAIN, { stemDir: process.env.STEMS ? out : null });
MIX.highpass(music, 24);
MIX.fadeOut(music, DURATION - 1.1, DURATION);
const target = process.env.LUFS ? parseFloat(process.env.LUFS) : null;
// niveau de la voix : VOIX_DB (4 dB par défaut) au-dessus de la musique, mesurés en LUFS ;
// avec la musique baissée d'environ 4 dB sous chaque phrase, la voix passe ~8 dB devant.
const VOIX_DB = parseFloat(process.env.VOIX_DB || '4');
const Lmus = MIX.lufs(music), Lvox = MIX.lufs(voice);
{
  const k = Math.pow(10, (Lmus + VOIX_DB - Lvox) / 20);
  for (let i = 0; i < N; i++) { voice.L[i] *= k; voice.R[i] *= k; vsend.L[i] *= k; vsend.R[i] *= k; }
}
const vverb = reverb(vsend, { room: 0.62, damp: 0.5, predelay: 0.02, hp: 250, lp: 7000 });
const copy = (b) => { const c = new Bus(b.n); c.L.set(b.L); c.R.set(b.R); return c; };

// 1) musique seule (version sans voix off)
const musicOnly = copy(music);
const M1 = MIX.master(musicOnly, parseFloat(process.env.DRIVE || '0.8'), undefined, { lufs: target });
MIX.writeWav(path.join(out, 'music.wav'), musicOnly);

// 2) musique + voix : la musique s'efface de ~4 dB sous chaque phrase, la voix garde sa propre réverbération
const withVoice = copy(music);
// seuil relatif à la voix : la musique est entièrement baissée dès que la voix dépasse 20 % de sa crête
let vpk = 0; for (let i = 0; i < N; i++) vpk = Math.max(vpk, Math.abs(voice.L[i]));
const duckThr = 0.2 * vpk;
MIX.duck([withVoice], voice, { depth: 0.37, attack: 0.05, release: 0.42, threshold: duckThr });
const VVERB = 0.16;
// mesure, phrase par phrase, de l'écart entre la voix et la musique baissée (même échelle, avant master)
const slice = (b, t0, t1) => { const a = Math.round(t0 * SR), z = Math.round(t1 * SR), o = new Bus(z - a); o.L.set(b.L.subarray(a, z)); o.R.set(b.R.subarray(a, z)); return o; };
const ecarts = VO_TAKES.map((v) => { const t0 = v.at, t1 = v.at + Math.max(0.45, v.src[1] - v.src[0]); const lv = MIX.lufs(slice(voice, t0, t1)), lm = MIX.lufs(slice(withVoice, t0, t1)); return `${v.id} ${t0.toFixed(2)}s voix ${lv.toFixed(1)} / musique ${lm.toFixed(1)} → +${(lv - lm).toFixed(1)} dB`; });
for (let i = 0; i < N; i++) {
  withVoice.L[i] += voice.L[i] + vverb.L[i] * VVERB;
  withVoice.R[i] += voice.R[i] + vverb.R[i] * VVERB;
}
const M2 = MIX.master(withVoice, parseFloat(process.env.DRIVE || '0.8'), undefined, { lufs: target });
MIX.writeWav(path.join(out, 'mix-voix.wav'), withVoice);

// 3) la voix calée seule (avec sa réverbération), ramenée à -16 LUFS : prête à poser dans un logiciel de montage
const vOnly = new Bus(N);
for (let i = 0; i < N; i++) { vOnly.L[i] = voice.L[i] + vverb.L[i] * VVERB; vOnly.R[i] = voice.R[i] + vverb.R[i] * VVERB; }
{ const k = Math.pow(10, (-16 - MIX.lufs(vOnly)) / 20); for (let i = 0; i < N; i++) { vOnly.L[i] *= k; vOnly.R[i] *= k; } }
MIX.writeWav(path.join(out, 'voix.wav'), vOnly);
console.log(ecarts.join('\n'));
console.log(`musique avant master ${Lmus.toFixed(1)} LUFS · voix posée à +${VOIX_DB} dB · seuil du ducking ${duckThr.toFixed(3)}`);
console.log(`wrote out/music.wav (${M1.lufs.toFixed(1)} LUFS, drive ${M1.drive.toFixed(2)}), out/mix-voix.wav (${M2.lufs.toFixed(1)} LUFS, drive ${M2.drive.toFixed(2)}), out/voix.wav`);
