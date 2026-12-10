# SVR ART — A STREET OF ART · V3 : plan signature FPV

V3 reprend la V2.1, que tu as validée, et ne remplace qu'une séquence : le passage dans la boutique de
sneakers (de 9,7 s à 17,0 s). C'est là qu'était le seul défaut que tu avais signalé : la AF1 dorée à
14 s. À la place, un vrai plan de drone FPV en 3D survole la AF1 « Sasuke ». Tout le reste est inchangé :
New York, le raccord réel → 3D, la galerie, les Paint-Boards, le site, la signature et la musique.

## 1. Audit des sources reçues (10/12)

| Source | Constat | Décision |
| --- | --- | --- |
| 4 rushs Artlist (dunk, peinture bleue, métro, ballon) | **Filigrane « Artlist » visible sur chaque image** : ce sont des prévisualisations. En plus, ils sont en HD (1920×1080 ou 1920×1440, 24/25 i/s). | Non utilisés. Le filigrane n'a été ni effacé, ni masqué, ni flouté. Voir la section 4 pour la suite. |
| 13 images | 12 images distinctes (la 13 est identique à la 1). | Copiées telles quelles dans `assets/originals/refs_2026-12/`. |
| ↳ 1, 3, 6, 11, 12 | Les 5 Paint-Boards, déjà dans le film. Les nouvelles photos font 1160 px de large, contre 1028 à 1047 px pour les recadrages actuels. | Gain négligeable, galerie non re-rendue. |
| ↳ 9, 10 | Deux tableaux sur partitions, déjà dans la galerie. | Inchangés. |
| ↳ 2, 4, 7 | Trois nouvelles œuvres (micro, yeux, casquette rouge). Ce sont des mises en situation de 680×612 px. | Ajoutées au mur du fond de la boutique, cadre compris. Le mur blanc de la mise en situation est retiré, l'œuvre n'est pas retouchée. |
| ↳ 5 | Nouvelle chaussure : la AF1 « Sasuke ». | Héroïne du plan FPV. |
| ↳ 8 | La AF1 cartoon, sous un autre angle. | La chaussure reste dans la niche, comme en V2. |
| Vidéo `…HEVC_WEB(2).mp4` | C'est la V2.1 livrée. | Base de la V3. |
| Musique | Aucun nouveau morceau n'a été fourni. | La bande originale reste, octet pour octet. Le plan FPV est calé sur sa grille de 110 BPM. |

## 2. Le plan signature : ce qui est réellement produit

Il s'agit d'une seule trajectoire continue de caméra 3D dans la scène Blender, sans zoom ni effet 2D. Le code est la classe
`FPV` de `scenes/street.py`.

| Phase | Temps | Mouvement |
| --- | --- | --- |
| A · Approche | 10,2 → 12,4 s | Course sur le trottoir à environ 7 m/s, à 1,2–1,5 m du sol. Virage incliné (roulis calculé sur l'accélération latérale, 7° au plus), puis passage par **la porte ouverte** de la boutique sur le temps fort B(5). En V2, la caméra traversait la vitrine. |
| B · Ralentissement | 12,4 → 14,0 s | Freinage progressif de 3,2 à 0,3 m/s vers le pupitre. À 13,9 s, la caméra atteint le point de vue exact de la photo (2,5° d'écart). |
| C · Survol ralenti | 14,0 → 15,2 s | 0,3 m/s, à environ 40 cm au-dessus de la chaussure, avec un léger arc latéral. La chaussure descend dans le cadre et en sort par le bas pendant le passage au-dessus d'elle. |
| D · Révélation | 15,2 → 16,8 s | La caméra remonte (jusqu'à 2,3 m) et se redresse : mur du fond, lettres SVR, ligne rouge, trois œuvres. Elle reprend de la vitesse jusqu'au temps fort B(7). |
| Fouet | 16,8 → 17,0 s | Le panoramique fouetté de la V2, avec la même courbe angulaire, enchaîne sur la galerie. |

Points techniques :

- **Ralenti** : c'est la caméra qui ralentit, pas l'image. Les 220 images du passage (290 à 509) sont rendues une par une en 4K natif. Aucune n'est interpolée ou répétée.
- **Flou de mouvement** : obturateur à 180° calculé par flux optique au compositing, sur un mouvement image d'au plus 0,07 largeur par image. Le flou EEVEE n'est gardé que pour la course sur le trottoir et le fouet.
- **Profondeur de champ** : celle d'une petite caméra de drone, f/16 de près et f/8 au loin, avec la mise au point sur la chaussure puis sur le mur.
- **Inertie** : position et vitesse sont continues sur toute la trajectoire (splines d'Hermite), donc pas d'à-coups aux points clés.

## 3. Corrections et traitements V3

1. La AF1 dorée est retirée. C'était le défaut signalé à 14 s, et elle ne fait pas partie des références fournies.
2. La AF1 Sasuke est détourée avec BiRefNet : main et pavés retirés, chaussure remise à plat (rotation de 38°). Ses pixels ne sont pas modifiés. Elle est montée en relief 2,5D comme les autres objets.
3. Pupitre à 42° en pierre noire mate, avec une lèvre en acier qui retient la semelle, posé sur un socle noir satiné. Le socle est maintenant à 3,4 m de la façade, dans l'axe de la porte. Il était laqué, et le spot s'y reflétait en un disque blanc.
4. La vitrine a maintenant une porte ouverte de 1,30 m (montants, imposte, seuil en acier).
5. Mur du fond : trois œuvres encadrées (3,5 cm d'épaisseur), chacune avec son spot et son ombre.
6. Lumière clé sur la chaussure, avec contre-jour et softbox. Leur halo dans la brume de la boutique est coupé : il voilait l'image de gris.
7. Le reste du film est strictement identique à la V2.1. L'audio est contrôlé par md5 dans `docs/MASTER_V3_QC.md`.

## 4. Limites et ressources manquantes

1. **Rushs Artlist** : il faut les fichiers téléchargés avec ta licence, sans filigrane, en 4K si possible. Usage prévu :
   - le métro en ouverture, pour l'énergie underground ;
   - la peinture bleue pour l'« explosion de couleurs » à l'entrée dans l'univers créatif.

   En HD, ils seraient agrandis d'environ 3,6× dans le master UHD : je le signalerai, sans le présenter comme de la 4K.
2. **Sneakers** : il n'existe qu'**une photo par chaussure** et **une seule chaussure par paire**.
   - Le relief tiré d'une photo ne se montre que dans l'hémisphère de sa prise de vue. La trajectoire FPV le respecte : l'angle mesuré à chaque image reste entre 2,5° et 47° du point de vue de la photo.
   - Pour une vraie paire, une orbite à 360° ou une vue de dessus, il faut 6 à 8 photos par chaussure, prises sous une lumière égale : côté extérieur, côté intérieur, avant, arrière, dessus, semelle, et deux vues de trois quarts. Une vidéo qui tourne autour de la chaussure convient aussi. Il faut aussi la deuxième chaussure de la paire.
3. **Œuvres 2, 4, 7** : les fichiers font 450 à 560 px de haut. Elles sont vues à 4 m ou plus dans la révélation. Pour un gros plan, il faut des photos de 3000 px ou plus.
4. **Rendu** : EEVEE Next avec raytracing écran et illumination globale, sur processeur (pas de GPU dans cet environnement). Un rendu Cycles en path tracing complet en 4K n'est pas réalisable ici dans des délais raisonnables.
5. **Musique** : la référence Timbaland / Central Cee ne peut pas être appliquée sans un morceau licencié. Le film reste sur la bande originale de Jules Tinet ; ses droits sont à vérifier avant diffusion (voir `PLAN_TECHNIQUE.md`).

## 5. Livrables

| Fichier | Rôle |
| --- | --- |
| `final/SVR_ART_A_STREET_OF_ART_1080x1920_30fps_V3.mp4` | Instagram Reels (H.264, AAC d'origine) |
| `final/SVR_ART_A_STREET_OF_ART_2160x3840_30fps_V3_HEVC_WEB.mp4` | UHD 9:16, HEVC 10 bits |
| `final/SVR_ART_A_STREET_OF_ART_2160x3840_30fps_V3_MASTER_HEVC.mp4` | Master à environ 90 Mb/s. Trop lourd pour git : il n'existe que dans l'environnement de travail. |
| `docs/TIMELINE_V3.edl`, `docs/TIMELINE_V3.csv` | Montage éditable (DaVinci Resolve / Premiere) : sources, entrées et sorties |
| `scenes/street.py`, `code/*.py` | Projet complet : scène 3D, trajectoire FPV, compositing, encodage |
| `docs/LICENCES_NY_4K.md` | Liste et licences des 14 rushs New York utilisés (Pexels, 4K) |
| `docs/MASTER_V3_QC.md` | Contrôle technique des fichiers |
