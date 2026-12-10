"""V4 — the premium cut: real 4K footage from start to finish (no 3D render).

    python3 code/compose_v4.py extract           # source frames of every shot -> compositing/v4/shots/
    python3 code/compose_v4.py frame 300,700     # check frames -> compositing/v4/check/
    python3 code/compose_v4.py film              # final/ (UHD master, UHD web, 1080 x 1920)

Timeline (seconds of the film, on the grid of the original New York soundtrack, plan.B):
   0.00 –  7.72  New York (V2 opening, 14 Pexels 4K clips, unchanged edit)
   7.72 – 16.78  the street: New York subway, the court (no face in frame)
  16.78 – 21.14  the studio: brush, palette knife (hands only)
  21.14 – 25.51  the gallery: SVR ART's works hung in a real gallery (code/gallery_v4.py)
  25.51 – 36.42  the works up close, custom sneakers, training, Paint-Boards, the pouch
  36.42 – 40.79  the site (capture)          40.79 – 44.00  signature
Every clip is played one source frame per film frame (no frame is invented): 24/25 fps clips run
slightly fast, the 60 fps clip runs at half speed (true slow motion).
The artworks, sneakers, boards and pouch are the files supplied by the artist, unchanged (scaled,
never redrawn): no colour change is applied to them, only light, grain and vignette.
"""
import glob
import math
import os
import subprocess
import sys

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import compose as C  # noqa: E402
import plan  # noqa: E402

# V4 opening: the two New York shots that showed passers-by (Times Square crowd 40154596, the crossing with
# a cyclist and a pedestrian 37692145) are replaced by shots without anyone in them. Same slots, same cuts.
plan.NY4K[10] = dict(t=plan.B(1, 3), clip='29934702', inp=0.50)            # Williamsburg Bridge signs, rain, night
plan.NY4K[12] = dict(t=plan.B(2, 1), clip='5834567', inp=0.60, nfr=8, freeze_flash=True)  # cab, Empire State: photo freeze
C.NYDIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'compositing', 'v4', 'ny4k')

ROOT, W, H, FPS, B, P = C.ROOT, C.W, C.H, C.FPS, plan.B, C.P
seg, ease_out, ease_io = C.seg, C.ease_out, C.ease_io
FOOT = os.path.join(ROOT, 'footage', 'pexels_v4')
SHOTDIR = os.path.join(ROOT, 'compositing', 'v4', 'shots')
GAL = os.path.join(ROOT, 'compositing', 'v4', 'gal')
PREP = os.path.join(ROOT, 'assets', 'prepared')
NFR = C.NFRAMES
MATCH = plan.MATCH_CUT          # 7.72: the brownstone whip tilt -> the subway
SITE_IN = B(16)
_cache = {}


def fr(t):
    return int(round(t * FPS))


# ------------------------------------------------------------------------------- the shot list ---
# key, film in, film out, Pexels id, source in-point (s), look, options
SHOTS = [
    ('subway_pass', MATCH, B(3, 2), '41378756', 2.60, 'street', dict(whip_in='v')),
    ('subway_elev', B(3, 2), B(4), '12312930', 16.25, 'street', {}),
    ('subway_platform', B(4), B(4, 2), '41378870', 4.50, 'street', dict(whip_out='h')),
    ('court_sky', B(4, 2), B(4, 3), '5275219', 4.45, 'court', dict(whip_in='h', push=0.03)),
    ('court_bounce', B(4, 3), B(5), '5275695', 0.40, 'court', {}),
    ('court_shot', B(5), B(6), '20521157', 4.66, 'court', dict(push=0.025, step=2)),
    ('court_rim', B(6), B(6, 2), '10397706', 0.55, 'court', {}),
    ('court_flare', B(6, 2), B(7), '5275089', 9.00, 'court', dict(whip_out='h', push=0.03)),
    ('studio_brush', B(7), B(7, 2), '5008996', 1.30, 'studio', dict(whip_in='h')),
    ('studio_stroke', B(7, 2), B(8), '10533418', 0.30, 'studio', {}),
    ('studio_knife', B(8), B(8, 2), '8347853', 0.20, 'studio', dict(dedup=1)),
    ('studio_teal', B(8, 2), (637 / FPS), '8347919', 32.00, 'studio', dict(dedup=1)),
    ('gallery', 637 / FPS, B(11), 'GAL', 0.0, 'gallery', {}),
    ('works', B(11), B(12), 'WORKS', 0.0, 'plate', {}),
    ('sneakers', B(12), B(13), 'SNEAKERS', 0.0, 'pack', {}),
    ('training', B(13), B(14), '8745115', 7.40, 'bw', dict(whip_out='h')),
    ('boards', B(14), B(15), 'BOARDS', 0.0, 'pack', dict(whip_in='h')),
    ('city_aerial', B(15), B(15, 2), '34155868', 24.00, 'street', dict(push=0.03, whip_out='h')),
    ('pouch', B(15, 2), SITE_IN, 'POUCH', 0.0, 'pack', dict(whip_in='h')),
]


def clip_path(pid):
    return (glob.glob(os.path.join(FOOT, 'pexels_%s_*.mp4' % pid)) +
            glob.glob(os.path.join(ROOT, 'footage', 'pexels_4k', 'pexels_%s_*.mp4' % pid)))[0]


def extract():
    """Source frames each shot needs (one per film frame), cropped to 2160 x 3840 (4096-high
    clips lose 128 px top and bottom; nothing is scaled up)."""
    for key, a, b, pid, inp, look, opt in SHOTS:
        if not pid.isdigit():
            continue
        n = fr(b) - fr(a) + 4
        d = os.path.join(SHOTDIR, key)
        if os.path.exists(os.path.join(d, '%03d.jpg' % (n - 1))):
            continue
        os.makedirs(d, exist_ok=True)
        clip = clip_path(pid)
        hh = int(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=height',
                                 '-of', 'csv=p=0', clip], capture_output=True, text=True).stdout.strip())
        vf = 'crop=2160:3840:0:%d' % ((hh - 3840) // 2) if hh != 3840 else 'null'
        if opt.get('step'):
            # 20521157 is 30 fps footage with every frame doubled in a 60 fps file: keep one of
            # each pair (real speed, no duplicated or interpolated frames)
            vf = "select='not(mod(n\\,%d))'," % opt['step'] + vf + ',setpts=N/FRAME_RATE/TB'
        if opt.get('dedup'):
            # 8347853 / 8347919: 25 fps footage padded to 29.97 by repeating every 5th frame
            vf = 'mpdecimate,' + vf + ',setpts=N/FRAME_RATE/TB'
        subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-ss', '%.3f' % inp, '-i', clip, '-fps_mode', 'passthrough', '-frames:v', str(n),
                        '-vf', vf, '-q:v', '1', '-qmin', '1', '-start_number', '0', os.path.join(d, '%03d.jpg')], check=True)
        print('extracted', key, n, flush=True)


def shot_at(t):
    for s in SHOTS:
        if s[1] - 1e-6 <= t < s[2] - 1e-6:
            return s
    return None


def src_frame(key, i):
    d = os.path.join(SHOTDIR, key)
    cnt = _cache.get(('n', key))
    if cnt is None:
        cnt = _cache[('n', key)] = len(glob.glob(os.path.join(d, '*.jpg')))
    return Image.open(os.path.join(d, '%03d.jpg' % min(i, cnt - 1))).convert('RGB')


# ----------------------------------------------------------------------------------- the looks ---
def look(img, name):
    if name in ('street', 'court'):
        return C.glow(C.grade(img, warm=0.32, contrast=1.08, sat=0.9, lift=0.006, cool_shadows=0.55), amount=0.12)
    if name == 'studio':
        return C.glow(C.grade(img, warm=0.22, contrast=1.06, sat=0.95, lift=0.004), amount=0.08)
    if name == 'gallery':
        return C.grade(img, contrast=1.04)
    if name == 'bw':
        g = img.convert('L').convert('RGB')
        return C.glow(C.grade(g, contrast=1.22, lift=0.01), amount=0.14, thresh=0.7)
    return img


def dblur(img, length, axis):
    """Directional (whip) blur, length in px."""
    k = int(length) | 1
    if k < 3:
        return img
    a = np.asarray(img)
    a = cv2.blur(a, (k, 1) if axis == 'h' else (1, k))
    return Image.fromarray(a)


# ------------------------------------------------------------------- the 2D sets (artist's files) ---
def rgba(name):
    k = ('img', name)
    if k not in _cache:
        _cache[k] = Image.open(os.path.join(PREP, name + '.png')).convert('RGBA')
    return _cache[k]


def gallery_wall():
    """Warm white wall lit from above (as the gallery plate)."""
    if 'wall' not in _cache:
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        r = np.sqrt(((xx - W * 0.5) / (W * 0.75)) ** 2 + ((yy - H * 0.30) / (H * 0.55)) ** 2)
        lum = 0.95 - 0.30 * np.clip(r, 0, 1.4) ** 1.7
        base = np.array([231, 232, 229], np.float32) / 255
        a = lum[..., None] * base[None, None] * 255
        a += np.random.default_rng(5).normal(0, 0.9, (H, W, 1)).astype(np.float32)
        _cache['wall'] = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    return _cache['wall']


def dark_set(spot_y=0.36):
    k = ('dark', spot_y)
    if k not in _cache:
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        r = np.sqrt(((xx - W * 0.5) / (W * 0.62)) ** 2 + ((yy - H * spot_y) / (H * 0.40)) ** 2)
        lum = 0.020 + 0.115 * np.clip(1 - r, 0, 1) ** 1.6
        a = lum[..., None] * np.array([1.0, 0.98, 0.95], np.float32) * 255
        a += np.random.default_rng(7).normal(0, 0.8, (H, W, 1)).astype(np.float32)
        _cache[k] = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    return _cache[k]


def framed_work(name, height):
    """The painting, unchanged, in a thin black frame; height in output px (never > 1.25x native)."""
    k = ('fw', name, height)
    if k in _cache:
        return _cache[k]
    im = Image.open(os.path.join(PREP, name + '.png')).convert('RGB')
    b = max(2, int(round(0.022 * height)))
    ih = height - 2 * b
    iw = int(round(im.width * ih / im.height))
    out = Image.new('RGB', (iw + 2 * b, height), (16, 16, 16))
    out.paste(im.resize((iw, ih), Image.LANCZOS), (b, b))
    _cache[k] = out
    return out


def paste_shadow(canvas, box, blur, dy, opacity):
    x0, y0, x1, y1 = box
    m = Image.new('L', canvas.size, 0)
    ImageDraw.Draw(m).rectangle((x0, y0 + dy, x1, y1 + dy), fill=int(255 * opacity))
    m = m.filter(ImageFilter.GaussianBlur(blur))
    canvas.paste((0, 0, 0), (0, 0), m)


def zoom(img, z, cy=0.5):
    if z <= 1.0001:
        return img
    w, h = W / z, H / z
    x0 = (W - w) / 2
    y0 = (H - h) * cy
    return img.resize((W, H), Image.LANCZOS, box=(x0, y0, x0 + w, y0 + h))


WORKS = [('painting_sheet_music_bandana', 1300), ('painting_braids', 1500), ('painting_smoking_profile', 1640)]


def set_works(t, a, b):
    """Three works up close, one per 2/3 bar, each on the gallery wall under its light."""
    n = len(WORKS)
    k = min(int((t - a) / ((b - a) / n)), n - 1)
    t0 = a + k * (b - a) / n
    name, hh = WORKS[k]
    img = gallery_wall().copy()
    wk = framed_work(name, hh)
    x0, y0 = (W - wk.width) // 2, int(H * 0.40 - wk.height / 2)
    paste_shadow(img, (x0, y0, x0 + wk.width, y0 + wk.height), P(20), P(14), 0.35)
    img.paste(wk, (x0, y0))
    u = seg(t, t0, t0 + (b - a) / n)
    return zoom(img, 1.0 + 0.045 * ease_io(u), cy=0.40)


def shoe_card(img, name, width, cx, cy, alpha=1.0):
    sh = rgba(name)
    w = width
    h = int(sh.height * w / sh.width)
    im = sh.resize((w, h), Image.LANCZOS)
    x0, y0 = int(cx - w / 2), int(cy - h / 2)
    # contact shadow + soft floor reflection
    m = Image.new('L', img.size, 0)
    ImageDraw.Draw(m).ellipse((x0 + w * 0.06, y0 + h * 0.90, x0 + w * 0.94, y0 + h * 1.04), fill=int(200 * alpha))
    img.paste((0, 0, 0), (0, 0), m.filter(ImageFilter.GaussianBlur(P(18))))
    refl = im.transpose(Image.FLIP_TOP_BOTTOM)
    ra = np.asarray(refl.getchannel('A')).astype(np.float32)
    fade = np.clip(1 - np.linspace(0, 1, h) / 0.45, 0, 1)[:, None] * 0.16 * alpha
    refl.putalpha(Image.fromarray((ra * fade).astype(np.uint8)))
    img.paste(refl, (x0, y0 + h - P(6)), refl)
    if alpha < 1:
        im = im.copy()
        im.putalpha(im.getchannel('A').point(lambda v: int(v * alpha)))
    img.paste(im, (x0, y0), im)


def set_sneakers(t, a, b):
    mid = a + (b - a) / 2
    img = dark_set(0.40).copy()
    if t < mid:
        u = seg(t, a, mid)
        shoe_card(img, 'sneaker_af1_sasuke', P(560), W / 2, H * 0.42)
    else:
        u = seg(t, mid, b)
        shoe_card(img, 'sneaker_af1_cartoon', P(540), W / 2, H * 0.42)
    return zoom(img, 1.0 + 0.05 * ease_io(u), cy=0.42)


def set_boards(t, a, b):
    img = dark_set(0.42).copy()
    names = ['board_0%d' % i for i in range(1, 6)]
    gap = P(14)
    hs = [rgba(n).height for n in names]
    total = sum(hs) + gap * 4
    y = int(H * 0.42 - total / 2)
    for i, n in enumerate(names):
        bd = rgba(n)
        ti = a + i * BEAT_H
        u = ease_out(seg(t, ti, ti + 0.28))
        if u > 0:
            side = -1 if i % 2 == 0 else 1
            x = int((W - bd.width) / 2 + side * (1 - u) * W * 0.9)
            img.paste((0, 0, 0), (0, 0), _shadow_mask(bd, x, y))
            img.paste(bd, (x, y), bd)
        y += bd.height + gap
    return img


BEAT_H = plan.BEAT / 2


def _shadow_mask(im, x, y):
    m = Image.new('L', (W, H), 0)
    m.paste(im.getchannel('A').point(lambda v: int(v * 0.6)), (x, y + P(10)))
    return m.filter(ImageFilter.GaussianBlur(P(10)))


def set_pouch(t, a, b):
    img = dark_set(0.40).copy()
    k = ('pouch', W)
    if k not in _cache:   # 1.25x native at most in the UHD master (as the framed works)
        src = rgba('pouch_scarface').copy()
        # the cut-out kept a wedge of the wooden table (left of x 80, below y 541): make it
        # transparent. Only alpha changes; the pouch's own pixels are untouched.
        al = np.array(src.getchannel('A'), np.float32)
        xx = np.arange(src.width)[None, :]
        yy = np.arange(src.height)[:, None]
        keep = np.clip((xx - 79) / 2.0, 0, 1) * np.clip((541 - yy) / 2.0, 0, 1)
        src.putalpha(Image.fromarray((al * keep).astype(np.uint8)))
        sc = 1.25 * W / 2160
        _cache[k] = src.resize((int(src.width * sc), int(src.height * sc)), Image.LANCZOS)
    pc = _cache[k]
    u = ease_out(seg(t, a, a + 0.3))
    x = (W - pc.width) // 2
    y = int(H * 0.42 - pc.height / 2 + (1 - u) * P(60))
    img.paste((0, 0, 0), (0, 0), _shadow_mask(pc, x, y))
    if u < 1:
        pc = pc.copy()
        pc.putalpha(pc.getchannel('A').point(lambda v: int(v * u)))
    img.paste(pc, (x, y), pc)
    return zoom(img, 1.0 + 0.04 * ease_io(seg(t, a, b)), cy=0.42)


# ------------------------------------------------------------------------------------- frames ---
def frame_shot(t):
    s = shot_at(t)
    key, a, b, pid, inp, lk, opt = s
    i = fr(t) - fr(a)
    if pid == 'GAL':
        img = Image.open(os.path.join(GAL, 'g%03d.jpg' % min(20 + i, 147))).convert('RGB')
    elif pid == 'WORKS':
        return set_works(t, a, b)
    elif pid == 'SNEAKERS':
        return set_sneakers(t, a, b)
    elif pid == 'BOARDS':
        return set_boards(t, a, b)
    elif pid == 'POUCH':
        return set_pouch(t, a, b)
    else:
        img = src_frame(key, i)
    if opt.get('push'):
        img = zoom(img, 1.0 + opt['push'] * seg(t, a, b))
    img = look(img, lk)
    # whip transitions: the last / first 4 frames of a cut blur in the direction of the move
    if opt.get('whip_out'):
        w = seg(t, b - 4.5 / FPS, b)
        if w > 0:
            img = dblur(img, P(6 + 260 * w ** 2), opt['whip_out'])
    if opt.get('whip_in'):
        w = 1 - seg(t, a, a + 4.5 / FPS)
        if w > 0:
            img = dblur(img, P(6 + 260 * w ** 2), opt['whip_in'])
    return img


# ------------------------------------------------------------------------- type (safe zones) ---
# Instagram Reels: nothing important in the top 250 px or the bottom 420 px (of 1920), nor in the
# right-hand 140 px (buttons). Every word below sits inside x 54..940, y 280..1480 (1080 units).
def chapter(img, t):
    chapters = [(B(0), MATCH - 0.3, '01', 'NEW YORK'), (MATCH + 0.2, B(7) - 0.2, '02', 'THE STREET'),
                (B(7, 0.3), B(9) - 0.2, '03', 'THE STUDIO'), (B(9, 0.3), B(12) - 0.2, '04', 'THE GALLERY'),
                (B(12, 0.3), B(13) - 0.15, '05', 'CUSTOM SNEAKERS'), (B(14, 0.3), B(15) - 0.15, '06', 'PAINT—BOARDS'),
                (SITE_IN + 0.3, plan.SIGN_IN - 0.15, '07', 'THE WEBSITE')]
    d = ImageDraw.Draw(img)
    for a, b, num, name in chapters:
        if a <= t < b:
            s = '%s — %s' % (num, name)
            n = int(len(s) * seg(t, a, a + 0.35))
            out = seg(t, b - 0.12, b)
            col = tuple(int(c * (1 - out)) for c in C.PAPER)
            y = P(286)
            d.ellipse((P(54), y + P(6), P(68), y + P(20)), fill=C.SIGNAL if (int(t * 2) % 2 == 0 or n < len(s)) else (120, 30, 18))
            d.text((P(82), y), s[:n], font=C.font(C.MONO, P(26)), fill=col)
    return img


def words(img, t, groups, y, size=230, col=None, dark=False):
    for wl, end in groups:
        if not (wl[0][1] <= t < end):
            continue
        cur = [w for w in wl if w[1] <= t][-1]
        u = ease_out(seg(t, cur[1], cur[1] + 0.16))
        out = seg(t, end - 0.1, end)
        f = C.font(C.ARCHIVO, P(size))
        lh = P(size * 1.2)
        lay = Image.new('L', (W, lh), 0)
        ImageDraw.Draw(lay).text((P(54), lh * (1 - u) + P(8) + lh * out), cur[0], font=f, fill=255)
        yy = P(y)
        shadow = lay.filter(ImageFilter.GaussianBlur(P(14))).point(lambda v: int(v * 0.45))
        img.paste(Image.new('RGB', (W, lh), (0, 0, 0)), (0, yy + P(6)), shadow)
        img.paste(Image.new('RGB', (W, lh), col or C.PAPER), (0, yy), lay)
        ImageDraw.Draw(img).rectangle((P(54), yy + lh, P(54) + int(P(300) * (1 - out)), yy + lh + P(6)), fill=C.SIGNAL)
    return img


def overlays(img, t):
    img = words(img, t, [([('A', B(0)), ('STREET', B(0, 1)), ('OF', B(0, 2)), ('ART.', B(0, 3))], B(1) - 0.05)], 1150)
    img = words(img, t, [([('WEAR', B(12, 0.1)), ('THE', B(12, 1)), ('ART.', B(12, 2))], B(12, 3.6))], 1120)
    img = words(img, t, [([('PAINT—', B(14, 0.1)), ('BOARDS', B(14, 1))], B(14, 3.6))], 1150, size=200)
    # gallery: the site's own line, in its Bodoni italic, low on the wall
    a, b = B(9, 1.0), B(10, 3.5)
    if a <= t < b:
        u = ease_out(seg(t, a, a + 0.5)) * (1 - seg(t, b - 0.25, b))
        lay = Image.new('L', (W, P(140)), 0)
        ImageDraw.Draw(lay).text((W / 2, P(70)), 'Faces the street already knows.', font=C.font(C.BODONI, P(62)), fill=int(255 * u), anchor='mm')
        img.paste(Image.new('RGB', (W, P(140)), (30, 28, 26)), (0, P(1330)), lay)
    return chapter(img, t)


# -------------------------------------------------------------------------------------- frame ---
def frame(f):
    t = f / FPS
    if t < MATCH - 0.02:
        img = C.look_ny(C.frame_ny(t))
        g = 0.018
    elif t < MATCH + 0.04:                     # whip tilt (vertical blur) -> subway, inside the blur
        a = C.look_ny(C.frame_ny(min(t, 7.75)))
        b = frame_shot(max(t, MATCH))
        img = Image.blend(a, b, seg(t, MATCH - 0.02, MATCH + 0.04))
        g = 0.02
    elif t < SITE_IN:
        img = frame_shot(t)
        g = 0.022
    elif t < plan.SIGN_IN:
        img = C.frame_site(t)
        z = 1.0 + 0.08 * (1 - ease_out(seg(t, SITE_IN, SITE_IN + 0.35)))
        img = zoom(img, z, cy=0.35)
        g = 0.016
    else:
        img = C.signature(t)
        g = 0.02
    if plan.SIGN_IN - 0.25 < t < plan.SIGN_IN:
        img = Image.blend(img, Image.new('RGB', (W, H), C.PAPER), seg(t, plan.SIGN_IN - 0.25, plan.SIGN_IN) ** 2)
    if t < plan.SIGN_IN:
        img = overlays(img, t)
    for bt in (B(1), B(2), B(5), B(7), B(9), B(12), B(14), B(16)):     # exposure pop on key downbeats
        if 0 <= t - bt < 0.15:
            img = C.bloom(img, math.exp(-(t - bt) * 24))
    return C.finish(img, t, g)


def _work(f):
    return np.asarray(frame(f)).tobytes()


AUDIO = os.path.join(ROOT, 'compositing', 'v4', 'mix_v4.wav')


def film(frames=None):
    import multiprocessing as mp
    C.prepare_ny()
    frames = frames or list(range(NFR))
    fin = lambda n: os.path.join(ROOT, 'final', n)
    outs = [(None, C.OUTPUTS['master'], fin('SVR_ART_A_STREET_OF_ART_2160x3840_30fps_V4_MASTER_HEVC.mp4')),
            ('scale=1080:1920:flags=lanczos', ['-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p',
                                               '-profile:v', 'high', '-maxrate', '15M', '-bufsize', '30M'],
             fin('SVR_ART_A_STREET_OF_ART_1080x1920_30fps_V4.mp4'))]
    n = len(outs)
    fc = '[0:v]split=%d%s' % (n, ''.join('[s%d]' % k for k in range(n)))
    for k, (flt, _, _) in enumerate(outs):
        fc += ';[s%d]%s[v%d]' % (k, flt or 'null', k)
    cmd = ['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % (W, H), '-r', str(FPS), '-i', '-',
           '-i', AUDIO, '-filter_complex', fc]
    for k, (_, venc, out) in enumerate(outs):
        cmd += ['-map', '[v%d]' % k, '-map', '1:a', *venc, '-color_primaries', 'bt709', '-color_trc', 'bt709',
                '-colorspace', 'bt709', '-c:a', 'aac', '-b:a', '320k', '-movflags', '+faststart', '-shortest', out]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    workers = int(os.environ.get('WORKERS', '4'))
    with mp.Pool(workers) as pool:
        for k in range(0, len(frames), workers * 2):
            for buf in pool.map(_work, frames[k:k + workers * 2]):
                p.stdin.write(buf)
            print('\r%d/%d' % (min(k + workers * 2, len(frames)), len(frames)), end='', flush=True)
    p.stdin.close()
    p.wait()
    print('\n', [o[2] for o in outs])


def film_patch(redo):
    """Re-renders only the frames in `redo`; every other frame is taken from the existing UHD master
    (decoded once), so a local fix does not regenerate the whole film. Both outputs are rewritten."""
    import multiprocessing as mp
    C.prepare_ny()
    fin = lambda n: os.path.join(ROOT, 'final', n)
    master = fin('SVR_ART_A_STREET_OF_ART_2160x3840_30fps_V4_MASTER_HEVC.mp4')
    prev = master.replace('.mp4', '_prev.mp4')
    os.replace(master, prev)
    with mp.Pool(int(os.environ.get('WORKERS', '4'))) as pool:
        fresh = dict(zip(redo, pool.map(_work, redo)))
    print('re-rendered', len(fresh), 'frames', flush=True)
    outs = [(None, C.OUTPUTS['master'], master),
            ('scale=1080:1920:flags=lanczos', ['-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p',
                                               '-profile:v', 'high', '-maxrate', '15M', '-bufsize', '30M'],
             fin('SVR_ART_A_STREET_OF_ART_1080x1920_30fps_V4.mp4'))]
    fc = '[0:v]split=2[s0][s1]' + ''.join(';[s%d]%s[v%d]' % (k, o[0] or 'null', k) for k, o in enumerate(outs))
    cmd = ['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % (W, H), '-r', str(FPS), '-i', '-',
           '-i', AUDIO, '-filter_complex', fc]
    for k, (_, venc, out) in enumerate(outs):
        cmd += ['-map', '[v%d]' % k, '-map', '1:a', *venc, '-color_primaries', 'bt709', '-color_trc', 'bt709',
                '-colorspace', 'bt709', '-c:a', 'aac', '-b:a', '320k', '-movflags', '+faststart', '-shortest', out]
    dec = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', prev, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
                           stdout=subprocess.PIPE)
    enc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    size = W * H * 3
    for f in range(NFR):
        buf = dec.stdout.read(size)
        assert len(buf) == size, f
        enc.stdin.write(fresh.get(f, buf))
        if f % 60 == 0:
            print('\r%d/%d' % (f, NFR), end='', flush=True)
    enc.stdin.close()
    enc.wait()
    dec.wait()
    print('\n', [o[2] for o in outs])


if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'extract':
        extract()
    elif cmd == 'frame':
        C.prepare_ny()
        d = os.path.join(ROOT, 'compositing', 'v4', 'check')
        os.makedirs(d, exist_ok=True)
        for f in sys.argv[2].split(','):
            frame(int(f)).save(os.path.join(d, 'c%05d.jpg' % int(f)), quality=92)
    elif cmd == 'film':
        film()
    elif cmd == 'patch':
        a, b = map(int, sys.argv[2].split('-'))
        film_patch(list(range(a, b + 1)))
