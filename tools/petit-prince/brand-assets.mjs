/**
 * PETIT PRINCE — génère les éléments de marque statiques à partir du mot-symbole (src/concepts/petit-prince/brand.js) :
 *   src/partials/pp-logo.html                     logo SVG (currentColor) pour les gabarits
 *   src/concepts/petit-prince/wordmark.svg               masque du grand logo du hero (importé par petit-prince.css)
 *   public/media/works/petit-prince/favicon.svg          favicon
 *   public/media/works/petit-prince/og-petit-prince.jpg         image de partage 1200 × 630 (campagne + logo)
 * node tools/petit-prince/brand-assets.mjs   (après le rendu de la campagne : tools/petit-prince/render.mjs)
 */
import { writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { wordmark, wordmarkPath, STROKE } from '../../src/concepts/petit-prince/brand.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const MEDIA = resolve(ROOT, 'public/media/works/petit-prince');
const { width } = wordmark();
const d = wordmarkPath();
// viewBox exact : la fenêtre du SVG coupe les fûts qui dépassent (extrémités biseautées)
const vb = `0 0 ${width.toFixed(3)} 1`;

// logo des gabarits : nom accessible porté par le lien parent
const logo = `<svg class="pp-logo" viewBox="${vb}" aria-hidden="true" focusable="false"><path d="${d}" fill="none" stroke="currentColor" stroke-width="${STROKE}" stroke-linejoin="miter" stroke-miterlimit="10"/></svg>`;
writeFileSync(resolve(ROOT, 'src/partials/pp-logo.html'), `${logo}\n`);

// masque du grand mot-symbole du hero (CSS mask-image : la couleur vient du fond chromé)
writeFileSync(resolve(ROOT, 'src/concepts/petit-prince/wordmark.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"><path d="${d}" fill="none" stroke="#000" stroke-width="${STROKE}" stroke-linejoin="miter" stroke-miterlimit="10"/></svg>`);

// favicon : monogramme PP sur fond fonderie
const mono = wordmark('PP');
const k = 38 / mono.width;
const fav = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#0b0b0c"/><svg x="${(64 - mono.width * k) / 2}" y="${(64 - k) / 2}" width="${mono.width * k}" height="${k}" viewBox="0 0 ${mono.width} 1"><path d="${wordmarkPath('PP')}" fill="none" stroke="#eceae4" stroke-width="${STROKE}" stroke-linejoin="miter" stroke-miterlimit="10"/></svg></svg>`;
writeFileSync(resolve(MEDIA, 'favicon.svg'), fav);

// image de partage : visuel de campagne + logo chromé
const src = resolve(MEDIA, 'campagne/hoodie-orbite-large-1920.webp');
if (existsSync(src)) {
  const W = 1200, H = 630;
  const lw = 600, lh = lw / width;
  const overlay = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6f7f9"/><stop offset="0.45" stop-color="#9ba1a9"/><stop offset="0.55" stop-color="#eceef1"/><stop offset="1" stop-color="#6c7178"/></linearGradient>
    <linearGradient id="v" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0b0b0c" stop-opacity="0.92"/><stop offset="0.55" stop-color="#0b0b0c" stop-opacity="0.2"/><stop offset="1" stop-color="#0b0b0c" stop-opacity="0"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#v)"/>
    <svg x="64" y="${H / 2 - lh / 2 - 30}" width="${lw}" height="${lh}" viewBox="${vb}"><path d="${d}" fill="none" stroke="url(#c)" stroke-width="${STROKE}" stroke-linejoin="miter" stroke-miterlimit="10"/></svg>
    <text x="66" y="${H / 2 + lh / 2 + 10}" font-family="monospace" font-size="22" letter-spacing="3" fill="#a9aeb4">COLLECTION 01 — ALLIAGE</text>
    <text x="66" y="${H - 48}" font-family="monospace" font-size="16" letter-spacing="2" fill="#6e737a">CONCEPT FICTIF · NM DESIGN</text>
  </svg>`);
  await sharp(src).resize(W, H, { fit: 'cover', position: 'right' }).composite([{ input: overlay }]).jpeg({ quality: 86, mozjpeg: true }).toFile(resolve(MEDIA, 'og-petit-prince.jpg'));
}
console.log('logo, favicon et image de partage générés');
