# Musique et synchronisation

## Ce qui est livré
- `06_RENDERS/Audio/SVR_BeyondTheCanvas_SFX_stem_48k24.wav` — sound design original, piste
  indépendante (48 kHz / 24 bits, −23 LUFS intégré, crête −2,9 dBFS : de la place pour la musique).
  Tout est synthétisé (aucun sample tiers) : bourdonnement de projecteur 24 i/s, bip REC, souffles
  de caméra, impacts, montée, touches de clavier, coups de pinceau, balayage « scan », coups sur le
  bois, interrupteur des projecteurs, flashs photo, impact final.
- `06_RENDERS/Audio/SVR_BeyondTheCanvas_click_96bpm.wav` — click sur la grille du montage.
- Marqueurs éditables : `Configuration/markers.json`, `markers.csv`,
  `markers_resolve_30fps.edl` et `_60fps.edl` (DaVinci Resolve : Timeline → Import → Timeline
  Markers from EDL).
- Les masters contiennent la piste SFX ; l'export Instagram aussi (à baisser ou couper dans
  Instagram si la musique est ajoutée là).

## Le morceau de référence (Drake, transmis via Spotify)
Il **n'est pas inclus** : il ne peut pas être téléchargé depuis Spotify ni intégré légalement dans
une vidéo diffusée. Deux voies :
1. **Instagram** : publier le Reel et ajouter le morceau depuis la bibliothèque musicale
   d'Instagram (licence gérée par la plateforme, selon disponibilité du titre et du type de compte).
2. **Montage (Premiere / Resolve / FCP)** : morceau issu d'une source licenciée (label,
   plateforme de synchro) — usage commercial / publicitaire = licence de synchronisation.

## Caler le montage sur le vrai morceau
Tout le film est placé en temps musicaux (60 temps + 1 à 96 BPM = 38,1 s).
1. Mesurer le BPM du morceau et la seconde où le Reel doit commencer dans le morceau (un temps fort).
2. Les saisir dans `Configuration/timeline.json` : `bpm` et `music_start_in_track_seconds`.
3. Relancer `07_PROJECT/Scripts/render_all.sh` : coupes, mouvements, flashs, sons et marqueurs se
   recalent tous seuls.
   - Morceau à 70–80 BPM (rap « half-time ») : saisir le double (140–160) garde une durée de
     ≈ 20–23 s ; saisir la valeur réelle donne ≈ 45–52 s. Le compromis le plus proche du brief
     (35–40 s) : 90–104 BPM, ou ralentir/accélérer la grille d'une valeur entière.
4. Points de synchro clés (à 96 BPM) : 0:05,000 coupe intro → visage (temps 9),
   0:11,250 panneau rouge (temps 19), 0:14,0 écran → bois, 0:23,75 extinction → projecteurs (temps 39),
   0:30,000 accélération (temps 49), 0:33,125 flash blanc, 0:33,53 logo (temps 54,65).
