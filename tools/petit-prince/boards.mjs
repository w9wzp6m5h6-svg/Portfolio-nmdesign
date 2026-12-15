/**
 * PETIT PRINCE® — découpe des planches produits officielles du Drop 001 (fournies par Noah).
 *
 *   node tools/petit-prince/boards.mjs
 *
 * Source : tools/petit-prince/planches/*.webp (planches telles que fournies, non retouchées).
 * Sortie : public/media/works/petit-prince/drop001/<nom>-<largeur>.webp
 *   - chaque vue est extraite à sa taille d'origine, puis déclinée en ×2 (agrandissement
 *     Lanczos + léger renfort de netteté : aucun détail n'est ajouté ni retouché) ;
 *   - la planche entière est exportée telle quelle (1600 px max) et en 800 px.
 * Les coordonnées (x, y, largeur, hauteur) sont en pixels de la planche source.
 * Seule retouche : quelques fragments du texte de la planche qui entrent dans un cadrage sont
 * recouverts du noir du fond (MASKS) ; les produits ne sont jamais modifiés.
 */
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

const SRC = 'tools/petit-prince/planches';
const OUT = 'public/media/works/petit-prince/drop001';
mkdirSync(OUT, { recursive: true });

const CROPS = {
  'planche-windbreaker-set': {
    'ws-ensemble': [368, 38, 466, 924], // ensemble porté en apesanteur
    'ws-veste-dos': [888, 50, 262, 258],
    'ws-pantalon': [918, 310, 200, 262],
    'ws-broderie': [1212, 52, 292, 161], // « Petit Prince® » brodé, avant
    'ws-tirette': [1212, 222, 292, 162], // zip métallique, tirette couronne
    'ws-couronne': [1212, 393, 292, 167], // couronne brodée
    'ws-matiere': [55, 677, 245, 221], // nylon ripstop
    'ws-dessins': [852, 625, 325, 362], // dessins techniques
  },
  'planche-ny-plate-cap': {
    'cap-face': [258, 200, 476, 408],
    'cap-cote-petit-prince': [752, 122, 262, 132],
    'cap-cote-made-with-love': [744, 278, 258, 146],
    'cap-dos': [762, 455, 226, 170],
    'cap-broderie': [1028, 76, 228, 184], // broderie en relief
    'cap-twill': [1028, 264, 228, 190],
    'cap-oeillet': [1028, 460, 228, 193],
    'cap-matiere': [47, 767, 245, 224], // coton twill
    'cap-dessins': [322, 800, 676, 150],
  },
};

/**
 * Fragments de texte de la planche à recouvrir : zone (x, y, l, h) remplie par une bande de fond
 * voisine (x, y, l, h) étirée à sa taille, pour suivre le dégradé du fond de la planche.
 */
const MASKS = {
  // « E® » du logo de la planche et son filet, au bord de l'ensemble porté
  'planche-windbreaker-set': [{ rect: [366, 0, 62, 206], strip: [430, 0, 6, 206] }],
  // fin des lignes du texte de présentation, contre le bord gauche de la casquette
  'planche-ny-plate-cap': [{ rect: [252, 378, 25, 92], strip: [252, 371, 25, 5] }],
};

const webp = (img) => img.webp({ quality: 86, effort: 6, smartSubsample: true });
const report = [];
for (const [board, crops] of Object.entries(CROPS)) {
  const src = `${SRC}/${board}.webp`;
  const { width } = await sharp(src).metadata();
  const masks = [];
  for (const { rect: [x, y, w, h], strip: [sx, sy, sw, sh] } of MASKS[board] || []) {
    const fill = await sharp(src).extract({ left: sx, top: sy, width: sw, height: sh }).resize({ width: w, height: h, fit: 'fill' }).blur(1.2).png().toBuffer();
    masks.push({ input: fill, left: x, top: y });
  }
  const file = await sharp(src).composite(masks).png().toBuffer();
  for (const w of [Math.min(1600, width), 800]) {
    await webp(sharp(src).resize({ width: w })).toFile(`${OUT}/${board}-${w}.webp`);
  }
  report.push(`${board} : planche ${width} px`);
  for (const [name, [left, top, w, h]] of Object.entries(crops)) {
    const base = sharp(file).extract({ left, top, width: w, height: h });
    await webp(base.clone()).toFile(`${OUT}/${name}-${w}.webp`);
    await webp(sharp(await base.clone().png().toBuffer()).resize({ width: w * 2, kernel: 'lanczos3' }).sharpen({ sigma: 0.6 })).toFile(`${OUT}/${name}-${w * 2}.webp`);
    report.push(`  ${name} : ${w}×${h} → ${w} et ${w * 2} px`);
  }
}
console.log(report.join('\n'));
