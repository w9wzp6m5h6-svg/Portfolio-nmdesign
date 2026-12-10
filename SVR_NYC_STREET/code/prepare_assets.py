"""Prepares the artist's images for the 3D scenes. Originals are never modified.

    python3 code/prepare_assets.py

assets/prepared/
  painting_*.png        canvases cropped inside their frames (no retouching)
  board_0[1-5].png      the 5 Paint-Boards of the post, cut out from the white background (alpha)
  sneaker_*.png         sneakers cut out with rembg (u2net matting) — background and hand removed, nothing repainted
  pouch_scarface.png    the painted leather pouch, cut out
  studio_easel.png      story: the gold-grills board on the easel (photo, used as a framed print)
  wip_painting.png, wip_sketch.png   work in progress (stories)

V3 (references of 2026-12, assets/originals/refs_2026-12/, `python3 code/prepare_assets.py v3`):
  sneaker_af1_sasuke.png       ref_05, cut out with BiRefNet (hand and pavement removed), turned 38° so
                               the sole is level; pixels otherwise unchanged
  painting_mic_sheet_music.png ref_02, painting_eyes_grid.png ref_04, painting_red_cap.png ref_07:
                               the framed works cropped from the artist's mock-ups (frame kept, wall dropped)
"""
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
O = os.path.join(ROOT, 'assets', 'originals')
P = os.path.join(ROOT, 'assets', 'prepared')
os.makedirs(P, exist_ok=True)


def src(name):
    return Image.open(os.path.join(O, name)).convert('RGB')


PAINTINGS = {
    'painting_braids': ('IMG_2012_post_portrait_braids.png', (110, 486, 1058, 1734)),
    'painting_smoking_profile': ('IMG_2011_post_portrait_smoking_profile.png', (10, 508, 1084, 1866)),
    'painting_hand_gloves': ('IMG_2010_post_portrait_hand.png', (64, 490, 1146, 1844)),
}


def paintings():
    for out, (f, box) in PAINTINGS.items():
        src(f).crop(box).save(os.path.join(P, out + '.png'))
    Image.open(os.path.join(O, 'svr-portrait-sheet-music-873.webp')).convert('RGB').save(os.path.join(P, 'painting_sheet_music_bandana.png'))
    src('IMG_2017_story_board_on_easel.png').crop((0, 300, 1179, 1980)).save(os.path.join(P, 'studio_easel.png'))
    src('IMG_2015_story_painting_in_progress.png').crop((0, 740, 1179, 2100)).save(os.path.join(P, 'wip_painting.png'))
    src('IMG_2016_story_sketch_sofa.png').crop((0, 818, 1179, 1628)).save(os.path.join(P, 'wip_sketch.png'))


def outside_mask(rgb, white=228):
    """Background = near-white pixels connected to the image border (flood fill), so white
    details inside the boards (teeth, cigarettes) stay opaque."""
    a = np.asarray(rgb).astype(int)
    near_white = (a.min(axis=2) >= white)
    m = Image.fromarray((near_white * 255).astype('uint8')).copy()   # writable copy (floodfill)
    w, h = m.size
    for seed in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)] + [(x, 0) for x in range(0, w, 40)] + [(x, h - 1) for x in range(0, w, 40)]:
        if m.getpixel(seed) == 255:
            ImageDraw.floodfill(m, seed, 128)
    bg = np.asarray(m) == 128
    return bg


def boards():
    im = src('IMG_2013_post_paint_boards_x5.png')
    a = np.asarray(im).astype(int)
    region = a[400:2230, 30:1150]
    nonwhite_rows = (region.min(axis=2) < 225).sum(1) > 200
    runs, inrun = [], False
    for i, v in enumerate(nonwhite_rows):
        if v and not inrun:
            s, inrun = i, True
        if not v and inrun:
            runs.append((s + 400, i + 400)); inrun = False
    runs = [r for r in runs if r[1] - r[0] > 150]
    for k, (y0, y1) in enumerate(runs[:5], 1):
        crop = im.crop((30, y0 - 12, 1150, y1 + 12))
        bg = outside_mask(crop)
        alpha = Image.fromarray(((~bg) * 255).astype('uint8')).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
        bbox = alpha.point(lambda v: 255 if v > 128 else 0).getbbox()
        out = crop.copy()
        out.putalpha(alpha)
        out.crop(bbox).save(os.path.join(P, 'board_%02d.png' % k))
    return runs


def remove_dark_left(name, frac):
    """The gold AF1 photo has a black flower pot touching the heel: drop dark pixels in the left third
    (the shoe itself is white/gold there), then keep the largest component again."""
    im = Image.open(os.path.join(P, name)).convert('RGBA')
    a = np.asarray(im).astype(int)
    lum = a[..., :3].mean(2)
    h, w = lum.shape
    kill = (lum < 95) & (np.arange(w)[None, :] < w * frac)
    al = a[..., 3].copy()
    al[kill] = 0
    alpha = clean_alpha(Image.fromarray(al.astype('uint8')))
    im.putalpha(alpha)
    bbox = alpha.point(lambda v: 255 if v > 40 else 0).getbbox()
    im.crop(bbox).save(os.path.join(P, name))


def rembg_cut(name, out, box=None, column_fill=False):
    from rembg import remove, new_session
    sess = rembg_cut.sess = getattr(rembg_cut, 'sess', None) or new_session('isnet-general-use')
    im = src(name)
    if box:
        im = im.crop(box)
    cut = remove(im, session=sess, post_process_mask=True)
    alpha = clean_alpha(cut.getchannel('A'))
    if column_fill:
        # rigid object (the pouch): every column of its body is solid between its top and bottom edge
        m = np.asarray(alpha) > 128
        fill = np.asarray(alpha).copy()
        cols = np.nonzero(m.sum(0) > m.shape[0] * 0.6)[0]
        for x in cols:
            ys = np.nonzero(m[:, x])[0]
            fill[ys.min():ys.max() + 1, x] = 255
        alpha = Image.fromarray(fill)
    cut.putalpha(alpha)
    bbox = alpha.point(lambda v: 255 if v > 40 else 0).getbbox()
    cut.crop(bbox).save(os.path.join(P, out))
    return cut.crop(bbox).size


def clean_alpha(a):
    """Keep the largest opaque component (drops stray bits of background) and fill holes inside it
    (white painted areas must stay opaque). Soft edges are kept."""
    b = a.point(lambda v: 255 if v > 100 else 0)
    small = b.resize((b.width // 2, b.height // 2), Image.NEAREST)
    lab = small.copy()
    w, h = lab.size
    px = lab.load()
    sizes = {}
    val = 1
    for y in range(0, h, 3):
        for x in range(0, w, 3):
            if px[x, y] == 255 and val < 250:
                ImageDraw.floodfill(lab, (x, y), val)
                sizes[val] = int((np.asarray(lab) == val).sum())
                val += 1
    keep = max(sizes, key=sizes.get)
    comp = Image.fromarray(((np.asarray(lab) == keep) * 255).astype('uint8'))
    # fill holes: background = what is reachable from the border
    filled = comp.copy()
    for seed in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]:
        if filled.getpixel(seed) == 0:
            ImageDraw.floodfill(filled, seed, 128)
    solid = Image.fromarray(((np.asarray(filled) != 128) * 255).astype('uint8')).resize(a.size, Image.BILINEAR)
    solid = solid.filter(ImageFilter.MaxFilter(3))
    # inside the solid region: opaque; on its edge: rembg's soft alpha
    inner = solid.filter(ImageFilter.MinFilter(7))
    return Image.fromarray(np.maximum(np.minimum(np.asarray(a), np.asarray(solid)), np.asarray(inner)).astype('uint8'))


def v3():
    import cv2
    from rembg import remove, new_session
    R = os.path.join(O, 'refs_2026-12')
    for ref, out, box in (('ref_02', 'painting_mic_sheet_music', (108, 16, 552, 576)),
                          ('ref_04', 'painting_eyes_grid', (224, 15, 454, 484)),
                          ('ref_07', 'painting_red_cap', (110, 73, 560, 522))):
        Image.open(os.path.join(R, ref + '.jpg')).convert('RGB').crop(box).save(os.path.join(P, out + '.png'))
    im = Image.open(os.path.join(R, 'ref_05.jpg')).convert('RGB')
    cut = remove(im, session=new_session('birefnet-general'))
    a = clean_alpha(cut.getchannel('A'))
    rgba = np.dstack([np.asarray(im), np.asarray(a)])
    H, W = a.size[1], a.size[0]
    M = cv2.getRotationMatrix2D((W / 2, H / 2), 38, 1.0)          # the shoe is held toe-down: level the sole
    c, s_ = abs(M[0, 0]), abs(M[0, 1])
    nW, nH = int(H * s_ + W * c), int(H * c + W * s_)
    M[0, 2] += nW / 2 - W / 2
    M[1, 2] += nH / 2 - H / 2
    r = cv2.warpAffine(rgba, M, (nW, nH), flags=cv2.INTER_LANCZOS4, borderValue=(0, 0, 0, 0))
    ys, xs = np.nonzero(r[..., 3] > 40)
    Image.fromarray(r[ys.min():ys.max() + 1, xs.min():xs.max() + 1]).save(os.path.join(P, 'sneaker_af1_sasuke.png'))


if __name__ == '__main__':
    import sys
    if 'v3' in sys.argv:
        v3()
        sys.exit()
    if 'cutouts' not in sys.argv:
        paintings()
        print('boards rows:', boards())
    print('sneaker gold', rembg_cut('IMG_2003_site_af1_gold.png', 'sneaker_af1_gold.png', box=(200, 820, 1050, 1760)))
    print('sneaker cartoon', rembg_cut('IMG_2004_site_af1_cartoon.png', 'sneaker_af1_cartoon.png', box=(40, 860, 1150, 1830)))
    print('pouch', rembg_cut('IMG_1995_post_pouch_scarface.png', 'pouch_scarface.png', box=(0, 392, 1179, 1370), column_fill=True))
    remove_dark_left('sneaker_af1_gold.png', 0.34)
    pouch = Image.open(os.path.join(P, 'pouch_scarface.png'))
    pouch.crop((0, 0, pouch.width, 551)).save(os.path.join(P, 'pouch_scarface.png'))   # the stool top below the pouch
    for f in sorted(os.listdir(P)):
        print(f, Image.open(os.path.join(P, f)).size)
