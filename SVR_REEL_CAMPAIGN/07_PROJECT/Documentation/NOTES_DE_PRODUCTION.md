# Notes de production — ce qui est réel, ce qui ne l'est pas

## 4K / 120 i/s : ce que contiennent vraiment les masters
- **120 i/s réels** : chaque image est calculée (caméra virtuelle, lumière, fumée, typographie,
  grain renouvelé à 24 i/s comme un film). Le master 120 i/s contient 4 575 images distinctes, sans
  duplication ni interpolation. Le master 60 i/s garde une image sur deux. La version Instagram
  30 i/s mélange deux images 120 i/s sur quatre (obturateur à 180°) pour un flou de bouger naturel.
- **2160 × 3840 réels pour tout ce qui est créé** : typographie, logo, HUD, fumée, lumières, grain
  et transitions sont rendus nativement en 4K.
- **Pas de détail 4K natif dans les œuvres** : les sources font 873 à 1179 px de large (captures
  Instagram). Plan large ≈ 2× d'agrandissement, gros plan ≈ 5 à 7×. Agrandissement Lanczos +
  accentuation légère uniquement. **Aucun upscale génératif (IA)** sur les peintures : il inventerait
  des coups de pinceau, ce que le brief interdit. La profondeur de champ et le grain des gros plans
  sont des choix de mise en scène, pas un masque de cache-misère — mais ils aident.
- Pour un vrai 4K sur les œuvres : photos HD des toiles et planches (≥ 6000 px, lumière rasante),
  ou les plans de `PLANS_A_TOURNER.md`. Remplacer les fichiers de `02_ASSETS/Images_selectionnees`
  (mêmes noms) et relancer `render_all.sh`.

## Codec et couleurs
- Masters : H.264 High 4:2:0 8 bits, CRF 14, preset medium, Rec.709 (primaries / transfer / matrix
  bt709, range limitée, conversion RGB → YUV en matrice bt709), son PCM 24 bits 48 kHz, conteneur MOV.
  Débit mesuré ≈ 190 Mb/s en 120 i/s (909 Mo), ≈ 180 Mb/s en 60 i/s (861 Mo).
- Contrôle : deux images consécutives du master 120 i/s diffèrent (écart moyen ≈ 0,45 niveau dû au
  mouvement, pic tous les 5 images quand le grain 24 i/s se renouvelle) — aucune image dupliquée.
- Pas de ProRes : un ProRes 422 HQ 4K 120 i/s de 38 s pèserait ≈ 17 Go. Il suffit d'ajouter une sortie
  `-c:v prores_ks -profile:v 3` dans `render.py` si un poste de montage le demande.
- Lecture : le 4K 120 i/s H.264 est un fichier de montage (Premiere, Resolve, Final Cut). Beaucoup
  de lecteurs (et de téléphones) le lisent mal en temps réel : pour visionner, utiliser le 4K 60 i/s
  ou la version Instagram.

## Intro HeyGen
La vidéo fournie (768 × 1344, 24 i/s) porte un **filigrane HeyGen permanent** et un timecode figé.
Elle n'est pas utilisée dans le montage et le filigrane n'est ni retiré ni recadré. La scène 01
reprend sa composition à l'identique (fumée en bas à gauche, REC, ligne rouge, SVR beige,
ART — FR + bloc rouge) en rendu natif. Avec un export sans filigrane (offre payante HeyGen), il
peut être réintégré : son 24 i/s serait conservé tel quel (pas d'interpolation, qui déforme la
fumée et la typographie).

## Respect des œuvres
Les peintures ne sont jamais redessinées, déformées, recolorées ni retouchées. Seuls la caméra
(cadrage, mouvement, perspective d'un plan rigide pour les planches), la lumière (rasante,
projecteurs, flashs) et la mise au point varient. L'étalonnage est léger et identique sur toute
une scène.

## Textes affichés à valider avec SVR
« Beyond the canvas. », « to the wood. », « BLACK WALLS. FOCUSED LIGHT. », « N°01 — PORTRAIT ON
SHEET MUSIC », « PAINT OVER COLLAGED SCORES », « GOLD GRILLS / SUNGLASSES, GOLD TEETH / TONGUE, HAND,
HAIR / PROFILE, CIGARETTE », « STUDIO — 2024.08.11 » (date de la story), « EXHIBITION — 2025.12.02 »
(date de la story), « ART — FR », « NM DESIGN × SVR ». Les mots « ARPÈGES · MAIN GAUCHE · LEGATO »
sont imprimés sur les partitions de la toile.

## Ce que le film ne montre pas (faute de sources)
L'artiste lui-même, son style, ses déplacements, ses gestes de peinture : rien de tout cela n'existe
dans les fichiers, et rien n'a été généré pour le simuler. Le film présente son univers par ses
œuvres, son écran, son mur d'expo. La couche « lifestyle » se tourne : `PLANS_A_TOURNER.md`.

## Diffusion
Avant toute publication (compte de l'artiste, campagne, portfolio NM DESIGN) : accord de SVR sur
l'usage de ses œuvres, de son logo et des textes ; morceau sous licence.
