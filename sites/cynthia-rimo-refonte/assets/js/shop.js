/* Boutique — Shopify en moteur, le site en vitrine (Storefront API, sans dépendance).
   Inactif tant que CR_SHOPIFY n’est pas renseigné : aucune transaction simulée.
   API : Boutique.active · Boutique.synchroniser() · Boutique.ajouter(slug) · Boutique.retirer(ligneId)
         Boutique.panier · Boutique.payer() · Boutique.surChangement(fn) */
(function () {
  "use strict";
  const cfg = window.CR_SHOPIFY || {};
  const active = !!(cfg.domaine && cfg.jeton);
  const CLE = "cr-panier";
  const auditeurs = new Set();
  const produits = new Map(); // handle → { variantId, dispo, prix, devise, collections }
  let panier = null, erreur = "";

  const signaler = () => auditeurs.forEach(f => { try { f() } catch (e) { console.error(e) } });
  const lire = k => { try { return localStorage.getItem(k) } catch (e) { return null } };
  const ecrire = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v) } catch (e) {} };

  const INDISPONIBLE = "La boutique est momentanément indisponible. Vous pouvez nous écrire pour acquérir une œuvre.";
  async function gql(query, variables) {
    let r, j;
    try {
      r = await fetch(`https://${cfg.domaine}/api/${cfg.versionApi || "2026-10"}/graphql.json`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Shopify-Storefront-Access-Token": cfg.jeton },
        body: JSON.stringify({ query, variables }),
      });
      j = await r.json();
    } catch (e) { console.error(e); throw new Error(INDISPONIBLE) } // réseau coupé, réponse illisible
    if (!r.ok || (j.errors && j.errors.length)) { console.error("Shopify", r.status, j.errors); throw new Error(INDISPONIBLE) }
    return j.data;
  }

  const CHAMPS_PANIER = `id checkoutUrl totalQuantity cost { totalAmount { amount currencyCode } }
    lines(first: 50) { nodes { id quantity merchandise { ... on ProductVariant { id product { handle title } } } } }`;

  function garderPanier(c) {
    panier = c || null; ecrire(CLE, panier ? panier.id : null);
    if (panier && (!panier.lines || !panier.lines.nodes.length)) { /* panier vide : on le garde pour réutilisation */ }
    signaler();
  }

  const Boutique = {
    active,
    get panier() { return panier },
    get erreur() { return erreur },
    produit: handle => produits.get(handle),
    surChangement(fn) { auditeurs.add(fn); return () => auditeurs.delete(fn) },

    /** Lit prix, disponibilité et collections dans Shopify, puis restaure le panier. */
    async synchroniser() {
      if (!active) return;
      try {
        let apres = null, page = 0;
        do {
          const d = await gql(`query($apres: String) { products(first: 100, after: $apres) {
              pageInfo { hasNextPage endCursor }
              nodes { handle availableForSale
                priceRange { minVariantPrice { amount currencyCode } }
                variants(first: 1) { nodes { id availableForSale } }
                collections(first: 10) { nodes { handle title } } } } }`, { apres });
          d.products.nodes.forEach(p => produits.set(p.handle, {
            variantId: p.variants.nodes[0] && p.variants.nodes[0].id,
            dispo: p.availableForSale && !!(p.variants.nodes[0] && p.variants.nodes[0].availableForSale),
            prix: +p.priceRange.minVariantPrice.amount, devise: p.priceRange.minVariantPrice.currencyCode,
            collections: p.collections.nodes,
          }));
          apres = d.products.pageInfo.hasNextPage ? d.products.pageInfo.endCursor : null;
        } while (apres && ++page < 10);
        const id = lire(CLE);
        if (id) { const d = await gql(`query($id: ID!) { cart(id: $id) { ${CHAMPS_PANIER} } }`, { id }); garderPanier(d.cart) }
        erreur = ""; signaler();
      } catch (e) { erreur = INDISPONIBLE; signaler() }
    },

    /** Ajoute l’œuvre au panier Shopify (crée le panier si besoin). */
    async ajouter(handle) {
      if (!active) throw new Error("Boutique non connectée");
      const p = produits.get(handle);
      if (!p || !p.variantId) throw new Error("Cette œuvre n’est pas encore en vente en ligne.");
      if (!p.dispo) throw new Error("Cette œuvre est vendue.");
      if (panier && panier.lines.nodes.some(l => l.merchandise.product.handle === handle)) return panier;
      const lignes = [{ merchandiseId: p.variantId, quantity: 1 }];
      const d = panier
        ? await gql(`mutation($id: ID!, $l: [CartLineInput!]!) { cartLinesAdd(cartId: $id, lines: $l) { cart { ${CHAMPS_PANIER} } userErrors { message } } }`, { id: panier.id, l: lignes })
        : await gql(`mutation($l: [CartLineInput!]!) { cartCreate(input: { lines: $l }) { cart { ${CHAMPS_PANIER} } userErrors { message } } }`, { l: lignes });
      const res = d.cartLinesAdd || d.cartCreate;
      if (res.userErrors.length) throw new Error(res.userErrors[0].message);
      garderPanier(res.cart); return panier;
    },

    async retirer(ligneId) {
      if (!panier) return;
      const d = await gql(`mutation($id: ID!, $l: [ID!]!) { cartLinesRemove(cartId: $id, lineIds: $l) { cart { ${CHAMPS_PANIER} } userErrors { message } } }`, { id: panier.id, l: [ligneId] });
      if (d.cartLinesRemove.userErrors.length) throw new Error(d.cartLinesRemove.userErrors[0].message);
      garderPanier(d.cartLinesRemove.cart);
    },

    /** Paiement sécurisé : redirection vers le checkout hébergé par Shopify.
        Le lien est redemandé au moment de payer (recommandation Shopify : il peut expirer). */
    async payer() {
      if (!panier || !panier.totalQuantity) return;
      const d = await gql(`query($id: ID!) { cart(id: $id) { ${CHAMPS_PANIER} } }`, { id: panier.id });
      if (!d.cart) { garderPanier(null); throw new Error("Votre panier a expiré. Ajoutez à nouveau l’œuvre pour la régler.") }
      garderPanier(d.cart);
      if (!panier.totalQuantity || !panier.checkoutUrl) throw new Error("Votre panier est vide.");
      location.href = panier.checkoutUrl;
    },
  };
  window.Boutique = Boutique;
})();
