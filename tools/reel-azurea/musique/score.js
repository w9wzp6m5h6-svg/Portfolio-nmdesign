// AZURÉA — REEL NM DESIGN : la partition unique (musique ET image).
// Tempo 96 BPM : 1 temps = 0,625 s, 1 mesure = 2,5 s. Chaque coupe tombe sur une mesure.
// La musique (song.js) et le montage (../reel/compositor.html) lisent CE fichier : rien n'est minuté deux fois.
(function () {
  const node = typeof require !== 'undefined';
  const U = node ? require('./engine/util') : globalThis.U;
  const MU = node ? require('./engine/music') : globalThis.MUSIC;
  const { m, makeClock, makeChords } = MU;

  const FPS = 30;
  const FORMAT = U.pickFormat('9:16');
  const [W, H] = U.formatSize(FORMAT);
  const clock = makeClock({ bpm: 96, offset: 0 });
  const { T, BEAT } = clock; // T(mesure, temps)
  const DURATION = 38;

  // ---------- séquences du brief ----------
  const S = {
    introduction: [0, T(2)],          // 0 – 5 s    Monaco, musique seule
    experience: [T(2), T(5)],         // 5 – 12,5 s approche du yacht, la basse entre
    vision: [T(5), T(9)],             // 12,5 – 22,5 s navigation, montée, entrée dans le digital
    digital: [T(9), T(13)],           // 22,5 – 32,5 s le site, musique la plus immersive
    signature: [T(13), DURATION],     // 32,5 – 38 s coucher de soleil, logo
  };

  // ---------- plans (sources Pexels, voir ../reel/README.md) ----------
  // src : fichier préparé dans ../reel/plans ; in : entrée dans le rush (s) ; speed : vitesse ; cx : centre du recadrage 9:16
  const SHOTS = [
    { id: 'p1-monaco', t0: 0, t1: T(2), src: 'pexels-12890562-monaco-baie.mp4', in: 12.5, speed: 1, cx: 0.58 },
    { id: 'p2-approche', t0: T(2), t1: T(3, 2), src: 'pexels-12084777-voilier-orbite.mp4', in: 0.8, speed: 1, cx: 0.71 },
    { id: 'p3-yacht', t0: T(3, 2), t1: T(5), src: 'pexels-13525313-yacht-moteur.mp4', in: 2.0, speed: 0.5, cx: 0.52 },
    { id: 'p4-orbite', t0: T(5), t1: T(6, 2), src: 'pexels-12084777-voilier-orbite.mp4', in: 5.8, speed: 1, cx: 0.69 },
    { id: 'p5-reflets', t0: T(6, 2), t1: T(8), src: 'pexels-12084777-voilier-orbite.mp4', in: 10.2, speed: 1, cx: 0.57 },
    { id: 'p6-vers-site', t0: T(8), t1: T(9), src: 'pexels-13525313-yacht-moteur.mp4', in: 5.0, speed: 0.5, cx: 0.52, grade: 'azurea' },
    { id: 'p7-site', t0: T(9), t1: T(13), src: 'site' },
    { id: 'p8-horizon', t0: T(13), t1: T(14), src: 'pexels-15749384-coucher-soleil.mp4', in: 1.0, speed: 1, cx: 0.5 },
    { id: 'p9-signature', t0: T(14), t1: DURATION, src: 'logo' },
  ];

  // ---------- textes à l'écran : rares, minimalistes ----------
  const TEXTS = [
    { t0: 1.2, t1: 4.4, kicker: 'Monaco', text: 'French Riviera' },
    { t0: T(5) + 0.6, t1: T(6, 2) - 0.2, kicker: 'Azuréa', text: 'Yacht charter experience' },
    { t0: T(9) + 0.6, t1: T(13) - 0.4, label: 'Azuréa Yachting — concept NM Design' },
    { t0: T(13) + 0.5, t1: T(14) - 0.2, text: 'Beyond the horizon' },
  ];

  // ---------- voix off de Noah (enregistrement fourni, une seule prise de 38,9 s) ----------
  // src : début/fin de la phrase dans l'enregistrement (bruits de bouche exclus) ; at : premier mot dans le Reel.
  // Calages : « l'ex-ceptionnel » sur l'apparition du yacht (8,75 s) ; « inspirée » sur le plan des reflets (16,25 s) ;
  // « chaque détail » quand la fiche s'ouvre (27,7 s) ; « NM Design. » juste avant le tracé du logo (35,4 s).
  const VO_TAKES = [
    { id: 'p1', src: [0.72, 2.00], at: 1.25 },
    { id: 'p2', src: [5.79, 9.34], at: 6.00 },
    { id: 'p3', src: [13.38, 18.79], at: 13.25 },
    { id: 'p4', src: [23.59, 29.41], at: 23.60 },
    { id: 'p5a', src: [33.74, 34.58], at: 34.30 },
    { id: 'p5b', src: [34.72, 36.71], at: 35.55 },
  ];
  // sous-titres (texte du brief), calés sur la voix
  const VO = [ // sous-titres calés sur la voix enregistrée, coupés à ses respirations
    { bloc: 1, at: 1.15, end: 3.6, text: 'Le luxe ne se raconte pas…' },
    { bloc: 1, at: 5.9, end: 7.3, text: 'Il se découvre, au fil de l’eau,' },
    { bloc: 1, at: 7.32, end: 10.0, text: 'là où la Méditerranée rencontre l’exceptionnel.' },
    { bloc: 2, at: 13.15, end: 16.12, text: 'J’ai imaginé une expérience dédiée à la location de yachts de prestige,' },
    { bloc: 2, at: 16.14, end: 19.1, text: 'inspirée par l’élégance de la Riviera.' },
    { bloc: 2, at: 23.5, end: 27.25, text: 'Un univers digital où chaque embarcation possède son histoire,' },
    { bloc: 2, at: 27.27, end: 29.9, text: 'où chaque détail invite au voyage.' },
    { bloc: 3, at: 34.2, end: 35.35, text: 'NM Design.' },
    { bloc: 3, at: 35.45, end: 37.9, text: 'L’expérience commence bien avant le départ.' },
  ];
  const voAt = (t, pad = 0.12) => VO_TAKES.some((v) => t >= v.at - pad && t < v.at + (v.src[1] - v.src[0]) + pad);

  // ---------- harmonie (ré mineur, couleurs de neuvième) ----------
  const { chords, chordAt } = makeChords(clock, {
    Dm9: { notes: ['F3', 'A3', 'C4', 'E4'], bass: 'D2' },
    Bbmaj7: { notes: ['F3', 'A3', 'D4'], bass: 'Bb1' },
    Fmaj7: { notes: ['E3', 'A3', 'C4', 'F4'], bass: 'F1' },
    Csus2: { notes: ['G3', 'C4', 'D4'], bass: 'C2' },
    Gm9: { notes: ['F3', 'Bb3', 'D4', 'A4'], bass: 'G1' },
    Fmaj9: { notes: ['E3', 'A3', 'C4', 'G4'], bass: 'F1' },
  }, [
    [0, 0, 4, 'Dm9'], [1, 0, 4, 'Dm9'],
    [2, 0, 4, 'Bbmaj7'], [3, 0, 4, 'Fmaj7'], [4, 0, 4, 'Csus2'],
    [5, 0, 4, 'Dm9'], [6, 0, 4, 'Bbmaj7'], [7, 0, 4, 'Fmaj7'], [8, 0, 4, 'Csus2'],
    [9, 0, 4, 'Dm9'], [10, 0, 4, 'Bbmaj7'], [11, 0, 4, 'Fmaj7'], [12, 0, 4, 'Gm9'],
    [13, 0, 4, 'Bbmaj7'], [14, 0, 4, 'Fmaj9'], [15, 0, 4, 'Fmaj9'],
  ]);

  const ev = {
    bassIn: T(2),        // la basse grave entre avec le premier plan du yacht
    kickIn: T(5),        // pulsation discrète
    hatsIn: T(7),
    riser: [T(7, 2), T(9)],
    siteDrop: T(9),      // entrée dans le site : impact sourd
    drumsOut: T(13),     // le coucher de soleil : la rythmique s'efface
    logo: T(14),         // apparition du logo
    logoHit: 35.4,       // le monogramme se trace : cloches + impact, juste après « NM Design. »
  };

  const markers = {
    bassIn: { t: ev.bassIn, sync: 'a' },
    kickIn: { t: ev.kickIn, sync: 'a' },
    siteDrop: { t: ev.siteDrop, sync: 'av' },
    horizon: { t: ev.drumsOut, sync: 'av' },
    logo: { t: ev.logoHit, sync: 'av' },
  };

  const SCORE = { FPS, FORMAT, W, H, DURATION, clock, T, BEAT, S, m, chords, chordAt, ev, markers, SHOTS, TEXTS, VO, VO_TAKES, voAt };
  if (node) module.exports = SCORE; else globalThis.SCORE = SCORE;
})();
