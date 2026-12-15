# NM Design — état du projet

> Document de continuité : à lire en début de session, à mettre à jour en fin de session.
> Dernière mise à jour : **15/12/2026**.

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
| PETIT PRINCE® — Drop 001 | **Pas en ligne** (Noah veut d'abord un aperçu sans publier). Aperçu **privé** sur claude.ai : https://claude.ai/artifact/5bL4s86sVnUW3hbxLsF54A (boutique, collection, fiches, maison, panier ; le portfolio n'y est pas). Marque de streetwear de Noah : expérience e-commerce immersive `concepts/petit-prince/` (presse hydraulique 3D → boutique 3D → portant → fiche immersive → panier) + étude de cas n° 09 « IMMERSIVE STREETWEAR EXPERIENCE ». Produits tirés des 2 planches officielles. **Prix, grilles de tailles, logos vectoriels et produits Shopify à fournir** ; aucun paiement |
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

## 4. Fait pendant la session du 29/11/2026

- **Lien du site rétabli** (site introuvable → recréé, rendu public, vérifié).
- **Boutique Shopify** : client Storefront (contexte France, délais, erreurs claires), catalogue + filtres de collection, fiche produit (galerie, options, variantes, prix barré, disponibilité, quantité), panier latéral réel (ajout, +/−, retrait, sous-total/total Shopify, politiques), redirection checkout, panier conservé entre les pages, produits liés aux cartes de la page Offres (identifiants dans `SHOPIFY.md`), canonique par produit.
- **Corrections** : en-tête qui disparaissait après un lien du menu mobile (défilement automatique) ; `security.txt` introuvable sur Netlify (réécriture `_redirects`) ; zones tactiles portées à 44 px (pied de page, navigation tablette, liens « → », sélecteurs du lab, outils ÉLAN, liens PORTANT, index du showcase, fil d'Ariane) ; « Sac » du concept PORTANT renommé « Sac démo » ; faux positif de l'audit (balise canonical).
- **Outils** : `tools/qa/shop.mjs` (parcours d'achat), `tools/qa/responsive.mjs` (19 formats × 8 pages), `tools/deploy/netlify.mjs` (déploiement vérifié).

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
- Durée de conservation des données (3 ans) dans la politique de confidentialité : à valider.

## 7. Prochaine étape

0. **Toi** : écouter le Reel v2 au casque et sur un téléphone (niveau de la voix réglable avec `VOIX_DB` dans `musique/song.js`), puis le publier (`azurea-reel-instagram-1080.mp4`). Dire si la typographie Cormorant + Jost doit aussi être appliquée au site en ligne (modification + déploiement, avec ton accord).

0 bis. **Toi — PETIT PRINCE®** : prix de la veste, du pantalon (ou de l'ensemble) et de la casquette ; grilles de tailles réelles ; logos vectoriels ; confirmer le dépôt de la marque (pour le ®). Puis, avec ton accord : création des produits et variantes dans Shopify, report des identifiants dans `SHOPIFY.variants`, test du panier Shopify, nouvelle mise en ligne. (Rien n'est en ligne : mise en ligne seulement quand Noah le demandera explicitement. Aperçu privé : voir § 1 ; pour le mettre à jour, reconstruire avec `ARTIFACT=1` et republier la même page.)

1. **Toi** : décider les produits et les prix (ou valider que Claude les crée — voir proposition dans le compte rendu), activer les paiements, ajouter CGV et politique de remboursement, puis **retirer le mot de passe** de la boutique — voir `SHOPIFY.md` § 3.
2. **Toi** : fournir statut, SIRET, adresse (mentions légales).
3. **Claude** : refaire le parcours d'achat complet sur ta vraie boutique (commande en mode test), vérifier en ligne.
