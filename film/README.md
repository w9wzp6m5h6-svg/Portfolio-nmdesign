# NM DESIGN — *Inside the Creative Mind* · V01

Court-métrage vertical pour Instagram Reels, 1080 × 1920, 30 i/s, 56 s.
C'est un premier montage complet et exploitable, fabriqué entièrement dans ce
dossier à partir du rush POV, des vraies réalisations du portfolio et d'une
bande-son originale.

> **À publier** : `06_export/NM-DESIGN_Inside-the-creative-mind_V01_1080x1920_IG.mp4`
> (H.264 High 4.2, débit plafonné à 20 Mb/s, AAC 320 kb/s, −14 LUFS, crête −1,8 dBFS, *faststart*).
> **Master** : `06_export/NM-DESIGN_Inside-the-creative-mind_V01_1080x1920.mp4` (même chose en CRF 16, ~36 Mb/s, pour l'archive).
> Les médias ne sont pas versionnés dans Git, car le dépôt est public. Voir « Reconstruire ».

---

## 1. Arborescence

| Dossier | Contenu |
| --- | --- |
| `01_footage-original/` | Copie du rush **en lecture seule** (`IMG_1952_compressee.mov`, sha256 identique à l'envoi). Le fichier n'est jamais modifié ; toutes les étapes en lisent des extractions PNG. |
| `02_externes/` | Ressources externes et leurs sources : voir `SOURCES.md`. Aucune image ni vidéo tierce n'a été intégrée en V1 (voir §5). |
| `03_audio/` | `score.py` : musique et sound design **originaux**, synthétisés de zéro. Sortie : `build/score_mix.wav`. |
| `04_graphiques/` | Le compositeur du film : une page web rendue image par image. On y trouve les scènes, le post-traitement WebGL et le moodboard, ainsi que le pilote de rendu `render.mjs`. |
| `05_montage/` | `timeline.json` est la source de vérité unique, image et son. On y trouve aussi les scripts de suivi et de nettoyage du rush, puis l'assemblage final (`assemble.sh`). |
| `06_export/` | Version à publier (IG) et master. |

## 2. Analyse du rush `IMG_1952_compressee.mov`

- 12,8 s, 512 × 910, 30 i/s, H.264 très compressé. Le fichier a été réduit avant l'envoi. Le son est une ambiance de salon avec la TV.
- Le cadre est déjà stabilisé par l'iPhone. Une stabilisation supplémentaire (vidstab) imposait un recadrage de 22 % et rendait la marche saccadée : elle a été abandonnée.
- Découpage du rush :

| Rush | Action | Remarque |
| --- | --- | --- |
| 0,0 – 4,7 s | Canapé, TV allumée | La TV diffuse **Ratatouille** (Disney/Pixar) : images protégées. |
| 4,7 – 6,4 s | Télécommande, TV éteinte | Extinction vers 5,95 s. |
| 6,4 – 7,4 s | Il se lève | |
| 7,4 – 9,8 s | Marche vers le bureau | |
| 9,8 – 11,1 s | Approche de l'iMac | L'écran affiche un **tableau Pinterest** : images de tiers. |
| 11,1 – 12,8 s | Fin de plan | Non utilisée. |

- Éléments incidents à l'image : une canette sur la table basse et le logo Apple de l'iMac. Ils sont flous ou brefs et ne sont pas mis en avant. Ce sont des objets du quotidien, pas un placement.

## 3. Réalisations identifiées et utilisées

Toutes proviennent du portfolio (`src/data/projects.js`, `public/media/works/`). Ce sont des **concepts auto-initiés**, présentés comme tels (voir `CREDITS.md` à la racine). Le film n'invente aucune réalisation.

| Projet | Où dans le film |
| --- | --- |
| **Stride** : expérience produit, WebGL | Moodboard ; interface mobile et filaire ; **la chaussure en 3D temps réel** avec les coloris du site ; macro de la maille et pipette sur le corail `#FF5A4E` ; palette. |
| **Vanta** : automobile, direction 3D | Interface mobile ; roue, face avant, profil (montage rythmé) ; palette. |
| **Maison Opale** : luxe, e-commerce | Interface et micro-interaction « Add to bag » ; lunettes de face et de dessus. La citation « Luxury is the confidence to show less » vient de son énoncé sur le site. |
| **Quiet Rooms** : architecture, intérieur | Interface ; fauteuil, couverture ; palette. |
| **Afterimage** : étude de lumière générative (GLSL) | **La vraie pièce**, exécutée image par image (études *Tide* puis *Ember*). |
| **Oscillo** : identité-signal | **Le vrai moteur** `drawSignalMark`, piloté par l'énergie de la musique ; écran mobile. |
| **Identité NM** | Monogramme (tracé du site), couleurs, typographies (Archivo, Instrument Serif, Inter Tight, Geist Mono), courbes d'animation du site. |

Le film est entièrement centré sur l'univers professionnel de Noah : aucun contenu hors de ce périmètre (consigne du brief, §8).

## 4. Chronologie (EDL)

| Film | Séquence | Image | Son |
| --- | --- | --- | --- |
| 0,00 – 2,75 | **Salon** | Rush 0–2,2 s ralenti à 0,8×. TV floutée par suivi homographique. Titre « NM DESIGN / *Inside the creative mind* ». | Ton de pièce, TV étouffée. |
| 2,15 – 3,85 | **TV off** | Fondu d'enchaînement dans le rush 4,7–6,4 s. | Clic de la télécommande à 3,33, extinction à 3,40. |
| 3,85 – 7,34 | **Il se lève, marche** | Rush 6,4–9,8 s, légèrement accéléré puis ralenti. | Pas sur le tempo, la nappe monte, la pulsation entre. |
| 7,34 – 8,82 | **L'iMac** | Rush 9,8–11,1 s. Pinterest remplacé par **son propre moodboard**, avec suivi, flou de bougé et calage d'exposition image par image. | Riser. |
| 8,30 – 9,60 | **Dans l'écran** | Le plan se recale sur le moodboard. Les cartes se soulèvent en vraie 3D. Une fente de verre lumineuse, des glitchs. Tout se resserre sur un point orange : *l'idée*. | Textures numériques, puis la respiration. |
| 9,60 – 13,60 | **L'étincelle** | Explosion du point : onde de choc, 220 particules, formes colorées calées note par note sur l'arpège. | **Drop** : impact, accord, beat. |
| 13,60 – 17,60 | **01 · Inspiration** | Plongée dans une hélice de ses références. On atterrit dans la carte « Aa ». | |
| 17,60 – 21,60 | **02 · Type & composition** | Page claire et grilles. « Aa » parcourt ses quatre polices, puis la citation Maison Opale se compose. La page se fend. | Section volontairement dépouillée : piano et rims. |
| 21,60 – 27,60 | **03 · Interface** | Le filaire de Stride se dessine, puis un balayage le rend réel. Ses cinq interfaces mobiles défilent sur le temps. « Add to bag », puis plongée dans la chaussure. | |
| 27,60 – 31,60 | **04 · Form** | La chaussure Stride en 3D temps réel. Changement de coloris par balayage (street, beach, midnight). Vue rayons X. | |
| 31,60 – 35,60 | | Montage d'un rendu par temps (roue, verre, calandre, fauteuil…). | |
| 35,60 – 39,60 | **05 · Colour & detail** | Macro, puis la pipette prélève le corail. 24 bandes : toutes ses palettes, une par note. | Une note par couleur. |
| 39,60 – 41,60 | **06 · Motion** | Afterimage (GLSL, vrai code). | |
| 41,60 – 42,60 | | Oscillo « MOTION » réagit à la musique. | |
| 42,60 – 45,00 | | **La timeline de montage de ce film** : vignettes, forme d'onde réelle, la tête de lecture parcourt les 56 s. | Clics de timeline. |
| 45,00 – 45,60 | **Bascule** | Tout s'efface. La tête de lecture devient le premier jambage du N. | Coupure. |
| 45,60 – 56,00 | **Signature** | Le monogramme NM se trace d'un seul trait. Le point orange de l'idée vient se poser au bout. « NM DESIGN », puis « *Ideas into experiences.* », puis « Digital Design — Creative Development ». Fondu au noir. | Accord final Fa maj9, piano, queue de réverbération. |

Le fil narratif suit le brief : le calme, puis le clic (le point orange naît dans l'écran), puis le cerveau en ébullition par chapitres de métier, puis le retour au minimalisme. Le même point orange traverse tout le film, du moodboard à la signature.

## 5. Droits : ce qui a été décidé, et pourquoi

| Sujet | Décision |
| --- | --- |
| Ratatouille à la TV | Écran suivi et **flouté de façon illisible** : il ne reste qu'une lueur chaude. Aucune image du film. |
| Tableau Pinterest sur l'iMac | **Remplacé** par un moodboard composé uniquement de ses réalisations et de ses textes. |
| Son du rush | **Coupé** : il contenait la bande-son de Ratatouille. |
| Musique et effets | **100 % originaux**, synthétisés par `score.py`. Aucun sample, aucune boucle, aucun morceau tiers : le projet en est propriétaire. |
| Images d'archives « cinématiques » trouvées en ligne | **Non intégrées en V1.** Les sites de banques d'images libres (Pexels, Pixabay, Wikimedia Commons…) sont bloqués par la politique réseau de cet environnement de travail. Ces plans ont été remplacés par des plans abstraits originaux (particules, lumière, formes) et par ses propres pièces génératives. |
| Modèles 3D | Ses rendus reposent sur des modèles d'exemple Khronos (CC BY 4.0 / CC0), déjà crédités sur le site. **Mentionner l'attribution dans la légende du Reel** : texte proposé dans `02_externes/SOURCES.md`. |
| Polices | SIL Open Font License 1.1 : l'usage vidéo est autorisé. |

## 6. Problèmes rencontrés et alternatives

1. **Rush basse définition (512 × 910).** Il est agrandi en Lanczos avec une accentuation légère, ce qui reste visible sur un grand écran. **Alternative** : fournir le fichier original de l'iPhone (pleine définition, sans compression). La chaîne est paramétrée : il suffit de relancer `tv_mask.py`, `imac_track.py` puis `build_act1.py`.
2. **Banques d'images bloquées.** Pour intégrer de vraies séquences libres en V2, il faut autoriser au minimum `www.pexels.com`, `videos.pexels.com`, `commons.wikimedia.org` et `upload.wikimedia.org` dans l'environnement. Une autre voie : déposer les fichiers dans `02_externes/` avec leur lien source.
3. **Plans manquants.** Ils seraient utiles pour une V2 :
   - un gros plan de la main sur la souris ou le trackpad devant l'iMac ;
   - un plan de face de l'écran de l'iMac (pour un raccord « entrée dans l'écran » encore plus propre) ;
   - un plan du clavier ou d'un carnet de croquis ;
   - un contrechamp de son visage éclairé par l'écran (si souhaité) ;
   - des captures d'écran de son vrai logiciel de montage ou de design en action.

   En V1, ces moments sont joués par des graphismes : moodboard, filaire, timeline.
4. **Musique générée par code.** Elle est cohérente et calée à l'image près. Elle reste moins « produite » qu'un morceau de studio. **Alternative** : un morceau sous licence (Artlist, Musicbed, Epidemic Sound…) à 120 BPM, avec un drop à 9,6 s. Les repères de `timeline.json` s'y recalent.

## 7. Reconstruire

Prérequis : Node (dépendances du site), Python 3 avec `numpy`, `scipy` et `opencv-python-headless`, ffmpeg ≥ 6, et le Chromium de Playwright.

```bash
# 0. extraire le rush (jamais modifié) en PNG
mkdir -p /tmp/nm/src && ffmpeg -i film/01_footage-original/IMG_1952_compressee.mov -vsync 0 /tmp/nm/src/%04d.png
# 1. acte 1 : TV floutée, suivi de l'iMac, moodboard, étalonnage
python3 -I film/05_montage/tv_mask.py /tmp/nm/src film/05_montage/build/masked
python3 -I film/05_montage/imac_track.py /tmp/nm/src film/05_montage/build/imac_quads.npy
npx vite --port 5199 --strictPort &            # serveur local du compositeur
node film/04_graphiques/render.mjs board film/05_montage/build/board.png
python3 -I film/05_montage/build_act1.py
# 2. bande-son originale (+ events pour la synchro image)
python3 -I film/03_audio/score.py
# 3. rendu image (segments parallélisables : intervalle [from, to))
node film/04_graphiques/render.mjs frames 0 648    film/05_montage/build/render/c1.mp4
node film/04_graphiques/render.mjs frames 648 1068  film/05_montage/build/render/c2.mp4
node film/04_graphiques/render.mjs frames 1068 1680 film/05_montage/build/render/c3.mp4
# 4. assemblage, loudness, master
bash film/05_montage/assemble.sh V01
```

Pour prévisualiser une image : `node film/04_graphiques/render.mjs stills 300,900,1500 /tmp/nm/stills`.
Pour modifier le rythme, éditez `05_montage/timeline.json` : les repères y sont partagés par l'image et le son.
