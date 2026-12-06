# SVR ART — A STREET OF ART · diagnostic avant mastering

Version analysée : V1 (commit 744e5d3, sauvegardée dans `final/V1_backup/` et en copie complète du projet).
Méthode : 28 images extraites sur toute la durée, recadrages 1:1, rendus d'essai 4K natifs (2160 × 3840)
à 1 et 4 échantillons sur les mêmes images, mesure des temps et de la mémoire, inventaire des sources.

## 1. Défauts identifiés

| # | Séquence | Défaut | Cause |
| --- | --- | --- | --- |
| 1 | New York 0–7,7 s | Image molle, blocs de compression, aplats (drapeau brûlé en aplat crème à 4,6 s, Times Square à 5,8 s) | Source 790 × 512 : le recadrage vertical n'a que 288 × 512 pixels utiles, agrandis 3,75× (×7,5 pour la 4K) |
| 2 | Sneakers (12–16,8 s) | Contours en escalier, franges pointillées autour de la silhouette, visibles à 1:1 | Maillage relief découpé en grille (pas de 5 px) + transparence par seuil ; bords de détourage non nettoyés |
| 3 | Sneakers | Volume « coussin » (relief gonflé), semelle épaisse et floue en gros plan | Relief 2,5D calculé par distance au bord, sans adoucissement |
| 4 | Sneakers | Texture douce en gros plan | AF1 or : photo de 488 × 814 px ; AF1 cartoon : 946 × 775 px (captures d'écran) |
| 5 | Niche (16,6 s) | Tablette et fond blancs brûlés | Panneau lumineux trop fort, aucune compression des hautes lumières |
| 6 | Whip boutique → niche (15,6 s) | Image presque noire avec un seul trait orange : trou visuel | Le whip passe sur un mur noir vide |
| 7 | Galerie | Murs gris (blanc sous-exposé), aucune matière ; ovale de spot à bord net type « vignette » | Éclairage par spots seuls, pas de lumière d'ambiance murale, matériau mur uniforme |
| 8 | Galerie | Sol béton uniforme sans reflet crédible, sans joints ; arêtes vives parfaites (murs, socle) | Matériaux procéduraux minimaux, pas de chanfreins |
| 9 | Galerie | Peu d'ombres de contact (cadres, socle, board sur tige) | Ombres actives sur 3 lumières seulement (coût du rendu logiciel) |
| 10 | Tout le 3D | Crénelage et scintillement (rambardes, escalier de secours, feuillage, arêtes de cadres) | 1 échantillon par pixel |
| 11 | Écran → site (36,4–37,6 s) | Le site arrive par une coupe franche, l'écran de la galerie est flou et ne raccorde pas en perspective | Capture plaquée sans suivi des coins de l'écran |
| 12 | Raccords NY | Flashs blancs répétés : effet générique | Choix de montage V1 |
| 13 | Étalonnage | Trois univers qui ne se répondent pas : NY chaud et compressé, boutique très sombre, galerie grise et terne ; grain identique partout | Étalonnage par séquence sans référence commune |
| 14 | Toiles et boards en gros plan | Douceur en 4K | Sources 873 à 1358 px (captures d'écran Instagram), soit un agrandissement de 1,6 à 4× en 4K |

Points qui fonctionnent et ne seront pas modifiés : montage, rythme et calage musical, découpage des
séquences, typographie et signature, raccord réel → 3D par bascule, passage par le meneau de la vitrine,
couleurs et visages des œuvres (aucune retouche des pixels des œuvres).

## 2. Mesures de rendu 4K (machine sans carte graphique)

| Rendu | Boutique (gros plan AF1) | Galerie (toile) | Mémoire |
| --- | --- | --- | --- |
| 2160 × 3840, 1 échantillon | 16 s | 9 s | 5,7 Go |
| 2160 × 3840, 4 échantillons | 42 s | 32 s | 4,3 Go |

Le coût dépend surtout du nombre d'échantillons, peu de la résolution : un vrai rendu 4K natif du 3D est
faisable (893 images ≈ 5 à 7 h à 4–6 échantillons sur 2 processus).

## 3. Ce qui peut être réellement 4K, et ce qui ne le peut pas

- **4K natif possible** : décor 3D (rue, boutique, galerie), capture du site, typographie, signature,
  plans de New York **si** remplacés par des sources 4K verticales (2160 × 3840).
- **Limité par les sources** : toiles, Paint-Boards, sneakers, pochette (captures d'écran de 488 à
  1358 px). En 4K elles restent fidèles mais agrandies ; aucune IA générative ne sera utilisée pour
  « inventer » du détail. Il faut les fichiers HD (scans ou photos d'origine) pour un détail natif.
- **Format** : le film est vertical 9:16. L'équivalent UHD vertical est 2160 × 3840 (même norme que
  3840 × 2160, tournée). Un master horizontal 3840 × 2160 imposerait un recadrage complet du montage.
