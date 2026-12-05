# Voix off — AZURÉA × NM Design (Reel 38 s)

**Aucune voix n'a été enregistrée ni générée.** Le brief le prévoit : sans fichier vocal fourni, les emplacements et le minutage sont prêts, rien n'est inventé.
Le texte est celui du brief, mot pour mot.

## Direction
- Voix masculine grave, français naturel, ton posé, assuré et élégant, diction parfaite, sans ton publicitaire.
- Trois blocs indépendants. La voix ne parle jamais en continu : la musique respire entre les phrases.
- Garder la respiration qui précède chaque phrase. Le script de mixage démarre la prise 0,35 s avant le premier mot pour cela.
- Débit visé : 2,2 à 2,5 mots par seconde, ce qui tient dans les durées ci-dessous.

## Emplacements

| Prise | Bloc | Premier mot | Durée max | Image à ce moment | Texte |
|---|---|---|---|---|---|
| `vo-1a.wav` | 1 — Introduction | 00:01,0 | 2,8 s | Monaco vu du ciel | « Le luxe ne se raconte pas… » *(respiration après la phrase)* |
| `vo-1b.wav` | 1 — Introduction | 00:06,2 | 5,4 s | approche du voilier, puis le yacht | « Il se découvre, au fil de l'eau, là où la Méditerranée rencontre l'exceptionnel. » |
| `vo-2a.wav` | 2 — Le concept | 00:13,6 | 7,6 s | navigation, reflets, entrée dans le site | « J'ai imaginé une expérience dédiée à la location de yachts de prestige, inspirée par l'élégance de la Riviera. » |
| `vo-2b.wav` | 2 — Le concept | 00:23,8 | 7,2 s | le site Azuréa dans le téléphone | « Un univers digital où chaque embarcation possède son histoire, où chaque détail invite au voyage. » |
| `vo-3.wav` | 3 — Signature | 00:34,0 | 3,4 s | coucher de soleil, puis le logo | « NM Design. L'expérience commence bien avant le départ. » |

Silences voulus : 3,8 → 6,2 s (après « pas… »), 11,6 → 13,6 s (avant le concept), 21,2 → 23,8 s (l'entrée dans le site, avec l'impact musical à 22,5 s), 31,0 → 34,0 s (le passage au coucher de soleil).

## Enregistrer
- Une prise par phrase, nommée exactement comme ci-dessus, dans `enregistrements/`.
- Format WAV, 48 kHz, 24 bits, mono. Pièce sans écho, micro à 15–20 cm, pas de musique dessous.
- Couper la prise juste avant la respiration (au plus 0,4 s avant le premier mot) et juste après la fin du mot.

## Poser la voix sur le Reel
```bash
./mixer-voix-off.sh
```
Le script :
1. place chaque prise à son emplacement ;
2. règle la voix à −16 LUFS ;
3. baisse la musique d'environ 5 dB uniquement pendant que la voix parle (mesuré sur une prise de test) ;
4. limite les crêtes à −1,5 dBTP ;
5. remet l'image du Reel sans la réencoder.

Il produit `01_exports/azurea-reel-avec-voix-off.mp4` et `02_audio/mix-avec-voix-off.wav`.

- Une prise manquante est ignorée : on peut tester bloc par bloc.
- Une prise trop longue est signalée.
- Réglages possibles : `VOIX_DB=1.5 ./mixer-voix-off.sh` pour une voix plus forte, `SOUFFLE=0.5` pour une respiration plus longue.

## Sous-titres
`voix-off.srt` contient le texte et le minutage des sous-titres.
- La version `01_exports/azurea-reel-texte-a-l-ecran.mp4` affiche déjà ce texte à l'image.
- Instagram n'accepte pas de fichier SRT pour un Reel. Ses sous-titres automatiques ne fonctionneront qu'une fois la voix enregistrée.
