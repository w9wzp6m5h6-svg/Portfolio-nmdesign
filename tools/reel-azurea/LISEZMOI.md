# Reel Instagram AZURÉA × NM Design : fabrication

**Concept fictif de direction artistique**, jamais présenté comme une commande réelle. Le bandeau « Azuréa Yachting — concept NM Design » reste affiché dans toutes les versions.

Ce dossier contient tout ce qui produit le Reel (38 s, 9:16, 30 i/s), sans aucun média.
- **Version 2** : la voix off de Noah, une musique réarrangée autour de la voix, la typographie « luxe » du site (dans la capture seulement) et un master 4K (2160 × 3840).
- **Non versionnés** (`.gitignore`) :
  - les vidéos Pexels ;
  - l'enregistrement de la voix et la voix traitée ;
  - les plans préparés et la capture du site ;
  - les polices ;
  - les rendus.
- Le dossier livré à Noah (exports, audio séparé, voix, fabrication) est décrit dans son propre `LISEZMOI.md`.

| Fichier | Rôle |
|---|---|
| `musique/score.js` | **Seule source du minutage** : séquences, plans, titres, placement de chaque phrase de la voix (`VO_TAKES`), sous-titres (`VO`), harmonie, événements sonores |
| `musique/song.js` | Musique originale synthétisée à partir de `score.js` (aucun échantillon, aucun morceau tiers). La voix y est posée, la musique baissée sous chaque phrase, puis deux masters à −14 LUFS sont écrits : avec et sans voix |
| `musique/exporte-minutage.js` | Écrit `reel/timeline.json` pour le montage |
| `voix/traiter-voix.sh` | De l'enregistrement d'origine (jamais modifié) à `voix/voix-traitee.wav`, avec la chaîne de `voix/chaine-voix.txt` |
| `voix/phrases.py`, `voix/transcrire.py` | Repérage des phrases (énergie) et transcription mot à mot (faster-whisper, modèle local) pour caler la voix |
| `reel/prepare-plans.mjs` | Recadrage 9:16, vitesse, étalonnage et fondus depuis les originaux Pexels (jamais modifiés). `RES=2160 PLANS=plans4k` pour le master 4K |
| `reel/capture-site.mjs` | Capture image par image du vrai site `concepts/azurea/` (iPhone 390 × 844). `DPR=3 SITE=site4k POLICE=luxe` pour la 4K et la typographie luxe |
| `reel/polices-luxe.mjs` | Cormorant (titres, graisse 500) et Jost (texte), chiffres alignés : injectés dans la page capturée uniquement, le site en ligne ne change pas |
| `reel/compositor.html` | Montage final : téléphone, mouvement de caméra, titres, texte de la voix off, logo (`?plans=…&site=…` pour les sources 4K) |
| `reel/render.mjs` | Rendu image par image vers FFmpeg (`--subs`, `--clean`, `--scale=2` pour la 4K, `--from/--to` pour un segment) |
| `reel/rendu-4k.sh` | Master 4K en quatre segments parallèles, assemblés sans réencodage |
| `reel/fabrique-edl.mjs` | Montage au format EDL (CMX 3600) pour DaVinci Resolve et Premiere Pro |
| `voix-off.srt` | Sous-titres calés sur la voix enregistrée, coupés à ses respirations |

## Reconstruire
```bash
# 1. la voix (enregistrement de Noah, non versionné)
cd tools/reel-azurea/voix && ./traiter-voix.sh /chemin/Nouvel_enregistrement_34.m4a
# 2. minutage, musique, mix avec voix → musique/out/music.wav, mix-voix.wav, voix.wav (+ stem-*.wav)
cd ../musique && node exporte-minutage.js && STEMS=1 LUFS=-14 node song.js
# 3. polices (licence OFL) : paquets npm @fontsource-variable/{space-grotesk,inter,cormorant,jost}, fichiers « latin » dans reel/fonts/
cd ../reel && mkdir -p fonts && for p in space-grotesk inter cormorant jost; do npm pack --ignore-scripts --pack-destination /tmp @fontsource-variable/$p@5; done
for f in /tmp/fontsource-variable-*.tgz; do tar -xzf "$f" -C /tmp; cp /tmp/package/files/*-latin-{wght,opsz}-{normal,italic}.woff2 fonts/ 2>/dev/null; rm -rf /tmp/package; done
# 4. plans 4K depuis les originaux Pexels 12890562, 12084777, 13525313, 15749384 (noms dans le LISEZMOI de livraison v1)
RES=2160 PLANS=plans4k node prepare-plans.mjs /chemin/vers/originaux
# 5. le site concept, capturé en triple densité avec la typographie luxe
(cd ../../.. && npm run build && npx vite preview --port 4173) &
DPR=3 SITE=site4k POLICE=luxe node capture-site.mjs http://localhost:4173/concepts/azurea/
# 6. master 4K (images), puis le son, puis la version Instagram 1080 réduite depuis le 4K
./rendu-4k.sh out/video-4k.mp4
ffmpeg -i out/video-4k.mp4 -i ../musique/out/mix-voix.wav -map 0:v -map 1:a -c:v libx264 -preset slow -crf 16 -profile:v high -level 5.1 \
  -pix_fmt yuv420p -c:a aac -b:a 320k -ar 48000 -shortest -movflags +faststart reel-4k.mp4
ffmpeg -i out/video-4k.mp4 -i ../musique/out/mix-voix.wav -map 0:v -map 1:a -vf scale=1080:1920:flags=lanczos -c:v libx264 -preset slow -crf 17 \
  -maxrate 16M -bufsize 32M -profile:v high -level 4.1 -g 60 -pix_fmt yuv420p -c:a aac -b:a 256k -ar 48000 -shortest -movflags +faststart reel-1080.mp4
```
La version 1 (1080 × 1920, sans voix) se reconstruit toujours sans aucune option : `node prepare-plans.mjs …`, `node capture-site.mjs …`, `node render.mjs`.
