# Sources et licences

## 1. Musique
| Élément | Statut |
| --- | --- |
| **Drake — Headlines** | **Non fourni.** Aucun fichier audio n'a été transmis ; il ne peut pas être extrait de Spotify (interdit par les conditions de Spotify et le droit d'auteur). Usage dans une vidéo publiée = licence de synchronisation (éditeur + label) pour un usage publicitaire/portfolio, ou ajout via la bibliothèque musicale d'Instagram (licence gérée par la plateforme, selon la disponibilité du titre et le type de compte). |
| Piste temporaire : *Trap* — Mixkit (https://assets.mixkit.co/music/305/305.mp3) | Mixkit **Stock Music Free License** : autorise vidéos de réseaux sociaux, publicités en ligne, YouTube ; interdit CD/DVD, TV/radio, jeux vidéo, remix en morceau musical, enregistrement sur un service de gestion de droits. Lue sur https://mixkit.co/license/ (modale « musicFree ») le 2026-12-05. |
| Sound design | Original, synthétisé par `clip/audio.py` (aucun échantillon tiers). |

## 2. Rushes vidéo
Source : **Mixkit** (Envato). Licence vérifiée **page par page** au téléchargement (champ `license`
de la page de chaque clip) : les 39 clips téléchargés sont sous **Mixkit Stock Video Free License** ;
le script refuse automatiquement tout clip sous « Restricted License ».

Termes de la Stock Video Free License (lus sur https://mixkit.co/license/, modale « videoFree », le
2026-12-05) : utilisables dans les projets commerciaux et non commerciaux, gratuitement — vidéos
YouTube, publications sur les réseaux sociaux, publicités en ligne, **clips musicaux**, projets
commerciaux, films ; droits de télécharger, copier, modifier, distribuer, diffuser ; non exclusifs,
mondiaux, sous-licenciables ; **attribution non obligatoire** (appréciée). Limites : User Terms
(https://mixkit.co/terms/) — notamment ne pas revendre/redistribuer les clips tels quels (banque
d'images), ne pas retirer de filigrane, et vérifier soi-même les marques ou éléments de tiers visibles
(clause 13) : les plans montrant une marque lisible ont été écartés (ex. appareil photo « SONY »).

Liste complète (URL source, URL de téléchargement, licence, résolution, cadence, durée, date, blocs
où le clip est utilisé) : `02_RUSHES/LICENCES.csv`.

Crédit suggéré : « Stock footage: Mixkit ».

**Personnes visibles** : les figurants des banques ne sont montrés que de dos, en silhouette, par les
pieds ou les mains. Aucun n'est présenté comme SVR ; aucun texte ne les nomme.

**Banques non utilisées** : Pexels (API sur clé, site refusant l'accès automatisé — 403), Pixabay
(403), Artgrid (abonnement payant non disponible ici). Avec une clé API Pexels ou un compte Artgrid,
`clip/stock.py` peut être étendu ; Artgrid propose des rushes 4K et 120 i/s réels.

## 3. Œuvres et images de SVR
Extraites du site fourni (`svr-art-site.html`, ressources base64 `window.__A`) et des captures
originales : portrait sur partitions, 4 Paint-Boards, photo du studio (story 11/08/2024), vue
d'exposition (story 02/12/2025), logo. Copies dans `03_OEUVRES/`. Elles ne sont ni redessinées ni
modifiées par IA : seuls cadrage, mouvement de caméra (plans rigides en perspective), lumière et mise
au point varient. Usage soumis à l'accord de SVR.

## 4. Typographies
Archivo, Geist Mono, Bodoni Moda — SIL Open Font License (auto-hébergées depuis le site).
