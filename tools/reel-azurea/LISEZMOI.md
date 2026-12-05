# Reel Instagram AZURÉA × NM Design : fabrication

**Concept fictif de direction artistique**, jamais présenté comme une commande réelle. Le bandeau « Azuréa Yachting — concept NM Design » reste affiché dans toutes les versions.

Ce dossier contient tout ce qui produit le Reel (38 s, 9:16, 1080 × 1920, 30 i/s), sans aucun média.
- Ne sont pas versionnés : les vidéos Pexels, les plans préparés, la capture du site et les rendus (`.gitignore`).
- Le dossier livré à Noah (exports, audio séparé, kit voix off, EDL, rushes) est décrit dans son propre `LISEZMOI.md`.

| Fichier | Rôle |
|---|---|
| `musique/score.js` | **Seule source du minutage** : séquences, plans, titres, voix off, harmonie, événements sonores |
| `musique/song.js` | Musique originale synthétisée à partir de `score.js` (aucun échantillon, aucun morceau tiers) |
| `musique/exporte-minutage.js` | Écrit `reel/timeline.json` pour le montage |
| `reel/prepare-plans.mjs` | Recadrage 9:16, vitesse, étalonnage et fondus depuis les originaux Pexels (jamais modifiés) |
| `reel/capture-site.mjs` | Capture image par image du vrai site `concepts/azurea/` (iPhone, double densité) |
| `reel/compositor.html` | Montage final : téléphone, mouvement de caméra, titres, texte de la voix off, logo |
| `reel/render.mjs` | Rendu image par image vers FFmpeg (`--subs` pour le texte de la voix off, `--clean` pour retirer les titres) |
| `reel/fabrique-edl.mjs` | Montage au format EDL (CMX 3600) pour DaVinci Resolve et Premiere Pro |
| `mixer-voix-off.sh`, `SCRIPT-VOIX-OFF.md`, `voix-off.srt` | Kit voix off. Aucune voix n'a été enregistrée ni générée |

## Reconstruire
```bash
cd tools/reel-azurea/musique && node exporte-minutage.js && STEMS=1 LUFS=-14 node song.js
cd ../reel
mkdir -p fonts && cp ../../../node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2 \
  ../../../node_modules/@fontsource-variable/inter/files/inter-latin-opsz-normal.woff2 fonts/
node prepare-plans.mjs /chemin/vers/originaux   # Pexels 12890562, 12084777, 13525313, 15749384 (noms dans le LISEZMOI de livraison)
(cd ../../.. && npm run build && npx vite preview --port 4173) &   # le site concept à capturer
PORTFOLIO_DIR=$PWD/../../.. node capture-site.mjs http://localhost:4173/concepts/azurea/
PORTFOLIO_DIR=$PWD/../../.. node render.mjs out/video.mp4
ffmpeg -i out/video.mp4 -i ../musique/out/music.wav -map 0:v -map 1:a -c:v libx264 -crf 17 -maxrate 16M -bufsize 32M \
  -profile:v high -level 4.1 -g 60 -pix_fmt yuv420p -c:a aac -b:a 256k -ar 48000 -shortest -movflags +faststart reel.mp4
```
