# SVR ART — A STREET OF ART · plan technique de production

Film vertical 1080 × 1920, 30 i/s, 44,0 s, H.264 + AAC. Direction artistique et réalisation : NM DESIGN.
Storyboard visuel : `docs/STORYBOARD_SVR_A_STREET_OF_ART.png`.

## 1. Inventaire et état des ressources

| Ressource | Fournie | Utilisation |
| --- | --- | --- |
| Vidéo New York (`New_York_SANS_INTERFACE.mov`) | oui — 790 × 512, 30 i/s, 15,5 s, 31 plans | ouverture 0–7,7 s, raccord vers la 3D, fond de rue 3D, bande-son |
| Interface Instagram dans la vidéo | **aucune trouvée** (fichier déjà « sans interface ») | aucun inpainting nécessaire ; le carton titre de l'auteur (0–0,5 s) n'est pas utilisé |
| Toiles (posts Instagram) | 4 : tresses, gants/main, bandana, profil-cigarette | recadrées dans leur cadre, pixels non retouchés |
| Paint-Boards | 1 post avec 5 boards | détourés du fond blanc (remplissage depuis les bords : les blancs intérieurs, dents, cigarettes, restent opaques) |
| Sneakers | 2 captures du site (AF1 or/blanc, AF1 cartoon) | détourées (rembg isnet), pot de fleur et main retirés, rien repeint |
| Pochette Scarface | 2 posts | détourée |
| Stories atelier / croquis | 3 | non utilisées dans le montage (gardées pour une variante) |
| **Seconde vidéo (le site)** | **manquante** | remplacée par une **capture image par image du vrai site** (`svr-art/`, Playwright, viewport mobile, défilement réel) — rien n'est reconstruit. La vidéo fournie remplacera ce segment : `compositing/site/` |
| Musique | la bande-son de la vidéo NY | seule musique du film (le morceau Spotify n'est pas utilisé) |

## 2. Bande-son (code/build_music.py)
- Analyse (flux spectral, suivi de temps) : **109,96 BPM**, mesure 2,18268 s, levée de 2,74 temps,
  6 mesures, puis l'enregistrement s'arrête net à 15,03 s.
- Prolongation **avec la même musique uniquement** : levée | mesures 1–6 | 2–6 | 1–6 | 3–4 | coup final.
  Chaque raccord tombe sur un premier temps ; fondu de 28 ms qui finit 2 ms avant le temps (la grosse
  caisse n'est jamais touchée) ; la grille du film reste exacte. L'ordre des mesures change à chaque
  passage pour éviter la répétition perceptible.
- Un seul mouvement de mixage : en franchissant la porte de la galerie, la musique est filtrée
  (entendue de l'intérieur) pendant un temps et s'ouvre sur le premier temps suivant.
- Tous les mouvements de caméra, coupes, flashs et mots sont posés sur cette grille (`code/plan.py`).

## 3. Décor 3D (scenes/street.py — Blender 4.2, EEVEE)
Tout est modélisé en Python, en mètres :
- **Rue** : chaussée humide (rugosité variable → reflets), trottoirs en dalles, bordures granit,
  arbres d'alignement (tronc, branches, ~14 000 feuilles translucides chacun), lampadaires, borne incendie.
- **Brownstones** : façades brique ou grès brun, fenêtres en retrait avec châssis, linteaux, appuis,
  corniches à consoles et denticules, perrons de 9 marches, garde-corps et grilles en fer.
- **Sneaker store** : immeuble en brique de 5 niveaux avec escalier de secours ; rez-de-chaussée noir,
  grande vitrine (verre transparent + reflet de Fresnel), enseigne minimaliste (le logo SVR + CUSTOM
  SNEAKERS) ; intérieur noir, sol laqué, socle laqué à liseré lumineux, niche rétroéclairée à
  tablettes de verre, ligne rouge signal, brume légère pour les faisceaux, éclairage directionnel.
- **Galerie** : façade béton à rez-de-chaussée vitré, logo + SVR ART ; murs blancs, béton ciré clair,
  rails lumineux, une découpe de lumière par œuvre ; toiles sur châssis de 4 cm dans des cadres noirs
  fins (12 mm, ombre de 8 mm) ; 4 Paint-Boards au mur (disposés comme dans le post) ; le board 01 sur
  un socle ; un écran vertical qui affiche le site.
- **Fond de rue** : une image réelle de la vidéo NY (tours de Central Park South), plaquée très loin
  dans l'axe de la rue, bords fondus dans le ciel.
- **Objets photographiés** (sneakers, pochette, boards) : une seule photo par objet → maillage en
  **relief 2,5D** calculé depuis leur propre silhouette (`code/make_reliefs.py`) ; la photo reste la
  texture. Volume, parallaxe, ombres et reflets réels jusqu'à ±35° du point de vue de la photo ;
  la caméra ne va jamais au-delà. Les boards sont de vrais plateaux (12 mm, kicktails relevés).

## 4. Fidélité des œuvres
- Aucune IA générative sur les œuvres ; seulement recadrage, détourage, placement, lumière.
- Rendu en « Standard » (pas de transformation de couleurs filmique). Les toiles sont éclairées
  pour s'afficher à leur couleur : mesure sur le rendu de la toile « tresses » : moyenne RVB
  (127, 108, 89) contre (122, 104, 86) pour la source, soit +4 % de luminosité, même teinte.
- Aucun étalonnage colorimétrique sur les plans d'œuvres (galerie) : contraste neutre, grain, vignettage.
- Proportions : les images sont plaquées à leur ratio exact. Les dimensions réelles des œuvres
  n'étant pas connues, les toiles mesurent 1,30 m de haut et les boards 80 cm (à corriger si besoin :
  `PAINTINGS` dans `scenes/street.py`).

## 5. Raccord réel → 3D
Le dernier plan réel (contre-plongée sur une façade de brownstone, arbres à droite) est reproduit en
3D avec le même cadre (façade à gauche, arbres à droite, soleil rasant chaud). Le plan réel bascule
vers le bas avec un flou de bougé croissant ; la caméra 3D reprend la même bascule avec un vrai flou de
mouvement, et le mélange dure 2 images au pic du flou. Les passages intérieur/extérieur se font par
occultation (meneau de la vitrine, vitre de la galerie) et par whip pan sur le temps fort.

## 6. Rendu
- EEVEE sans carte graphique (rendu logiciel) : 1350 × 2400, 1 échantillon, réduit à 1080 × 1920
  (sur-échantillonnage 1,56×), flou de mouvement, profondeur de champ, réflexions en lancer de rayons
  écran, ombres (soleil + spots clés). ≈ 10–25 s par image, 2 plans rendus en parallèle (893 images).
- Le rendu est reprenable (image par image) : `scenes/street.py -- render SH1|SH2`.

## 7. Compositing et export (code/compose.py)
Montage réel coupé sur les temps (vitesse native : aucune image dupliquée ni interpolée ; un plan plus
court que son temps se fige avec un flash photo), triptyque 16:9, typographie cinétique (Archivo,
ligne rouge, Bodoni italique du site), flashs, whip pans, glow des sources, étalonnage du décor 3D calé
sur la vidéo réelle, grain argentique fin, vignettage, signature. ffmpeg : H.264 High, CRF 17 plafonné à 14 Mb/s (film < 95 Mo pour GitHub),
yuv420p, Rec.709, AAC 320 kb/s 48 kHz, faststart.

## 8. Points à valider / droits
- **Droits** : la vidéo New York et sa bande-son sont l'œuvre de Jules Tinet (« Directed and edited by
  Jules Tinet — All rights reserved » sur son carton). Pour une diffusion publique de la campagne, il
  faut son autorisation (et celle des ayants droit de la musique qu'il a utilisée) ; à défaut, les
  plans réels peuvent être remplacés par des rushes sous licence et la musique par un titre licencié
  — le pipeline se recale automatiquement sur la nouvelle grille (`build_music.py` + `plan.py`).
- **Seconde vidéo (site)** : à fournir pour remplacer la capture.
- **Sneakers à 360°** : impossible sans inventer les côtés cachés. Pour de vraies rotations complètes :
  photos sur plateau tournant (24 vues) ou scan 3D (photogrammétrie) de chaque paire.
- **Résolution** : la vidéo NY fait 790 × 512 ; recadrée en vertical, elle est agrandie ×3,75 — plans
  gardés courts (un temps), grain commun. Les sources des œuvres font 873 à 1179 px : nettes en plan
  moyen, douces en très gros plan. Des fichiers HD (scans, photos d'origine) amélioreraient les détails.
