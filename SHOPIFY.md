# Boutique Shopify — architecture et mise en service

> État au 29/11/2026 : **le site est relié à ta vraie boutique** « Ma boutique 2 » (`bsr16y-0d.myshopify.com`, abonnement Basic, euros, France).
> Constaté dans ta boutique : **protégée par mot de passe** (Shopify refuse l'accès : « Online Store channel is locked »), **0 produit**, une seule politique (confidentialité).
> Le site le détecte : **tant que la boutique est fermée ou vide, aucun lien Boutique ni panier n'apparaît** et la page Boutique annonce « ouvre bientôt ».
> **Dès que tu retires le mot de passe et publies un produit, la boutique apparaît toute seule sur le site** (vérification toutes les 5 à 15 minutes par visiteur), sans modifier le code ni redéployer.

## 1. Architecture retenue

Le site reste sur Netlify (même lien, même design, mêmes animations). Il parle **directement** à ta boutique par la **Storefront API** de Shopify, depuis le navigateur, sans serveur :

| Élément | D'où viennent les données | Fichier |
| --- | --- | --- |
| Catalogue, collections (filtres) | Shopify | `src/shop/catalog.js` |
| Fiche produit : titre, images, description, options, variantes, prix, prix barré, disponibilité | Shopify | `src/shop/product.js` |
| Panier : lignes, quantités, sous-total, total, lien de paiement | **Panier Shopify réel** (Cart API) | `src/shop/cart.js`, `cart-ui.js` |
| Paiement, commandes, clients, e-mails de confirmation | Checkout et administration Shopify | — |
| Politiques (CGV, remboursement, confidentialité, livraison) | Pages de politiques Shopify, liées dans le panier et les fiches | `cart-ui.js` |
| Cartes de la page Offres | Bouton « Commander en ligne » + prix réel **si** le produit existe | `src/shop/offers.js` |

- **Accès sans jeton** (*tokenless*, documenté par Shopify) : produits, collections et panier fonctionnent avec la seule adresse `….myshopify.com`. Un jeton **public** du canal Headless peut être ajouté (`publicToken`) mais n'est pas nécessaire. Jamais de jeton privé dans le site.
- Contexte **France** sur chaque requête (`@inContext(country: FR, language: FR)`) : prix en euros et traductions de la boutique.
- Le panier est conservé d'une page à l'autre (seul son identifiant est gardé dans le navigateur) ; un panier expiré est remplacé proprement.
- Sécurité : la CSP n'autorise que l'adresse de ta boutique (`connect-src`) et le CDN d'images Shopify (`img-src`) — ajoutés automatiquement au build quand `domain` est rempli.
- **Pas de thème Liquid pour l'instant** : le site Netlify est la vitrine (design sur mesure conservé), Shopify est la source du commerce. Un thème complet reste possible plus tard (plan détaillé dans l'analyse de conversion), sans rien jeter de ce qui existe.

## 2. Ce que tu gères dans Shopify (sans toucher au code)

Produits, prix, prix barrés, images, descriptions, options et variantes, stocks et disponibilité (« Épuisé » s'affiche tout seul), collections (deviennent les filtres de la page Boutique), commandes, clients, remboursements, politiques.

**Relier une carte de la page Offres à un produit** : donner au produit l'identifiant (champ « Identifiant de l'URL » / *handle*) correspondant :

| Carte | Identifiant Shopify |
| --- | --- |
| Formule Essential | `formule-essential` |
| Formule Portfolio | `formule-portfolio` |
| Formule Signature | `formule-signature` |
| Formule Premium | `formule-premium` |
| First Creative Projects (places limitées : stock = nombre de places) | `projets-fondateurs` |
| Suivi mensuel | `suivi-mensuel` |

Un produit absent ou non publié = la carte garde son bouton « demande de projet ». Un produit épuisé = « Complet en ligne pour le moment ».

## 3. Mise en service — ce que tu dois faire (dans l'ordre)

1. ~~Créer la boutique~~ — fait (« Ma boutique 2 », abonnement Basic) et reliée au site.
2. **Identité et paiements** (Paramètres → Paiements) : statut, SIRET, adresse, compte bancaire. Mode test disponible pour essayer sans payer.
3. **Politiques** (Paramètres → Politiques) : conditions générales de vente (acompte, délais, révisions, propriété, rétractation), remboursement, confidentialité. Elles apparaîtront automatiquement dans le panier.
4. **Produits** : créer tes offres (prix décidés par toi), décocher « produit physique » pour une prestation, statut **Actif**, disponible sur le canal **Boutique en ligne** (c'est celui que lit l'accès sans jeton — à confirmer au premier branchement ; sinon, installer le canal Headless et me donner le jeton public).
5. ~~Abonnement payant~~ — fait (Basic).
6. **Retirer le mot de passe** : administration Shopify → Canaux de vente → **Boutique en ligne** → **Préférences** → **Protection par mot de passe** → décocher → Enregistrer. (Ta boutique Shopify devient publique, y compris son thème par défaut à l'adresse `bsr16y-0d.myshopify.com`.)
7. **Vérifier** : ouvre https://nmdesignportfolio.netlify.app/boutique/ dans une fenêtre privée : tes produits doivent apparaître. Puis passe une commande test (mode test des paiements) jusqu'à la confirmation. Dis-le-moi : je refais tout le parcours d'achat sur ta vraie boutique.

## 4. Tests réalisés (29/11/2026)

Sur la **boutique de démo officielle de Shopify** (`mock.shop`, même API que ta future boutique), version de test jamais publiée :
- `tools/qa/shop.mjs` : **56/56** contrôles réussis (ordinateur et téléphone) — catalogue identique aux données Shopify (nombre, ordre, titres, prix), images du CDN, filtre de collection, fiche et options, prix de la variante choisie = prix Shopify, identifiant de variante dans l'URL, ajout réel au panier (vérifié côté Shopify), quantité +/−, retrait, sous-total = sous-total Shopify, compteur de l'en-tête, panier conservé entre les pages, lien de paiement = `checkoutUrl` du panier Shopify et redirection, produit inexistant, aucune erreur console.
- Chaque requête testée seule (coût max 516 / limite 1 000 de l'accès sans jeton), y compris un panier expiré.

**Pas encore testé (impossible sans ta boutique)** : tes produits réels, les prix en euros, le checkout de ta boutique, un paiement en mode test, la réception d'une commande dans ton administration.

## Sources (shopify.dev)
- Storefront API (accès sans jeton, jeton public, limites) : https://shopify.dev/docs/api/storefront
- Versions de l'API : https://shopify.dev/docs/api/usage/versioning
- Mise en route Storefront / canal Headless : https://shopify.dev/docs/storefronts/headless/building-with-the-storefront-api/getting-started
- Publication d'une boutique après passage à un abonnement payant (aide Shopify) : https://help.shopify.com/en/manual/online-sales-channels/agentic-storefronts/agentic-plan-setup
