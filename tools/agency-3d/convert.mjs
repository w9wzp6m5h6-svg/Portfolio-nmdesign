/**
 * Précalcul Blender → images du site.
 *
 * Lit les fichiers maîtres de bake.py (PNG RGBA, tools/agency-3d/build/) et écrit dans
 * nm-agency/public/media/studio/bake/ les images lues par src/studio/surfaces.js, en 1024 et 512 px de large :
 *   <surface>-ombres-<taille>.webp     R diffuseur (plateau) · G diffuseur (plateau + logo) · B lavis (plateau)
 *   <surface>-occlusion-<taille>.webp  R occlusion (plateau) · G occlusion (plateau + logo) · B lavis (plateau + logo)
 * Trois canaux par image, sans couche alpha : aucun navigateur ne prémultiplie ni ne convertit ces données.
 * Encodage WebP sans perte (ou presque sans perte) : un WebP classique sous-échantillonne la couleur, ce qui
 * mélangerait des canaux qui n'ont rien à voir entre eux.
 *
 *   node tools/agency-3d/convert.mjs [dossier-du-calcul]
 */
import { createRequire } from 'node:module';
import { mkdirSync, statSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const sharp = require('sharp');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const src = resolve(process.argv[2] || resolve(root, 'tools/agency-3d/build'));
const out = resolve(root, 'nm-agency/public/media/studio/bake');
mkdirSync(out, { recursive: true });

const raw = async (f) => {
  const { data, info } = await sharp(resolve(src, f)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
};

let total = 0;
for (const surface of ['sol', 'cyclo']) {
  const S = await raw(`${surface}-ombres.png`), O = await raw(`${surface}-occlusion.png`);
  if (S.w !== O.w || S.h !== O.h) throw new Error(`${surface} : tailles différentes`);
  const n = S.w * S.h, shadow = Buffer.alloc(n * 3), occl = Buffer.alloc(n * 3);
  for (let i = 0; i < n; i++) {
    shadow[i * 3] = S.data[i * 4]; shadow[i * 3 + 1] = S.data[i * 4 + 1]; shadow[i * 3 + 2] = S.data[i * 4 + 2];
    occl[i * 3] = O.data[i * 4]; occl[i * 3 + 1] = O.data[i * 4 + 1]; occl[i * 3 + 2] = S.data[i * 4 + 3];
  }
  for (const [name, buf] of [['ombres', shadow], ['occlusion', occl]]) {
    for (const width of [1024, 512]) {
      // hauteur arrondie à une puissance de deux (les coordonnées de lecture sont normalisées : aucun effet sur le placement),
      // pour que les cartes graphiques calculent les niveaux de détail (mipmaps) sans détour
      const height = 2 ** Math.round(Math.log2((S.h * width) / S.w));
      const file = resolve(out, `${surface}-${name}-${width}.webp`);
      await sharp(buf, { raw: { width: S.w, height: S.h, channels: 3 } })
        .resize(width, height, { kernel: 'mitchell' })
        .webp({ nearLossless: true, quality: 60, effort: 6 })
        .toFile(file);
      const kb = statSync(file).size / 1024; total += kb;
      console.log(`${surface}-${name}-${width}.webp  ${width}×${height}  ${kb.toFixed(1)} Ko`);
    }
  }
}
console.log(`total ${total.toFixed(0)} Ko → ${out}`);
