/**
 * Écrit le montage au format EDL (CMX 3600, 30 i/s) à partir de timeline.json : importable dans
 * DaVinci Resolve, Premiere Pro ou Final Cut (via un convertisseur), avec les rushes de 04_projet/rushes-prepares.
 *   node fabrique-edl.mjs > montage-azurea-reel.edl
 */
import { readFileSync } from 'node:fs';
const TL = JSON.parse(readFileSync(new URL('./timeline.json', import.meta.url)));
const FPS = TL.FPS;
const XF = { 'p2-approche': 0.5, 'p3-yacht': 0.04, 'p4-orbite': 0.4, 'p5-reflets': 0.5, 'p6-vers-site': 0.6 }; // = prepare-plans.mjs
const FOLD = 21.0; // le film se replie dans l'écran du téléphone (compositor.html)
const f = (t) => Math.round(t * FPS);
const tc = (n, base = 0) => { n += base * 3600 * FPS; const ff = n % FPS, s = Math.floor(n / FPS); return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60, ff].map((x) => String(x).padStart(2, '0')).join(':'); };
const REC = 1; // la timeline commence à 01:00:00:00
const lines = ['TITLE: AZUREA REEL NM DESIGN (CONCEPT FICTIF)', 'FCM: NON-DROP FRAME', ''];
let ev = 0;
const reel = (id) => id.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
const row = (n, r, track, tr, dur, sIn, sOut, rIn, rOut) => `${String(n).padStart(3, '0')}  ${r.padEnd(8)} ${track.padEnd(5)} ${tr.padEnd(4)} ${dur ? String(dur).padStart(3, '0') : '   '} ${tc(sIn)} ${tc(sOut)} ${tc(rIn, REC)} ${tc(rOut, REC)}`;
const shots = TL.SHOTS.filter((s) => s.src.endsWith('.mp4') && s.t0 < FOLD);
let prev = null, prevLen = 0; // prevLen : image de sortie du plan précédent dans son rush
for (const s of shots) {
  ev += 1;
  const rIn = f(s.t0), rOut = f(Math.min(s.t1, FOLD));
  const file = `${s.id}.mp4`;
  if (!prev) { // ouverture (le fondu depuis le noir de 1,1 s est à ajouter dans le logiciel : voir LISEZMOI)
    lines.push(row(ev, reel(s.id), 'V', 'C', 0, 0, rOut - rIn, rIn, rOut));
  } else {
    const d = f(XF[s.id] || 0);
    if (d > 1) { // fondu enchaîné : ligne de sortie du plan précédent, puis entrée du nouveau plan
      lines.push(row(ev, reel(prev.id), 'V', 'C', 0, prevLen, prevLen, rIn, rIn));
      lines.push(row(ev, reel(s.id), 'V', 'D', d, 0, rOut - rIn, rIn, rOut));
    } else lines.push(row(ev, reel(s.id), 'V', 'C', 0, 0, rOut - rIn, rIn, rOut)); // coupe franche
  }
  lines.push(...(prev && f(XF[s.id] || 0) > 1 ? [`* FROM CLIP NAME: ${prev.id}.mp4`, `* TO CLIP NAME: ${file}`] : [`* FROM CLIP NAME: ${file}`]), '');
  prev = s; prevLen = rOut - rIn;
}
ev += 1;
const COMPO = 'p7-p9-ecran-et-signature-sans-titres.mp4';
lines.push(row(ev, 'P7P9', 'V', 'C', 0, 0, f(TL.DURATION - FOLD), f(FOLD), f(TL.DURATION)));
lines.push(`* FROM CLIP NAME: ${COMPO}`, '* le film se replie dans le telephone, le site Azurea, le coucher de soleil, le logo NM Design', '');
ev += 1;
lines.push(row(ev, 'MUSIQUE', 'AA', 'C', 0, 0, f(TL.DURATION), 0, f(TL.DURATION)));
lines.push('* FROM CLIP NAME: musique-mix-final.wav', '');
process.stdout.write(lines.join('\r\n'));
