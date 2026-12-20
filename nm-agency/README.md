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
    │   ├── logoMesh.js    volume du logo : distance signée → profil arrondi → maillage
    │   └── props.js       accessoires procéduraux : caméra cinéma, rails, projecteurs,
    │                      softbox, truss, chaise de réalisateur, flight cases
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

| Niveau | Quand | Contenu |
| --- | --- | --- |
| `high` | ordinateur récent | sol réfléchissant réel, ombres 2048, poussière, logo le plus fin |
| `mid` | ordinateur modeste | reflet simulé, ombres 1024 |
| `low` | téléphone, petit écran | sans ombres ni poussière, cadrage portrait dédié |
| aucun | pas de WebGL, rendu logiciel, économie de données, 3D désactivée | image fixe du plateau, site complet |

- `?tier=high|mid|low|off` force un niveau, pour les essais.
- Le bouton « 3D ON/OFF » (menu et pied de page) est mémorisé dans le navigateur (`localStorage`, clé `nm-agency-3d`).
- **Mouvement réduit** (réglage du système) : image fixe, sans intro ni parallaxe.
- Le rendu s'arrête quand le haut de page n'est plus visible ou que l'onglet est caché.
- three.js (~240 ko compressés) n'est chargé que si le plateau démarre.

**Régénérer les images du plateau** (après un changement de scène) :
1. lancer `npm run agency:dev` ;
2. ouvrir `http://localhost:5190/dev-studio.html?still&tier=high` et faire une capture 1600 px de large ;
3. l'enregistrer en WebP sous `public/media/studio/plateau-still-1600.webp`, avec une version 800 px.

Les paramètres `shot=reveal|hero|close`, `wire` et `step=7` donnent les autres cadrages et le maillage.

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
