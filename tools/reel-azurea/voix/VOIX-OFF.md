# Voix off — AZURÉA × NM Design (Reel 38 s)

> Fiche livrée avec le Reel (dossier `03_voix-off`), recopiée ici pour la fabrication. Les chemins `../02_audio/…` et `01_exports/…` désignent le dossier de livraison.

**Voix : Noah Milsztajn**, enregistrement `Nouvel_enregistrement_34.m4a` (AAC mono 48 kHz, 38,9 s), conservé intact dans `enregistrement-original/`.
Aucune voix n'a été générée ni modifiée dans ses mots : la prise a seulement été nettoyée, découpée entre les phrases et posée sur l'image.

## Ce qui est dit
Transcription automatique (Whisper), relue et corrigée d'après le texte du brief :

> Le luxe ne se raconte pas… Il se découvre, au fil de l'eau, là où la Méditerranée rencontre l'exceptionnel.
> J'ai imaginé une expérience dédiée à la location de yachts de prestige, inspirée par l'élégance de la Riviera.
> Un univers digital où chaque embarcation possède son histoire, où chaque détail invite au voyage.
> NM Design. L'expérience commence bien avant le départ.

- La transcription automatique a mal compris certains mots (« du Hôte » pour « de yachts », « Révi-Ra » pour « Riviera », « des tailles, un viteau » pour « détail invite au »). Les sous-titres suivent le texte du brief, que l'enregistrement reprend.
- **« là où »** : la transcription ne distingue que « où ». Les sous-titres gardent « là où », comme dans le brief. À vérifier à l'écoute.

## Où chaque phrase est posée
La prise suit déjà le film, environ 0,3 s en avance. Chaque phrase est replacée pour que les mots importants tombent sur l'image qui leur correspond.

| Phrase | Dans l'enregistrement | Dans le Reel | Raccord voulu |
|---|---|---|---|
| « Le luxe ne se raconte pas… » | 0,72 → 2,00 s | 1,25 s | Monaco vu du ciel, juste après le fondu d'ouverture |
| « Il se découvre… l'exceptionnel. » | 5,79 → 9,34 s | 6,00 s | « l'exceptionnel » tombe sur la coupe franche vers le yacht vu du dessus (8,75 s) |
| « J'ai imaginé… de la Riviera. » | 13,38 → 18,79 s | 13,25 s | « inspirée » tombe sur le contre-jour et les reflets (16,25 s) |
| « Un univers digital… invite au voyage. » | 23,59 → 29,41 s | 23,60 s | le site dans le téléphone ; « chaque détail » arrive au moment où la fiche du yacht s'ouvre (27,3 → 27,7 s) |
| « NM Design. » | 33,74 → 34,58 s | 34,30 s | le coucher de soleil, juste avant le logo |
| « L'expérience commence bien avant le départ. » | 34,72 → 36,71 s | 35,55 s | le monogramme se trace (35,4 s), la phrase finit sous « NM Design » |

- Entre les phrases, la prise est coupée : il ne reste ni bruit de pièce ni manipulation, seulement la musique.
- Chaque phrase garde 0,08 s avant le premier mot (l'attaque) et 0,22 s après le dernier (la fin naturelle), avec des fondus.
- Ce minutage est écrit dans `fabrication/musique/score.js` (`VO_TAKES`). La musique et le montage le lisent tous les deux.

## Traitement de la voix
Dans l'ordre, avec FFmpeg :
1. coupe-bas à 72 Hz (ronflement de la pièce, mesuré à 98 Hz) ;
2. réduction de bruit légère (10 dB) ;
3. égalisation : un peu de corps à 135 Hz, moins d'effet « boîte » à 330 Hz, plus de présence à 3,6 kHz, un peu d'air au-dessus de 8,5 kHz ;
4. dé-esseur (les « s » et « ch ») ;
5. deux compresseurs doux, pour une voix régulière sans effet « radio ».

La chaîne exacte est dans `chaine-voix.txt`.

Au mixage, la voix reçoit sa propre petite réverbération (un espace, pas un écho). La musique descend d'environ 4 dB pendant chaque phrase, puis remonte dans les silences.

**Mesures :**
- voix devant la musique de +7 à +11 dB selon les phrases (le plus grand écart dans l'introduction, la plus calme) ;
- mix final à −14 LUFS, crêtes à −1,5 dBTP.

## Fichiers
| Fichier | Contenu |
|---|---|
| l'enregistrement d'origine (non versionné) | La prise d'origine, intacte |
| `../02_audio/voix-off-calee.wav` | La voix traitée et posée au bon endroit, sur toute la durée du Reel (−16 LUFS) : à glisser sur une piste à 0:00 dans un logiciel de montage |
| `voix-off.srt` | Les sous-titres, calés sur la voix et coupés à ses respirations |
| `chaine-voix.txt` | Les réglages du traitement |

Instagram n'accepte pas de fichier SRT pour un Reel. Ses sous-titres automatiques peuvent être activés à la publication, ou bien utilisez la version `azurea-reel-sous-titres-1080.mp4`.
