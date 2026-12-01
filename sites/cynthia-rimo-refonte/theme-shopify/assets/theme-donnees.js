/* Thème Shopify : les images du site sont des fichiers du thème (dossier assets, sans sous-dossier).
   On remplace « assets/img/<dossier>/<fichier> » de data.js par l’adresse du fichier sur le CDN de Shopify. */
(function () {
  "use strict";
  const base = window.CR_ASSETS || "", motif = /^assets\/img\/[^/]+\/([^/]+)$/;
  (function parcourir(o) {
    for (const k in o) {
      const v = o[k];
      if (typeof v === "string") { const m = v.match(motif); if (m) o[k] = base + m[1] }
      else if (v && typeof v === "object") parcourir(v);
    }
  })(window.CR);
})();
