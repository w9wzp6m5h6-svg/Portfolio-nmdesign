# NM Design — état du projet

> Document de continuité : à lire en début de session, à mettre à jour en fin de session.
> Dernière mise à jour : **20/12/2026**.

## 1. En bref

| Sujet | État |
| --- | --- |
| Site public | **En ligne** : https://nmdesignportfolio.netlify.app (canonique) et https://nmdesignportfolioo.netlify.app — même version |
| Boutique Shopify | **Reliée à la vraie boutique** « Ma boutique 2 » (`bsr16y-0d.myshopify.com`, Basic, EUR). Fermée pour l'instant (mot de passe actif, 0 produit) : le site masque la boutique et l'affichera **automatiquement** dès qu'elle sera ouverte avec au moins un produit |
| Projet réel Cynthia Rimo | Étude de cas « Art & Digital Experience » avec **View live project ↗** vers https://cynthirimo.myshopify.com/ (thème Shopify sur mesure, 16 œuvres en vente, vérifié le 04/12/2026) |
| Concept AZURÉA Yachting | Site complet `concepts/azurea/` (film drone, flotte, fiches, expériences, réservation avec estimation) + étude de cas n° 02 |
| Paiement | Checkout Shopify (rien n'est simulé sur le site). À activer dans ta boutique (identité, SIRET, banque) |
| Mentions légales | **Incomplètes** : statut, SIRET, adresse (et TVA) à fournir — obligatoires pour vendre |
| Reel Instagram AZURÉA | **Version 2 livrée le 05/12/2026** (concept fictif) : voix off de Noah calée sur l'image, musique réarrangée « prestige » autour de la voix, typographie luxe du site dans la capture (Cormorant + Jost), master **4K 2160 × 3840** et version Instagram 1080 réduite depuis le 4K. v1 (sans voix) conservée. Fabrication dans `tools/reel-azurea/` |
| PETIT PRINCE® — Drop 001 | **Pas en ligne** (Noah veut d'abord un aperçu sans publier). Aperçu **privé** sur claude.ai, même lien mis à jour le 15/12 au soir : https://claude.ai/artifact/5bL4s86sVnUW3hbxLsF54A (accueil, collection, fiches 3D, atelier 3D, maison, panier ; le portfolio n'y est pas). Site de marque en thème clair éditorial : accueil (rideau, hero aux 4 coloris), collection, **fiche 3D par coloris** (rotation 360°, zoom, vues, points de détail, galerie HD, planche), atelier 3D sombre conservé (presse, boutique, portant des premiers prototypes). Windbreaker Set en **4 coloris** + NY Plate Cap, d'après **5 planches officielles**. Étude de cas n° 09 inchangée (première version). **Prix, grilles de tailles, logos vectoriels et produits Shopify à fournir** ; aucun paiement |
| **NM AGENCY** (nouvelle façade) | **Construite, testée, pas en ligne.** Aperçu **privé** sur claude.ai : https://claude.ai/artifact/8yautMfC1ubsbLHyy7NebY (build `npm run agency:artifact`). Site à part dans `nm-agency/` (le portfolio actuel n'est pas modifié) : plateau de tournage WebGL, logo NM Agency 3D chrome rouge d'après la photo de Noah, projets du portfolio, 4 offres, studio, formulaire. **Plateau optimisé le 20/12** (appels de dessin ÷ 4 environ, ombres calculées une fois, matériaux compilés avant l'intro, logo calculé dans un Worker, résolution adaptative ULTRA / BALANCED / PERFORMANCE, Lighthouse 62 → 75) : mesuré en rendu logiciel, **images/s réelles à relever sur de vrais appareils avec `?perf`**. **Puis, le même jour** : navigation instantanée (retour aux projets 5,7 s → 0,5 s, plateau chargé seulement quand l'accueil redevient visible), défilement allégé, ombres douces et occlusion **calculées dans Blender (Cycles)** sur le vrai décor, chrome qui reflète le vrai plateau (ULTRA), respiration de caméra. **Tarifs proposés à valider**, mentions légales et TVA manquantes, destination du formulaire à activer, adresse de publication à choisir. Détails : `nm-agency/README.md` |
| Formulaire « Démarrer un projet » | Prépare un e-mail (honnête, rien n'est envoyé à ta place). Envoi direct possible avec Formspree/Web3Forms (voir MISE-EN-LIGNE.md § 3) |

## 2. Architecture

- **Site** : Vite 7, multi-pages statiques, JavaScript natif (modules), GSAP + ScrollTrigger, Lenis, Three.js à la demande. Polices Space Grotesk + Inter auto-hébergées.
- **Pages** : accueil, projets (+ études de cas en surimpression `#/work/…`), à propos, offres, **boutique**, **fiche produit** (`/boutique/produit/?p=…`), concepts ÉLAN et PORTANT, diagnostic (non lié).
- **Boutique (headless)** : le navigateur appelle la Storefront API de Shopify (`src/shop/`). Shopify est la seule source : produits, prix, variantes, stocks, panier, paiement, commandes. Détails : `SHOPIFY.md`.
- **Blocs conditionnels** : `<!-- if:shop -->` / `<!-- if:noshop -->` dans les gabarits. Sans boutique configurée : pas de lien Boutique, pas de panier ; la page `/boutique/` affiche « La boutique en ligne ouvre bientôt » (non indexée).
- **Sécurité** : CSP en `<meta>` générée au build (ajoute automatiquement l'adresse de la boutique et le CDN d'images Shopify quand elle est configurée), en-têtes HTTP via `_headers`, `security.txt`.
- **Hébergement** : Netlify (compte `noah-milsztajn`), déploiement par `tools/deploy/netlify.mjs`.

## 3. Décisions (journal)

| Date | Décision | Raison |
| --- | --- | --- |
| 29/11/2026 | Boutique en **headless** (Storefront API depuis le site Netlify), pas de thème Liquid pour l'instant | Garde le design, les animations et le lien Instagram ; Shopify gère tout le commerce ; zéro serveur. Un thème complet reste possible plus tard |
| 29/11/2026 | Accès **sans jeton** (tokenless) par défaut, jeton public facultatif | Documenté par Shopify pour produits, collections, panier ; aucun secret dans le site |
| 29/11/2026 | Recréation du site Netlify `nmdesignportfolio` + déploiement identique sur `nmdesignportfolioo` | L'adresse d'origine renvoyait « site introuvable » ; les deux liens déjà partagés fonctionnent |
| 29/11/2026 | `dist/` reste suivi par Git | Les lanceurs de démo (Mac/Windows) servent `dist/` après téléchargement du dépôt |
| 29/11/2026 | Aucun produit créé, aucun prix fixé par Claude | Décision commerciale de Noah (grille 149–550 € affichée / 390–990 € provisoire) |
| 29/11/2026 | Site relié à `bsr16y-0d.myshopify.com` avec **ouverture automatique** (`src/shop/status.js`) | La boutique apparaît seule dès qu'elle est ouverte et non vide : aucune intervention dans le code pour la lancer |
| 05/12/2026 | Reel Azuréa : musique **synthétisée** (pas de bibliothèque musicale) | Licences Mixkit illisibles depuis l'environnement ; une création originale évite tout morceau tiers et toute revendication de droits |
| 05/12/2026 | Reel : un seul minutage (`musique/score.js`) lu par la musique et par le montage | Coupes sur la mesure (96 BPM, 2,5 s), aucun décalage possible entre son et image |
| 05/12/2026 | Voix off : emplacements, texte, sous-titres et script de mixage seulement | Brief : « sans inventer d'enregistrement ». Aucune voix de synthèse |
| 05/12/2026 | Reel v2 : la voix de Noah est découpée par phrase et chaque phrase est replacée sur l'image (`VO_TAKES`), plutôt que posée d'un bloc | Les mots clés tombent sur les coupes (« l'exceptionnel » → yacht 8,75 s, « inspirée » → reflets 16,25 s, « chaque détail » → fiche) ; le bruit entre les phrases disparaît |
| 05/12/2026 | Typographie luxe appliquée **à la capture du Reel seulement** | Demande « sans toucher à la vidéo » ; modifier le site en ligne demande un déploiement, donc l'accord de Noah |
| 05/12/2026 | 4K = plans repréparés depuis les originaux Pexels + site en triple densité + montage dessiné à double résolution | Même montage au pixel près ; seuls le coucher de soleil (4K vertical natif), le texte, le logo et le site sont en vraie 4K, les autres plans sont agrandis (× 1,8 à × 2,7) |
| 14/12/2026 | PETIT PRINCE® : seuls les 2 produits des planches (Windbreaker Set, NY Plate Cap) ; textes, matières et détails repris mot pour mot | Brief : « produits réels uniquement », rien d'inventé. L'ancienne collection fictive (6 pièces, campagne) est retirée du site et reste dans l'historique git |
| 14/12/2026 | Prix `null` (« Prix au lancement »), tailles marquées indicatives (`sizesConfirmed: false`), aucun bouton Commander tant que `SHOPIFY.variants` est vide | Non fournis par les planches ; « Ne simule pas une connexion Shopify si elle n'existe pas » |
| 14/12/2026 | Script « Made With Love » en Yellowtail (Apache 2.0) | Police de remplacement en attendant les logos vectoriels de la marque |
| 14/12/2026 | Pages PETIT PRINCE® en `noindex` ; mention « Sans lien avec l'œuvre d'Antoine de Saint-Exupéry » | « Le Petit Prince » est une marque de la succession Saint-Exupéry : n'utiliser ® que si la marque est réellement déposée |
| 15/12/2026 | Flou de profondeur réduit en vue boutique (fort seulement fiche ouverte) | Sur ordinateur, le flou transformait le ® de l'enseigne et le néon en taches |
| 15/12/2026 | « Master Website Upgrade » : site de marque en **thème clair** (papier ivoire, encre noire, bordeaux, rose poudré) ; la boutique 3D sombre devient l'**atelier 3D** (`atelier/`), conservée telle quelle | Direction artistique du brief (éditorial, minimaliste) ; « ne détruis pas l'existant sans raison » |
| 15/12/2026 | Fiche produit : la pièce en 3D **dans la page** (pas de fenêtre), affiche HD au même cadrage que la 3D puis fondu, rendu seulement quand quelque chose bouge | Le visiteur voit la pièce tout de suite, sans saut ; économie de batterie ; repli 2D identique |
| 15/12/2026 | Matière affichée = **celle des planches** (molleton coton premium 420 g/m², « 450 GSM » pour le rose), pas le « nylon ripstop » du brief | Les planches sont la référence produit ; l'écart est signalé à Noah |
| 15/12/2026 | Doublure de capuche d'après chaque planche (pas de rose poudré imposé) ; baskets blanches génériques sans logo ; mesures de la planche Noir / Ivoire (taille L) | Fidélité aux planches ; pas de logo d'une autre marque |
| 15/12/2026 | `viewer.js` (ancienne visionneuse de la fiche) supprimé | Remplacé par `product-stage.js` ; plus aucun import. Reste dans l'historique git |
| 20/12/2026 | NM AGENCY : le chrome du logo **reflète le vrai plateau** en ULTRA (capture HDR, intensité 0,4) au lieu du décor de panneaux | **Validé par Noah** après la planche avant/après : même teinte de rouge, environ 8 % plus lumineux, reflets du plateau en plus. Retour possible en une ligne (`chrome.envMap` dans `scene.js`) ; `?env=0` pour comparer |

## 4. Fait pendant la session du 29/11/2026

- **Lien du site rétabli** (site introuvable → recréé, rendu public, vérifié).
- **Boutique Shopify** : client Storefront (contexte France, délais, erreurs claires), catalogue + filtres de collection, fiche produit (galerie, options, variantes, prix barré, disponibilité, quantité), panier latéral réel (ajout, +/−, retrait, sous-total/total Shopify, politiques), redirection checkout, panier conservé entre les pages, produits liés aux cartes de la page Offres (identifiants dans `SHOPIFY.md`), canonique par produit.
- **Corrections** : en-tête qui disparaissait après un lien du menu mobile (défilement automatique) ; `security.txt` introuvable sur Netlify (réécriture `_redirects`) ; zones tactiles portées à 44 px (pied de page, navigation tablette, liens « → », sélecteurs du lab, outils ÉLAN, liens PORTANT, index du showcase, fil d'Ariane) ; « Sac » du concept PORTANT renommé « Sac démo » ; faux positif de l'audit (balise canonical).
- **Outils** : `tools/qa/shop.mjs` (parcours d'achat), `tools/qa/responsive.mjs` (19 formats × 9 pages ; `SET=petit-prince` : 7 pages du concept ; `ONLY=touch` formats tactiles ; `PAGE=piece` pages dont l'adresse contient ce texte), `tools/deploy/netlify.mjs` (déploiement vérifié).

## 4 bis. Fait pendant la session du 04/12/2026

- **AZURÉA Yachting** (concept luxe, Monaco) : film drone réel (Pexels 13525313) étalonné bleu nuit, ralenti 2×, boucle fondue, version verticale pour téléphone, MP4 + WebM ; ouverture en 4 temps (0–2 s marque, 2–5 s film, 5–8 s titre, 8 s invitation), écourtée à la seconde visite ; navigation transparente → bleu nuit ; flotte de 3 yachts avec transition image → fiche plein écran (lien direct `#azurea-62`, retour navigateur) ; 3 expériences ; réservation (yacht, date, durée, passagers limités, estimation immédiate, rien n'est envoyé) ; menu mobile, focus, Échap, mouvement réduit, fonctionne sans JavaScript. Serif Cormorant Garamond auto-hébergée.
- **Étude de cas Azuréa** (n° 02, sélection de l'accueil) : bloc « film » (nouveau, `src/project/live/film.js`), captures desktop/mobile, palette, typographie, lien vers le site.
- **Cynthia Rimo** : titre et catégorie « Art & Digital Experience », couverture et captures du **vrai site en ligne** (Shopify), lien **View live project ↗** (étude de cas + accueil), section e-commerce, fonctionnalités marquées « en ligne » (vues sur le site) ou « intégré » (version HTML), version HTML toujours explorable (« Aperçu interactif »).
- Numérotation des projets décalée (Azuréa 02 → Oscillo 08) ; test `projects.mjs` mis à jour.

## 4 ter. Fait pendant la session du 05/12/2026 — Reel Instagram AZURÉA

- **Format** : 38 s, 9:16, 1080 × 1920, 30 i/s, H.264 High 4.1 + AAC 48 kHz, −14 LUFS. Neuf plans calés sur la musique : Monaco, approche du voilier, yacht vu du dessus (ralenti), orbite, reflets, repli du film dans un téléphone, vrai site Azuréa capturé image par image (accueil, flotte, fiche, réservation), coucher de soleil, logo NM Design tracé.
- **Rushes** : Pexels 12890562, 12084777, 13525313 et 15749384 (originaux intacts). Étalonnage bleus méditerranéens, blancs réchauffés, noirs propres.
- **Titres** : MONACO / FRENCH RIVIERA, AZURÉA / YACHT CHARTER EXPERIENCE, BEYOND THE HORIZON. Le bandeau « Azuréa Yachting — concept NM Design » est permanent pendant la séquence du site.
- **Musique** : originale, ambient électronique, sonie par séquence −21,4 → −18,3 → −16,0 → −15,4 → −16,1 LUFS. **Vérifiée par mesure, pas par écoute.**
- **Livrables** (remis à Noah, hors dépôt) :
  - le Reel sans voix off, à publier ;
  - une version avec le texte de la voix off à l'écran (voile doux sous le texte pour la lisibilité) ;
  - une couverture ;
  - le mix et cinq pistes audio ;
  - le kit voix off (script, SRT, `mixer-voix-off.sh`, testé avec des prises factices puis supprimées : la musique baisse de 5,2 dB sous la voix) ;
  - un EDL validé avec OpenTimelineIO ;
  - les rushes préparés (SSIM 0,993) ;
  - les fichiers de fabrication.
- **Écarts signalés** : orbite sur un voilier (pas de yacht à moteur en orbite sous licence libre) ; Monaco de jour, ciel voilé.

### Version 2 (même jour) — voix off de Noah, musique prestige, typographie, 4K
- **Voix** : enregistrement de Noah (38,9 s, conservé intact, non versionné) → nettoyage reproductible au bit près (`voix/traiter-voix.sh`), 6 phrases repérées et transcrites mot à mot (faster-whisper local), replacées sur l'image (`score.js` → `VO_TAKES`). Sous-titres coupés aux respirations. Transcription automatique imparfaite (« du Hôte », « Révi-Ra ») : les sous-titres suivent le texte du brief ; « là où » à vérifier à l'écoute.
- **Musique** : mêmes accords et tempo ; piano feutré dans les silences de la voix, arpège en retrait sous la voix, groove du site moins chargé, cordes sur la signature, accord du logo à 35,4 s (tracé du monogramme). Musique baissée d'environ 4 dB sous chaque phrase ; voix +7 à +11 dB devant la musique ; masters −14 LUFS / −1,5 dBTP (avec et sans voix). **Vérifiée par mesure, pas par écoute.**
- **Typographie du site (capture seulement)** : Cormorant 500 pour les titres, Jost pour le texte, chiffres alignés ; champ date sans sélection résiduelle. Le site en ligne est inchangé.
- **4K** : plans en 2160 × 3840 depuis les originaux, site capturé en 1170 × 2532, montage rendu à double densité (`rendu-4k.sh`). Plans, titres et minutage identiques à la v1 (vérifié sur `timeline.json`).
- **Couleurs** : le rendu image par image encodait en BT.601 sans balise (déjà le cas en v1), lu en BT.709 par iPhone et Instagram (bleus décalés). Corrigé : `render.mjs` sort en BT.709 balisé ; `exports.sh` convertit les anciens rendus avec `colormatrix` (écart moyen de 2 niveaux, neutre, avec l'image du montage). Noah poste la version 4K (175 Mo).

## 4 quater. Fait pendant les sessions des 14–15/12/2026 — PETIT PRINCE® Drop 001

- **Ouverture** (nouvelle, il n'existait qu'un effet CSS sur le logo) : atelier, tubes qui s'allument, presse hydraulique 3D qui descend et écrase un T-shirt siglé (accessoire de mise en scène, pas un produit), caméra au-dessus du T-shirt aplati, contournement, rideau métallique levé, boutique allumée. Environ 10 s, bouton « Passer », une fois par visite, absente en mouvement réduit.
- **Boutique 3D** (`world.js`, une seule scène) : béton, sol réfléchissant (ordinateur), spots, néons « Made With Love » et couronne, enseigne PETIT PRINCE®, structure métallique. Portant à ressorts : balancement, survol (la pièce avance, étiquette « Découvrir »), défilement, flèches, clavier. Halo + flou de profondeur sur ordinateur, rendu simple en version allégée.
- **Fiche immersive** sans fenêtre blanche : pièce en 3D à tourner, textes des planches, caractéristiques, détails, galerie et agrandissement, taille obligatoire, quantité, ajout au panier. Pages `collection/`, `piece/?p=…&m=…` (visionneuse 3D chargée à l'approche, perte de contexte WebGL gérée, `?mode=2d`), `maison/`, `panier/`.
- **Panier** (`cart.js`) : ajout, taille, quantités, retrait, total « Communiqué au lancement », enregistrement local, synchronisation entre onglets ; création de panier Shopify écrite mais inactive tant que les variantes ne sont pas associées.
- **Son** (`sound.js`) synthétisé, coupé par défaut, jamais en lecture automatique. **Repli** sans WebGL : affiche rendue + portant en images.
- **Modèles** : veste, pantalon, casquette NY Plate et T-shirt cousus et drapés en simulation (`bake.mjs`), textures d'après les planches ; cintre de la veste allongé (la capuche dépassait la tringle).
- **Étude de cas** n° 09 réécrite : titre « PETIT PRINCE® », sous-titre « IMMERSIVE STREETWEAR EXPERIENCE », description de Noah, 13 captures (`tools/capture/petit-prince.mjs`), 3 rendus produits, 2 planches, palette des 4 couleurs, typographies Archivo / Geist Mono / Yellowtail.
- **Corrections du 15/12** : le survol, le glisser et le clic sur les pièces ne fonctionnaient pas à la souris (`<main>` recouvrait la scène) ; ® de l'enseigne illisible sous le flou ; aide « Glisse pour tourner » sur deux lignes sur téléphone ; étiquette de survol coupée au bord droit (elle passe à gauche du curseur) ; grain de la scène refusé par la CSP (SVG intégré en `data:`, désormais fichier `grain.svg`) ; lien Panier (32 px) et repères du portant trop étroits au doigt.
- **Contrôle de sécurité** : `check-security.mjs` signale désormais toute feuille de style contenant `url(data:…)` (bloquée en silence par la CSP).

## 4 quinquies. Session du 15/12/2026 (suite) — PETIT PRINCE® « Master Website Upgrade »

Brief de Noah avec **5 planches** (`tools/petit-prince/planches/` : casquette camouflage ivoire / rouge ; Windbreaker Set rose, bordeaux, noir, ivoire / rouge). Priorité : des vêtements fidèles aux planches.

- **Données** (`data.js`) : 4 coloris du Windbreaker Set (01 Ivory / Red, 02 Black / Ivory, 03 Burgundy / Ivory, 04 Pink / Ivory), même coupe ; textes, matières, camouflages, broderies, caractéristiques et mesures repris des planches ; découpes des planches (`boards.mjs`) pour les gros plans. Points de détail (`HOTSPOTS` : 13 pour l'ensemble, 7 pour la casquette) avec leur vue de planche. Les premières planches et leurs pièces restent pour l'atelier (`ATELIER`).
- **3D** : ensemble porté (`3d/outfit.js` : veste, pantalon, baskets, matières PBR par coloris, broderies en relief), casquette du Drop 001 (`3d/cap-drop.js`), plateau commun aux rendus et à la fiche (`3d/stage.js`). Rendus HD 4 vues × 4 coloris + casquette (`render-drop.mjs`, `drop-studio.html`), fond transparent, 640 / 1200 / 1600 px.
- **Fiche** (`piece.js`, `product-stage.js`, `piece/?p=…&c=…`) : rotation 360° (souris, toucher, clavier, inertie), zoom (pincer, Ctrl + molette, ±, double-clic / double toucher), vues face / 3/4 / profil / dos, changement de coloris instantané avec fondu (lien partageable), points de détail sur la pièce (la caméra vient en face, la vue de la planche s'affiche à côté), galerie HD, planche officielle, tailles (taille unique réglable pour la casquette), ajout au panier animé (la pièce rejoint le compteur), « reste de la collection ». Repli 2D (`?mode=2d`, sans WebGL, perte de contexte) ; bouton « Afficher la pièce en 3D » en économie de données.
- **Accueil** (`home.js`) : rideau bordeaux à la première visite (couronne tracée, « Drop 001 », passable d'un clic ou d'une touche, absent en mouvement réduit), hero PETIT PRINCE® / Made With Love / **Discover the collection** avec les 4 coloris qui se lèvent en décalé, manifeste, collection, casquette, « la fiche en 3D en quatre gestes », bande vers l'atelier, 5 planches.
- **Collection** (`collection.js`) : les 4 coloris (rendu de dos au survol), la casquette, les 5 planches, lien vers l'atelier. **Maison** et **panier** passés en clair ; palette de la Maison alignée sur le brief (noir profond, ivoire crème, rouge bordeaux, rose poudré).
- **Atelier 3D** (`atelier/`, `atelier.js` = ancien accueil) : presse, boutique, portant des premiers prototypes, fiches prototypes avec lien vers la fiche du Drop 001. Navigation : Collection, Atelier 3D, Maison, Panier.
- **Styles** : `drop.css` (thème clair par jetons, composants de la fiche, accueil, collection) ; teintes des coloris par `data-cw` (la CSP refuse les styles en ligne).

## 4 sexies. Session du 20/12/2026 — NM AGENCY (« Master creative & development brief »)

Objectif de Noah : transformer le portfolio NM Design en **NM AGENCY — Creative Digital Studio & Video Production** (« We design. We direct. We create. »). Construit à côté du site actuel, dans `nm-agency/` (Vite, `npm run agency:dev | agency:build | agency:preview`), sans toucher au portfolio.

- **Plateau 3D** (`src/studio/`) : studio sombre, sol réfléchissant, cyclo, diffuseur au plafond, truss, rails de travelling, caméra cinéma, projecteurs fresnel, softbox, chaise de réalisateur NM Agency, flight cases, faisceaux et poussière, lumière chaude. Intro noir → lumières → révélation → logo → travelling → interface, passable (« Enter the studio »). Parallaxe souris, chargement, niveaux high / mid / low, cadrage téléphone, bouton 3D ON/OFF mémorisé, mouvement réduit = image fixe immobile, image fixe sans WebGL.
- **Logo** : le logo de la photo envoyée par Noah, détouré (NM et Agency séparés, `public/brand/nm-agency-logo-layers.png`, SVG tracé), puis gonflé en volume (`logoMesh.js`), chrome rouge. La photo elle-même n'est pas publiée. Le fichier vectoriel d'origine améliorerait la netteté.
- **Projets** : ceux du portfolio, importés directement (`src/data/projects.js`, filtré par `nm-agency/src/data/work.js`), avec une page par projet (`projet/?p=…`), le filtre Web / Vidéo et un état vide honnête pour la vidéo (aucun film publié). **PETIT PRINCE® masqué** (pas encore publié, aperçu privé voulu par Noah) : liste `UNPUBLISHED`.
- **Offres** (`src/data/offers.js`) : Digital Essential 890 €, Digital Signature 2 400 €, Clip Session 1 200 €, Cinematic Production 2 800 € (« à partir de »). **Propositions affichées « à valider »** (`PRICES_VALIDATED = false`) ; elles diffèrent de la grille actuelle du portfolio.
- **Studio** : approche, processus 01 Discover → 05 Delivery, coulisses = vraies étapes de fabrication du logo 3D (aucune équipe ni aucun matériel inventés).
- **Formulaire** : envoi réel par Netlify Forms (`project-inquiry`) ou `VITE_FORM_ENDPOINT` ; « envoyé » seulement sur réponse 2xx réelle, sinon erreur + e-mail prérempli.
- **Sécurité** : CSP en `<meta>` sans `unsafe-inline` (empreinte du seul script en ligne), `_headers` généré, mêmes en-têtes en `agency:preview`.
- **Tests** (build de production, Chromium + SwiftShader) : accueil 3D sans erreur ni requête en échec ni violation de CSP ; téléphone (iPhone 13) ; 3D coupée (three.js non chargé) ; mouvement réduit (image strictement immobile) ; formulaire vide (4 erreurs) et envoi sans service (message d'erreur honnête) ; 8 pages projet sans image cassée ; film Azuréa lu ; liens vers le portfolio en ligne vérifiés (200).

## 4 septies. Session du 20/12/2026 (suite) — NM AGENCY « Master performance & 3D optimization »

Demande de Noah : supprimer les ralentissements et les saccades du plateau 3D, viser 60 images/s sur ordinateur et 30 à 60 sur téléphone, **sans dégrader l'image** : aucun élément retiré, pas de vidéo à la place de la scène, contenus et offres inchangés.

- **Audit mesuré d'abord** (Chromium + SwiftShader, compteurs WebGL, `renderer.info`, profil JavaScript, repères de performance, Lighthouse). Goulots trouvés :
  - environ 230 appels de dessin par image en ULTRA, dont les ombres recalculées à chaque image alors que la scène est fixe ;
  - environ 140 maillages séparés ;
  - 2 programmes compilés au moment où le logo apparaît (à-coup) ;
  - 276 ms de calcul du logo sur le fil principal ;
  - mémoire non libérée en coupant la 3D ;
  - décalage de mise en page à l'arrivée des polices (CLS 0,153).
- **Corrections** (`nm-agency/src/studio/`) :
  - ombres statiques, recalculées seulement quand le logo change ;
  - fusion des objets fixes par matériau (`optimize.js`) ;
  - un seul maillage pour le logo, calculé dans un Worker (`logo.worker.js`, `logoField.js`, résultat identique au bit près) ;
  - précompilation de tous les matériaux avant l'intro, reflet compris ;
  - boucle arrêtée quand l'accueil est caché ;
  - travail par image réduit ;
  - libération complète et perte volontaire du contexte WebGL en coupant la 3D ;
  - préchargement des 2 polices critiques (`vite.config.js`).
- **Qualité adaptative** (`quality.js`) : niveaux ULTRA / BALANCED / PERFORMANCE (`?tier=ultra|balanced|performance`). La résolution suit le temps réel des images, sans compteur affiché, avec plancher, plafond et sans oscillation. En ULTRA, au plancher, le reflet calculé passe au reflet simulé. WebGL 2 exigé, sinon image fixe.
- **Image** : caméra cinéma détaillée (viseur, follow focus, tiges, batterie), sacs de sable sur les pieds, câbles au sol, grain de rugosité sur le sol. Les 6 lumières sont conservées, chacune ayant un rôle mesuré. Une carte d'environnement en 512 px a été essayée et écartée (sans gain visible). Les marques de scotch au sol ont été essayées puis retirées (elles ressemblaient à un défaut près du logo).
- **Mesures** (avant → après, 1280 × 720, résolution fixe) :
  - appels de dessin par image : ULTRA 234 → 54 ; BALANCED 146 → 31 ; PERFORMANCE 126 → 29 ; téléphone 94 → 25 ;
  - JavaScript three.js par image : 3,47 → 1,95 ms en ULTRA ;
  - 0 programme compilé après le chargement ;
  - Lighthouse 62 → 75, FCP 2,1 → 1,4 s, CLS 0,153 → 0.

  Tableau complet dans `nm-agency/README.md` → « Performance du plateau 3D ». Les temps d'image en rendu logiciel ne sont pas des images/s réelles.
- **Tests repassés** :
  - CSP sans violation ;
  - mouvement réduit immobile ;
  - 8 pages projet ;
  - téléphone ;
  - 3D coupée ;
  - formulaire ;
  - aperçu claude.ai ;
  - console propre (hors messages du pilote logiciel SwiftShader) ;
  - écart d'image avant/après : 0,35 % des pixels en ULTRA.

## 4 octies. Session du 20/12/2026 (suite) — NM AGENCY « Master 3D realism & performance overhaul »

Demande de Noah :
- supprimer d'abord les ralentissements pendant la navigation, puis rapprocher le plateau d'un rendu Blender (matériaux, ombres douces, reflets, lumière, caméra) ;
- garder 60 images/s visées, sans faux 3D en CSS, sans rien retirer et sans toucher à l'identité.

Ajout en cours de session : prendre Blender Cycles comme référence et utiliser de vrais assets Blender quand ils apportent un gain réel.

- **Audit de navigation mesuré** (build précédent, rendu logiciel). Causes trouvées :
  - le retour vers `/#projects` ou le bouton Précédent rechargeait l'écran de chargement et reconstruisait toute la 3D : 5,7 s ;
  - le défilement au-dessus du plateau gardait le rendu 3D plein écran à chaque image, ce qui saturait le processus graphique (27,6 s sur un parcours).
  - Le flou du menu ne pesait que 4 %.
- **Navigation** (`src/main.js`, `src/studio/scene.js`, `src/ui/common.js`, `src/styles/main.css`) :
  - arrivée directe sur une section sans écran de chargement : plateau chargé seulement quand l'accueil redevient visible, puis affiché en fondu ;
  - rendu limité à la bande visible de l'accueil, puis arrêt ;
  - menu opaque au-dessus du plateau ;
  - mouvements amortis dans le temps ;
  - pages projet préchargées au survol.
  - Mesures : retour aux projets 5 685 → 541 ms, Précédent 5 768 → 579 ms, ouverture d'un projet 2 506 → 664 ms. Défilement : processus graphique 27,6 → 18,9 à 22,2 s, p95 450 → 317 à 417 ms. Commit `96975b7`.
- **Chaîne Blender** (`tools/agency-3d/`, Blender 4.0 + Cycles) :
  - export du vrai décor depuis le site (glTF) ;
  - calcul des ombres douces du diffuseur et du lavis, et de l'occlusion ambiante, avec et sans logo (128 échantillons, 1024 px, 285 s) ;
  - conversion en WebP presque sans perte.
  - Le sol et le cyclo les appliquent lumière par lumière (`surfaces.js`) : ombre douce du logo dans la gorge du cyclo, ombres des rails, des valises et des câbles, recoins assombris.
  - Taille : 1024 px en ULTRA (~400 Ko), 512 px ailleurs (~110 Ko). En PERFORMANCE, ce sont les seules ombres du plateau.
  - Coût non mesurable en rendu logiciel (écart de ±9 % d'un passage à l'autre).
- **Reflets du chrome** (ULTRA, `reflections.js`) : capture HDR du vrai plateau depuis le logo, une fois, pendant le chargement, sans compilation supplémentaire. Intensité réglée sur 6 essais comparés pour garder le rouge profond.
- **Caméra** : respiration d'opérateur de quelques millimètres, coupée en mouvement réduit.
- **Non fait, faute de temps dans cette session** :
  - textures de matières procédurales issues de Blender (béton, métal brossé, tissu) ;
  - biseaux des accessoires ;
  - essai d'autres mappages tonals (AgX, Neutral) ;
  - post-traitement (bloom).
- **Tests repassés sur le build final** :
  - CSP sans violation (accueil, 3 projets, téléphone) ;
  - mouvement réduit immobile (0,24 contre 31,14) ;
  - variantes (téléphone, 3D coupée, mouvement réduit, formulaire, projet inconnu) ;
  - 8 pages projet ;
  - arrivée différée de la 3D ;
  - mémoire stable sur 6 allers-retours ;
  - aucune erreur de console.
- Image fixe de secours (3D coupée) régénérée avec les nouvelles ombres et les nouveaux reflets. **Aperçu privé claude.ai mis à jour** (même lien, 186 fichiers) ; rien n'est en ligne.
- **Images/s réelles à relever sur de vrais appareils** avec `?perf` (la mesure ici est en rendu logiciel).

## 5. Tests (29/11/2026)

| Test | Résultat |
| --- | --- |
| Parcours d'achat sur la boutique de démo Shopify (`tools/qa/shop.mjs`, ordinateur + téléphone) | **56/56** |
| Version publiée reliée à la vraie boutique (verrouillée) : rien d'affiché, page Boutique « ouvre bientôt », fiche → Offres | **14/14** |
| Boutique ouverte mais vide (simulée) | **14/14** |
| Requêtes Storefront une par une (catalogue, collection, produit, panier : création, ajout, quantité, retrait, relecture, panier expiré) | Toutes OK, coût max 516/1000 |
| Responsive 19 formats × 8 pages (`tools/qa/responsive.mjs`) | 0 défilement horizontal, 0 élément hors écran, 0 erreur console ; zones tactiles corrigées |
| Navigation, menu, clavier, débordements 320→2560 px (`interactions.mjs`) | **72/72** après correction |
| Offres, méthode, formulaire, mentions (`commerce.mjs`) | Tout passe |
| Études de cas (`projects.mjs`, ordinateur + téléphone) | Tout passe, aucune erreur console |
| Sécurité (`check-security.mjs`) et audit des fichiers publiés (`audit-dist.mjs`) | Tout passe |
| Bouton « Commander en ligne » de la page Offres (carte reliée à un produit de démo) | Prix réel Shopify, lien fiche, aucune erreur |
| **Site en ligne** (2 adresses × ordinateur, iPhone, identité Instagram iOS émulée × 6 pages) | 200 partout, aucune page de connexion, aucun débordement ; seuls messages : badge Netlify bloqué (voir § 6) |
| Azuréa : ouverture, film, fiche, réservation (ordinateur + iPhone) | Film lu (MP4 / vertical sur téléphone), fiche + Échap + retour, estimation exacte, 0 débordement, 0 erreur |
| Azuréa : mouvement réduit, clavier, sans JavaScript | **10/10** |
| Études de cas (`projects.mjs`, ordinateur + téléphone, nouvel ordre) | **17/17** chacun |
| Responsive 19 formats × 9 pages (Azuréa comprise, 04/12) | 0 débordement, 0 élément hors écran, 0 erreur ; 2 cibles tactiles de 36 px (coloris du lab) |
| **Déploiement du 15/12/2026 — ANNULÉ le jour même** (mis en ligne par erreur : Noah voulait seulement un aperçu). Retour aux versions du 04/12 vérifié : `/concepts/petit-prince/` en 404, aucune mention de PETIT PRINCE dans le code en ligne. Détail de l'envoi annulé : | `nmdesignportfolio` : `6b20eb4eb7f80cf47d7c8301` (précédent `6b133c82763601b049ac1ee3`) · `nmdesignportfolioo` : `6b20eb62d2422e07c9c6aa0f` (précédent `6b133d0fafd02fe22e497222`). 17 adresses vérifiées en 200 sur chaque site (5 pages PETIT PRINCE et modèle 3D compris) ; navigateur sur le site en ligne : boutique 3D ouverte sur les deux adresses, étude de cas affichée ; seuls messages console : badge Netlify (voir § 6) |
| **Déploiement du 04/12/2026** (Azuréa + Cynthia Rimo) | `nmdesignportfolio` : `6b133c82763601b049ac1ee3` (précédent `6b0c90916a7dc271953b2e4c`) · `nmdesignportfolioo` : `6b133d0fafd02fe22e497222` (précédent `6b0c9099c3694d386386e9f8`). Publication confirmée par l'API ; en ligne : page Azuréa 200, film lu (206, lecture partielle), études de cas et liens « View live project » présents. Réseau de l'environnement instable vers netlify.app pendant la vérification (coupures du relais, pas du site) |
| Déploiement du 29/11/2026 | `nmdesignportfolio` : `6b0c8d229d961938d15bbc8a` (précédent `6b0c8565939ac8147ea9bef5`) · `nmdesignportfolioo` : `6b0c8d2a9e21cc785d5d46cb` (précédent `6b0ae446dd07289a86324b7c`) |

### Tests PETIT PRINCE® (15/12/2026, en local, rendu logiciel SwiftShader)

| Test | Résultat |
| --- | --- |
| Ouverture (presse) image par image dans le studio (`?shot=press&t=…`) : 2,2 · 3,3 · 4,4 · 4,56 · 6,7 · 9,6 s | Presse, T-shirt écrasé, rideau, boutique : conformes |
| Souris sur l'accueil (1440 × 900) : survol (étiquette + curseur main), étiquette basculée près du bord droit, clic → fiche, Échap, glisser du portant (01 → 02) sans ouvrir de fiche | **12/12**, aucune erreur console |
| Toucher sur téléphone (390 × 844) : toucher la pièce → fiche, fermer, défilement au-dessus de la scène | **5/5**, aucune erreur console |
| Son : coupé par défaut, aucun contexte audio avant un clic, activation / coupure, préférence mémorisée reprise seulement au premier geste | **8/8** |
| Étude de cas n° 09 : 19 blocs, 38 fichiers d'images présents | OK |
| Build, contrôle de sécurité (84 contrôles, dont le nouveau sur `url(data:…)`) et audit des fichiers publiés | Tout passe |
| Études de cas (`projects.mjs`, version compilée, ordinateur + téléphone, PETIT PRINCE compris) | **18/18** chacun, aucune erreur console |
| Responsive 19 formats × 5 pages PETIT PRINCE (`SET=petit-prince`) — 1er passage | 0 défilement horizontal, 0 élément hors écran ; relevé : grain bloqué par la CSP, lien Panier 32 px, repères du portant 32 px → corrigés |
| Responsive 19 formats × 5 pages PETIT PRINCE — après corrections | **0 point signalé** (aucun débordement, aucune erreur console, cibles tactiles ≥ 40 px) |
| **15/12 (Master Website Upgrade)** — fiche, ordinateur 1440 × 900 et 1280 × 800 : 3D prête en ~4 s, coloris, gros plan broderie, vue de dos, casquette (rotation, gros plan cœur, double-clic aller-retour) | OK, aucune erreur console ; affiche et 3D superposées au pixel près (décalage 0,0) |
| Fiche, téléphone 390 × 844 : glisser depuis un point de détail → la pièce tourne sans ouvrir le détail ; toucher bref → détail ; ajout au panier (compteur, message) | OK |
| Fiche en mode 2D (`?mode=2d`) : vues, détail → vue de dos, coloris | OK, aucune erreur |
| Accueil : ouverture image par image (0,5 · 1,7 · 2,3 · 3,2 s), hero 1440 × 900, 1366 × 680, 820 × 1180, 390 × 844 ; collection, maison, panier (vide et rempli), atelier 3D | OK après corrections (couronne du hero, légendes alignées, nuancier de la Maison lisible, titre de l'atelier raccourci) |
| Build, contrôle de sécurité (`check:security`) | Tout passe |
| Aperçu privé assemblé, servi en local : accueil, fiche 3D, atelier 3D | Aucun fichier manquant, aucune erreur console |
| Fiche à 1280 × 800, 768 × 1024, 1024 × 768 : l'aide recouvrait le zoom et les vues, les pieds passaient sous les vues | Corrigé : bande réservée sous la pièce (`--foot`), aide en haut à droite sur ordinateur (3 lignes), vue « 3/4 » ; casquette entière dans le cadre |
| Responsive 19 formats × 7 pages PETIT PRINCE (`SET=petit-prince`, accueil, collection, 2 fiches, atelier, maison, panier) | 0 défilement horizontal, 0 élément hors écran, 0 erreur console ; relevé : bouton de vue « 3/4 » à 38 px de large, pastilles de coloris de l'atelier à 28 px → corrigés (44 px et 40 px) |
| Responsive après corrections (formats tactiles × fiches + atelier, `ONLY=touch PAGE=…`) | **0 point signalé** (12 formats × 3 pages) |
| Études de cas (`projects.mjs`, version compilée, ordinateur + téléphone) | **18/18** chacun, aucune erreur console |

**Non testé (impossible sans ta boutique)** : tes produits, prix en euros, checkout de ta boutique, paiement en mode test, commande reçue dans l'administration.

## 6. Problèmes connus / à surveiller

- **Film Azuréa** : vraie séquence drone libre de droits, mais en suivi vertical, pas en orbite autour du yacht (aucune orbite trouvée sous licence libre). Pour une orbite : acheter une prise sous licence (Adobe Stock, Pond5) et remplacer `public/media/works/azurea/film/*` (mêmes noms) + `az_poster*`.
- Poids : film 5,4 Mo (ordinateur) / 2,3 Mo (téléphone), chargé seulement sur la page Azuréa et dans son étude de cas quand le bloc est visible.

- **Messages dans la console du navigateur en ligne** : Netlify ajoute à chaque page un script de badge (« Built with Netlify », réglage `built_with_badge_enabled` des sites gratuits). La CSP du site bloque ses morceaux en ligne : aucun effet visible, ce n'est pas une erreur du site. Désactivable dans les réglages Netlify si l'offre le permet.

- **Instagram (navigateur intégré iOS)** : problème signalé avant cette session, causes côté site écartées. Ouvrir `/diagnostic/` depuis un message Instagram et envoyer le rapport. Un nom de domaine personnel est recommandé.
- **Boutique** : l'accès sans jeton passe par le canal **Boutique en ligne** (confirmé : refus « Online Store channel is locked » tant que le mot de passe est actif). Produits à publier sur ce canal.
- Tant que la boutique est verrouillée, la vérification d'ouverture reçoit un **400** de Shopify (visible seulement dans la console développeur, au plus une fois toutes les 15 min par visiteur). Disparaît à l'ouverture.
- Paiements : statut non lisible avec l'accès du connecteur — à vérifier dans l'administration (Paramètres → Paiements).
- Mentions légales incomplètes (avertissement à chaque build).
- **PETIT PRINCE®** :
  - **Prix** non fixés (`price: null`, affiché « Prix au lancement ») et **grilles de tailles indicatives** (S–XL, 55–61 cm, signalées comme telles) : rien n'est inventé, à fournir.
  - **Police script provisoire** : Yellowtail (Apache 2.0) remplace le lettrage « Made With Love » / « Petit Prince » des planches. Logos vectoriels (SVG) à fournir pour l'enseigne, le néon et les broderies.
  - **Marque** : « Le Petit Prince » est une marque de la succession Saint-Exupéry. N'afficher ® que si PETIT PRINCE est **déposée** (INPI / EUIPO) pour les vêtements ; la mention « Sans lien avec… » reste sur les pages, qui sont en `noindex`.
  - **Shopify non branché** : panier local seulement, aucun bouton « Commander » tant que `SHOPIFY.variants` est vide (`src/concepts/petit-prince/data.js`). Créer les produits dans ta boutique demande ton accord.
  - **Rendu logiciel** (navigateur sans carte graphique, tests automatiques) : l'ouverture est lente ; la version allégée (sans halo ni flou) s'active seule sur les petits appareils.
  - **Écarts entre le brief et les planches** (signalés à Noah le 15/12) : matière (planches : molleton 420 g/m² / 450 GSM, brief : nylon ripstop) ; doublure de capuche propre à chaque coloris ; baskets génériques (pas d'Air Force 1) ; pas de texte de présentation propre aux coloris bordeaux et rose (texte commun) ; mesures d'une seule planche (Noir / Ivoire, taille L), veste 3D un peu raccourcie pour coller aux images.
  - **Casquette** : la planche n'est pas cohérente d'une vue à l'autre ; choix faits : bandes camouflage aux coutures côté-dos (±120°), cœur sur le côté gauche porté, calotte rehaussée de 7 %, dessous de visière camouflage, bordure ivoire, laine rasée simulée.
  - **Limites de la 3D** : pas de scan ni de patronage réel ; tissu simulé maison, broderies en cartes de relief ; planches de type image générée, donc détails parfois ambigus. Des patronages ou photos réelles amélioreraient la fidélité.
  - **Étude de cas n° 09** : montre la première version (boutique sombre) ; `tools/capture/petit-prince.mjs` pointe désormais l'atelier, la partie fiche est à réécrire si l'étude de cas est refaite (pas de modification du portfolio sans demande).
- Durée de conservation des données (3 ans) dans la politique de confidentialité : à valider.

## 7. Prochaine étape

0 ter. **Toi — NM AGENCY** : ouvrir l'aperçu (ou `npm run agency:preview` puis `http://localhost:5191/?perf`) sur ton ordinateur et ton téléphone, et me donner les images/s affichées dans la console (relevé `[NM Agency · mesure]`). Valider ou corriger les 4 tarifs (puis `PRICES_VALIDATED = true`), donner le régime de TVA et les mentions légales, choisir l'adresse de publication (nouveau site Netlify), envoyer si possible le logo vectoriel d'origine. Puis, avec ton accord : mise en ligne, activation de la détection des formulaires Netlify et des notifications e-mail, test d'un envoi réel.

0. **Toi** : écouter le Reel v2 au casque et sur un téléphone (niveau de la voix réglable avec `VOIX_DB` dans `musique/song.js`), puis le publier (`azurea-reel-instagram-1080.mp4`). Dire si la typographie Cormorant + Jost doit aussi être appliquée au site en ligne (modification + déploiement, avec ton accord).

0 bis. **Toi — PETIT PRINCE®** : prix de la veste, du pantalon (ou de l'ensemble) et de la casquette ; grilles de tailles réelles ; logos vectoriels ; confirmer le dépôt de la marque (pour le ®). Puis, avec ton accord : création des produits et variantes dans Shopify, report des identifiants dans `SHOPIFY.variants`, test du panier Shopify, nouvelle mise en ligne. (Rien n'est en ligne : mise en ligne seulement quand Noah le demandera explicitement. Aperçu privé : voir § 1 ; pour le mettre à jour, reconstruire avec `ARTIFACT=1` et republier la même page.)

1. **Toi** : décider les produits et les prix (ou valider que Claude les crée — voir proposition dans le compte rendu), activer les paiements, ajouter CGV et politique de remboursement, puis **retirer le mot de passe** de la boutique — voir `SHOPIFY.md` § 3.
2. **Toi** : fournir statut, SIRET, adresse (mentions légales).
3. **Claude** : refaire le parcours d'achat complet sur ta vraie boutique (commande en mode test), vérifier en ligne.
