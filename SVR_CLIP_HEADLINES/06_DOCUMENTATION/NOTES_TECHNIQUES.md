# Notes techniques — ce qui est réel

## Synchronisation musicale (mesurée)
- Analyse audio (`clip/music.py`, numpy) : flux spectral par bandes (kick 30–150 Hz, snare/clap
  1,2–6 kHz, hats 6–11 kHz), tempogramme, suivi de temps par programmation dynamique, premier temps
  de mesure (kick sur 1, snare hors du 1), énergie et nouveauté par mesure, choix de la fenêtre.
- Auto-test sur une boucle trap synthétique à 152 BPM : tempo exact, erreur sur les premiers temps
  **0,1 ms** (latence du flux spectral calibrée à 11 ms).
- Sur la piste temporaire : 152,00 BPM, fenêtre 37,500–75,395 s, le drop (mesure 31) tombe sur le
  bloc 05.
- Contrôle sur l'image rendue (détection des coupes dans la vidéo) : 48/51 coupes exactement sur
  l'image prévue ; écart médian coupe ↔ temps musical **13 ms** (une image à 24 i/s = 41,7 ms).
- Bloc 11 : 13 micro-coupes, chacune sur un kick ou un snare détecté (écart 0 ms avant quantification).

## Cadence : pourquoi 24 i/s, et pas 120 ni 60
- Rushes disponibles : 23,976 / 24 / 25 / 30 i/s, un seul à 50 i/s. **Aucun n'est à 120 i/s.**
- Master à 24 i/s par **conformation** : chaque image du master = une image native du rush (aucune
  duplication, aucune interpolation). Les rushes à 30 et 50 i/s deviennent de vrais ralentis
  (×1,25 et ×2,08) ; ceux à 25 i/s sont ralentis de 4 %.
- Un master 60 ou 120 i/s n'a pas été produit : il faudrait dupliquer ou interpoler les images des
  rushes, ce que le brief exclut. Les plans d'œuvres et le motion design pourraient être calculés à
  120 i/s (comme dans le Reel précédent), mais mélangés à des rushes 24 i/s le film resterait à 24
  images réelles par seconde. Avec des rushes réellement tournés à 120 i/s (Artgrid, tournage),
  `project.json` → `"fps": 120` et le pipeline sort un vrai 120 i/s.

## Résolution
- Master 2160 × 3840. Rushes 4K (3840 × 2160) recadrés en vertical : ≈ 1215 × 2160 utiles → ×1,78.
  Le skate vu du dessus est en vertical 4K natif (×1,0). Rushes 1080 verticaux : ×2.
- Rushes 720p (8 plans) : jamais agrandis plein cadre (×5,3) ; présentés en **bandeau 16:9** dans le
  cadre vertical (×1,7), parti pris éditorial.
- Œuvres : sources de 873 à 1179 px (captures Instagram) — douces en gros plan 4K ; agrandissement
  Lanczos uniquement, aucun agrandissement génératif.

## Image
- Étalonnage commun : noir et blanc contrasté, noirs profonds, hautes lumières chaudes ; les rouges
  saturés des rushes sont conservés (feux, lumières), en écho au rouge signal du site (#ff3b1d).
  Les œuvres gardent leurs couleurs (bois, partitions).
- Grain argentique monochrome renouvelé à 24 i/s, vignettage, HUD (REC, timecode réel, chapitre,
  repères de cadrage), typographie cinétique (Archivo, lettres qui montent derrière une ligne rouge).
- Encodage : H.264 High 4:2:0 8 bits, Rec.709 (matrice, primaires, transfert, plage limitée).

## Ce qui manque (et n'a pas été inventé)
1. **Le fichier audio de Headlines** (licencié) — voir README.
2. **Des images de SVR lui-même** (silhouette, tenue, atelier, gestes) : les plans lifestyle et
   création sont des rushes de banque anonymes. Pour une campagne publiée, tourner les plans listés dans
   `SVR_REEL_CAMPAIGN/07_PROJECT/Documentation/PLANS_A_TOURNER.md` et les substituer dans
   `clip/plan.py` (même structure).
3. **Rushes 120 i/s** et **œuvres en haute définition**.
