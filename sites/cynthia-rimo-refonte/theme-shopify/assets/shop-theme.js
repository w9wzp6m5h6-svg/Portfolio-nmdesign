/* Boutique — version thème Shopify : le site EST la boutique.
   Prix et disponibilités sont écrits dans la page par Shopify (layout/theme.liquid → window.CR_BOUTIQUE).
   Panier et paiement passent par l’API panier de Shopify, sur le même domaine : aucune clé, aucun jeton.
   Même interface que shop.js (version site indépendant) :
   Boutique.active · produit(handle) · panier · erreur · surChangement(fn) · synchroniser() · ajouter(handle) · retirer(ligne) · payer() */
(function () {
  "use strict";
  const S = window.CR_BOUTIQUE;
  const active = !!S;
  const racine = ((S && S.racine) || "/").replace(/\/?$/, "/");
  const INDISPONIBLE = "La boutique est momentanément indisponible. Vous pouvez nous écrire pour acquérir une œuvre.";
  const auditeurs = new Set();
  const produits = new Map(); // handle → { variantId, dispo, prix, devise }
  let panier = null, erreur = "";

  if (S) Object.keys(S.produits || {}).forEach(h => {
    const p = S.produits[h];
    produits.set(h, { variantId: p.variantId, dispo: !!(p.dispo && p.variantId), prix: p.prix / 100, devise: S.devise || "EUR" });
  });

  const signaler = () => auditeurs.forEach(f => { try { f() } catch (e) { console.error(e) } });

  // Panier Shopify (format de l’API panier) → format attendu par app.js
  function convertir(c) {
    if (!c) return null;
    return {
      id: c.token, checkoutUrl: racine + "checkout", totalQuantity: c.item_count,
      cost: { totalAmount: { amount: c.total_price / 100, currencyCode: c.currency } },
      lines: { nodes: (c.items || []).map(i => ({ id: i.key, quantity: i.quantity, merchandise: { id: i.variant_id, product: { handle: i.handle, title: i.product_title } } })) },
    };
  }
  async function api(chemin, corps) {
    let r, j;
    try {
      r = await fetch(racine + chemin, corps
        ? { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(corps) }
        : { headers: { Accept: "application/json" } });
      j = await r.json();
    } catch (e) { console.error(e); throw new Error(INDISPONIBLE) }
    if (!r.ok) throw new Error((j && (j.description || j.message)) || INDISPONIBLE); // ex. œuvre épuisée entre-temps
    return j;
  }
  function garder(c) { panier = convertir(c); erreur = ""; signaler() }
  if (S && S.panier) panier = convertir(S.panier);

  window.Boutique = {
    active,
    get panier() { return panier },
    get erreur() { return erreur },
    produit: handle => produits.get(handle),
    surChangement(fn) { auditeurs.add(fn); return () => auditeurs.delete(fn) },

    /** Les prix sont déjà dans la page ; on relit seulement le panier (retour arrière, autre onglet).
        Répond false : rien à redessiner. */
    async synchroniser() {
      if (!active) return false;
      try { garder(await api("cart.js")) } catch (e) { erreur = INDISPONIBLE; signaler() }
      return false;
    },

    async ajouter(handle) {
      if (!active) throw new Error("Boutique non connectée");
      const p = produits.get(handle);
      if (!p || !p.variantId) throw new Error("Cette œuvre n’est pas encore en vente en ligne.");
      if (!p.dispo) throw new Error("Cette œuvre est vendue.");
      if (panier && panier.lines.nodes.some(l => l.merchandise.product.handle === handle)) return panier; // pièce unique : une seule fois
      await api("cart/add.js", { items: [{ id: p.variantId, quantity: 1 }] });
      garder(await api("cart.js"));
      return panier;
    },

    async retirer(cle) { garder(await api("cart/change.js", { id: cle, quantity: 0 })) },

    /** Paiement : le checkout sécurisé de Shopify. */
    async payer() {
      if (!panier || !panier.totalQuantity) throw new Error("Votre panier est vide.");
      location.href = panier.checkoutUrl;
    },
  };
})();
