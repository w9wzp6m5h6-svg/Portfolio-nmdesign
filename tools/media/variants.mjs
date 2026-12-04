/**
 * Déclinaisons WebP d'une photo (800 / 1400 / 2200 px de large) pour public/media/works/.
 *   node tools/media/variants.mjs <source.jpg> <dossier> <nom> [--rotate=-90] [--widths=800,1400,2200] [--q=78]
 * Les originaux (téléchargés sous licence, voir CREDITS.md) restent hors du dépôt.
 */
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const [src, dir, name, ...opts] = process.argv.slice(2);
if (!src || !dir || !name) { console.error('usage : variants.mjs <source> <dossier> <nom> [--rotate=…] [--widths=…] [--q=…]'); process.exit(1); }
const opt = Object.fromEntries(opts.map((o) => o.replace(/^--/, '').split('=')));
const widths = (opt.widths || '800,1400,2200').split(',').map(Number);
const rotate = Number(opt.rotate || 0);
const quality = Number(opt.q || 78);
mkdirSync(dir, { recursive: true });

const base = sharp(src).rotate().rotate(rotate); // EXIF, puis rotation choisie
const { width } = await base.clone().toBuffer({ resolveWithObject: true }).then((r) => r.info);
for (const w of widths) {
  const out = join(dir, `${name}-${w}.webp`);
  const info = await base.clone().resize({ width: Math.min(w, width), withoutEnlargement: true }).webp({ quality, effort: 5 }).toFile(out);
  console.log(`${out}  ${info.width}×${info.height}  ${(info.size / 1024).toFixed(0)} Ko`);
}
