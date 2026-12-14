/**
 * PETIT PRINCE — fiche produit (?p=pp01&c=zinc).
 * Galerie par coloris, vue 3D à la demande, choix du coloris et de la taille (obligatoire),
 * ajout au panier réel (local), mesures, « à porter avec ». Référence inconnue : état « introuvable ».
 */
import { initShell, $, $$, media, cardHTML, paint, toast, shell } from './shell.js';
import { byId, euro, shot } from './data.js';
import { cart, MAX_QTY } from './cart.js';
import { esc } from '../../core/escape.js';
import { env } from '../../core/env.js';

initShell();

const VIEWS = { face: 'Face', 'trois-quarts': 'Trois-quarts', dos: 'Dos', detail: 'Détail', 'bas-face': 'Pantalon, face', 'bas-trois-quarts': 'Pantalon, trois-quarts' };
/** Modèles 3D de chaque pièce (l'ensemble en a deux). */
const MODELS = {
  pp01: [['hoodie', 'Hoodie']], pp02: [['windbreaker', 'Coupe-vent'], ['trackpants', 'Pantalon']], pp03: [['pants', 'Pantalon']],
  pp04: [['tee', 'T-shirt']], pp05: [['jacket', 'Veste']], pp06: [['bag', 'Sac']],
};

const params = new URLSearchParams(location.search);
const p = byId(params.get('p'));

if (!p) {
  $('[data-missing]').hidden = false;
  $('[data-crumb]').textContent = 'Introuvable';
  document.title = 'Pièce introuvable — PETIT PRINCE · concept NM Design';
} else {
  render(p);
}

function render(p) {
  let colour = p.colours.find((c) => c.id === params.get('c'))?.id || p.colours[0].id;
  let size = p.sizes.length === 1 ? p.sizes[0] : '';
  const col = () => p.colours.find((c) => c.id === colour);

  document.title = `${p.name} — PETIT PRINCE · concept NM Design`;
  $('meta[name="description"]')?.setAttribute('content', `${p.name} (${p.ref}) : ${p.tagline} Marque fictive PETIT PRINCE imaginée par NM Design, prix fictif.`);
  $('[data-crumb]').textContent = p.name;
  $('[data-ref]').textContent = `${p.ref} · Collection 01 — Alliage`;
  $('[data-name]').textContent = p.name;
  $('[data-price]').innerHTML = `${euro(p.price)} <span class="pp-buy__fict">prix fictif</span>`;
  $('[data-tagline]').textContent = p.tagline;
  $('[data-description]').textContent = p.description;
  $('[data-features]').innerHTML = p.features.map((f) => `<li>${esc(f)}</li>`).join('');
  $('[data-materials]').textContent = p.materials;
  $('[data-care]').textContent = p.care;
  $('[data-measures-caption]').textContent = p.measures.size === 'Unique' ? 'Taille unique' : `Mesures à plat, taille ${p.measures.size}`;
  $('[data-measures]').innerHTML = p.measures.rows.map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join('');
  $('[data-piece]').hidden = false;

  // galerie ---------------------------------------------------------------------------------------
  const gallery = $('[data-gallery]');
  const renderGallery = () => {
    const c = col();
    gallery.innerHTML = c.views.map((v, i) => `<figure>
      <img src="${esc(media(shot(p, c.id, v, 1200)))}" srcset="${esc(`${media(shot(p, c.id, v, 640))} 640w, ${media(shot(p, c.id, v, 1200))} 1200w`)}" sizes="${i === 0 ? '(max-width: 1100px) 100vw, 60vw' : '(max-width: 560px) 100vw, (max-width: 1100px) 50vw, 30vw'}" alt="${esc(`${p.name}, coloris ${c.name}, ${VIEWS[v].toLowerCase()}`)}" width="1200" height="1500" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" />
      <figcaption class="pp-mono">${esc(VIEWS[v])}</figcaption>
    </figure>`).join('');
  };
  renderGallery();

  // coloris --------------------------------------------------------------------------------------------
  const colours = $('[data-colours]');
  colours.innerHTML = p.colours.map((c) => `<label class="pp-option pp-swatch"><input type="radio" name="colour" value="${esc(c.id)}" aria-label="${esc(c.name)}"${c.id === colour ? ' checked' : ''} /><span data-c="${esc(c.hex)}"></span></label>`).join('');
  paint(colours);
  const colourName = $('[data-colour-name]');
  colourName.textContent = col().name;
  if (p.colours.length === 1) colours.closest('.pp-field').classList.add('is-single');
  colours.addEventListener('change', (e) => {
    colour = e.target.value;
    colourName.textContent = col().name;
    renderGallery();
    viewer?.setColour(col().hex);
    try { history.replaceState(null, '', `${location.pathname}?p=${p.id}${colour === p.colours[0].id ? '' : `&c=${colour}`}`); } catch { /* cadre restreint */ }
  });

  // tailles ------------------------------------------------------------------------------------------
  const sizes = $('[data-sizes]');
  const sizeName = $('[data-size-name]');
  const error = $('[data-error]');
  const field = $('[data-size-field]');
  sizes.innerHTML = p.sizes.map((s) => `<label class="pp-option"><input type="radio" name="size" value="${esc(s)}"${s === size ? ' checked' : ''} /><span>${esc(s === 'Unique' ? 'Unique' : s)}</span></label>`).join('');
  sizeName.textContent = size === 'Unique' ? 'Taille unique' : '';
  sizes.addEventListener('change', (e) => {
    size = e.target.value;
    sizeName.textContent = size === 'Unique' ? 'Taille unique' : size;
    error.textContent = '';
    field.removeAttribute('aria-invalid');
  });

  $('[data-guide]').addEventListener('click', () => {
    const panel = $('[data-measures-panel]');
    panel.open = true;
    panel.scrollIntoView({ behavior: env.reducedMotion ? 'auto' : 'smooth', block: 'center' });
    $('summary', panel).focus({ preventScroll: true });
  });

  // ajout au panier ---------------------------------------------------------------------------------
  const addBtn = $('[data-add]');
  addBtn.innerHTML = `Ajouter au panier<span class="pp-btn__sep" aria-hidden="true">—</span>${euro(p.price)}`;
  $('[data-buy]').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!size) {
      error.textContent = 'Choisis une taille pour ajouter la pièce au panier.';
      field.setAttribute('aria-invalid', 'true');
      $('input', sizes)?.focus();
      return;
    }
    const added = cart.add({ id: p.id, colour, size, qty: 1 });
    if (!added) { toast(`Quantité maximale atteinte (${MAX_QTY}) pour cette taille.`); return; }
    if (!cart.persisted) toast('Ajouté. Ce navigateur n\'enregistre pas le panier : il disparaîtra en quittant la page.');
    if (shell.openDrawer) shell.openDrawer(addBtn);
    else toast(`${p.name} ajouté au panier.`);
  });

  // vue 3D (chargée à la demande) -----------------------------------------------------------------
  let viewer = null;
  const tabs = $('[data-tabs]');
  const box = $('[data-viewer]');
  const status = $('[data-viewer-status]');
  const canvas = $('[data-viewer-canvas]');
  const models = MODELS[p.id] || [];
  let model = models[0]?.[0];
  if (env.webgl && models.length) {
    tabs.hidden = false;
    const parts = $('[data-viewer-parts]');
    if (models.length > 1) {
      parts.hidden = false;
      parts.innerHTML = models.map(([m, label], i) => `<button class="pp-chip" type="button" data-part="${esc(m)}" aria-pressed="${i === 0}">${esc(label)}</button>`).join('');
      parts.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-part]');
        if (!b || b.dataset.part === model) return;
        model = b.dataset.part;
        $$('[data-part]', parts).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        viewer?.dispose(); viewer = null;
        await openViewer();
      });
    }
    const openViewer = async () => {
      status.hidden = false;
      status.textContent = 'Chargement de la 3D…';
      try {
        const { createViewer } = await import('./viewer.js');
        viewer = await createViewer(canvas, { base: media('media/works/petit-prince/garments/'), model, hex: col().hex, lite: env.lite, reduced: env.reducedMotion, dpr: env.dpr });
        status.hidden = true;
      } catch (err) {
        console.warn('[PETIT PRINCE] vue 3D indisponible.', err);
        status.textContent = 'La vue 3D n\'a pas pu se charger sur cet appareil. Les photos restent disponibles.';
      }
    };
    tabs.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-tab]');
      if (!b) return;
      const is3d = b.dataset.tab === '3d';
      $$('[data-tab]', tabs).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      box.hidden = !is3d;
      gallery.hidden = is3d;
      if (is3d && !viewer) await openViewer();
    });
  }

  // à porter avec -----------------------------------------------------------------------------------
  const pairs = p.pairs.map(byId).filter(Boolean);
  if (pairs.length) {
    const list = $('[data-pairs]');
    list.innerHTML = pairs.map((x) => cardHTML(x)).join('');
    paint(list);
    $('[data-pairs-section]').hidden = false;
  }
}
