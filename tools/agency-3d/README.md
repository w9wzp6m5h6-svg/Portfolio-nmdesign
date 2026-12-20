# Plateau NM Agency : précalcul de l'éclairage dans Blender

Le plateau du site (`nm-agency/src/studio/`) est rendu en temps réel par three.js.
three.js ne sait pas calculer les ombres d'une grande source douce (le diffuseur du plafond), ni l'occlusion ambiante, sans coût par image.
Blender (moteur **Cycles**, tracé de rayons) les calcule une fois, sur le vrai décor exporté du site. Le site lit ensuite le résultat dans deux images par surface.

Rien n'est inventé : le décor, les positions, les dimensions et les lumières viennent du site lui-même.

## Étapes

1. **Exporter le décor** depuis le navigateur. Le serveur de développement doit tourner (`npm run agency:dev`, port 5190).

   ```bash
   NODE_PATH=/opt/node22/lib/node_modules node tools/agency-3d/export-set.mjs
   ```

   La page `dev-studio.html?export&tier=high` assemble le plateau, puis `nm-agency/dev/export-set.js` l'écrit en glTF binaire. Le script produit :
   - `build/plateau.glb` : les objets visibles à leur place exacte, plus deux surfaces réceptrices (sol, cyclo) avec les coordonnées d'image de `src/studio/bake.js` ;
   - `build/lumieres.json` : les lumières (positions, directions, angles, dimensions).

2. **Calculer** dans Blender (4.0 testé, en ligne de commande, sans interface) :

   ```bash
   blender -b --python tools/agency-3d/bake.py -- tools/agency-3d/build 128 1024
   ```

   - Les arguments sont le nombre d'échantillons et la largeur des images. 128 et 1024 donnent la version du site, en 285 s sur 4 cœurs.
   - Pour un essai rapide : `16 256`, en 6 s.
   - Pour chaque surface et pour chaque lumière concernée (diffuseur, lavis), Cycles calcule l'éclairage direct trois fois : sans ombres, avec les ombres du décor, puis avec les ombres du décor et du logo. Le rapport des deux derniers à la valeur sans ombres donne une **atténuation pure**, entre 0 et 1, indépendante de la puissance des lampes du site.
   - Il calcule aussi l'occlusion ambiante sur 0,8 m, avec et sans le logo.
   - Même graine d'échantillonnage à chaque calcul : le bruit s'annule dans le rapport.
   - Les maîtres sont enregistrés dans `build/` (PNG RGBA, avec `rapport.json`), dossier ignoré par Git.

3. **Convertir** pour le site :

   ```bash
   NODE_PATH=/opt/node22/lib/node_modules node tools/agency-3d/convert.mjs
   ```

   Le script écrit `nm-agency/public/media/studio/bake/` : 8 fichiers WebP presque sans perte.
   - La version 1024 px (ULTRA) pèse environ 400 Ko.
   - La version 512 px (BALANCED et PERFORMANCE) pèse environ 110 Ko.

## Canaux des images

Les images ont trois canaux et pas de couche alpha, pour qu'aucun navigateur ne prémultiplie ni ne convertisse les données.

| Fichier | R | G | B |
| --- | --- | --- | --- |
| `<surface>-ombres-<taille>.webp` | diffuseur (décor) | diffuseur (décor + logo) | lavis (décor) |
| `<surface>-occlusion-<taille>.webp` | occlusion (décor) | occlusion (décor + logo) | lavis (décor + logo) |

Le site passe des valeurs « décor » aux valeurs « décor + logo » quand le logo apparaît (`uLogo`).

## Application sur le site (`src/studio/surfaces.js`)

Le sol et le cyclo restent des matériaux standard de three.js. Quelques lignes sont ajoutées à leur shader :
- la lumière du diffuseur (rectangulaire) est multipliée par son ombre précalculée ;
- le lavis du fond est multiplié par la sienne, d'où la silhouette du logo sur la gorge du cyclo ;
- le projecteur de débouchage, sans ombre sur le site, est atténué par l'occlusion, comme une grande source douce ;
- la lumière d'ambiance et les reflets de l'environnement sont atténués par l'occlusion.

Le projecteur principal garde ses ombres en temps réel.

Coût : deux lectures de texture par pixel du sol et du cyclo. En rendu logiciel, l'écart est noyé dans le bruit de mesure (±10 %). Sans les images (absentes, ou `?bake=0`), le plateau s'affiche comme avant.

## Quand refaire le calcul

Le calcul est à refaire si le décor fixe change : position d'un accessoire, d'une lumière ou du logo, dimensions du sol ou du cyclo (`src/studio/bake.js`). Refaire alors les étapes 1, 2 et 3.

## Installation de Blender (Linux)

```bash
apt-get install -y blender python3-numpy
```
