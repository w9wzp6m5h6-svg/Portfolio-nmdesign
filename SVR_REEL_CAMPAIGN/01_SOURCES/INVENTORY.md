# Inventaire des sources — SVR × NM DESIGN

Toutes les sources du film. Les originaux ne sont jamais modifiés : les recadrages vivent dans
`02_ASSETS/Images_selectionnees` (générés par `07_PROJECT/Code/reel/prepare.py`).

## Originaux (captures d'écran fournies, 1179 × 2556)

| Fichier | Contenu | Zone image exploitable | Usage dans le film |
| --- | --- | --- | --- |
| `Originaux/IMG_1846_post_portrait_partitions.png` | Portrait peint sur partitions (vu sur svr-art.com, avec cadre bois) | 873 × 1102 sans le cadre | S02 entière, S06 |
| `Originaux/IMG_1842_post_paint_boards.png` | Post « Paint-Boards » (18 juillet) : **5 planches** | 4 planches détourées (≈ 900 × 240) + la 5ᵉ en partie | S03, S04, S06 |
| `Originaux/IMG_1845_story_studio_macbook.png` | Story « STUDIO », 11 août 2024 : 2 maquettes de planches sur MacBook | 1179 × 1922 | S03, S06 |
| `Originaux/IMG_1844_story_exposition.png` | Story exposition, 2 décembre 2025 | **1163 × 1917 pleine hauteur** (plafond + projecteurs + sol) | S05, S06 |
| `Originaux/IMG_1843_logo_canva.png` | Logo SVR ART (ovale gris + lettres) photographié sur l'écran | lettres extraites en 2162 × 1334 | S06 (carte finale) |

### Points d'attention relevés à l'audit
- **5ᵉ planche (lèvres + cigarette)** : sa partie gauche est recouverte par deux bulles de réaction
  Instagram montrant **d'autres personnes**. Seule la zone centrale (x ≥ 400) est utilisée
  (`board05_lips_cigarette_center.png`) ; les bulles n'apparaissent jamais.
- **Continuité réelle découverte** : les deux maquettes visibles sur l'écran du MacBook (lèvres +
  cigarette, grillz) sont les deux planches peintes accrochées à gauche dans l'expo.
  Le film suit ce fil : écran → bois → mur.
- Interface Instagram (barre de progression, en-tête, barre de message) retirée par recadrage
  sur les stories ; aucune retouche de l'image.

## Images du site (`Images_du_site/`, extraites des originaux pour le site)
`svr-portrait-sheet-music-873/560.webp`, `svr-paint-board-01…04-900/520.webp` (détourées, alpha),
`svr-studio-macbook-1179/700.webp`, `svr-exhibition-view-1179/720.webp`,
`svr-logo-letters(-1081).webp`. Le fichier `svr-art-site.html` (racine du dépôt) contient
exactement ces mêmes images encodées en base64 (mapping `window.__A` : 18 ressources) — aucune
ressource supplémentaire n'y figure.

## Vidéos (`Videos/`)
| Fichier | Specs | Constat | Décision |
| --- | --- | --- | --- |
| `HeyGen_intro_SVR_768x1344_24fps.mp4` | 768 × 1344, 24 i/s, 5,17 s, H.264 1,7 Mb/s, AAC 32 kHz | Fumée réussie, composition forte (REC, ligne rouge, SVR beige, ART — FR) ; **filigrane HeyGen incrusté sur toute la durée** ; **timecode figé** (00:00:01:08) ; 2,8× trop petit pour le 4K, 5× trop lent pour le 120 i/s | Conservé tel quel. Scène 01 **recréée nativement** en 4K/120 sur la même composition (fumée procédurale, timecode réel, polices du site). Le filigrane n'est ni retiré ni recadré. Avec un export **sans filigrane**, l'option `use_heygen_intro` de `timeline.json` est prévue pour l'intégrer. |
| `svr-clip-wide.mp4`, `svr-clip-tall.mp4` | 960 × 540 / 540 × 960, 24 i/s | Clip du site, monté à partir des mêmes images | Non réutilisé : le film repart des images sources (meilleure résolution, mouvements recalculés en 120 i/s). |

## Logos (`Logos/`)
Lettres originales du logo (extraites, non redessinées). L'ovale est reconstruit
géométriquement aux proportions mesurées (1627 × 768) dans son gris d'origine (#838383).
**Demander le fichier vectoriel à l'artiste.**

## Ce qui n'existe pas dans les sources (et n'a pas été inventé)
- Aucune photo ni vidéo **de l'artiste lui-même** (visage, tenue, déplacements, quotidien).
- Aucun plan **des mains en train de peindre**, de pinceau ou de matière en mouvement.
- Aucun son ni morceau.
→ Voir `07_PROJECT/Documentation/PLANS_A_TOURNER.md`.

## Résolution réelle vs 4K
Les œuvres font 873 à 1179 px de large. En 2160 × 3840, un plan large est agrandi ≈ 2×, un gros
plan ≈ 5 à 7×. Aucun agrandissement génératif (IA) n'a été appliqué aux œuvres : il inventerait des
coups de pinceau. Agrandissement Lanczos + accentuation légère uniquement.
