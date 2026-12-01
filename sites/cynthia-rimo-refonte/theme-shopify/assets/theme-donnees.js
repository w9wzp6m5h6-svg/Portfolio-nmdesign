/* Thème Shopify : les images du site sont des fichiers du thème (dossier assets, sans sous-dossier).
   Shopify donne l’adresse exacte de chacune (snippets/cr-images.liquid → window.CR_IMAGES, filtre asset_url) :
   on remplace « assets/img/<dossier>/<fichier> » de data.js par cette adresse. */
(function () {
  "use strict";
  const table = window.CR_IMAGES || {}, base = window.CR_ASSETS || "", motif = /^assets\/img\/[^/]+\/([^/]+)$/;
  (function parcourir(o) {
    for (const k in o) {
      const v = o[k];
      if (typeof v === "string") { const m = v.match(motif); if (m) o[k] = table[m[1]] || base + m[1] }
      else if (v && typeof v === "object") parcourir(v);
    }
  })(window.CR);
})();
