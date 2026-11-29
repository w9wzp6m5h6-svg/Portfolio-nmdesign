# NM Design — état du projet

> Document de continuité : à lire en début de session, à mettre à jour en fin de session.
> Dernière mise à jour : **29/11/2026**.

## 1. En bref

| Sujet | État |
| --- | --- |
| Site public | **En ligne** : https://nmdesignportfolio.netlify.app (canonique) et https://nmdesignportfolioo.netlify.app — même version |
| Boutique Shopify | **Intégration développée et testée** (boutique de démo officielle). **En attente de ta boutique** : adresse `….myshopify.com` à renseigner dans `src/data/shop.js` |
| Paiement | Checkout Shopify (rien n'est simulé sur le site). À activer dans ta boutique (identité, SIRET, banque) |
| Mentions légales | **Incomplètes** : statut, SIRET, adresse (et TVA) à fournir — obligatoires pour vendre |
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

## 4. Fait pendant la session du 29/11/2026

- **Lien du site rétabli** (site introuvable → recréé, rendu public, vérifié).
- **Boutique Shopify** : client Storefront (contexte France, délais, erreurs claires), catalogue + filtres de collection, fiche produit (galerie, options, variantes, prix barré, disponibilité, quantité), panier latéral réel (ajout, +/−, retrait, sous-total/total Shopify, politiques), redirection checkout, panier conservé entre les pages, produits liés aux cartes de la page Offres (identifiants dans `SHOPIFY.md`), canonique par produit.
- **Corrections** : en-tête qui disparaissait après un lien du menu mobile (défilement automatique) ; `security.txt` introuvable sur Netlify (réécriture `_redirects`) ; zones tactiles portées à 44 px (pied de page, navigation tablette, liens « → », sélecteurs du lab, outils ÉLAN, liens PORTANT, index du showcase, fil d'Ariane) ; « Sac » du concept PORTANT renommé « Sac démo » ; faux positif de l'audit (balise canonical).
- **Outils** : `tools/qa/shop.mjs` (parcours d'achat), `tools/qa/responsive.mjs` (19 formats × 8 pages), `tools/deploy/netlify.mjs` (déploiement vérifié).

## 5. Tests (29/11/2026)

| Test | Résultat |
| --- | --- |
| Parcours d'achat sur la boutique de démo Shopify (`tools/qa/shop.mjs`, ordinateur + téléphone) | **56/56** |
| Requêtes Storefront une par une (catalogue, collection, produit, panier : création, ajout, quantité, retrait, relecture, panier expiré) | Toutes OK, coût max 516/1000 |
| Responsive 19 formats × 8 pages (`tools/qa/responsive.mjs`) | 0 défilement horizontal, 0 élément hors écran, 0 erreur console ; zones tactiles corrigées |
| Navigation, menu, clavier, débordements 320→2560 px (`interactions.mjs`) | **72/72** après correction |
| Offres, méthode, formulaire, mentions (`commerce.mjs`) | Tout passe |
| Études de cas (`projects.mjs`, ordinateur + téléphone) | Tout passe, aucune erreur console |
| Sécurité (`check-security.mjs`) et audit des fichiers publiés (`audit-dist.mjs`) | Tout passe |
| Bouton « Commander en ligne » de la page Offres (carte reliée à un produit de démo) | Prix réel Shopify, lien fiche, aucune erreur |
| **Site en ligne** (2 adresses × ordinateur, iPhone, identité Instagram iOS émulée × 6 pages) | 200 partout, aucune page de connexion, aucun débordement ; seuls messages : badge Netlify bloqué (voir § 6) |
| Déploiement du 29/11/2026 | `nmdesignportfolio` : `6b0c8d229d961938d15bbc8a` (précédent `6b0c8565939ac8147ea9bef5`) · `nmdesignportfolioo` : `6b0c8d2a9e21cc785d5d46cb` (précédent `6b0ae446dd07289a86324b7c`) |

**Non testé (impossible sans ta boutique)** : tes produits, prix en euros, checkout de ta boutique, paiement en mode test, commande reçue dans l'administration.

## 6. Problèmes connus / à surveiller

- **Messages dans la console du navigateur en ligne** : Netlify ajoute à chaque page un script de badge (« Built with Netlify », réglage `built_with_badge_enabled` des sites gratuits). La CSP du site bloque ses morceaux en ligne : aucun effet visible, ce n'est pas une erreur du site. Désactivable dans les réglages Netlify si l'offre le permet.

- **Instagram (navigateur intégré iOS)** : problème signalé avant cette session, causes côté site écartées. Ouvrir `/diagnostic/` depuis un message Instagram et envoyer le rapport. Un nom de domaine personnel est recommandé.
- **Boutique** : quel canal de vente lit l'accès sans jeton (Boutique en ligne / Headless) est à confirmer au premier branchement.
- **Checkout** pendant l'essai Shopify : la boutique reste protégée par mot de passe tant qu'aucun abonnement payant n'est choisi (aide Shopify) — à vérifier sur ta boutique.
- Mentions légales incomplètes (avertissement à chaque build).
- Durée de conservation des données (3 ans) dans la politique de confidentialité : à valider.

## 7. Prochaine étape

1. **Toi** : créer la boutique Shopify (ou reconnecter le connecteur Shopify dans claude.ai), créer les produits avec tes prix, activer les paiements, rédiger les CGV — voir `SHOPIFY.md` § 3.
2. **Toi** : fournir statut, SIRET, adresse (mentions légales).
3. **Claude** : renseigner `domain`, tester sur ta vraie boutique (commande test sans paiement réel), redéployer, vérifier en ligne.
