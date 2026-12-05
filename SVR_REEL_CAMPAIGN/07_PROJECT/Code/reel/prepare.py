"""Prepares 02_ASSETS from 01_SOURCES. Never touches the originals.

- Images_selectionnees/expo_full_vertical.png : the whole exhibition story, Instagram UI removed
  (header, progress bars, message bar, rounded corners) — ceiling with the real spotlights, walls, floor.
- Images_selectionnees/board05_lips_cigarette_center.png : centre of the 5th Paint-Board of the post.
  Its left part is covered by Instagram reaction bubbles showing other people: that part is excluded.
- Images_selectionnees/*.webp : the site crops (painting without its frame, 4 board cut-outs, studio).
- Textures/ : grain and paper samples (the render generates them procedurally; these are references).
"""
import os
import shutil

import numpy as np
from PIL import Image, ImageFilter

from . import paths


def run():
    src = paths.SOURCES
    out = os.path.join(paths.ASSETS, 'Images_selectionnees')
    os.makedirs(out, exist_ok=True)

    ex = Image.open(os.path.join(src, 'Originaux', 'IMG_1844_story_exposition.png')).convert('RGB')
    ex = ex.crop((8, 345, 1171, 2262))
    ex.filter(ImageFilter.UnsharpMask(radius=1.2, percent=30, threshold=2)).save(os.path.join(out, 'expo_full_vertical.png'))

    bp = Image.open(os.path.join(src, 'Originaux', 'IMG_1842_post_paint_boards.png')).convert('RGB')
    bp.crop((400, 1783, 1052, 2028)).save(os.path.join(out, 'board05_lips_cigarette_center.png'))

    for name in ('svr-portrait-sheet-music-873.webp', 'svr-studio-macbook-1179.webp',
                 'svr-paint-board-01-900.webp', 'svr-paint-board-02-900.webp',
                 'svr-paint-board-03-900.webp', 'svr-paint-board-04-900.webp'):
        shutil.copyfile(os.path.join(src, 'Images_du_site', name), os.path.join(out, name))

    tex = os.path.join(paths.ASSETS, 'Textures')
    os.makedirs(tex, exist_ok=True)
    rng = np.random.default_rng(3)
    g = np.clip(128 + rng.normal(0, 22, (1080, 1080)), 0, 255).astype('uint8')
    Image.fromarray(g).filter(ImageFilter.GaussianBlur(0.6)).save(os.path.join(tex, 'grain_sample_1080.png'))
    paper = np.clip(np.array([237, 232, 222])[None, None, :] + rng.normal(0, 5, (1080, 1080, 1)), 0, 255).astype('uint8')
    Image.fromarray(paper).save(os.path.join(tex, 'paper_ede8de_sample_1080.png'))
    print('assets ready in', paths.ASSETS)


if __name__ == '__main__':
    run()
