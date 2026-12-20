# NM Agency — Creative Digital Studio & Video Production

Nouvelle façade du portfolio NM Design : **We design. We direct. We create.**
Le site NM Design actuel n'est pas modifié. NM Agency est construit à côté, dans ce dossier, et réutilise ses projets.

```bash
npm run agency:dev       # développement  → http://localhost:5190
npm run agency:build     # production     → nm-agency/dist (site statique)
npm run agency:preview   # sert le build  → http://localhost:5191 (avec les en-têtes de sécurité)
npm run agency:artifact  # aperçu privé claude.ai → nm-agency/dist-artifact
```

**Aperçu privé** (visible par Noah seul) : https://claude.ai/artifact/8yautMfC1ubsbLHyy7NebY.
Cette version :
- écrit les liens vers les pages avec `index.html` en entier, parce que l'hébergeur ne sert pas les index de dossier ;
- n'a pas de CSP propre, parce que le cadre de l'aperçu applique la sienne ;
- garde un formulaire qui n'envoie rien et le dit.

Pour la mettre à jour, reconstruire avec `agency:artifact` et republier les fichiers de `dist-artifact` sur le même aperçu.

---

## Ce qui est réel, ce qui est provisoire, ce qui manque

| Sujet | État | Où agir |
| --- | --- | --- |
| **Projets** | Les 8 projets publiés du portfolio, avec leurs textes, statuts et visuels d'origine. Cynthia Rimo est le seul projet client ; les autres sont présentés comme concepts ou explorations personnelles. | `../src/data/projects.js` (source unique) |
| **Projets vidéo** | Aucun projet vidéo n'est publié pour l'instant. Le filtre « Production vidéo » affiche un état vide honnête. | voir « Ajouter un projet » |
| **PETIT PRINCE®** | **Masqué** : Noah veut un aperçu privé avant toute publication, et le projet n'est pas en ligne sur le portfolio. Ses images ne sont pas copiées au build. Ses textes restent dans le JavaScript livré, sans être affichés. | `UNPUBLISHED` dans `src/data/work.js` (retirer le slug pour le publier, après redéploiement du portfolio) |
| **Tarifs** | **Proposés, non validés.** Affichés « à partir de », avec la mention « À valider » et un avertissement. Ils diffèrent de la grille actuelle du portfolio. | `src/data/offers.js` (`from`, puis `PRICES_VALIDATED = true`) |
| **TVA, mentions légales** | **Manquantes** : statut, SIRET, adresse, régime de TVA. Ces champs sont vides aussi dans le portfolio. Aucune page de mentions légales n'existe encore pour NM Agency. | à fournir |
| **Formulaire** | Envoi réel (voir plus bas). Il ne fonctionne qu'une fois déployé sur Netlify avec la détection des formulaires activée, ou avec un service tiers configuré. | `src/data/site.js`, `.env` |
| **Logo 3D** | Reconstruit à partir de l'image de référence fournie par Noah : NM et Agency détourés, puis gonflés en volume (chrome rouge). Le fichier vectoriel d'origine donnerait des bords plus nets. | `public/brand/` |
| **Coulisses** | Les 4 visuels « The Studio » montrent les vraies étapes de fabrication du logo 3D (dessin, relief, maillage, chrome). Ce ne sont pas des photos de tournage. Aucune équipe ni aucun matériel n'est inventé. | `public/media/studio/` |
| **Démos interactives, sites concepts** | Les pages projet renvoient vers le portfolio en ligne, où ces démos fonctionnent déjà. | `site.portfolio` dans `src/data/site.js` |
| **Mise en ligne** | **Non faite** (aperçu privé seulement, voir plus haut). Il faut créer un site Netlify et choisir son adresse, puis rendre `og:image` absolue et ajouter l'URL canonique. | — |

---

## Architecture

```
nm-agency/
├── index.html             accueil : plateau 3D, projets, offres, studio, contact
├── projet/index.html      page projet (?p=<slug>)
├── dev-studio.html        page de travail (non publiée) pour régénérer les images du plateau
├── vite.config.js         build, copie des médias du portfolio, CSP et en-têtes
├── public/
│   ├── brand/             logo : SVG plat (NM + Agency), version rouge, favicon,
│   │                      nm-agency-logo-layers.png (R = NM, V = Agency) → volume 3D
│   └── media/studio/      image fixe du plateau (repli sans 3D, partage) et coulisses
└── src/
    ├── main.js            accueil : démarrage du plateau, projets, offres, formulaire
    ├── project.js         rendu d'une page projet à partir des blocs du portfolio
    ├── data/
    │   ├── work.js        projets du portfolio + discipline (web / vidéo), type, ordre
    │   ├── offers.js      les 4 offres (prix, inclus, limites, options)
    │   └── site.js        coordonnées et destination du formulaire
    ├── studio/
    │   ├── scene.js       plateau WebGL (three.js) : lumières, décor, caméra, intro GSAP
    │   ├── quality.js     niveaux ULTRA / BALANCED / PERFORMANCE, résolution adaptative
    │   ├── optimize.js    fusion des objets fixes par matériau, libération de la mémoire
    │   ├── logoMesh.js    volume du logo : lit l'image des calques, confie le calcul au Worker
    │   ├── logo.worker.js calcul du maillage du logo hors du fil principal
    │   ├── logoField.js   calcul pur : distance signée → profil arrondi → maillage + normales
    │   └── props.js       accessoires procéduraux : caméra cinéma, rails, projecteurs,
    │                      softbox, truss, chaise de réalisateur, flight cases, câbles
    ├── ui/common.js       navigation, apparitions, niveau 3D, préférence 3D
    └── styles/            main.css, project.css
```

### Les projets viennent du portfolio

`src/data/work.js` importe directement `../src/data/projects.js`, sans copie ni réécriture. Une correction faite dans le portfolio apparaît donc aussi dans NM Agency.
Les images ne sont pas dupliquées dans le dépôt :
- en développement, le plugin de `vite.config.js` les sert depuis `../public` ;
- au build, il copie uniquement les fichiers utilisés par les projets affichés (145 fichiers, environ 17 Mo, film Azuréa compris).

**Ajouter un projet :** l'ajouter dans `../src/data/projects.js`, puis placer son slug dans `ORDER`, dans `src/data/work.js`.
**Ajouter un projet vidéo :** même chose, avec `discipline: 'video'`. Il apparaît alors dans le filtre « Production vidéo ». Le bloc `{ type: 'film', mp4, webm, poster }` affiche le film.

### Le plateau 3D

L'intro enchaîne : noir → allumage du diffuseur → faisceaux et poussière → caméra qui découvre le plateau → logo → travelling → interface.
- On peut la passer avec « Enter the studio », Échap, Entrée, Espace, la molette ou un glissé.
- La version complète joue à la première visite ; une version courte ensuite, pendant la session.

| Niveau | Quand | Contenu | Résolution (départ · plancher · plafond) |
| --- | --- | --- | --- |
| **ULTRA** (`high`) | ordinateur récent | sol réfléchissant réel, ombres 2048, poussière dense, logo le plus fin | 1,75 · 1 · 1,75 |
| **BALANCED** (`mid`) | ordinateur modeste, tablette | reflet simulé du logo, ombres 1024, poussière | 1,25 · 0,85 · 1,25 |
| **PERFORMANCE** (`low`) | téléphone, petit écran, carte graphique intégrée faible | sans ombres dynamiques ni poussière, logo allégé, cadrage portrait dédié | 1 · 0,8 · 1,5 |
| aucun | pas de WebGL 2, rendu logiciel, économie de données, 3D désactivée | image fixe du plateau, site complet | — |

La résolution ne dépasse jamais la densité réelle de l'écran.

- `?tier=ultra|balanced|performance|off` force un niveau, pour les essais ; `high|mid|low` fonctionne aussi.
- Le bouton « 3D ON/OFF » (menu et pied de page) est mémorisé dans le navigateur (`localStorage`, clé `nm-agency-3d`).
- **Mouvement réduit** (réglage du système) : image fixe, sans intro ni parallaxe.
- Le rendu s'arrête quand le haut de page n'est plus visible ou que l'onglet est caché.
- three.js (~240 ko compressés) n'est chargé que si le plateau démarre.

**Résolution adaptative** (`src/studio/quality.js`) : la résolution suit le temps réel de chaque image, mesuré avec `requestAnimationFrame`. Rien n'est affiché à l'écran.
- Cible : 60 images/s sur ordinateur et tablette. Sur téléphone, 30 images/s régulières sont acceptées.
- Si la cadence n'est plus tenue pendant plus de 1,2 s, la résolution baisse de 15 %, jusqu'au plancher du niveau. Le plancher garde le logo net.
- En ULTRA seulement, au plancher, le reflet calculé du sol laisse place au reflet simulé du logo, sans recompilation.
- Si la marge revient pendant 6 s, la résolution remonte d'un palier. Si une remontée fait rechuter la cadence, elle est annulée et n'est plus retentée, ce qui évite les oscillations.
- `?adapt=0` coupe l'adaptation, pour comparer des mesures à résolution fixe.

**Régénérer les images du plateau** (après un changement de scène) :
1. lancer `npm run agency:dev` ;
2. ouvrir `http://localhost:5190/dev-studio.html?still&tier=high` et faire une capture 1600 px de large ;
3. l'enregistrer en WebP sous `public/media/studio/plateau-still-1600.webp`, avec une version 800 px.

Les paramètres `shot=reveal|hero|close`, `wire` et `step=7` donnent les autres cadrages et le maillage.

### Réalisme : éclairage précalculé, reflets du plateau, caméra

- **Ombres douces et occlusion ambiante calculées dans Blender (Cycles)**, sur le vrai décor exporté du site : ombres du grand diffuseur sous les rails, les valises, la caméra et les câbles ; ombre douce du logo dans la gorge du cyclo ; assombrissement des recoins.
  - Le sol et le cyclo les lisent dans deux images par surface (`public/media/studio/bake/`, `src/studio/surfaces.js`), lumière par lumière. Le projecteur principal garde ses ombres en temps réel.
  - Taille : 1024 px en ULTRA (~400 Ko), 512 px ailleurs (~110 Ko). Les images se téléchargent pendant le montage du plateau ; si elles manquent, le plateau s'affiche comme avant.
  - En PERFORMANCE (téléphone), qui n'a aucune ombre en temps réel, ce sont les seules ombres du plateau : le logo et les rails ne flottent plus.
  - Chaîne complète et commandes : `tools/agency-3d/README.md`.
- **Reflets du chrome (ULTRA)** : le logo reflète le vrai plateau (cyclo éclairé, diffuseur, projecteurs, structure, accessoires), capturé une fois depuis sa position, en HDR (`src/studio/reflections.js`).
  - Avant, il reflétait un décor de panneaux approximatif, qui reste utilisé en BALANCED et PERFORMANCE.
  - Les sources sont renforcées pendant la capture, et des bandes de lumière hors champ dessinent les reflets blancs.
  - L'intensité (0,4) est réglée pour garder le rouge profond du logo de référence.
  - Aucune compilation supplémentaire : 33 programmes avant et après.
- **Caméra** : respiration d'opérateur (quelques millimètres, un dixième de degré), coupée en mouvement réduit.
- Comparaisons : `?bake=0` (sans précalcul), `?env=0` (reflets sans capture du plateau).

### Navigation

- **Arrivée directe** sur une section (`/#projects`, retour depuis une page projet, bouton Précédent) : l'interface s'affiche aussitôt, sans écran de chargement ni intro.
  - three.js et le plateau ne sont chargés que lorsque le haut de page redevient visible, une fois le défilement vers l'ancre terminé.
  - Le plateau apparaît alors en fondu.
- **Retour en haut pendant la même visite** : interface immédiate, plateau en fondu, sans intro.
- **Défilement** : seule la bande encore visible de l'accueil est dessinée (`setScissor`). Le rendu s'arrête dès que les sections recouvrent l'accueil. Le menu devient opaque au-dessus du plateau, ce qui évite un flou d'arrière-plan recalculé à chaque image.
- **Mouvements** amortis dans le temps et non par image : même trajectoire à 30, 60 ou 120 images/s.
- **Pages projet préchargées au survol** (ou au toucher) des liens, sauf en mode économie de données.

---

## Performance du plateau 3D

### Mesurer sur un vrai appareil

Ajouter `?perf` à l'adresse, par exemple `http://localhost:5191/?perf`, puis ouvrir la console.
- Toutes les 5 s, un relevé `[NM Agency · mesure]` donne :
  - les images par seconde réelles ;
  - le temps d'image médian et le 95ᵉ centile ;
  - le niveau, la densité de pixels et le type de reflet ;
  - les appels de dessin et les triangles.
- `window.__nmStudio.stats()` donne l'état complet et `window.__nmStudio.inspect()` le détail par objet.
- Dans l'onglet **Performance** des outils de développement, les repères `nm:*` jalonnent le démarrage : `scene-debut`, `environnement`, `fusion`, `decor`, `logo-maillage`, `eclairage-precalcule`, `precompilation`, `reflets-plateau` (ULTRA), `premiere-image`.
- Le relevé indique aussi si l'éclairage précalculé est chargé (`ombres précalculées`).
- Pour un relevé à résolution fixe : `?perf&adapt=0`. Pour un niveau précis : `?perf&tier=balanced`.

### Ce qui a été optimisé (session du 20/12/2026)

Aucun élément du plateau n'a été retiré, et la scène n'a pas été remplacée par une vidéo.

| Poste | Avant | Après | Comment |
| --- | --- | --- | --- |
| Ombres | recalculées à chaque image | calculées une fois, puis seulement quand le logo apparaît ou change d'échelle | `shadowMap.autoUpdate = false` : la scène est fixe, seule la caméra bouge |
| Objets du décor | ~140 maillages séparés | ~25 (fusion des objets fixes qui partagent un matériau) | `mergeStatic` dans `optimize.js` ; le logo, la poussière et les faisceaux animés restent à part |
| Logo | 2 maillages (NM, Agency) | 1 maillage, calculé dans un Worker | même géométrie au bit près, sans bloquer la page |
| Compilation des matériaux | 2 programmes compilés au moment où le logo apparaît (à-coup visible) | tout est compilé avant le début de l'intro, reflet compris | `renderer.compile` / `compileAsync` |
| Travail par image | matrice de projection et texte du timecode réécrits à chaque image | uniquement quand ils changent | — |
| Onglet caché, accueil hors écran | — | la boucle de rendu est vraiment arrêtée (`cancelAnimationFrame`) | — |
| Mémoire en coupant la 3D | tampons et programmes laissés au navigateur | tout est libéré, puis le contexte WebGL est rendu | `disposeTree` + `forceContextLoss` |
| Polices | décalage de la page à l'arrivée des polices (CLS 0,153) | polices critiques préchargées (CLS 0) | `fontPreloadPlugin` dans `vite.config.js` |

Améliorations visuelles :
- caméra cinéma détaillée : viseur, œilleton, tiges, follow focus, batterie ;
- pieds lestés de sacs de sable ;
- câbles au sol ;
- grain de rugosité sur le sol, qui casse l'aspect plastique du reflet.

Les 6 lumières ont été conservées : leur contribution a été mesurée, et chacune a un rôle distinct : diffuseur au-dessus du logo, projecteur principal (avec les ombres), débouchage, lavis du fond, ambiance, contre-jour rouge.
Une carte d'environnement en 512 px a été essayée : sans gain visible, elle n'a pas été retenue.

### Mesures (avant → après)

Ces mesures ont été prises dans un navigateur sans carte graphique (Chromium avec le rendu logiciel SwiftShader), en 1280 × 720 et avec `adapt=0`.
- Les compteurs de travail sont indépendants du matériel : appels de dessin, triangles, appels d'uniformes, temps JavaScript de three.js par image.
- Les temps d'image en rendu logiciel ne servent qu'à comparer avant et après. Ce ne sont pas des images par seconde réelles.

| Niveau | Appels de dessin / image | Triangles | Uniformes / image | JS three.js / image |
| --- | --- | --- | --- | --- |
| ULTRA, ordinateur | 234,1 → 53,6 | 648 874 → 453 130 | 991 → 503 | 3,47 → 1,95 ms |
| ULTRA, écran Retina | 210,4 → 52,6 | 648 464 → 453 128 | 932 → 502 | — |
| BALANCED | 145,5 → 30,7 | 380 260 → 262 814 | 563 → 266 | 1,71 → 0,89 ms |
| PERFORMANCE, ordinateur | 125,8 → 28,5 | 140 544 → 146 438 | 386 → 105 | 1,20 → 0,63 ms |
| PERFORMANCE, téléphone | 94,4 → 25,3 | 139 392 → 146 398 | 301 → 97 | 1,24 → 0,67 ms |

En PERFORMANCE, les triangles augmentent légèrement à cause des nouveaux détails (câbles, caméra).

Autres mesures, en ULTRA :
- Géométries en mémoire : 142 → 28. Programmes de rendu : 35 → 33, et 0 compilé après le chargement (2 avant).
- Après coupure de la 3D : 47 tampons et 35 programmes restaient alloués ; il n'en reste aucun, et le contexte est perdu volontairement.
- Calcul du logo sur le fil principal : 276 ms → 0 (Worker).

Lighthouse 12.8, ordinateur, accueil (sans 3D en rendu logiciel), 2 passages :

| | Score | FCP | LCP | TBT | CLS |
| --- | --- | --- | --- | --- | --- |
| avant | 62 | 2,1 s | 3,7 s | 60 ms | 0,153 |
| après | 75 | 1,4 s | 3,5 s | 40 ms | 0 |

### Mesures — navigation et réalisme (session du 20/12/2026, suite)

Mêmes conditions : rendu logiciel SwiftShader, 1280 × 720, BALANCED, `adapt=0`. Le build avant les corrections a été comparé au build final.

| Parcours | Avant | Après |
| --- | --- | --- |
| Retour à `/#projects` depuis une page projet | 5 685 ms (écran de chargement, plateau reconstruit) | 541 ms |
| Bouton Précédent | 5 768 ms | 579 ms |
| Ouverture d'une page projet | 2 506 ms | 664 ms |
| Défilement complet de l'accueil, temps d'image p95 | 450 ms | 317 à 417 ms (3 passages) |
| Idem, occupation du processus graphique | 27,6 s | 18,9 à 22,2 s |
| Idem, tâches longues cumulées | 26,9 s | 18,2 à 21,3 s |

- **Éclairage précalculé** : 20,6 s de processus graphique en moyenne avec, 19,7 s sans (3 et 2 passages). L'écart d'un passage à l'autre atteint ±9 % : le coût n'est pas mesurable à cette précision.
- **Capture des reflets** : faite une seule fois, pendant l'écran de chargement. Démarrage du plateau en ULTRA : 3,5 s avec la capture et le précalcul, 4,0 s sans (même ordre de grandeur, rendu logiciel).
- **Mémoire** : après 6 allers-retours entre l'accueil et les sections, rien ne change (tas JavaScript 15,4 Mo, 28 géométries, 16 textures, 33 programmes).

**Reste à vérifier sur de vrais appareils** :
- les images par seconde réelles (`?perf`) sur un Mac récent, un portable à carte intégrée et un téléphone ;
- l'anticrénelage activé en PERFORMANCE sur téléphone : presque gratuit sur une puce mobile, mais coûteux en rendu logiciel (temps d'image 100 → 150 ms en SwiftShader).

---

## Formulaire « Project inquiry »

Champs : type de projet, nom, e-mail, description, budget indicatif, délais. Un champ piège anti-robots est inclus.
Le site n'affiche « envoyé » **que si le serveur a réellement accepté la demande**. Sinon, il l'indique clairement et propose un lien e-mail déjà rempli.

Deux destinations possibles :

1. **Netlify Forms** (par défaut) : déployer sur Netlify, puis dans l'interface :
   - *Forms → Enable form detection* ;
   - *Forms → Form notifications → Email* vers `nm.officestudiodesign@gmail.com`.

   Le formulaire s'appelle `project-inquiry`.
2. **Service tiers** (Formspree, Web3Forms…) : créer `nm-agency/.env` avec
   `VITE_FORM_ENDPOINT=https://…`, puis relancer le build. L'adresse doit être en `https`. Elle est ajoutée automatiquement à la politique de sécurité.

En local (`agency:dev` ou `agency:preview`), aucun service n'est branché : l'envoi aboutit volontairement au message d'erreur.

---

## Sécurité

- Content-Security-Policy en `<meta>` sur chaque page : scripts, styles, polices et médias du site uniquement, sans `unsafe-inline`.
  - Seule exception : le script d'une ligne qui passe `<html>` de `no-js` à `js`, autorisé par son empreinte sha256, calculée au build.
  - Un attribut `style` en ligne dans le HTML fait échouer le build.
- `_headers` (Netlify) est généré au build :
  - `nosniff` ;
  - `Referrer-Policy` ;
  - interdiction d'affichage dans un cadre ;
  - `Permissions-Policy` ;
  - cache long des fichiers versionnés.

  `agency:preview` sert les mêmes en-têtes.
