/**
 * Mise en forme des données Shopify : prix, images responsives du CDN,
 * liens vers les fiches, description produit nettoyée.
 */
import { esc } from '../core/escape.js';
import { pageUrl } from '../core/asset.js';

const formatters = new Map();
/** Montant Shopify ({ amount: "149.0", currencyCode: "EUR" }) → « 149,00 € ». */
export function money(m) {
  if (!m || m.amount == null) return '';
  const code = m.currencyCode || 'EUR';
  if (!formatters.has(code)) formatters.set(code, new Intl.NumberFormat('fr-FR', { style: 'currency', currency: code }));
  return formatters.get(code).format(Number(m.amount));
}

/** Prix d'une carte produit : « 149,00 € » ou « À partir de 35,00 € ». */
export function priceRange(p) {
  const min = p.priceRange?.minVariantPrice;
  const max = p.priceRange?.maxVariantPrice;
  if (!min) return '';
  const from = max && Number(max.amount) > Number(min.amount);
  return from ? `<span class="shop-price__from">À partir de</span> ${esc(money(min))}` : esc(money(min));
}

/** Fiche produit. */
export const productHref = (handle, variantId) => {
  const url = `${pageUrl('boutique/produit')}?p=${encodeURIComponent(handle)}`;
  return variantId ? `${url}&v=${encodeURIComponent(variantId.split('/').pop())}` : url;
};
export const shopHref = () => pageUrl('boutique');

const CDN = /^https:\/\/cdn\.shopify\.com\//;
/** Adresse d'une image du CDN Shopify à une largeur donnée (le CDN redimensionne à la volée). */
export function imageAt(image, width) {
  if (!image?.url || !CDN.test(image.url)) return '';
  const url = new URL(image.url);
  url.searchParams.set('width', String(width));
  return url.toString();
}

/** <img> responsive depuis le CDN Shopify (srcset en largeurs réelles, jamais au-delà de l'original). */
export function imageTag(image, { sizes = '100vw', alt = '', cls = '', eager = false, widths = [320, 480, 720, 960, 1280, 1600, 2048] } = {}) {
  if (!image?.url || !CDN.test(image.url)) return '';
  let list = widths.filter((w) => !image.width || w <= image.width);
  if (!list.length) list = [image.width || 800];
  const srcset = list.map((w) => `${esc(imageAt(image, w))} ${w}w`).join(', ');
  const fallback = esc(imageAt(image, list[Math.min(2, list.length - 1)]));
  const dims = image.width && image.height ? ` width="${image.width}" height="${image.height}"` : '';
  return `<img class="${esc(cls)}" src="${fallback}" srcset="${srcset}" sizes="${esc(sizes)}"${dims} alt="${esc(image.altText || alt)}" loading="${eager ? 'eager' : 'lazy'}" decoding="async"${eager ? ' fetchpriority="high"' : ''} />`;
}

/* Description produit ------------------------------------------------------
   Le HTML vient de l'administration Shopify : on ne garde que la mise en forme
   éditoriale (paragraphes, listes, titres, gras, liens http(s)/mailto). */
const KEEP = new Set(['P', 'BR', 'STRONG', 'B', 'EM', 'I', 'U', 'UL', 'OL', 'LI', 'H2', 'H3', 'H4', 'H5', 'H6', 'A', 'BLOCKQUOTE', 'SPAN', 'DIV', 'SMALL', 'SUB', 'SUP', 'HR']);
const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'FORM', 'INPUT', 'BUTTON', 'TEXTAREA', 'SELECT', 'LINK', 'META', 'SVG', 'MATH', 'TEMPLATE', 'VIDEO', 'AUDIO', 'IMG', 'PICTURE', 'SOURCE', 'NOSCRIPT']);
const HEADINGS = { H2: 'H3', H1: 'H3' };

export function cleanDescription(html) {
  const doc = new DOMParser().parseFromString(`<div>${html || ''}</div>`, 'text/html');
  const out = document.createDocumentFragment();
  const walk = (node, parent) => {
    node.childNodes.forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) { parent.append(child.textContent); return; }
      if (child.nodeType !== Node.ELEMENT_NODE) return;
      const tag = child.tagName;
      if (DROP.has(tag)) return;
      if (!KEEP.has(tag) && !HEADINGS[tag]) { walk(child, parent); return; } // balise inconnue : on garde le texte
      const el = document.createElement((HEADINGS[tag] || tag).toLowerCase());
      if (tag === 'A') {
        const href = child.getAttribute('href') || '';
        if (/^(https?:|mailto:)/i.test(href)) {
          el.setAttribute('href', href);
          if (/^https?:/i.test(href)) { el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener noreferrer'); }
        }
      }
      walk(child, el);
      parent.append(el);
    });
  };
  walk(doc.body.firstElementChild || doc.body, out);
  return out;
}
