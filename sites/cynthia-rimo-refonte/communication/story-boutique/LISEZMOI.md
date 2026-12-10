# Story Instagram : la boutique de Cynthia Rimo est en ligne

Une story de 5 écrans pour montrer le site et envoyer vers la boutique.
Format 1080 × 1920 (9:16) : les textes importants restent hors des zones couvertes par Instagram (barre du haut, champ de réponse en bas).

Lien de la boutique : **https://cynthirimo.myshopify.com**

## Ordre de publication

| # | Fichier | Contenu |
|---|---|---|
| 1 | `1-la-boutique-est-en-ligne.png` | L'accroche : « La boutique est en ligne », 16 œuvres originales, toutes disponibles |
| 2 | `2-le-site-video.mp4` (12 s) ou `2-le-site.png` | Le site sur téléphone. La vidéo fait défiler la vraie page d'accueil jusqu'aux œuvres |
| 3 | `3-les-oeuvres.png` | 6 œuvres en timbres, avec leurs prix réels ; de 180 € à 1 200 € |
| 4 | `4-voyez-la-chez-vous.png` | La fiche œuvre et l'aperçu « Voir chez moi » (l'œuvre à l'échelle au-dessus d'un canapé) |
| 5 | `5-lien-boutique.png` | « Découvrez la boutique » : c'est ici que va le sticker lien |

## Les stickers à ajouter dans Instagram

Les stickers ne peuvent pas être intégrés à l'image : ils s'ajoutent dans l'app au moment de publier.

- **Écran 5, sticker « Lien »** (obligatoire)
  - URL : `https://cynthirimo.myshopify.com`
  - Texte du sticker : `Découvrir la boutique`
  - Emplacement : dans l'espace vide sous la flèche « Touchez le lien », au-dessus de l'adresse.
- **Écran 3, sticker « Sondage »** (facultatif, pour faire réagir)
  - Question : `Laquelle chez vous ?`
  - Réponses : `Pin Up` / `Wonder Minnie`
  - Emplacement : en bas, sous les prix.
- **Mention** : ajoutez le compte Instagram de Cynthia sur l'écran 1. Je ne connais pas son identifiant.
  - Le compte de la galerie, `@lempreinte_galerie`, peut aussi être mentionné sur l'écran 5.

## Après la publication

- Ajoutez la story à une story à la une « Boutique » : elle restera visible sur le profil après 24 h.
- Les réponses à la story arrivent en messages privés. Répondez à chacune, par exemple :
  « Merci ! Toutes les œuvres sont sur la boutique : https://cynthirimo.myshopify.com. Si l'une vous plaît, vous pouvez la voir chez vous depuis sa fiche avec “Voir chez moi”. »
- Les statistiques (vues, appuis sur le lien, réponses) se lisent dans les statistiques de la story sur Instagram.

## D'où viennent les informations

Tout est tiré du site en ligne et de la boutique Shopify au 10 décembre 2026 :
- les 16 œuvres, toutes disponibles ;
- les prix (de 180 € à 1 200 €) ;
- les textes du site (« Un univers pop et féminin comme une ode à la liberté », « 16 œuvres originales · collections Affranchie et Forever Pop ») ;
- les fonctions « Toucher pour explorer en détail » et « Voir chez moi ».

Rien n'est inventé. Si une œuvre est vendue, l'écran 3 n'est plus exact : remplacez-la dans `source/story.html` (ou ne republiez pas cet écran).

## Modifier et régénérer

- Les textes, couleurs et œuvres sont dans `source/story.html`, aux couleurs et polices du site.
- La signature « Site & boutique · NM Design » est en bas de l'écran 5 ; à retirer si Cynthia publie la story elle-même.
- Pour régénérer les images : `cd source && node rendu.cjs ../rendu`. Il faut Playwright et un accès à Google Fonts.
- La vidéo de l'écran 2 a été enregistrée image par image sur la copie locale du site, identique au thème en ligne, puis montée dans le téléphone avec ffmpeg.
