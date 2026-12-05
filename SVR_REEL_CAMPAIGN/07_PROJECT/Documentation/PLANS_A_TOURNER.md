# Plans à tourner — SVR × NM DESIGN

Le film actuel n'utilise que les images existantes. L'univers « influenceur / lifestyle » et les
gestes de peinture demandés dans le brief **n'existent pas dans les sources** : ils n'ont pas été
générés ni simulés. Voici la liste des plans à tourner (une demi-journée d'atelier + une heure en
extérieur) et l'endroit exact où ils s'insèrent dans le montage.

## Réglages caméra pour un vrai 4K / 120 i/s
- 4K (3840 × 2160 ou 2160 × 3840 en vertical natif) à **120 i/s**, obturateur 1/240 s (180°).
- Log (S-Log3 / V-Log / Apple Log) ou profil neutre, ISO natif, exposer pour les blancs du papier.
- Objectifs : macro 90–100 mm (matière), 35 mm (gestes), 24 mm (POV). Lumière : une source dure
  latérale (rasante) + noir autour ; un flash cobra pour les éclats de la scène 06.
- Smartphones récents : 4K 120 i/s en ProRes Log disponible sur certains modèles — suffisant pour
  les plans lifestyle.

## Liste (par ordre du film)

| # | Où | Plan | Durée utile | Remplace / complète |
| --- | --- | --- | --- | --- |
| 1 | S01 00:00–00:05 | Fumée réelle (cigarette / encens) dans un faisceau, fond noir, ralenti 120 i/s | 5 s | la fumée procédurale |
| 2 | S02 00:05 | Portrait sur partitions, plan large au mur, travelling avant lent (slider) | 3 s | dolly simulée |
| 3 | S02 00:07–00:11 | Macro sur la toile réelle : regard, poings, cigarette, montre, chaîne, papier ancien | 6 × 1 s | gros plans agrandis 5–7× |
| 4 | S03 00:11 | POV : SVR ouvre le MacBook, fait défiler les maquettes | 2 s | photo du studio |
| 5 | S03 00:15 | **Caméra latérale proche des mains** : pinceau, noir/blanc sur bois brut | 3–4 plans de 1 s | macro bois + lumière rasante |
| 6 | S03 00:16 | Ponçage / grain du bois en lumière rasante | 1 s | idem |
| 7 | S04 00:17–00:20 | Orbite réelle autour d'une planche (plateau tournant ou slider courbe) | 3 s | orbite 3D simulée |
| 8 | S04 | SVR accroche une planche au mur (mains + planche, visage hors champ si souhaité) | 1,5 s | — (nouveau) |
| 9 | S05 00:23 | Allumage réel des projecteurs de l'expo | 1 s | allumage simulé |
| 10 | S05 00:24–00:27 | Travelling latéral (gimbal) le long des murs noirs | 3 s | travelling dans la photo |
| 11 | Lifestyle | SVR en tenue, marche vers l'atelier (dos / silhouette), plan spontané | 2 × 1 s | — (montage S06) |
| 12 | Lifestyle | Détails de style : mains avec bagues, chaussures, casquette (celle de l'expo) | 4 × 0,3 s | — (montage S06) |
| 13 | S06 | 3 éclats de flash photo sur les œuvres et sur SVR | 3 × 0,3 s | flashs simulés |

Chaque plan s'insère à la place d'un plan existant sans changer la grille : la durée de chaque
plan est donnée en temps musicaux dans `Configuration/markers.csv`.

## Droits
- Les personnes visibles (autres que SVR) doivent donner leur accord.
- La musique de référence (Drake) n'est pas incluse : à ajouter via une source licenciée ou dans
  Instagram (voir `MUSIQUE_ET_SYNCHRO.md`).
