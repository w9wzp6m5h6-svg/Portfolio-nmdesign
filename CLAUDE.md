# NM Design — mémoire de projet (à lire en premier)

Portfolio et boutique de **Noah Milsztajn — NM Design** (design digital, Côte d'Azur).
État détaillé, décisions, tests et prochaines étapes : **`docs/ETAT-DU-PROJET.md`** (à tenir à jour à chaque session).

## Règles de travail
- Répondre et documenter **en français** (légendes, descriptions d'outils comprises).
- **Ne rien inventer** : prix, informations légales (statut, SIRET, adresse), avis, chiffres. Ce qui manque est signalé, jamais simulé.
- **Aucun faux commerce** : pas de faux panier, faux paiement, faux stock ni fausse commande. Tout ce qui vend passe par Shopify (`src/shop/`).
- Demander avant toute action irréversible ou touchant aux paramètres financiers, juridiques, au domaine ou aux données Shopify (création/suppression de produits, prix, paiements).
- Déploiement autorisé par Noah via `tools/deploy/netlify.mjs` (contrôles + vérification publique), jamais une version de test (mock.shop).
- Jamais de secret dans le dépôt (jeton Shopify privé, clé Netlify…). Seul un jeton **public** Storefront peut figurer dans `src/data/shop.js`.
- Pas d'identifiant de modèle d'IA dans le dépôt. Branche de travail : `claude/portfolio-noah-v2-0hyk04` ; pas de pull request sans demande.

## Commandes
```bash
npm ci                    # dépendances
npm run dev               # développement (localhost:5173)
npm run build             # version publiée → dist/
npm run check:security    # contrôle de dist/ (CSP, en-têtes, secrets)
# version de TEST reliée à la boutique de démo officielle Shopify (jamais publiée) :
NM_SHOP_TEST=1 VITE_SHOP_ENDPOINT=https://mock.shop/api npx vite build --outDir /tmp/dist-shop
npx vite preview --outDir /tmp/dist-shop --port 4180
NODE_USE_ENV_PROXY=1 node tools/qa/shop.mjs http://localhost:4180/ https://mock.shop/api   # parcours d'achat (56 contrôles)
NODE_USE_ENV_PROXY=1 node tools/qa/responsive.mjs http://localhost:4180/                    # 19 formats × 8 pages
# mise en ligne (deux adresses Netlify, vérification publique, retour arrière documenté) :
NETLIFY_AUTH_TOKEN=proxy-injected NODE_USE_ENV_PROXY=1 node tools/deploy/netlify.mjs dist
```

## Structure
- Pages : `index.html`, `projets/`, `a-propos/`, `offres/`, `boutique/`, `boutique/produit/`, `concepts/elan/`, `concepts/portant/`, `concepts/azurea/`, `concepts/petit-prince/` (+ `collection/`, `piece/`, `maison/`, `panier/`) (liste dans `vite.config.js` → `PAGES`).
- Gabarits partagés : `src/partials/*.html` (`<!-- include:x -->`, `{{href:page}}`, blocs `<!-- if:shop -->` / `<!-- if:noshop -->`).
- Données : `src/data/site.js` (contact, légal), `src/data/projects.js` (études de cas), `src/data/shop.js` (boutique).
- Boutique Shopify : `src/shop/` (client Storefront, panier, catalogue, fiche, offres) + `src/styles/shop.css`.
- Sécurité : CSP en `<meta>` générée au build, en-têtes depuis `vercel.json` → `_headers` (Netlify).
- Concept AZURÉA (yachting) : `concepts/azurea/index.html`, `src/concepts/azurea/` ; film et photos Pexels dans `public/media/works/azurea/` (crédits dans `CREDITS.md`).
- Médias : `tools/media/variants.mjs` (déclinaisons WebP), `tools/capture/case-studies.mjs` (captures Azuréa + vrai site Cynthia Rimo).
- PETIT PRINCE® (marque de streetwear de Noah, Drop 001 : Windbreaker Set + NY Plate Cap) : `concepts/petit-prince/`, `src/concepts/petit-prince/` (monde 3D `world.js` : atelier, presse, boutique, portant ; `3d/` modèles ; `data.js` produits tirés des planches, prix `null`, tailles indicatives, `SHOPIFY.variants` vide ; `sound.js` son synthétisé). Outils : `tools/petit-prince/` (planches officielles, `boards.mjs` découpe, `bake.mjs` vêtements simulés, `studio.html` + `render.mjs` rendus et affiches), `tools/capture/petit-prince.mjs` (captures de l'étude de cas). Rendu logiciel lent : `?intro=0` saute l'ouverture, `?mode=2d` force le repli.
- Reel Instagram Azuréa (concept fictif) : `tools/reel-azurea/` (partition `musique/score.js`, musique synthétisée mixée avec la voix de Noah, `voix/` traitement de la voix, montage, capture du site en typographie luxe, rendu 4K `reel/rendu-4k.sh`, EDL ; aucun média versionné).
- Tests : `tools/qa/*.mjs` (Playwright, déjà installé dans l'environnement cloud).
