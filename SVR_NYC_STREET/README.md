# SVR ART — A STREET OF ART · New York campaign (NM DESIGN)

Vertical ad film, 1080 × 1920, 30 fps, 44.0 s, H.264 + AAC.
The camera leaves real New York footage, enters a New York street rebuilt in Blender, goes through
a custom sneaker store, then a contemporary gallery (paintings, Paint-Boards), into a screen showing
the site, and ends on the signature.

| | |
| --- | --- |
| Final film | `final/SVR_ART_A_STREET_OF_ART_1080x1920_30fps.mp4` |
| Storyboard | `docs/STORYBOARD_SVR_A_STREET_OF_ART.png` |
| Technical plan (FR) | `docs/PLAN_TECHNIQUE.md` |
| Music bed | `audio/NYC_music_extended_48k.wav` (the original soundtrack only), grid `code/film_timeline.json` |

## Rebuild

```bash
python3 code/prepare_assets.py          # crops / cut-outs of the artist's images  -> assets/prepared
python3 code/make_reliefs.py            # 2.5D relief meshes of sneakers, pouch, decks -> models
python3 code/plan.py                    # timing (bars of the original soundtrack)   -> code/film_plan.json
python3 code/build_music.py             # music bed                                  -> audio/
# site capture (needs `python3 -m http.server 4173` in svr-art/):
node code/site_capture.js SVR_NYC_STREET/compositing/site 135
# 3D (Blender 4.2 LTS, EEVEE; resumable, one PNG per frame):
blender -b --factory-startup -P scenes/street.py -- render SH1
blender -b --factory-startup -P scenes/street.py -- render SH2
python3 code/compose.py film            # -> final/
```

Without a GPU (this machine), EEVEE runs on Mesa llvmpipe through EGL + Xvfb:
`LD_LIBRARY_PATH=<egl libs> __EGL_VENDOR_LIBRARY_DIRS=<…/glvnd/egl_vendor.d> xvfb-run -a blender …`.

## Folders
`assets/` originals (as received) and prepared images, fonts · `footage/` the New York video ·
`models/` relief meshes · `scenes/` the Blender scene script · `renders/` EEVEE frames (not in git,
`previz/` is) · `compositing/` plates, site capture (not in git) · `audio/` · `code/` · `docs/` · `final/`.

## What is real, what is not
- The street, store and gallery are 3D models; the works are the artist's images, unmodified.
- Sneakers / pouch / boards: one photo each → relief from their own silhouette, seen within ±35°.
- The New York footage and its soundtrack belong to their author (Jules Tinet): see the rights note
  in `docs/PLAN_TECHNIQUE.md` before any public release.
- The site segment is a capture of `svr-art/` (the second video was not provided).
