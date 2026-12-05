/**
 * Prépare les plans du Reel depuis les rushes originaux (jamais modifiés) :
 * recadrage 9:16, vitesse, étalonnage, poignées pour les fondus, puis assemblage.
 *   node prepare-plans.mjs <dossier-des-originaux>                 → plans/   (1080 × 1920)
 *   RES=2160 PLANS=plans4k node prepare-plans.mjs <originaux>       → plans4k/ (2160 × 3840, master 4K)
 * Sortie : <id>.mp4 (30 i/s) ; sequence-a.mp4 (0–22,5 s) ; sequence-b.mp4 (horizon)
 * Mêmes recadrages, vitesses, étalonnage et fondus quelle que soit la résolution : seul le nombre de pixels change.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const SRC = process.argv[2];
const TL = JSON.parse(readFileSync(new URL('./timeline.json', import.meta.url)));
const OUT = new URL(`./${process.env.PLANS || 'plans'}/`, import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const W = Number(process.env.RES || 1080), H = Math.round((W * 16) / 9), FPS = TL.FPS;

// Étalonnage : bleus méditerranéens profonds, blancs légèrement chauds, dorés subtils, noirs propres.
const GRADE = {
  riviera: 'eq=contrast=1.05:saturation=1.05:gamma=0.98,colorbalance=rs=-0.02:bs=0.04:bm=0.01:rh=0.035:gh=0.015:bh=-0.03',
  monaco: 'eq=contrast=1.06:saturation=1.06:gamma=0.98,colorbalance=rs=-0.02:bs=0.03:rh=0.045:gh=0.02:bh=-0.035',
  nuit: 'colorbalance=rs=-0.07:gs=-0.04:bs=0.08:rm=-0.04:gm=-0.03:bm=0.05:rh=0.02:bh=0.01,eq=contrast=1.06:saturation=0.9:brightness=-0.015:gamma=0.97',
  azurea: 'colorbalance=rs=-0.10:gs=-0.05:bs=0.10:rm=-0.06:gm=-0.05:bm=0.07:rh=0.02:bh=0.02,eq=contrast=1.06:saturation=0.88:brightness=-0.02:gamma=0.96',
  horizon: 'eq=contrast=1.04:saturation=1.03,colorbalance=rh=0.02:bh=-0.02',
};
const gradeOf = { 'p1-monaco': 'monaco', 'p2-approche': 'riviera', 'p3-yacht': 'nuit', 'p4-orbite': 'riviera', 'p5-reflets': 'riviera', 'p6-vers-site': 'azurea', 'p8-horizon': 'horizon' };
// fondus enchaînés (s) à l'entrée de chaque plan ; 0 = coupe franche
const XF = { 'p2-approche': 0.5, 'p3-yacht': 0.04, 'p4-orbite': 0.4, 'p5-reflets': 0.5, 'p6-vers-site': 0.6 };

const probe = (f) => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'json', f])).streams[0];
const ff = (args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });

const shots = TL.SHOTS.filter((s) => s.src.endsWith('.mp4'));
const next = (s) => shots[shots.indexOf(s) + 1];
for (const s of shots) {
  const file = join(SRC, s.src);
  const { width, height } = probe(file);
  const handle = s.id === 'p8-horizon' ? 0.7 : (next(s) && next(s).t0 === s.t1 ? (XF[next(s).id] || 0) : 0);
  const dur = s.t1 - s.t0 + handle;
  let crop;
  if (width / height > 9 / 16) { // paysage → 9:16 au centre choisi
    const cw = Math.round((height * 9) / 16 / 2) * 2;
    const x = Math.max(0, Math.min(width - cw, Math.round(s.cx * width - cw / 2)));
    crop = `crop=${cw}:${height}:${x}:0,`;
  } else crop = '';
  const vf = `setpts=(PTS-STARTPTS)/${s.speed},fps=${FPS},${crop}scale=${W}:${H}:flags=lanczos,${GRADE[gradeOf[s.id]]},vignette=angle=PI/6,trim=duration=${dur.toFixed(3)},setpts=PTS-STARTPTS,format=yuv420p`;
  ff(['-ss', String(s.in), '-t', String((dur * s.speed + 0.5).toFixed(3)), '-i', file, '-vf', vf, '-an', '-c:v', 'libx264', '-preset', 'fast', '-crf', '12', '-g', '15', join(OUT, `${s.id}.mp4`)]);
  console.log(`✓ ${s.id}  ${width}×${height} → ${W}×${H}  ${dur.toFixed(2)} s  (vitesse ${s.speed}, étalonnage ${gradeOf[s.id]})`);
}

// séquence A : du plan 1 au plan 6, fondus aux bons temps du minutage
const seqA = shots.filter((s) => s.t1 <= TL.SHOTS.find((x) => x.id === 'p7-site').t0);
const inputs = seqA.flatMap((s) => ['-i', join(OUT, `${s.id}.mp4`)]);
let graph = '', last = '[0:v]';
seqA.slice(1).forEach((s, i) => {
  const d = XF[s.id] || 0.04;
  const o = `[x${i}]`;
  graph += `${last}[${i + 1}:v]xfade=transition=fade:duration=${d}:offset=${s.t0.toFixed(3)}${o};`;
  last = o;
});
graph += `${last}format=yuv420p[v]`;
// GOP court : le compositeur se positionne image par image dans cette séquence
ff([...inputs, '-filter_complex', graph, '-map', '[v]', '-c:v', 'libx264', '-preset', 'medium', '-crf', '14', '-g', '6', '-bf', '0', join(OUT, 'sequence-a.mp4')]);
ff(['-i', join(OUT, 'p8-horizon.mp4'), '-c:v', 'libx264', '-preset', 'medium', '-crf', '14', '-g', '6', '-bf', '0', join(OUT, 'sequence-b.mp4')]);
console.log('✓ séquences A et B assemblées');
