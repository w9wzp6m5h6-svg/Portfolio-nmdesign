# Cynthia Rimo — refonte complète

L’univers digital de Cynthia Rimo, **artiste plasticienne**, **présidente du Collectif Culotté** et **directrice de L’Empreinte – Art Gallery** à Valbonne. Le site réunit ses trois activités dans une seule expérience.

Site statique sans dépendance : HTML, CSS et JavaScript, sans framework ni étape de compilation. Il fonctionne sur GitHub Pages, sur n’importe quel hébergeur, et même en double-cliquant sur `index.html`.

## Pages

| Ancre | Page | Contenu |
| --- | --- | --- |
| `#accueil` | Accueil | Le nom en couverture de magazine autour de la toile, ses trois rôles, la biographie, les trois univers, des œuvres à découvrir, le manifeste, la visite du jour |
| `#oeuvres` | Galerie & boutique | Collections en onglets, salle d’exposition 3D, filtres (prix, technique, format), grille de timbres, catalogue |
| `#oeuvre-<slug>` | Fiche œuvre | Image haute définition, exploration au zoom, informations, disponibilité, acquisition, renseignements, création personnalisée, « Voir chez moi », sélection, œuvres voisines |
| `#collectif` | Collectif Culotté | Présentation, vision, identité, projets, événements, actions, artistes, contact |
| `#lempreinte` | L’Empreinte | Galerie, manifeste, reportage du vernissage (4 chapitres, 15 photos), artistes exposés, expositions, visite et horaires |
| `#contact` | Contact | 7 sujets, message prêt à envoyer par WhatsApp ou par e-mail, coordonnées |

Les anciennes ancres du site restent valables : `#o01`…`#o16`, `#manifeste`, `#visiter`, `#portfolio`, `#evenements`…

## Direction artistique

- **Trois univers, trois sols.**
  - Le mur blanc de l’atelier pour les œuvres.
  - Le rouge cerise du Collectif Culotté, celui de ses toiles : lèvres, cerises, bandeaux.
  - La nuit et l’or de L’Empreinte, ceux du logo de la galerie et du vernissage.

  La couleur indique où l’on se trouve, jusque dans le menu.
- **Deux familles de caractères.** Archivo, de l’étroit monumental (titres) au texte courant, et Bodoni Moda en italique (la voix, les mots de l’artiste).
- **La signature : le timbre.** Les œuvres de la boutique sont présentées comme des timbres aux bords dentelés. C’est un clin d’œil à ses collages de timbres, à la collection « Affranchie » et à *L’Empreinte*. Une œuvre vendue reçoit un tampon postal « Vendu ».
- **Mouvement.** Deux courbes pour tout le site. Toutes les animations ne jouent qu’une fois :
  - entrée du nom et de la toile ;
  - montée masquée des titres ;
  - transition fluide entre les pages, l’œuvre glissant de la grille à sa fiche ;
  - glissement de la salle 3D.

  Le mode « mouvement réduit » est respecté.

Les couleurs, tailles, marges et courbes sont réglées dans `:root`, en tête de `assets/css/site.css`.

## Modifier le contenu

Tout le contenu est dans **`assets/js/data.js`** : œuvres, collections, galerie, collectif, contacts. La mise en page s’adapte d’elle-même.

Les textes, prix, dimensions, techniques, descriptions et liens ont été **repris par programme** depuis le site d’origine (`outils/extraire.cjs`), sans ressaisie manuelle. Les images d’origine sont intactes (`assets/img/…`). Des copies allégées (`-760`, `-960`, `-1000`, `-1400`) servent aux grilles.

- **Œuvre vendue** : `statut: "vendu"` (ou automatiquement via Shopify).
- **Nouvelle œuvre** : ajouter une entrée au tableau `oeuvres` et son image.

## Ce qu’il reste à fournir ou à connecter

### 1. Collections — à valider

Aucune collection n’existe dans les fichiers d’origine. Une **proposition** a été faite à partir de la seule technique indiquée pour chaque œuvre (`aValider: true` dans `data.js`) :

- **Affranchie** (timbres) : Cigarette After Sex, Culottée, Universal Heart.
- **Forever Pop** (bande dessinée, Paris Match, papier journal) : La saveur de la liberté, Wonder Minnie, Les enfants éternels, Blanche Neige, Marilyn, L’art de vivre, Rouge Liberté.
- **Hors collection** : Pin Up, L’eau à la bouche, Le refuge des invincibles, L’empreinte du temps, À la santé des vivants, Hors cadre.

À corriger dans `collections` si la répartition réelle est différente. Une description par collection pourra aussi y être ajoutée.

### 2. Collectif Culotté

La seule phrase existante sur le collectif (section masquée du site d’origine) est reprise telle quelle. À fournir, dans `collectif` : vision, identité, projets, événements, actions, membres, une photo. En attendant, chaque bloc affiche « Contenu à venir ». Rien n’a été inventé.

### 3. L’Empreinte

À fournir : artistes invités, prochaines expositions et dates de vernissage, photos de la galerie en journée. Aujourd’hui : Cynthia Rimo (artiste permanente), le reportage du vernissage du 13 novembre 2026, adresse, horaires et réseaux.

### 4. Shopify (vente en ligne)

L’architecture est prête et **désactivée** : aucune clé, aucune transaction simulée. Sans Shopify, « Acquérir cette œuvre » ouvre la conversation WhatsApp prérédigée du site d’origine.

Pour activer la boutique :

1. Créer la boutique Shopify, puis installer le canal **Headless** et y créer un storefront.
2. Créer **un produit par œuvre** dont l’identifiant (*handle*) est celui du champ `shopify` dans `data.js` (`pin-up`, `cigarette-after-sex`, …). Régler le stock à 1 et ne pas vendre en rupture.
3. Créer les collections `affranchie` et `forever-pop`.
4. Renseigner dans **`assets/js/shop-config.js`** le domaine (`xxx.myshopify.com`) et le **jeton public Storefront API**. Ne jamais y mettre un jeton d’administration.

Une fois connecté :

- prix et disponibilités sont lus dans Shopify ;
- une œuvre vendue passe automatiquement en « Vendu » (tampon, bouton d’achat retiré) ;
- le bouton « Panier » apparaît ;
- le paiement se fait sur le **checkout sécurisé de Shopify** ;
- les commandes se gèrent dans l’admin Shopify.

Fichiers concernés : `assets/js/shop-config.js` (configuration) et `assets/js/shop.js` (Storefront API : produits, panier, paiement).

## Vérifications (`outils/verifier.cjs`)

```bash
node outils/verifier.cjs index.html outils/extrait.json qa/v
```

Le script compare le site à l’original et teste les interactions dans Chromium :

- les 16 fiches (titre, technique, dimensions, prix, description, lien d’achat, texte alternatif) ;
- les 25 liens d’origine et les 44 textes repris ;
- les anciennes ancres ;
- la salle 3D, les collections, les filtres, la sélection, « Voir chez moi », le zoom, la visionneuse et le contact ;
- le menu mobile ;
- l’absence de défilement horizontal de 320 à 2 560 px et l’absence d’erreur JavaScript.
