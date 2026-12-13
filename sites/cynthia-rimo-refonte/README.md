# Cynthia Rimo — refonte complète

L’univers digital de Cynthia Rimo, **artiste plasticienne**, **présidente du Collectif Culotté** et **directrice de L’Empreinte – Art Gallery** à Valbonne. Le site réunit ses trois activités dans une seule expérience.

Site statique sans dépendance : HTML, CSS et JavaScript, sans framework ni étape de compilation. Il fonctionne sur GitHub Pages, sur n’importe quel hébergeur, et même en double-cliquant sur `index.html`.

## Pages

| Ancre | Page | Contenu |
| --- | --- | --- |
| `#accueil` | Accueil | Le nom en couverture de magazine autour de la toile, ses trois rôles, la biographie, les trois univers, des œuvres à découvrir, le manifeste, la visite du jour |
| `#oeuvres` | Galerie & boutique | Collections en onglets, salle d’exposition 3D, filtres (prix, technique, format), grille de timbres, catalogue |
| `#oeuvre-<slug>` | Fiche œuvre | Image haute définition, exploration au zoom, informations, disponibilité, acquisition, renseignements, création personnalisée, « Voir chez moi », sélection, œuvres voisines |
| `#collectif` | Collectif Culotté | Entrée en 3D (« la traversée »), Cynthia Rimo présidente et figure centrale, six rubriques (vision, identité, projets, événements, actions, artistes), « Rejoindre le collectif » |
| `#candidature` | Déposer ma candidature | Formulaire de candidature au collectif. Sur la boutique Shopify : page `/pages/candidature`, envoyée à l’adresse e-mail de la boutique |
| `#lempreinte` | L’Empreinte | Carnet de vernissage : couverture, manifeste, reportage (3 chapitres, 11 photos en compositions éditoriales), artistes exposés, expositions, visite et horaires |
| `#contact` | Contact | 7 sujets, message prêt à envoyer par WhatsApp ou par e-mail, coordonnées |

Les anciennes ancres du site restent valables : `#o01`…`#o16`, `#manifeste`, `#visiter`, `#portfolio`, `#evenements`…

## Direction artistique

- **Trois univers, trois sols.**
  - Le mur blanc de l’atelier pour les œuvres.
  - Le rouge cerise du Collectif Culotté, celui de ses toiles : lèvres, cerises, bandeaux.
  - La nuit et l’or de L’Empreinte, ceux du logo de la galerie, dans le menu et sur l’accueil.
  - La page L’Empreinte elle-même est un carnet de vernissage : fond ivoire chaud et tons de terre pris dans les photographies (l’auvent rouge, le mur ocre, la lumière des lampes).
    - Les photographies changent de format et se posent en compositions asymétriques : grandes vues pleine largeur, portraits, petits détails.
    - Leur cadrage est réglé dans `CADRAGES`, dans `assets/js/app.js`.

  La couleur indique où l’on se trouve, jusque dans le menu.
- **Deux familles de caractères.** Archivo, de l’étroit monumental (titres) au texte courant, et Bodoni Moda en italique (la voix, les mots de l’artiste).
  - Si Archivo ne se charge pas, les titres prennent une police étroite du système et leur taille s’ajuste pour qu’aucun mot ne soit coupé.
  - Sur les titres de plusieurs lignes, l’interligne s’ouvre juste assez pour que les accents (« CULOTTÉ ») ne touchent pas la ligne du dessus.
- **La signature : le timbre.** Les œuvres de la boutique sont présentées comme des timbres aux bords dentelés. C’est un clin d’œil à ses collages de timbres, à la collection « Affranchie » et à *L’Empreinte*. Une œuvre vendue reçoit un tampon postal « Vendu ».
- **Mouvement.** Deux courbes pour tout le site. Toutes les animations ne jouent qu’une fois :
  - entrée du nom et de la toile ;
  - montée masquée des titres ;
  - transition fluide entre les pages, l’œuvre glissant de la grille à sa fiche ;
  - glissement de la salle 3D ;
  - la traversée du Collectif Culotté (`assets/js/traversee.js`) : en défilant, on avance dans une salle rouge entre des œuvres suspendues à différentes profondeurs, puis le titre se lève lettre par lettre. Le bouton « Passer l’entrée » mène directement à la présidente ;
  - « Rejoindre le collectif » : le titre se compose mot à mot, l’œuvre prend de la profondeur.

  Le mode « mouvement réduit » est respecté : la traversée est alors remplacée par le titre affiché d’emblée, sans charger les images.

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

Ce qui est en place, sans rien inventer :

- Cynthia Rimo, **présidente et visage du collectif**, à l’origine de son impulsion : portrait, citation et biographie déjà publiées sur le site.
- La phrase d’origine (« Un espace de rencontres, de création et de partage ») et le texte « Rejoindre le collectif ».
- Le collectif est présenté comme ouvert : aucune mention d’« artistes permanents ».
- **Vision, identité, projets, événements** (décembre 2026), dans `collectif`, dans `data.js` :
  - `vision`, `identite` : les textes validés, un paragraphe par ligne vide. Le premier paragraphe sert d’ouverture, le dernier de conclusion.
  - `valeurs` : les sept valeurs du collectif.
  - `visuels.vision` : l’œuvre et la photo de vernissage qui accompagnent la vision.
  - `projets` : quatre projets. Chacun a sa composition (`visuel` : `atelier`, `noms`, `affiche`, `mouvement`). Seuls les artistes ayant réellement participé y figurent.
  - `evenements` : `debut` et `fin` au format AAAA-MM-JJ. Le site range chaque événement en « En ce moment », « Prochains rendez-vous » ou « Événements passés » d’après la date du jour du visiteur. Un événement sans date confirmée porte `etat: "passe"` et n’affiche aucune date.
  - Un projet et son événement se répondent (`evenement` / `projet`) : « Voir l’événement », « Lire le projet ».

À fournir — chaque rubrique vide affiche un encadré en pointillés « À compléter par le collectif », jamais un faux contenu :

- actions ;
- le mot de la présidente (à rédiger ou valider par elle) ;
- artistes : nom, discipline, univers, biographie, photo, œuvres, Instagram, site.

À faire valider par Cynthia Rimo : la date et le titre exacts de l’exposition à quatre artistes de Valbonne (aucune date n’est affichée), le choix des images de la vision et du projet 01.

**Sur la boutique Shopify**, ces contenus se saisissent sans toucher au code : *Contenu → Métaobjets* (voir « Collectif Culotté : contenus et candidatures », plus bas). Sur le site seul, ils se renseignent dans `collectif`, dans `data.js`.

### 3. L’Empreinte

À fournir : artistes invités, prochaines expositions et dates de vernissage, photos de la galerie en journée. Aujourd’hui : Cynthia Rimo, le reportage du vernissage du 13 novembre 2026, adresse, horaires et réseaux.

### 4. Shopify (vente en ligne)

**Solution retenue : le site est installé comme thème de la boutique Shopify.** L’adresse de la boutique affiche alors ce site, et non le thème Shopify par défaut. Shopify fournit les prix, le stock, le panier et le paiement. Aucune clé ni jeton n’est nécessaire.

#### Installer le thème

1. Dans l’admin Shopify : *Boutique en ligne → Thèmes → Ajouter un thème*, puis importer le fichier **`shopify/theme-cynthia-rimo.zip`**.
2. Le thème « Cynthia Rimo » apparaît dans la bibliothèque. *Aperçu* pour le vérifier, puis *Publier*.
3. Les 16 œuvres doivent être disponibles sur le canal *Boutique en ligne*. C’est le cas si elles s’affichent déjà dans la boutique.
4. Pendant l’essai gratuit, la boutique reste protégée par un mot de passe. Les visiteurs voient une page d’attente aux couleurs du site jusqu’au choix d’un forfait.

#### Ce qui vient de Shopify, ce qui vient du site

- **Shopify** (modifiable dans l’admin) : prix, stock, œuvre vendue, panier, paiement, commandes, pages légales (affichées en bas de page), pages et recherche.
  - Une œuvre dont le stock tombe à 0 passe automatiquement en « Vendu » : tampon, bouton d’achat retiré.
- **Le site** (`assets/js/data.js`) : textes, photos, descriptions, collections, galerie, base du collectif.
- **Shopify, pour le collectif** : vision, identité, actions, mot de la présidente, projets, événements, artistes (*Contenu → Métaobjets*). Les candidatures arrivent par e-mail.
  - Une nouvelle œuvre créée dans Shopify doit aussi être ajoutée à `data.js`, avec le même identifiant (*handle*), pour avoir sa fiche sur le site.

#### Adresses de la boutique

- `/products/<identifiant>` ouvre la fiche de l’œuvre.
- `/collections/...` ouvre la galerie.
- `/cart` ouvre la galerie, panier ouvert.
- `/pages/candidature` : le formulaire « Déposer ma candidature ». Les adresses `#candidature` y mènent.
- Les pages propres à Shopify (mentions légales, CGV, recherche, 404, pages, blog) gardent l’habillage du site.

#### Livraison

Audit des frais de port, limites des transporteurs par œuvre et options : **`shopify/livraison/LIVRAISON.md`**. Les poids et colis à fournir se notent dans **`shopify/livraison/colis-a-renseigner.csv`**.

#### Collectif Culotté : contenus et candidatures

**Contenus** (*Contenu → Métaobjets* dans l’admin) — quatre types, créés vides :

| Type | Entrées | Champs |
| --- | --- | --- |
| Collectif — présentation | une seule | Vision, Identité, Actions, Mot de la présidente |
| Collectif — projet | une par projet | Titre, Texte, Image, Lien, Ordre d’affichage |
| Collectif — événement | une par événement | Titre, Date, Lieu, Texte, Image, Lien |
| Collectif — artiste | une par artiste | Nom, Discipline, Univers, Biographie, Photo, Œuvres, Instagram, Site, Ordre d’affichage |

- Une entrée n’apparaît sur le site que si son statut est **Actif** ; un brouillon reste invisible.
- Une *présentation* saisie dans Shopify remplace le texte correspondant de `data.js` (vision, identité, actions, mot de la présidente).
- Les *projets* et *événements* saisis dans Shopify s’ajoutent à ceux déjà présentés : ils ne les remplacent pas. Un événement prend sa place selon sa date.
- Dans les textes, chaque retour à la ligne crée un nouveau paragraphe.
- Le lien entre ces contenus et le site est fait par `snippets/cr-collectif.liquid`.

**Candidatures** (`snippets/cr-candidature.liquid`) :

- Le formulaire utilise le formulaire de contact de Shopify. Chaque candidature arrive **par e-mail à l’adresse de la boutique** (*Paramètres → Coordonnées de la boutique*), avec tous les champs. Rien n’est publié sur le site.
- Protections : l’anti-spam de Shopify (hCaptcha, invisible), un champ piège pour les robots, la vérification de chaque champ avant l’envoi.
  - Un envoi refusé par la vérification n’est jamais transmis.
  - Un robot qui remplit le champ piège voit un faux message de remerciement ; rien n’est envoyé.
- Le dossier artistique se transmet par un lien (Google Drive, WeTransfer, Dropbox…) : le formulaire de contact de Shopify n’accepte pas de fichiers. Pour recevoir des fichiers et suivre les candidatures dans un tableau, il faut une application de formulaires de l’App Store Shopify.
- Les deux formulaires (site seul et Shopify) ont les mêmes champs : `CHAMPS_CAND` dans `assets/js/app.js`. Sur le site seul, la candidature est préparée dans la messagerie du candidat, adressée à atelier.culotte06@gmail.com.

#### Mettre à jour le thème

Après une modification du site, lancer `python3 outils/theme-shopify.py`.

- Le script régénère `theme-shopify/` et `shopify/theme-cynthia-rimo.zip` à partir des fichiers du site, qui restent la seule source.
- Il faut ensuite réimporter le fichier .zip dans Shopify.

Fichiers propres au thème :

- `theme-shopify/layout/`, `templates/`, `config/`, `locales/`, `snippets/` (dont `cr-collectif.liquid` et `cr-candidature.liquid`) ;
- `assets/shop-theme.js` : le panier, par l’API panier de Shopify ;
- `assets/theme-donnees.js` : les adresses des images ;
- `assets/pages-shopify.css`.

#### Variante : site hébergé à part (« headless »)

Le site peut aussi rester hébergé ailleurs (GitHub Pages…), avec Shopify caché derrière. Cette version est décrite ci-dessous. Elle demande le jeton public du canal Headless.

L’architecture est prête et **désactivée** : aucune clé, aucune transaction simulée. Sans Shopify, « Acquérir cette œuvre » ouvre la conversation WhatsApp prérédigée du site d’origine.

Pour activer la boutique (procédure vérifiée sur la documentation Shopify, version d’API 2026-10) :

1. **Créer la boutique** sur shopify.com (essai gratuit). Elle reçoit une adresse `xxx.myshopify.com`.
2. **Importer les 16 œuvres** : dans l’admin, *Produits → Importer*, puis choisir **`shopify/oeuvres-shopify.csv`**.
   - Le fichier crée un produit par œuvre : titre, prix, description, technique, dimensions, photo, texte alternatif.
   - Chaque œuvre a un stock de 1 et ne peut plus être vendue une fois épuisée.
   - L’identifiant (*handle*) de chaque produit est celui du champ `shopify` de `data.js` : c’est lui qui relie le site à Shopify.
   - Le fichier est régénéré par `python3 outils/shopify-csv.py`.
3. **Canal Headless** : l’installer depuis le Shopify App Store, puis cliquer sur *Create storefront*. Il fournit un jeton **public** et un jeton privé. Dans *Storefront API permissions*, vérifier les accès produits, inventaire et panier.
4. **Rendre les 16 produits disponibles sur le canal Headless.** Les sélectionner dans *Produits*, puis utiliser l’action groupée d’inclusion dans un canal de vente.
5. **Renseigner `assets/js/shop-config.js`** : le domaine (`xxx.myshopify.com`) et le **jeton public**. Ne jamais y mettre le jeton privé ni un accès administrateur.
6. **Réglages à faire dans Shopify** : paiements, frais d’expédition (le poids des œuvres n’est pas renseigné), taxes et mentions légales.

Aucun accès administrateur n’est nécessaire. Depuis 2026, Shopify ne permet plus de créer d’« application personnalisée » directement dans l’admin. L’alternative (application du Dev Dashboard et secret client) n’apporterait rien de plus que l’import pour ces 16 œuvres.

Les collections du site (Affranchie, Forever Pop) restent gérées dans `data.js`. Les créer dans Shopify est facultatif.

Une fois connecté :

- prix et disponibilités sont lus dans Shopify ;
- une œuvre vendue passe automatiquement en « Vendu » (tampon, bouton d’achat retiré) ;
- le bouton « Panier » apparaît ;
- le paiement se fait sur le **checkout sécurisé de Shopify** ;
- les commandes se gèrent dans l’admin Shopify.

Fichiers concernés : `assets/js/shop-config.js` (configuration) et `assets/js/shop.js` (Storefront API : produits, panier, paiement).

## Mise en ligne

- Le site se publie tel quel (GitHub Pages, Netlify, tout hébergeur statique) : aucune compilation.
- Une fois l’adresse définitive connue, remplacer dans `index.html` le chemin relatif de `og:image` par l’adresse complète (`https://…/assets/img/site/couverture.webp`) : les réseaux sociaux l’exigent pour afficher l’aperçu.
- Le retour arrière du navigateur ramène à la position quittée (la grille, la salle sur l’œuvre consultée).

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
