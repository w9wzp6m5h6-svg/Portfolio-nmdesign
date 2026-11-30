# Pub vidéo NM Design (9:16, 1080×1920, 60 i/s, 34 s)

Rendu final : `ad/NM_DESIGN_pub_9x16.mp4` (H.264 + AAC 320k, -14 LUFS).

Chaîne de production (tout est généré, aucune banque d'images ni musique tierce) :

1. **Captures** : `npx vite`, puis `node cap.cjs <film>/assets` (maquettes en haute définition) et `node cap2.cjs <film>/assets/home_m.png` (portfolio complet en mobile). Couvertures : `public/media/works/*/*_cover-2200.webp` → jpg. Polices : copiées depuis `node_modules/@fontsource*` vers `<film>/fonts`.
1b. **Plans 3D ÉLAN et PORTANT** : `node shoot.cjs <film>/assets` filme la canette (three.js) et le portant (CSS 3D) du site en ligne, image par image à 60 i/s grâce à une horloge contrôlée, sur fond transparent. Les PNG sont ensuite convertis en WebP avec alpha (`canw/`, `rackw/`).
2. **Film** : `film.html` est une timeline déterministe (`seek(t)`), calée sur les timings mot à mot de la voix (`OFF = 0.5` s d'ouverture).
   `python3 -m http.server 8765` dans le dossier du film, puis `node render.cjs out.mp4 60 <frameDébut> <frameFin>` (4 segments en parallèle, puis concaténation).
3. **Voix** : ffmpeg `highpass 75 → afftdn → EQ (-2.5 dB @220, +2 @3.2k, +1.5 @9.5k) → deesser → compresseur 2.5:1 → limiteur`.
4. **Musique + sound design** : `python3 score.py voice_proc.wav mix.wav` (pads, piano, basses, pulsation, impacts, whooshes, synthétisés ; ducking automatique sous la voix), puis `loudnorm I=-14 TP=-1.2`.

## Pub 2 — « Votre image parle avant vous » (23 s)

`film2.html` + `score2.py`, même chaîne (`PAGE=film2.html node render.cjs …`).
Rendus : `ad/NM_DESIGN_pub2_image_9x16.mp4` (60 i/s, master) et `ad/NM_DESIGN_pub2_image_light.mp4` (30 i/s, 7,6 Mo).
Fin sur le logo NM (monogramme tracé d'un seul trait : `0,323 0,0 190,348 190,25 274,218 366,25 366,323`).

## Pub 3 — film ivoire (23 s)

`film3.html` + `score3.py`, sur la même voix que la pub 2. Palette ivoire `#F4F1EA`, noir, graphite, reflet argent.
Enregistrements plein écran des sites (`record-sites.cjs`) : viewport mobile 390×693 à ×2,77 = 1080×1920 natif, horloge contrôlée, 60 i/s.
Sources : site Cynthia Rimo (branche `claude/nm-design-visual-remaster-kjkse5`, `sites/cynthia-rimo`) et le portfolio en ligne.
Rendus : `ad/NM_DESIGN_pub3_ivoire_9x16.mp4` (60 i/s) et `ad/NM_DESIGN_pub3_ivoire_light.mp4` (30 i/s, 7,7 Mo).

## Pub 3 v2 — film ivoire, plans tous différents + sous-titres (23 s)

`film4.html` (+ `words.json`, timings mot à mot) et `score4.py`. 22 plans, aucun réutilisé.
Voix : `highpass 85 → adeclick → arnndn (RNNoise, modèle std.rnnn de Xiph) → EQ (-4 dB @300, +3,5 dB @3 kHz, aigus +3 dB) → de-esser → compresseur 3:1 → gate doux → limiteur`.
Captures des études de cas en ligne : `capture-cases.cjs` (barre « 0X / 07 — Fermer » masquée, 1080×1920 natif).
Rendus : `ad/NM_DESIGN_pub3_ivoire_v2_9x16.mp4` (60 i/s) et `ad/NM_DESIGN_pub3_ivoire_v2_light.mp4` (30 i/s, 8,5 Mo).
