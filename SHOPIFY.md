# Shopify pour NM Design — analyse et plan d'intégration

> État au 29 novembre 2026 : **aucune boutique Shopify n'existe, rien n'est branché sur le site.** Ce document décrit ce que Shopify peut réellement faire pour l'activité, la solution recommandée et les étapes, avec ce qui dépend de toi (compte, identité, banque, décisions commerciales).
> Sources : documentation officielle shopify.dev, consultée le 29/11/2026 (liens en bas de page).

## 1. Ce dont NM Design a besoin, et ce que Shopify sait faire

| Besoin | Outil Shopify (documenté) | Remarque |
| --- | --- | --- |
| Devis sur mesure, payés en ligne | **Commandes provisoires** (*draft orders*) : lignes personnalisées (une prestation n'est pas un stock), envoi d'une **facture avec lien de paiement sécurisé** ; une fois payée, elle devient une vraie commande. | C'est la pièce maîtresse pour des prestations sur mesure. |
| Acompte puis solde | Les champs « acompte » natifs des commandes provisoires (montant dû maintenant / plus tard) sont **réservés à Shopify Plus** (changelog API 2026-07). | Sur une formule standard : **deux commandes provisoires** (acompte, puis solde), chacune avec son lien. Simple et fiable. |
| Offres à prix fixe (ex. une formule) | Produits **sans expédition** (service) ; panier et paiement par le checkout Shopify. | |
| Suivi mensuel facultatif | Application gratuite **Shopify Subscriptions** : plans d'abonnement rattachés à un produit (« options d'achat ») ; prélèvement automatique, gestion par le client. | Le client choisit de souscrire : rien d'obligatoire. |
| Paiements | Checkout Shopify (Shopify Payments si ton activité y est éligible). | Demande ton identité, ton statut, ton SIRET et un compte bancaire. |
| Clients | Fiche client créée à chaque commande ou facture, historique. | |
| Commandes | Tableau de bord des commandes, remboursements, factures. | |
| Demandes de prestation (prospects) | **Pas d'objet « demande » natif.** | Le formulaire du site reste la porte d'entrée (voir § 4, option E pour l'automatiser). |

## 2. Contrainte technique du site actuel

Le portfolio est un **site statique** (Netlify). Il ne peut contenir **aucun secret** : seul le **jeton public Storefront** (canal *Headless* de Shopify) peut y figurer. Il permet de créer un panier et d'envoyer vers le checkout Shopify (`cart.checkoutUrl`), rien de plus. Tout ce qui demande l'**API Admin** (créer un client, une commande provisoire depuis le formulaire…) exige une petite fonction serveur (Netlify Functions) avec un jeton secret stocké chez Netlify — donc un déploiement relié au dépôt Git plutôt que le glisser-déposer.

## 3. Options comparées

| Option | Pour | Contre | Avis |
| --- | --- | --- | --- |
| **A. Shopify comme back-office seul** | Zéro code sur le site, opérationnel dès la boutique créée : devis → facture → paiement, clients, commandes, abonnements. | Les offres à prix fixe et les abonnements passent par une page Shopify (thème Shopify). | **À faire en premier.** |
| **B. Headless léger sur le portfolio** | Le site garde son design : boutons « Payer l'acompte », « Souscrire au suivi » → panier Storefront → checkout Shopify (logo et couleurs personnalisables). Jeton public seulement. | Ouvrir la politique de sécurité (CSP) au domaine de la boutique ; à tester de bout en bout en mode test. | **Phase 2**, une fois les prix décidés. |
| C. Bouton d'achat (Buy Button JS) | Rapide à coller. | Scripts et iframes externes, style Shopify, incompatible avec la CSP stricte et l'identité du site. | Déconseillé. |
| D. Tout le site en thème Shopify | Une seule plateforme. | Perte de l'expérience sur mesure (3D, transitions…), refonte complète, maintenance Liquid. | Déconseillé. |
| E. Formulaire → Shopify automatique | Chaque demande crée un client et une commande provisoire brouillon. | Fonction serveur + jeton Admin secret + déploiement Git. | Plus tard, si le volume le justifie. |

## 4. Plan recommandé

**Phase 1 — Back-office (toi, ~1 h, puis moi pour vérifier)**
1. Créer le compte Shopify et choisir la formule (vérifier les tarifs du moment sur shopify.com ; un essai est généralement proposé).
2. Renseigner l'identité légale de la boutique et activer les paiements : nécessite **statut, SIRET, adresse, compte bancaire** (les mêmes informations que les mentions légales du site, encore à fournir).
3. Taxes : indiquer ta situation de TVA (ex. franchise en base) — décision et vérification de ton côté ou avec un comptable.
4. Rédiger les **conditions générales de vente** de prestations (acompte, délais, révisions, propriété, résiliation du suivi) et les ajouter dans les politiques de la boutique.
5. Tester un devis : commande provisoire avec une ligne personnalisée → facture envoyée à toi-même → paiement en mode test.

**Phase 2 — Sur le portfolio (moi, après tes décisions)**
1. Tu crées le canal **Headless** et me transmets le jeton **public** Storefront et le domaine `…myshopify.com` par le formulaire sécurisé (jamais dans la discussion).
2. Je crée les produits décidés (offres à prix fixe, acomptes standard, produit « Suivi mensuel » + plans via Shopify Subscriptions).
3. J'ajoute les boutons d'achat sur la page Offres, dans le design actuel, avec repli honnête si la boutique ne répond pas.
4. Test de bout en bout en mode test (paiement fictif fourni par Shopify), puis en réel avec un petit montant, avant d'annoncer quoi que ce soit.

**Phase 3 — Optionnelle** : option E (formulaire → client + commande provisoire automatiques).

## 5. Ce qui n'a pas été fait, volontairement

- Aucune boutique créée, aucun compte ouvert, aucun bouton « Payer » sur le site : il n'y a rien à quoi le brancher, et un faux paiement serait trompeur.
- Aucun prix nouveau affiché : les offres « Création + lancement » et « Suivi mensuel » sont présentées sans tarif (« sur devis », « forfait défini ensemble ») en attendant tes décisions (voir STRATEGIE-COMMERCIALE.md).

## Sources (shopify.dev)
- Commandes provisoires (DraftOrder, facture avec lien de paiement) : https://shopify.dev/docs/api/admin-graphql/2026-07/objects/DraftOrder
- Acompte sur commande provisoire (Shopify Plus) : https://shopify.dev/changelog/posts/draft-order-deposit-fields-now-available-in-the-admin-and-customer-account-graphql-apis
- Jeton Storefront depuis le canal Headless, panier et checkoutUrl : https://shopify.dev/docs/storefronts/mobile/about-mobile-storefronts
- Abonnements (Shopify Subscriptions, plans de vente) : https://shopify.dev/docs/storefronts/headless/legacy/hydrogen/cookbook/subscriptions et https://shopify.dev/docs/apps/build/purchase-options/subscriptions/model-subscriptions-solution
