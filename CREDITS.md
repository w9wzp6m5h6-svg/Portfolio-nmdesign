# Credits

Except **Cynthia Rimo** (a real project: the site and Shopify shop of the artist and of L’Empreinte Art Gallery, Valbonne), all projects on this site are **self-initiated concepts or personal explorations** by Noah Milsztajn. None of the concepts is presented as commissioned client work.

## Cynthia Rimo — L’Empreinte Art Gallery

The live site is https://cynthirimo.myshopify.com/ (custom Shopify theme). Screenshots `rimo_live_*` in `public/media/works/rimo/` were taken from that public site on 4 December 2026 (browsing only: nothing added to its cart). The standalone HTML version shown in the case study (`public/lempreinte/index.html`, screenshots `rimo_*`) is the file delivered for Cynthia Rimo, artist and director of L’Empreinte Art Gallery, Valbonne. **The artworks it displays are by Cynthia Rimo** and remain her property; they appear here only as part of the project. The site loads Archivo and Bodoni Moda from Google Fonts (SIL Open Font License 1.1) when the live preview is opened.

## Original work in the concepts

- **ÉLAN** (fictional energy-drink brand): the can is built procedurally with three.js (no third-party model); label artwork drawn in code. All renders come from the same scene.
- **PORTANT** (fictional clothing shop): the garments are parametric SVG illustrations drawn in code (`tools/garments`), not photographs.
- **PETIT PRINCE®** (Noah Milsztajn’s own streetwear brand, Drop 001): the two official product boards (`tools/petit-prince/planches/`, Windbreaker Set and NY Plate Cap) were supplied by Noah and belong to the brand; the product views shown on the site are cut from them without retouching the products (`boards.mjs`), and every product text, material, finish and detail on the site is taken from them. The 3D pieces (jacket, trousers, cap) and the staging T-shirt are original sewing patterns (`tools/petit-prince/patterns.mjs`), sewn and draped by an in-house cloth simulation (`cloth.mjs`, triangulation with [delaunator](https://github.com/mapbox/delaunator), ISC licence), then baked (`bake.mjs`); the workshop, hydraulic press, shop and every render are built in code with three.js (`render.mjs`). No stock photo, no third-party model. The sound is synthesised in the browser (Web Audio), no audio file. The script lettering is set in Yellowtail as a stand-in until the brand’s vector logo files are supplied. The brand has no connection with Antoine de Saint-Exupéry’s work or its rights holders. Prices and sizes are not set yet; nothing is sold.

## AZURÉA Yachting (fictional brand) — film and photographs

Licensed under the [Pexels License](https://www.pexels.com/license/) (free for commercial use, modification allowed, no attribution required; credited here as good practice). Originals are kept outside the repository; the site uses graded, slowed or rotated derivatives.

| File(s) | Pexels ID | Content |
| --- | --- | --- |
| `azurea/film/azurea-film-*`, `az_poster*` | video 13525313 | Drone shot, motor yacht under way (graded to midnight blue, 2× slow motion, crossfaded loop, vertical crop for phones) |
| `az_yacht48` | 10514509 | White motor yacht from above |
| `az_yacht62` | 39137856 | Motor yacht with tender, from above (rotated 90°) |
| `az_yacht62b` | 7101637 | Yacht under way on deep blue water |
| `az_yacht85` | 13385972 | Large yacht from above (rotated 90°) |
| `az_salon`, `az_cabin` | 6510311, 6510302 | Yacht salon, guest cabin |
| `az_deck`, `az_foredeck`, `az_helm` | 6752176, 31977873, 8356420 | Aft deck, teak foredeck, helm |
| `az_sunsetdeck`, `az_sunsetbow` | 19926784, 14739909 | Side deck and bow at sunset |
| `az_cove` | 10574987 | Yacht anchored in a cove |
| `az_monaco`, `az_monacorock`, `az_dusk` | 32992932, 31292749, 28193003 | Port Hercule, the Rock of Monaco, Monaco at dusk |
| `az_wake` | 4628208 | Boat and wake from above (rotated 90°) |

The references in the moodboard PDF (YachtWorld, Tengri, Drettmann, Camper & Nicholsons…) were used for art direction only; none of their images is used. Brand, fleet, specifications and prices are fictional; no booking is sent.

## 3D assets

All from the [Khronos glTF Sample Assets](https://github.com/KhronosGroup/glTF-Sample-Assets) repository. Staging, lighting, materials overrides, renders and interaction are original work for this site.

| Asset | Used in | Author / owner | Licence |
| --- | --- | --- | --- |
| Materials Variants Shoe | The Object (live 3D), Stride | © 2021 Shopify | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Car Concept | Vanta | © 2024 Darmstadt Graphics Group GmbH, Eric Chadwick | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

Changes made: textures recompressed to WebP and resized, geometry quantised (meshopt); third-party logos removed from renders (car licence plate, wheel emblem and printed tyre sidewalls hidden or replaced).

## Fonts (self-hosted via Fontsource; SIL Open Font License 1.1 unless stated)

- Space Grotesk: Florian Karsten
- Inter: Rasmus Andersson
- Cormorant Garamond: Christian Thalmann (AZURÉA titles only)
- Archivo: Omnibus-Type (PETIT PRINCE titles and interface)
- Geist Mono: The Geist Project Authors (PETIT PRINCE references and prices)
- Instrument Serif: The Instrument Serif Project Authors (offline mock-up tools only)
- Yellowtail: Astigmatic (PETIT PRINCE® script lettering, stand-in) — [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0)

Space Grotesk and Inter are the typefaces of the portfolio and of the ÉLAN and PORTANT sites; AZURÉA adds Cormorant Garamond for its editorial titles; PETIT PRINCE® uses Archivo, Geist Mono and Yellowtail (also shown in its case study). Inter Tight remains a development dependency, used only by the offline tools that produced older concept visuals.

## Libraries (MIT)

three.js · GSAP (standard “no-charge” licence) · Lenis · Vite
