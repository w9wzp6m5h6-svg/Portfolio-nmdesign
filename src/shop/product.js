/**
 * Fiche produit : /boutique/produit/?p=identifiant[&v=variante]
 * Titre, images, description, options, variantes, prix et disponibilité
 * viennent de Shopify. L'ajout au panier passe par la Cart API.
 */
import { esc } from '../core/escape.js';
import { ScrollTrigger } from '../core/scroll.js';
import { storefront } from './client.js';
import { PRODUCT } from './queries.js';
import { money, imageTag, cleanDescription, shopHref } from './format.js';
import { pageUrl } from '../core/asset.js';
import { addLine } from './cart.js';
import { openCart, fillPolicies } from './cart-ui.js';

const isDefault = (options) => options.length === 1 && options[0].optionValues.length === 1 && options[0].optionValues[0].name === 'Default Title';
const numericId = (gid) => String(gid || '').split('/').pop();

/** Boutique fermée : la fiche renvoie vers les offres, sans page vide. */
export function productClosed(status) {
  const root = document.querySelector('[data-product]');
  if (!root) return;
  root.setAttribute('aria-busy', 'false');
  root.innerHTML = `
    <div class="product-missing">
      <p class="label">Boutique</p>
      <h1 class="product-missing__title">${status === 'error' ? 'La boutique ne répond pas pour le moment.' : 'La boutique en ligne ouvre bientôt.'}</h1>
      <div class="product-missing__actions">
        <a class="btn" href="${esc(pageUrl('offres'))}">Voir les offres<span class="btn__arrow" aria-hidden="true">→</span></a>
        <button class="btn btn--ghost" type="button" data-open-brief>Démarrer un projet<span class="btn__arrow" aria-hidden="true">→</span></button>
      </div>
    </div>`;
  document.title = 'Boutique — NM Design';
}

export function initProduct() {
  const root = document.querySelector('[data-product]');
  if (!root) return;
  const params = new URLSearchParams(location.search);
  const handle = (params.get('p') || '').trim();

  const notFound = (text = 'Ce produit n’est pas (ou plus) disponible en ligne.') => {
    root.setAttribute('aria-busy', 'false');
    root.innerHTML = `
      <div class="product-missing">
        <p class="label">Boutique</p>
        <h1 class="product-missing__title">${esc(text)}</h1>
        <a class="btn" href="${esc(shopHref())}">Voir la boutique<span class="btn__arrow" aria-hidden="true">→</span></a>
      </div>`;
    document.title = 'Produit introuvable — Boutique NM Design';
  };
  const failed = (err) => {
    root.setAttribute('aria-busy', 'false');
    root.innerHTML = `
      <div class="product-missing">
        <p class="label">Boutique</p>
        <h1 class="product-missing__title">${esc(err.message)}</h1>
        <div class="product-missing__actions">
          <button class="btn" type="button" data-retry>Réessayer<span class="btn__arrow" aria-hidden="true">→</span></button>
          <a class="btn btn--ghost" href="${esc(shopHref())}">Retour à la boutique<span class="btn__arrow" aria-hidden="true">→</span></a>
        </div>
      </div>`;
    root.querySelector('[data-retry]').addEventListener('click', load, { once: true });
  };

  if (!/^[a-z0-9][a-z0-9-]{0,254}$/i.test(handle)) { notFound(); return; }

  async function load() {
    root.setAttribute('aria-busy', 'true');
    let product;
    try {
      product = (await storefront(PRODUCT, { handle })).product;
    } catch (err) { failed(err); return; }
    if (!product) { notFound(); return; }
    render(product, params.get('v'));
  }

  function render(product, wantedVariant) {
    const variants = product.variants?.nodes || [];
    if (!variants.length) { notFound(); return; }
    const options = product.options || [];
    const images = product.images?.nodes?.length ? product.images.nodes : variants.map((v) => v.image).filter(Boolean).slice(0, 1);
    const hideOptions = isDefault(options);

    let variant = variants.find((v) => numericId(v.id) === wantedVariant)
      || variants.find((v) => v.availableForSale) || variants[0];
    const selected = Object.fromEntries(variant.selectedOptions.map((o) => [o.name, o.value]));

    root.setAttribute('aria-busy', 'false');
    root.innerHTML = `
      <nav class="product__crumbs label" aria-label="Fil d’Ariane">
        <a href="${esc(shopHref())}">Boutique</a><span aria-hidden="true">/</span><span aria-current="page">${esc(product.title)}</span>
      </nav>
      <div class="product__layout">
        <div class="product__gallery">
          <div class="product__stage" data-stage>${images[0] ? imageTag(images[0], { eager: true, sizes: '(max-width: 900px) 100vw, 56vw', alt: product.title, cls: 'product__img' }) : ''}</div>
          ${images.length > 1 ? `<div class="product__thumbs" role="group" aria-label="Images du produit">${images.map((im, i) => `
            <button class="product__thumb" type="button" data-thumb="${i}" aria-pressed="${i === 0}" aria-label="Afficher l’image ${i + 1} sur ${images.length}">
              ${imageTag(im, { sizes: '72px', widths: [160, 240], alt: '' })}
            </button>`).join('')}</div>` : ''}
        </div>
        <div class="product__info">
          <div class="product__panel">
            <p class="product__type label">${esc(product.productType || product.vendor || 'Boutique')}</p>
            <h1 class="product__title">${esc(product.title)}</h1>
            <p class="product__price" data-price></p>
            <p class="product__stock" data-stock></p>
            <form class="product__form" novalidate>
              ${hideOptions ? '' : options.map((o, i) => `
                <fieldset class="option" data-option="${esc(o.name)}">
                  <legend class="option__legend"><span class="label">${esc(o.name)}</span> <span class="option__current" data-current></span></legend>
                  <div class="option__values">
                    ${o.optionValues.map((v) => `
                      <label class="option__pill">
                        <input type="radio" name="opt-${i}" value="${esc(v.name)}"${selected[o.name] === v.name ? ' checked' : ''} />
                        <span>${esc(v.name)}<span class="option__note" data-note></span></span>
                      </label>`).join('')}
                  </div>
                </fieldset>`).join('')}
              <div class="product__buy">
                <div class="qty qty--lg" role="group" aria-label="Quantité">
                  <button class="qty__btn" type="button" data-step="-1" aria-label="Diminuer la quantité">−</button>
                  <input class="qty__input" type="number" inputmode="numeric" min="1" max="99" value="1" aria-label="Quantité" data-qty />
                  <button class="qty__btn" type="button" data-step="1" aria-label="Augmenter la quantité">+</button>
                </div>
                <button class="btn product__add" type="submit" data-add><span data-add-label>Ajouter au panier</span><span class="btn__arrow" aria-hidden="true">→</span></button>
              </div>
              <p class="product__status" role="status" aria-live="polite" data-status></p>
            </form>
            <div class="product__desc" data-desc></div>
            <p class="product__secure">Paiement sécurisé sur la page de commande Shopify. Les taxes et frais éventuels sont indiqués avant validation.</p>
            <p class="product__policies" data-shop-policies hidden></p>
          </div>
        </div>
      </div>`;

    const $ = (s) => root.querySelector(s);
    const stage = $('[data-stage]');
    const priceEl = $('[data-price]');
    const stockEl = $('[data-stock]');
    const addBtn = $('[data-add]');
    const addLabel = $('[data-add-label]');
    const statusEl = $('[data-status]');
    const qtyInput = $('[data-qty]');
    $('[data-desc]').append(cleanDescription(product.descriptionHtml));

    const showImage = (image, index) => {
      if (!image) return;
      stage.innerHTML = imageTag(image, { eager: true, sizes: '(max-width: 900px) 100vw, 56vw', alt: product.title, cls: 'product__img' });
      root.querySelectorAll('[data-thumb]').forEach((t) => t.setAttribute('aria-pressed', String(Number(t.dataset.thumb) === index)));
    };
    root.querySelectorAll('[data-thumb]').forEach((t) => t.addEventListener('click', () => showImage(images[Number(t.dataset.thumb)], Number(t.dataset.thumb))));

    const match = (sel) => variants.find((v) => v.selectedOptions.every((o) => sel[o.name] === o.value));

    const update = () => {
      variant = match(selected);
      // options : combinaisons inexistantes désactivées, épuisées signalées
      root.querySelectorAll('[data-option]').forEach((fs) => {
        const name = fs.dataset.option;
        fs.querySelector('[data-current]').textContent = selected[name] || '';
        fs.querySelectorAll('input').forEach((input) => {
          const candidate = match({ ...selected, [name]: input.value });
          input.disabled = !candidate;
          const soldOut = candidate && !candidate.availableForSale;
          input.closest('.option__pill').classList.toggle('is-soldout', Boolean(soldOut));
          input.closest('.option__pill').querySelector('[data-note]').textContent = soldOut ? ' — épuisé' : '';
        });
      });
      if (!variant) {
        priceEl.innerHTML = '';
        stockEl.textContent = 'Cette combinaison n’est pas proposée.';
        stockEl.className = 'product__stock is-out';
        addBtn.disabled = true;
        addLabel.textContent = 'Indisponible';
        return;
      }
      const was = variant.compareAtPrice && Number(variant.compareAtPrice.amount) > Number(variant.price.amount) ? variant.compareAtPrice : null;
      priceEl.innerHTML = `${esc(money(variant.price))}${was ? ` <s class="shop-price__was">${esc(money(was))}</s>` : ''}`;
      stockEl.textContent = variant.availableForSale ? 'Disponible' : 'Épuisé';
      stockEl.className = `product__stock ${variant.availableForSale ? 'is-in' : 'is-out'}`;
      addBtn.disabled = !variant.availableForSale;
      addLabel.textContent = variant.availableForSale ? 'Ajouter au panier' : 'Épuisé';
      if (variant.image) {
        const i = images.findIndex((im) => im.url === variant.image.url);
        if (i >= 0) showImage(images[i], i);
      }
      const url = new URL(location.href);
      url.searchParams.set('v', numericId(variant.id));
      history.replaceState(history.state, '', url);
    };

    root.querySelectorAll('[data-option] input').forEach((input) => input.addEventListener('change', () => {
      selected[input.closest('[data-option]').dataset.option] = input.value;
      statusEl.textContent = '';
      update();
    }));

    const clampQty = () => { const n = Math.round(Number(qtyInput.value)); qtyInput.value = String(Number.isFinite(n) ? Math.min(99, Math.max(1, n)) : 1); };
    qtyInput.addEventListener('change', clampQty);
    root.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => {
      qtyInput.value = String(Number(qtyInput.value || 1) + Number(b.dataset.step));
      clampQty();
    }));

    $('.product__form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!variant?.availableForSale) return;
      clampQty();
      addBtn.disabled = true;
      addBtn.classList.add('is-busy');
      statusEl.className = 'product__status';
      statusEl.textContent = 'Ajout au panier…';
      try {
        await addLine(variant.id, Number(qtyInput.value));
        statusEl.textContent = 'Ajouté au panier.';
        openCart();
      } catch (err) {
        statusEl.textContent = err.message;
        statusEl.classList.add('is-error');
      } finally {
        addBtn.disabled = !variant?.availableForSale;
        addBtn.classList.remove('is-busy');
      }
    });

    update();
    fillPolicies(root);
    document.title = `${product.seo?.title || product.title} — Boutique NM Design`;
    const desc = product.seo?.description || product.descriptionHtml?.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
    if (desc) document.querySelector('meta[name="description"]')?.setAttribute('content', desc);
    // adresse canonique propre à ce produit (sans la variante)
    const canonical = new URL(location.href);
    canonical.search = `?p=${encodeURIComponent(product.handle)}`;
    canonical.hash = '';
    let link = document.querySelector('link[rel="canonical"]');
    if (!link) { link = document.createElement('link'); link.rel = 'canonical'; document.head.append(link); }
    link.href = canonical.toString();
    requestAnimationFrame(() => ScrollTrigger.refresh());
  }

  load();
}
