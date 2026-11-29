/**
 * QA de la boutique Shopify, comme un vrai client, sur une version construite
 * avec une boutique (réelle, ou la boutique de démo officielle mock.shop) :
 *   NM_SHOP_TEST=1 VITE_SHOP_ENDPOINT=https://mock.shop/api npx vite build --outDir /tmp/dist-shop
 *   npx vite preview --outDir /tmp/dist-shop --port 4180
 *   node tools/qa/shop.mjs http://localhost:4180/ https://mock.shop/api [outDir]
 *
 * Chaque chiffre affiché est comparé à la réponse directe de la Storefront API :
 * catalogue, prix des variantes, lignes du panier, totaux, lien de paiement.
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = process.argv[2] || 'http://localhost:4180/';
const API = process.argv[3] || 'https://mock.shop/api';
const OUT = process.argv[4] || 'tools/qa/out/shop';
mkdirSync(OUT, { recursive: true });

const results = [];
const ok = (name, cond, extra = '') => { results.push([cond ? 'PASS' : 'FAIL', name, extra]); return cond; };

const gql = async (query, variables = {}) => {
  const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query, variables }) });
  const j = await r.json();
  if (j.errors) throw new Error(JSON.stringify(j.errors));
  return j.data;
};
const fmt = (m) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: m.currencyCode }).format(Number(m.amount));
const norm = (s) => String(s || '').replace(/[\s  ]+/g, ' ').trim();

// Données de référence, lues directement chez Shopify
const ref = await gql('{ products(first: 48, sortKey: BEST_SELLING) { nodes { handle title availableForSale priceRange { minVariantPrice { amount currencyCode } maxVariantPrice { amount } } } } }');
const refProducts = ref.products.nodes;
const multi = refProducts.find((p) => p.priceRange.minVariantPrice.amount !== p.priceRange.maxVariantPrice.amount) || refProducts[0];
const refProduct = (await gql(`query($h: String!) { product(handle: $h) { title options { name optionValues { name } } variants(first: 100) { nodes { id availableForSale selectedOptions { name value } price { amount currencyCode } } } } }`, { h: multi.handle })).product;

const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined;
const browser = await chromium.launch(proxy ? { proxy } : {});

for (const vp of [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844, isMobile: true, hasTouch: true },
]) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.isMobile, hasTouch: vp.hasTouch, reducedMotion: 'reduce', deviceScaleFactor: 1, ignoreHTTPSErrors: Boolean(proxy) });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('requestfailed', (r) => { if (!/demostore\.hydrogen|checkout/.test(r.url())) errors.push(`échec ${r.url()}`); });
  const T = (n) => `[${vp.name}] ${n}`;

  // Test 1 — navigation : le lien Boutique de l'en-tête (ou du menu) mène au catalogue
  await page.goto(BASE, { waitUntil: 'networkidle' });
  ok(T('bouton panier visible dans l’en-tête'), await page.locator('.header__cart').isVisible());
  if (vp.isMobile) {
    await page.click('.header__menu');
    await page.waitForTimeout(700);
    await page.click('.menu__nav a[data-nav="shop"]');
  } else {
    await page.click('.header__nav a[data-nav="shop"]');
  }
  await page.waitForURL(/boutique\/?/, { timeout: 15000 });
  await page.waitForSelector('.shop-card__link', { timeout: 20000 });
  ok(T('lien Boutique → page catalogue'), /\/boutique\/$/.test(new URL(page.url()).pathname));

  // Test 2 — produits = données Shopify (titres, ordre, prix)
  const shown = await page.$$eval('.shop-card', (cards) => cards.map((c) => ({ title: c.querySelector('.shop-card__title')?.textContent, price: c.querySelector('.shop-card__price')?.textContent })));
  ok(T('nombre de produits identique à Shopify'), shown.length === refProducts.length, `${shown.length} affichés / ${refProducts.length} chez Shopify`);
  const titlesMatch = refProducts.every((p, i) => norm(shown[i]?.title) === norm(p.title));
  ok(T('titres et ordre identiques à Shopify'), titlesMatch);
  const pricesMatch = refProducts.every((p, i) => norm(shown[i]?.price).includes(norm(fmt(p.priceRange.minVariantPrice))));
  ok(T('prix affichés identiques à Shopify'), pricesMatch, norm(shown[0]?.price));
  await page.waitForFunction(() => [...document.querySelectorAll('.shop-card__img')].slice(0, 4).every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 15000 }).catch(() => {});
  const imgs = await page.$$eval('.shop-card__img', (list) => list.slice(0, 4).map((i) => i.complete && i.naturalWidth > 0));
  ok(T('images produits chargées (CDN Shopify)'), imgs.length > 0 && imgs.every(Boolean), `${imgs.filter(Boolean).length}/${imgs.length}`);
  const filters = await page.$$('.shop__filters .chip');
  if (filters.length > 1) {
    await filters[1].click();
    await page.waitForTimeout(1500);
    const n = await page.$$eval('.shop-card', (c) => c.length);
    ok(T('filtre par collection'), n > 0 && n <= refProducts.length, `${n} produits`);
    await filters[0].click();
    await page.waitForTimeout(500);
  }
  const overflowShop = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(T('catalogue sans débordement horizontal'), overflowShop <= 0, `${overflowShop}px`);
  await page.screenshot({ path: `${OUT}/${vp.name}-boutique.png`, fullPage: false });

  // Test 3 — fiche produit et variantes
  await page.goto(`${BASE}boutique/produit/?p=${multi.handle}`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.product__title', { timeout: 20000 });
  ok(T('fiche : titre Shopify'), norm(await page.textContent('.product__title')) === norm(refProduct.title));
  const optionNames = await page.$$eval('.option', (fs) => fs.map((f) => f.dataset.option));
  ok(T('fiche : options Shopify'), JSON.stringify(optionNames) === JSON.stringify(refProduct.options.map((o) => o.name)), optionNames.join(', '));
  // choisir, pour chaque option, la dernière valeur, puis comparer au prix de la variante correspondante
  const pick = {};
  for (const o of refProduct.options) {
    const value = o.optionValues[o.optionValues.length - 1].name;
    pick[o.name] = value;
    await page.locator(`.option[data-option="${o.name}"] input[value="${value}"]`).check({ force: true });
    await page.waitForTimeout(150);
  }
  const target = refProduct.variants.nodes.find((v) => v.selectedOptions.every((s) => pick[s.name] === s.value));
  const priceShown = norm(await page.textContent('[data-price]'));
  ok(T('variante : prix = prix Shopify de la variante'), Boolean(target) && priceShown.includes(norm(fmt(target.price))), `${priceShown} / ${target && fmt(target.price)}`);
  const vInUrl = new URL(page.url()).searchParams.get('v');
  ok(T('variante : identifiant dans l’URL'), Boolean(target) && vInUrl === target.id.split('/').pop());
  ok(T('variante : bouton selon disponibilité'), (await page.isDisabled('[data-add]')) === !target.availableForSale);
  const overflowProduct = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(T('fiche sans débordement horizontal'), overflowProduct <= 0, `${overflowProduct}px`);
  await page.screenshot({ path: `${OUT}/${vp.name}-fiche.png`, fullPage: false });

  // Test 4 — panier : ajout réel, quantité, retrait
  await page.click('[data-step="1"]'); // quantité 2
  await page.click('[data-add]');
  await page.waitForSelector('#cart[open] .cart-line', { timeout: 20000 });
  ok(T('ajout : le panier s’ouvre avec la ligne'), (await page.$$('#cart .cart-line')).length === 1);
  const cartId = await page.evaluate(() => Object.entries(localStorage).find(([k]) => k.startsWith('nm.cart:'))?.[1]);
  ok(T('ajout : panier créé chez Shopify'), Boolean(cartId && cartId.startsWith('gid://shopify/Cart/')));
  const CARTQ = 'query($id: ID!) { cart(id: $id) { checkoutUrl totalQuantity cost { subtotalAmount { amount currencyCode } } lines(first: 50) { nodes { id quantity merchandise { ... on ProductVariant { id } } } } } }';
  let remote = (await gql(CARTQ, { id: cartId })).cart;
  ok(T('ajout : bonne variante et quantité chez Shopify'), remote.totalQuantity === 2 && remote.lines.nodes[0].merchandise.id === target.id, `qté ${remote.totalQuantity}`);
  ok(T('compteur de l’en-tête = quantité Shopify'), norm(await page.textContent('[data-cart-count]')) === String(remote.totalQuantity));

  await page.click('#cart [data-line-action="inc"]');
  await page.waitForFunction(() => document.querySelector('#cart .qty__value')?.textContent === '3', null, { timeout: 15000 });
  remote = (await gql(CARTQ, { id: cartId })).cart;
  ok(T('quantité + : mise à jour chez Shopify'), remote.totalQuantity === 3);
  // Test 5 — montants = montants du panier Shopify
  const subShown = norm(await page.textContent('[data-cart-subtotal]'));
  ok(T('sous-total affiché = sous-total Shopify'), subShown === norm(fmt(remote.cost.subtotalAmount)), `${subShown} / ${fmt(remote.cost.subtotalAmount)}`);
  await page.screenshot({ path: `${OUT}/${vp.name}-panier.png`, fullPage: false });

  await page.click('#cart [data-line-action="dec"]');
  await page.waitForFunction(() => document.querySelector('#cart .qty__value')?.textContent === '2', null, { timeout: 15000 });
  remote = (await gql(CARTQ, { id: cartId })).cart;
  ok(T('quantité − : mise à jour chez Shopify'), remote.totalQuantity === 2);

  // Test 6 — paiement : le bouton mène au checkout Shopify de CE panier
  const href = await page.getAttribute('[data-cart-checkout]', 'href');
  ok(T('paiement : lien = checkoutUrl Shopify du panier'), href === remote.checkoutUrl, href);
  const nav = page.waitForRequest((r) => r.isNavigationRequest() && r.url().startsWith(remote.checkoutUrl.split('?')[0]), { timeout: 10000 }).then(() => true).catch(() => false);
  await page.click('[data-cart-checkout]');
  ok(T('paiement : redirection vers le checkout Shopify'), await nav);

  // retour : le panier est retrouvé d'une page à l'autre, puis vidé
  await page.goto(`${BASE}offres/`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.querySelector('[data-cart-count]')?.textContent === '2', null, { timeout: 15000 }).catch(() => {});
  ok(T('panier conservé entre les pages'), norm(await page.textContent('[data-cart-count]')) === '2');
  await page.click('.header__cart');
  await page.waitForSelector('#cart[open] .cart-line');
  await page.click('#cart [data-line-action="remove"]');
  await page.waitForSelector('#cart [data-cart-empty]:not([hidden])', { timeout: 15000 });
  remote = (await gql(CARTQ, { id: cartId })).cart;
  ok(T('retrait : ligne supprimée chez Shopify'), remote.totalQuantity === 0);
  const overflowCart = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(T('panier sans débordement'), overflowCart <= 0);
  await page.keyboard.press('Escape');

  // produit inexistant : message clair, lien de retour
  await page.goto(`${BASE}boutique/produit/?p=produit-inexistant-nm`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.product-missing', { timeout: 15000 });
  ok(T('produit inexistant : message + lien boutique'), Boolean(await page.$('.product-missing a[href*="boutique"]')));

  ok(T('aucune erreur console'), errors.length === 0, errors.slice(0, 3).join(' | '));
  await ctx.close();
}
await browser.close();

for (const [s, n, e] of results) console.log(`${s}  ${n}${e ? `  (${e})` : ''}`);
const failed = results.filter((r) => r[0] === 'FAIL').length;
console.log(`\n${results.length - failed}/${results.length} réussis`);
process.exit(failed ? 1 : 0);
