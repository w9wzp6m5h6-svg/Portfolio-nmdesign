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
  // Windbreaker Set, quatre coloris (planches du 15/12) : vues portées et gros plans « Détails & finitions »
  'planche-ws-ivoire-rouge': {
    'ws01-face': [250, 19, 269, 764],
    'ws01-dos': [518, 19, 278, 764],
    'ws01-profil': [796, 19, 196, 764],
    'ws01-script': [1018, 109, 238, 151],
    'ws01-couronne': [1271, 109, 237, 151],
    'ws01-coeur': [1018, 271, 238, 186],
    'ws01-zip': [1271, 271, 237, 186],
    'ws01-camo': [1018, 470, 238, 145],
    'ws01-passepoil': [1271, 470, 237, 145],
    'ws01-dessins': [256, 806, 730, 192],
  },
  'planche-ws-noir-ivoire': {
    'ws02-porte': [243, 26, 326, 986],
    'ws02-face': [570, 51, 234, 269],
    'ws02-dos': [806, 51, 224, 269],
    'ws02-capuche': [1239, 19, 291, 145],
    'ws02-cordon': [1239, 175, 291, 151],
    'ws02-zip': [1239, 339, 291, 141],
    'ws02-script': [1239, 493, 291, 109],
    'ws02-coeur': [1239, 617, 291, 138],
    'ws02-matiere': [26, 794, 192, 179],
  },
  'planche-ws-bordeaux-ivoire': {
    'ws03-porte': [314, 32, 333, 979],
    'ws03-face': [666, 51, 230, 250],
    'ws03-dos': [909, 51, 250, 250],
    'ws03-couronne': [1203, 32, 317, 134],
    'ws03-zip': [1203, 179, 317, 134],
    'ws03-script': [1203, 330, 317, 111],
    'ws03-coeur': [1203, 451, 317, 164],
    'ws03-camo': [1203, 627, 317, 141],
    'ws03-matiere': [1203, 783, 317, 183],
  },
  'planche-ws-rose-ivoire': {
    'ws04-porte': [262, 13, 339, 998],
    'ws04-face': [589, 45, 224, 269],
    'ws04-dos': [819, 45, 205, 269],
    'ws04-couronne': [1197, 19, 333, 160],
    'ws04-zip': [1197, 195, 333, 157],
    'ws04-script': [1197, 365, 333, 141],
    'ws04-coeur': [1197, 518, 333, 173],
    'ws04-camo': [1244, 704, 286, 307],
    'ws04-matiere': [19, 774, 196, 170],
  },
  'planche-cap-camo-ivoire-rouge': {
    'cap2-face': [262, 122, 621, 557],
    'cap2-trois-quarts': [855, 58, 316, 198],
    'cap2-coeur-cote': [855, 288, 310, 173],
    'cap2-dos': [915, 493, 250, 198],
    'cap2-couronne': [1199, 87, 301, 169],
    'cap2-coeur': [1199, 269, 301, 173],
    'cap2-camo': [1199, 454, 301, 122],
    'cap2-visiere': [1199, 586, 301, 163],
    'cap2-dessins': [250, 794, 794, 134],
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
  // fin du logo « PETIT PRINCE® » de la planche, au bord des vues portées
  'planche-ws-noir-ivoire': [{ rect: [243, 80, 60, 42], strip: [243, 75, 60, 3] }],
  'planche-ws-bordeaux-ivoire': [{ rect: [314, 100, 64, 50], strip: [314, 95, 64, 3] }],
  'planche-ws-rose-ivoire': [{ rect: [262, 98, 86, 50], strip: [262, 93, 86, 3] }],
  // colonne de texte de la planche, contre le bord gauche de la casquette de face
  'planche-cap-camo-ivoire-rouge': [{ rect: [262, 200, 42, 110], strip: [262, 192, 42, 4] }, { rect: [262, 310, 33, 64], strip: [262, 192, 33, 4] }],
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
