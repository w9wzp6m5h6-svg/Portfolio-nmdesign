# Livraison — boutique Cynthia Rimo

Audit et configuration du 13 décembre 2026. Boutique : cynthirimo.myshopify.com.

## 1. Ce qui est en place aujourd'hui

- **Forfait Shopify Basic.** La boutique ne vend qu'en France (un seul marché : France).
- **Un lieu d'expédition** : 7 rue de la Mairie, 06560 Valbonne. Le retrait sur place n'est pas activé.
- **Un seul profil d'expédition** (« Profil général », les 16 œuvres), zone France, avec les tarifs d'exemple créés par Shopify à l'ouverture :

  | Méthode | Prix | Condition |
  |---|---|---|
  | Standard | 7,99 € | aucune |
  | Standard | gratuit | commande ≥ 65 € |
  | Express | 10,99 € | aucune |

  Les œuvres coûtent de 180 € à 1 200 € : **toute commande peut donc partir en livraison gratuite**, y compris un tableau de 118 cm. Ces montants ne correspondent à aucun transporteur.
- Aucun service transporteur connecté, aucune appli de livraison installée.
- **16 œuvres, 1 exemplaire chacune, poids à 0 kg partout.** Les dimensions n'existaient que dans le texte des descriptions. Pas de code SH ni de pays d'origine (utiles seulement hors Union européenne).

## 2. Ce que Shopify permet, d'après sa documentation officielle

| Fonction | Disponibilité pour cette boutique |
|---|---|
| Tarifs transporteurs en temps réel au paiement (« expédition calculée par le transporteur », API CarrierService) | **Non disponible sur Basic.** Inclus sur Advanced et Plus ; sur Grow, avec la facturation annuelle ou une option mensuelle payante. Toutes les applis qui affichent un prix transporteur en direct (Boxtal, Sendcloud, Packlink, ARTA…) passent par cette fonction. |
| Étiquettes Shopify depuis la France | Colissimo, Mondial Relay, Chronopost, DHL Express Europe : achat d'étiquettes à prix négociés, numéro de suivi rempli automatiquement. **Ces transporteurs ne donnent pas de prix au paiement** depuis la France (réservé aux lieux situés aux États-Unis, au Canada et en Australie ; la page Chronopost le précise). |
| Délai affiché au paiement (« transit time ») | Disponible en France, sur les tarifs fixes. |
| Dimensions des produits | L'API de la boutique ne stocke qu'un poids par produit. Des champs dédiés ont été ajoutés (section 4). |

Sources : pages « Third-party carrier-calculated shipping », « Shipping labels », « Shipping with Colissimo », « Shipping with Chronopost », « Shipping with Mondial Relay » et « Transit time » du centre d'aide Shopify ; documentation développeur `DeliveryCarrierService`.

## 3. Limites des transporteurs et conséquence pour chaque œuvre

Limites des services proposés dans Shopify :

| Service | Côté le plus long | Taille totale | Poids |
|---|---|---|---|
| Colissimo (France uniquement) | 100 cm | longueur + largeur + hauteur ≤ 150 cm | 30 kg (20 kg en point retrait) |
| Mondial Relay (France, point relais) | 120 cm | longueur + largeur + hauteur ≤ 150 cm | 30 kg |
| Chronopost 13 / 18 / Classic (Europe) / Express (monde) | 110 cm | longueur + 2 × largeur + 2 × hauteur ≤ 300 cm | 30 kg |
| Chronopost Relais (France) | 100 cm | ≤ 250 cm | 20 kg |

Classement fait sur les dimensions de l'œuvre seule (le colis emballé sera plus grand) :

| Groupe | Œuvres | Conséquence |
|---|---|---|
| **A** – Colissimo ou Chronopost | La Saveur de la liberté, Le Refuge des invincibles, Les Enfants éternels, Wonder Minnie (40 × 30), L'Empreinte du temps (40 × 50) | Colis standard. |
| **B** – Chronopost | Culottée (80 × 60), Pin Up (70 × 90), Blanche Neige (90 × 70), Marilyn (90 × 70) | Trop grands pour Colissimo : l'œuvre seule fait déjà 140 à 160 cm au total. Chronopost reste possible si le colis ne dépasse pas 110 cm de long. |
| **C** – Hors limites | Rouge Liberté et Universal Heart (120 × 40), L'Art de vivre, À la santé des vivants, L'Eau à la bouche, Cigarette After Sex (118 × 89), Hors Cadre (89 × 116) | Le plus grand côté (116 à 120 cm) dépasse toutes les limites ci-dessus. Il faut un transporteur d'art, une messagerie grands colis hors Shopify, ou le retrait. |

**Assurance** : Colissimo couvre 23 €/kg (690 € maximum) et Chronopost 23 €/kg (250 € maximum par colis). Un colis de 4 kg n'est donc couvert qu'à hauteur de 92 €, pour des œuvres vendues de 180 € à 1 200 €. Il faut prévoir une assurance complémentaire hors Shopify ou un transporteur d'art.

## 4. Ce qui a été configuré dans Shopify

- **8 champs « Livraison · … »** ajoutés aux fiches produits. Ils sont visibles uniquement dans l'admin, pas sur le site :
  1. hauteur de l'œuvre
  2. largeur de l'œuvre
  3. épaisseur de l'œuvre
  4. poids de l'œuvre seule
  5. colis emballé : longueur
  6. colis emballé : largeur
  7. colis emballé : épaisseur
  8. mode d'expédition (liste : colis standard, colis grand format, transport d'art, retrait ou remise en main propre)
- **Hauteur et largeur remplies pour les 16 œuvres.** Elles sont reprises des descriptions, et l'orientation a été vérifiée sur la photo principale. Attention, les descriptions ne suivent pas toutes le même ordre : « 60 × 80 » pour Culottée est largeur × hauteur, alors que « 118 × 89 » est hauteur × largeur. Les champs suivent la photo.
- **Rien d'autre n'a été modifié** : tarifs, zones, textes des fiches, thème, panier et paiement sont inchangés.

## 5. Ce qui empêche un calcul automatique au prix réel

1. **Données manquantes** : épaisseur, poids, emballage et dimensions du colis prêt à partir. Aucune n'est connue, aucune n'a été inventée.
2. **Forfait** : les prix transporteurs en direct sont impossibles sur Basic.
3. **Grands formats** : 7 œuvres dépassent les limites de tous les transporteurs colis disponibles dans Shopify.
4. **Assurance** insuffisante pour la valeur des œuvres.

## 6. Deux façons d'avancer

### Option 1 — sans dépense, sur le forfait Basic (recommandée pour démarrer)

Une fois les poids et colis connus :

- **Profil « Petits formats »** (groupe A) : tarif au poids, sur la grille officielle Colissimo 2026 à domicile. Ce prix est le même pour toute adresse en France métropolitaine. Shopify calcule donc automatiquement le prix réel à partir du poids emballé saisi. Délai affiché : 2 jours ouvrés, celui indiqué par Shopify pour Colissimo. Avec les étiquettes Shopify, Cynthia paie ce prix ou moins.
- **Profil « Formats moyens »** (groupe B) : prix de l'étiquette Chronopost relevé dans le calculateur Shopify pour le colis réel. Délai : lendemain (Chronopost 13 ou 18).
- **Profil « Grands formats »** (groupe C) : retrait gratuit, et livraison par transporteur d'art sur devis si Cynthia le souhaite.
- **Les tarifs d'exemple (7,99 €, gratuit dès 65 €, 10,99 €) seront retirés** à ce moment-là seulement, pour que le paiement ne soit jamais bloqué.
- Limites :
  - la vente reste limitée à la France ;
  - la grille Colissimo augmente au 1er janvier 2027 (+4,1 % annoncé par La Poste), donc la grille sera à mettre à jour.

### Option 2 — prix en direct selon l'adresse (payant, accord nécessaire)

- Passer au forfait **Grow en facturation annuelle** (ou Advanced) pour débloquer les tarifs transporteurs.
- Installer ensuite une appli multi-transporteurs, Boxtal ou Packlink PRO par exemple. Elle renvoie au paiement le prix réel selon l'adresse, le poids et les dimensions saisis dans l'appli, pour la France, l'Europe et l'international.
- **Coût à vérifier sur la page Forfait de la boutique** : les prix publiés par des sites tiers divergent. Ordre de grandeur relevé :

  | Forfait | Facturation mensuelle | Facturation annuelle (par mois) |
  |---|---|---|
  | Basic | ~36 € | ~25 à 27 € |
  | Grow | ~105 € | ~66 à 79 € |
  | Advanced | ~384 € | ~289 € |

  Ajoutez le coût de l'appli :
  - Boxtal : pas d'abonnement annoncé, on paie à l'envoi ;
  - Sendcloud : le paiement dynamique est réservé à ses offres supérieures, et à Shopify Plus selon sa documentation.

  Ce qu'il faut faire confirmer par l'appli avant tout achat : qu'elle affiche bien les prix au paiement et qu'elle prend en compte les dimensions.
- Même avec cette option, les grands formats (groupe C) restent un cas à part : caisse, transporteur d'art.

## 7. Ce que Cynthia doit renseigner

Fichier à remplir : [`colis-a-renseigner.csv`](colis-a-renseigner.csv) (une ligne par œuvre). On peut aussi remplir directement chaque fiche produit dans l'admin :

| Information | Où la saisir dans la fiche produit |
|---|---|
| Épaisseur de l'œuvre (châssis et reliefs compris) | champ « Livraison · Épaisseur de l'œuvre » |
| Poids de l'œuvre seule | champ « Livraison · Poids de l'œuvre seule » |
| Emballage prévu (carton double cannelure, coins, caisse bois…) | colonne du fichier |
| Dimensions du colis prêt à partir | champs « Livraison · Colis emballé » |
| **Poids du colis emballé** | champ **Poids** natif de Shopify, rubrique Expédition. C'est lui que Shopify utilise pour les tarifs. |
| Mode d'expédition souhaité | champ « Livraison · Mode d'expédition » |

Décisions à prendre :

1. **Adresse de retrait** : le lieu enregistré est le 7 rue de la Mairie à Valbonne. Est-ce là que les acheteurs peuvent venir chercher une œuvre ?
2. **Grands formats** : retrait uniquement, livraison sur devis, ou transporteur d'art ?
3. **Vente hors de France** : Europe, international, ou France seulement pour l'instant ?
4. **Budget** : rester sur Basic (option 1) ou passer à un forfait supérieur (option 2) ?

## 8. Suivi et notifications

- Shopify envoie automatiquement l'e-mail « Confirmation d'expédition » avec le lien de suivi quand la commande est marquée expédiée avec un numéro. Colissimo, Chronopost et Mondial Relay sont reconnus.
- Avec les étiquettes achetées dans Shopify, le numéro est rempli automatiquement.
- Aucun réglage n'a été modifié de ce côté.

## Retour en arrière

Les champs « Livraison · … » se suppriment dans Paramètres > Données personnalisées > Produits. Ils n'ont aucun effet sur le site ni sur le paiement.
