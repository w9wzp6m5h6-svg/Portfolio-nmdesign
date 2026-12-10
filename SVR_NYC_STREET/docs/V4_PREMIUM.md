# SVR ART — A STREET OF ART · V4 « premium »

## Ce qui change par rapport à la V3

Toute la partie entre l'ouverture New York (0–7,7 s) et le site (36,4 s) est refaite.

- Les scènes 3D et 2D sont remplacées par de **vrais plans tournés en 4K native** (Pexels), proches de vos références Artlist.
- S'y ajoutent des packshots des œuvres et des objets de l'artiste.
- Sous la musique, on entend **le son de chaque image**.

Règles tenues sur toute la V4 :

- **Aucun visage inconnu.**
  - Tout plan montrant un visage identifiable a été écarté (liste plus bas).
  - Les personnes restantes sont vues de dos, en silhouette, de très haut, ou seulement par leurs mains.
- **Aucun plan HD agrandi.**
  - Chaque plan vient d'un fichier 2160 × 3840, ou d'un 2160 × 4096 recadré de 128 px en haut et en bas.
  - Les clips annoncés « UHD » par Pexels mais réellement en 1440p ont été retirés.
  - Aucun plan n'est grossi au-delà de sa lente poussée (≤ 1,045×).
- **Aucune image inventée.**
  - Une image source correspond à une image du film : pas d'interpolation, pas de faux ralenti.
  - Les clips à 25 i/s passent à 0,83×, les autres à vitesse réelle.
  - Les images dupliquées des sources ont été retirées (voir « Corrections » plus bas).
- **Les œuvres ne sont pas modifiées.** Mêmes motifs, mêmes couleurs. Elles sont seulement mises en perspective et éclairées comme le mur du plan de galerie.

## Fichiers

| Fichier | Usage |
| --- | --- |
| `final/SVR_ART_A_STREET_OF_ART_1080x1920_30fps_V4.mp4` | Livraison Instagram / téléphone (H.264, AAC 320k) |
| `final/SVR_ART_A_STREET_OF_ART_2160x3840_30fps_V4_WEB_HEVC.mp4` | Copie UHD pour le web (HEVC, < 95 Mo) |
| `final/SVR_ART_A_STREET_OF_ART_2160x3840_30fps_V4_MASTER_HEVC.mp4` | Master (HEVC 10 bits, CRF 12). Trop lourd pour git, il se régénère avec le code ci-dessous |
| `docs/TIMELINE_V4.edl` / `.csv` | Timeline éditable (Resolve / Premiere), un événement par plan |
| `code/compose_v4.py` | Montage, étalonnage, packshots, titres, encodage (`extract`, `frame N`, `film`) |
| `code/gallery_v4.py` | Incrustation des œuvres dans le plan de galerie (`detect`, `track2`, `render`) |
| `code/mix_v4.py` | Mixage : musique + son des images → `compositing/v4/mix_v4.wav` |

Pour tout reconstruire, lancer dans l'ordre :

1. `python3 code/compose_v4.py extract`
2. `python3 code/gallery_v4.py render`
3. `python3 code/mix_v4.py` (depuis `code/`)
4. `python3 code/compose_v4.py film`

## Rushes (Pexels, fichiers originaux 4K)

| Temps film | Pexels | Entrée source | À l'image | Vitesse |
| --- | --- | --- | --- | --- |
| 0,00–7,72 s | 12 plans New York | voir `LICENCES_NY_4K.md` | Ouverture de la V3 | — |
| 5,32 s | [29934702](https://www.pexels.com/video/29934702/) | 0,50 s | **Remplace Times Square (foule)** : panneaux Williamsburg Bridge / Houston St / Bowery, nuit, pluie — vrai 60 i/s, donc ralenti réel 0,5× | 0,5 |
| 6,41 s | [5834567](https://www.pexels.com/video/5834567/) | 0,60 s | **Remplace le carrefour (cycliste, passant)** : taxi jaune, Empire State au fond, arrêt sur image photo | 0,8 |
| 7,72 s | [41378756](https://www.pexels.com/video/41378756/) | 2,60 s | Métro qui passe (filé vertical depuis le brownstone) | 1,0 |
| 9,14 s | [12312930](https://www.pexels.com/video/12312930/) | 16,25 s | Métro aérien qui arrive, personne à l'image | 1,0 |
| 10,23 s | [41378870](https://www.pexels.com/video/41378870/) | 4,50 s | Quai, voyageurs vus de dos uniquement | 1,0 |
| 11,32 s | [5275219](https://www.pexels.com/video/5275219/) | 4,45 s | Terrain extérieur | 0,83 |
| 11,87 s | [5275695](https://www.pexels.com/video/5275695/) | 0,40 s | Ballon qui rebondit sur le terrain | 0,83 |
| 12,41 s | [20521157](https://www.pexels.com/video/20521157/) | 4,66 s | Tireur vu de dos : appel, saut, lâcher | 1,0 |
| 14,59 s | [10397706](https://www.pexels.com/video/10397706/) | 0,55 s | Ballon dans le filet, contre-plongée | 0,83 |
| 15,68 s | [5275089](https://www.pexels.com/video/5275089/) | 9,00 s | Terrain à contre-jour | 0,83 |
| 16,78 s | [5008996](https://www.pexels.com/video/5008996/) | 1,30 s | Pinceau sur toile (mains) | 0,83 |
| 17,87 s | [10533418](https://www.pexels.com/video/10533418/) | 0,30 s | Coup de pinceau, gros plan | 0,83 |
| 18,96 s | [8347853](https://www.pexels.com/video/8347853/) | 0,20 s | Couteau à peindre | 0,83 |
| 20,05 s | [8347919](https://www.pexels.com/video/8347919/) | 32,00 s | Bleu-vert posé sur un aplat jaune | 0,83 |
| 21,23 s | [39807324](https://www.pexels.com/video/39807324/) | 0,83 s | Galerie moderne vide, caméra en mouvement : **les cinq œuvres de SVR ART incrustées** à la place des tableaux | 0,8 |
| 25,51 s | — | — | Trois œuvres en gros plan sur un mur éclairé (packshot) | — |
| 27,69 s | — | — | AF1 Sasuke puis AF1 cartoon (packshots, photos fournies) | — |
| 29,87 s | [8745115](https://www.pexels.com/video/8745115/) | 7,40 s | Boxe au sac, silhouette à contre-jour, noir et blanc | 0,83 |
| 32,05 s | — | — | Les cinq Paint-Boards (photos fournies) | — |
| 34,24 s | [34155868](https://www.pexels.com/video/34155868/) | 24,00 s | Midtown vu du ciel | 0,8 |
| 35,33 s | — | — | Pochette Scarface (photo fournie) | — |
| 36,42 s | — | — | Capture du site, puis signature à 40,79 s | — |

**Licence** : [Pexels](https://www.pexels.com/license/).

- Autorisé : usage gratuit, y compris commercial ; modification ; aucune attribution obligatoire.
- Interdit : laisser entendre que les personnes filmées soutiennent la marque ; revendre les fichiers non modifiés.

### Téléchargés mais écartés

| Pexels | Raison |
| --- | --- |
| 5275217 | Dunk : visage flouté mais en partie visible |
| 5275270, 7686908, 7857452, 7857476, 6455098, 8745660, 5752068 | Visages de personnes inconnues visibles |
| 40154596, 37692145 (ouverture V3) | Foule de Times Square, passant et cycliste : retirés |
| 19933501, 35419222, 35819810, 40154547 | Sans personne mais en 1080p ou 1440p seulement : il aurait fallu les agrandir |
| 29335753, 31997525, 19933084 | Foules ou visages visibles |
| 10533421, 8212631, 8347841 | Annoncés UHD mais en réalité 1440 × 2560 / 2732 : il aurait fallu les agrandir |
| 8347845, 8694183 | Non retenus au montage |

## Galerie : ce qui a réellement été fait

Le plan de galerie est un vrai plan tourné : une caméra avance dans une galerie moderne vide. Les tableaux accrochés ont été retirés. À leur place, les cinq œuvres fournies par l'artiste ont été posées sur le mur :

- `painting_smoking_profile`
- `painting_hand_gloves`
- `painting_braids`
- `painting_mic_sheet_music`
- `painting_red_cap`

Étapes de l'incrustation :

1. Détection des cadres.
2. Suivi du mur image par image.
3. Comblement du mur sous les anciens cadres.
4. Déformation en perspective de chaque œuvre.
5. Éclairage par la lumière du mur, avec ombre portée, léger flou d'optique et grain.

Les couleurs des œuvres ne sont pas changées. C'est une incrustation : **aucune exposition de ces œuvres n'a été filmée.**

## Son

Volume : les ambiances sont réglées environ 10 dB sous la musique.

| Couche | Source | Où |
| --- | --- | --- |
| Musique | Bande originale NY (Jules Tinet), **inchangée** : identique à la V1 à −142 dB près là où aucun son n'est ajouté | 0–44 s |
| Circulation, passants | Mixkit 2930, 361 | Ouverture NY |
| Métro qui passe en trombe | Mixkit 3021 | Raccord brownstone → métro (7,7 s) |
| Sous la ville | Mixkit 2680 | Métro |
| Métro aérien | **Son d'origine du clip 12312930** | 9,14–10,23 s, synchrone |
| Freins sur le quai | Mixkit 2681 | 10,23 s |
| Rebond | Mixkit 2076 | 12,00 s : image où le ballon touche le sol |
| Filet | Mixkit 2084 | 15,33 s : image où le ballon traverse le filet |
| Pinceau, couteau à peindre | **Bruitage synthétisé ici** (bruit filtré, pas un enregistrement) | 17,0 / 18,05 / 19,1 / 20,25 s |
| Montée dans la galerie | Mixkit 1486 | 21,2 s |
| Impacts sneakers | Mixkit 2093 | 27,69 et 28,78 s (une par paire) ; pochette à 35,3 s |
| Coups dans le sac | Mixkit 2198 (trois coups découpés) | 29,94 / 30,41 / 31,21 / 31,92 s : images où le gant touche le sac |
| Filés et boards | Mixkit 1490, 1492 (boards spatialisés du côté d'où ils arrivent) | Chaque coupe en filé ; 32,3–33,2 s |

**Licence Mixkit** (https://mixkit.co/license/#sfxFree) : gratuite, usage commercial autorisé, sans attribution.

Notes techniques :

- Les originaux sont dans `audio/sfx_v4/`. Ils ne sont pas versionnés : `mix_v4.py` les retélécharge s'ils manquent.
- Le limiteur final (−1 dBFS) compense sa latence, donc l'image et le son restent synchrones.

## Corrections faites au contrôle de cette version

- **20521157** : c'est du 30 i/s dont chaque image est doublée dans un fichier 60 i/s.
  - Le « ralenti 0,5× » aurait saccadé (15 images différentes par seconde).
  - Correction : on garde une image sur deux, à vitesse réelle.
- **8347853 et 8347919** : du 25 i/s gonflé à 29,97, une image répétée toutes les 6. Les doublons sont retirés, ce qui supprime l'à-coup.
- **12312930** : la première image était doublée par le positionnement de lecture. Ré-extrait avec `-fps_mode passthrough`.
- **Pochette Scarface** :
  - le détourage avait gardé un coin de table en bois ; ce coin est rendu transparent, sans toucher à la pochette ;
  - la pochette est agrandie à 1,25× sa taille native au maximum.
- **Contrôle final** : la différence image par image confirme qu'aucun plan ne contient d'image dupliquée.

## Limites et ressources manquantes

- **Artlist** :
  - les clips transmis sont des prévisualisations filigranées ; ils ne sont pas utilisés et le filigrane n'a pas été touché ;
  - pour les utiliser, il faut les fichiers originaux sans filigrane téléchargés avec votre licence.
- **Vraie FPV 3D autour des chaussures** : impossible sans scan 3D ni tournage réel des paires. Les sneakers restent des packshots des photos fournies, sans détail inventé.
- **Musique** : les droits du morceau « New York » de Jules Tinet doivent couvrir l'usage réseaux sociaux et publicitaire.
- **Ouverture New York** (0–7,7 s) : celle de la V3, en plans Pexels 4K, sauf deux plans remplacés car on y voyait des passants (Times Square, le carrefour). Seules les images 155 à 215 ont été recalculées (`compose_v4.py patch 155-215`) ; le reste du master est repris tel quel.
- Dans le plan du taxi, on devine au fond de la rue deux ou trois silhouettes de quelques pixels, sans visage discernable.
