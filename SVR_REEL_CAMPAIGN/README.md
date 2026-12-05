# SVR — BEYOND THE CANVAS
**Campagne audiovisuelle SVR ART × NM DESIGN** — Reel vertical 9:16, 38,1 s, 6 chapitres.

| | |
| --- | --- |
| Master 1 | `06_RENDERS/Masters/SVR_BeyondTheCanvas_MASTER_2160x3840_120fps_Rec709.mov` — 4 575 images, H.264 High L6.0, 4:2:0, CRF 14 (≈ 190 Mb/s), Rec.709, PCM 24 bits — 909 Mo |
| Master 2 | `06_RENDERS/Masters/SVR_BeyondTheCanvas_MASTER_2160x3840_60fps_Rec709.mov` — 2 288 images, ≈ 180 Mb/s — 861 Mo |
| Instagram | `06_RENDERS/Exports_Instagram/SVR_BeyondTheCanvas_Instagram_1080x1920_30fps.mp4` — 1 144 images, H.264 High ≈ 20 Mb/s, AAC 48 kHz, faststart — 98 Mo |
| Aperçu | `06_RENDERS/Previsualisations/SVR_BeyondTheCanvas_preview_540x960_30fps.mp4` |
| Son | `06_RENDERS/Audio/` — stem SFX séparé + click track |

Les masters (plusieurs centaines de Mo) ne sont pas versionnés dans git (limite GitHub de
100 Mo par fichier) : ils se régénèrent à l'identique avec `07_PROJECT/Scripts/render_all.sh`.

## Le film
| Temps | Chapitre | Contenu |
| --- | --- | --- |
| 0:00–0:05 | 01 THE INTRO | Noir, fumée, REC + timecode réel, ligne rouge, « SVR » monumental lettre par lettre, *Beyond the canvas.*, ART — FR, push-in → coupe sèche |
| 0:05–0:11 | 02 THE FACE | Le portrait sur partitions : plan large → travelling vers le visage → gros plans (regard, poings, cigarette, montre, croix, fumée) → mise au point sur la partition « ARPÈGES » → panneau rouge |
| 0:11–0:17 | 03 THE PROCESS | Story studio 11/08/2024 : caméra à l'épaule → plongée dans l'écran, la caméra se met à niveau → la maquette devient la planche peinte (balayage) → clavier, lèvres peintes, bois brut en lumière rasante |
| 0:17–0:23 | 04 THE OBJECT | Orbite 3D autour de la planche (épaisseur, ombre, lumière rasante), macro grillz, rack de la collection (03 · 04 · 05) → la lumière s'éteint |
| 0:23–0:30 | 05 THE EXHIBITION | Story expo 02/12/2025 en pleine hauteur : les projecteurs s'allument, travelling le long des murs noirs, BLACK WALLS. FOCUSED LIGHT., approche de la grande toile, les planches au mur (= les maquettes de l'écran), portrait |
| 0:30–0:38 | 06 THE SIGNATURE | Montage accéléré (croches puis doubles croches), flashs, BEYOND / THE / CANVAS. → flash blanc → logo SVR ART, ART — FR, NM DESIGN × SVR, STOP |

Storyboard détaillé : `03_DIRECTION_ARTISTIQUE/Storyboard/STORYBOARD.png` et `STORYBOARD.md`.

## Arborescence
```
01_SOURCES/        originaux intouchés + INVENTORY.md
02_ASSETS/         recadrages sélectionnés, textures, typographies (OFL)
03_DIRECTION_ARTISTIQUE/  moodboard, palette, typographies, storyboard (générés depuis le montage)
04_SCENES/         aperçu + images clés de chaque chapitre
05_MOTION_DESIGN/  chaque technique isolée (animations, compositions, transitions, effets)
06_RENDERS/        aperçus, masters, export Instagram, audio
07_PROJECT/        Code (moteur Python), Scripts, Configuration (grille BPM, marqueurs), Documentation
```

## Relancer
```bash
cd SVR_REEL_CAMPAIGN && ./07_PROJECT/Scripts/render_all.sh          # tout (≈ 40 min de rendu 4K sur 4 cœurs)
cd SVR_REEL_CAMPAIGN/07_PROJECT/Code && python3 -m reel.render preview   # aperçu (≈ 40 s)
```
Dépendances : Python 3 + Pillow + numpy, ffmpeg (libx264, AAC). Rien d'autre.

Voir aussi : `07_PROJECT/Documentation/NOTES_DE_PRODUCTION.md` (qualité réelle 4K/120, choix),
`MUSIQUE_ET_SYNCHRO.md`, `PLANS_A_TOURNER.md`.
