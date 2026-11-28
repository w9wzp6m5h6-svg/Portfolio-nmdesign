/* ==========================================================================
   SHOPIFY — configuration (vide volontairement)
   --------------------------------------------------------------------------
   Le site fonctionne sans Shopify : « Acquérir cette œuvre » ouvre alors la
   conversation WhatsApp prérédigée (comme sur le site actuel).
   Dès que les deux champs ci-dessous sont renseignés, la boutique s’active :
   prix et disponibilités lus dans Shopify, statut « Vendu » automatique,
   panier, puis paiement sécurisé sur le checkout Shopify.

   Où trouver ces informations (admin Shopify) :
   1. Canal de vente « Headless » → créer un storefront → « Storefront API ».
   2. domaine   : la boutique, ex. « nom-de-la-boutique.myshopify.com »
   3. jeton     : « Public access token » (jeton PUBLIC du Storefront API,
                  conçu pour être visible dans le navigateur).
   Ne JAMAIS mettre ici un jeton d’administration (Admin API, shpat_…).

   Produits : un produit par œuvre, avec le même identifiant (handle) que dans
   assets/js/data.js → champ « shopify » (ex. « pin-up », « hors-cadre »).
   Collections : handles « affranchie » et « forever-pop ».
   Œuvre unique : stock = 1, « Continuer à vendre en rupture » désactivé.
   ========================================================================== */
window.CR_SHOPIFY = {
  domaine: "",
  jeton: "",
  versionApi: "2026-10",
};
