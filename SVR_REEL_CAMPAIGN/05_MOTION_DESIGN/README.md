# Motion design — techniques isolées

Chaque clip est extrait de l'aperçu du film (540 × 960, 30 i/s). Le code correspondant est dans
`07_PROJECT/Code/reel/` (`engine.py` pour les outils, `scenes.py` pour leur usage).

| Dossier | Clip | Technique | Code |
| --- | --- | --- | --- |
| Animations | `letters_rise_behind_red_line.mp4` | lettres qui montent une à une derrière la ligne rouge (masque), texture d'encre, push-in qui fait sortir le mot du cadre, copie rouge décalée (impression) | `monumental()` |
| Animations | `logo_iris_and_letters_unmask.mp4` | ovale en iris, lettres du logo démasquées de bas en haut avec un décalage rouge qui se résorbe | `s06_card()` |
| Compositions | `orbit_paint_board_3d.mp4` | planche = plan rigide en perspective (homographie), épaisseur du bois, ombre portée floue, lumière rasante mobile, chiffre en contour | `board_quad()`, `place_quad()`, `show_board()` |
| Compositions | `exhibition_travelling_type.mp4` | travelling latéral + push dans la story d'expo, typographie monumentale qui entre et sort | `s05_travel()` |
| Transitions | `smoke_to_painted_smoke.mp4` | coupe sèche sur le temps, la fumée de l'intro se dissout dans la fumée peinte | `s01_main()`, `s02_wide()` |
| Transitions | `paper_to_red_panel_to_studio.mp4` | la partition est recouverte par le panneau rouge signal qui se retire sur le studio | `red_wipe()` |
| Transitions | `screen_to_wood_shape_match.mp4` | correspondance de formes : la caméra se met à niveau sur la maquette à l'écran, un balayage la remplace par la planche peinte au même endroit | `s03_push()`, `s03_scan()` |
| Transitions | `studio_light_off_to_spotlights.mp4` | la lumière du studio s'éteint, les projecteurs de l'expo s'allument en clignotant | `s04_rack(last)`, `s05_lights()` |
| Effets | `smoke_volumetric_procedural.mp4` | fumée volumétrique : fbm à déformation de domaine, panache montant et vrillé | `smoke()` |
| Effets | `photo_flashes_montage.mp4` | flashs photo (décroissance exponentielle 35 ms) sur les coupes du montage accéléré | `render_frame()` |
| Effets | `raking_light_on_wood.mp4` | lumière rasante qui traverse le grain du bois | `band_mask()`, `lit()` |
| Effets | `rack_focus_paper.mp4` | bascule de point (flou → net) sur la partition | `focus()` |

Effets globaux sur tout le film : grain argentique monochrome renouvelé à 24 i/s, vignettage,
étalonnage par scène (courbe en S, split-toning léger), HUD (REC, timecode réel, chapitre, repères
de cadrage).
