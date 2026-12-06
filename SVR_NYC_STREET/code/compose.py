"""Final compositing: real New York footage + Blender renders + site capture + type + signature.

    python3 code/compose.py frame 240            # one frame -> compositing/check/
    python3 code/compose.py film [--preview]     # final/SVR_ART_A_STREET_OF_ART_1080x1920_30fps.mp4

1080 x 1920, 30 fps, 44.0 s (1320 frames). Picture sources:
  0.00 – 7.75  footage/New_York_SANS_INTERFACE (Jules Tinet), cut on the beats, native speed
               (no frame duplicated or interpolated; a shot shorter than its beat freezes with a flash)
  7.70 –37.07  renders/SH1, renders/SH2 (Blender EEVEE, 1350 x 2400 downsampled) — match cut at 7.72
 36.9  –40.79  compositing/site (Playwright capture of the site, frame by frame)
 40.79 –44.00  signature
Grade: the footage is kept as graded by its author; the 3D street is matched to it (black level,
warm highlights); the artworks get no colour grade, only a neutral contrast, vignette and grain.
"""
import math
import os
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..'))
sys.path.insert(0, HERE)
import plan  # noqa: E402

W, H = 1080, 1920
FPS = plan.FPS
B = plan.B
NFRAMES = int(round(plan.DURATION * FPS))
FOOT = os.path.join(ROOT, 'footage', 'New_York_SANS_INTERFACE_790x512_30fps.mov')
FONT = os.path.join(ROOT, 'assets', 'fonts')
COAL, PAPER, SIGNAL, INK, GREY = (11, 11, 11), (237, 232, 222), (255, 59, 29), (20, 19, 16), (140, 139, 134)

_cache = {}


def font(name, size):
    k = (name, size)
    if k not in _cache:
        _cache[k] = ImageFont.truetype(os.path.join(FONT, name), size)
    return _cache[k]


ARCHIVO, ARCHIVO_R, MONO, BODONI = 'Archivo-Condensed62-W850.ttf', 'Archivo-W500.ttf', 'GeistMono-W500.ttf', 'BodoniModa-Italic-Opsz96.ttf'


def clamp(x, a=0.0, b=1.0):
    return a if x < a else b if x > b else x


def seg(t, a, b):
    return clamp((t - a) / (b - a)) if b > a else float(t >= b)


def ease_out(x):
    return 1 - (1 - clamp(x)) ** 3


def ease_io(x):
    x = clamp(x)
    return 4 * x ** 3 if x < 0.5 else 1 - (-2 * x + 2) ** 3 / 2


# ------------------------------------------------------------------------------------ footage ---
def footage():
    if 'foot' not in _cache:
        npy = os.path.join(ROOT, 'compositing', 'cache_footage.npy')
        if not os.path.exists(npy):
            raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', FOOT, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
                                 capture_output=True, check=True).stdout
            np.save(npy, np.frombuffer(raw, np.uint8).reshape(-1, 512, 790, 3))
        _cache['foot'] = np.load(npy, mmap_mode='r')
    return _cache['foot']


def src_frame(i):
    return Image.fromarray(np.array(footage()[i]))


def ny_entry(t):
    cur = None
    for k, n in enumerate(plan.NY):
        if n['t'] <= t + 1e-6:
            cur = k
    return cur


def vertical(img, cx, zoom=1.0, dy=0.0):
    """9:16 crop of the 790 x 512 frame around cx, upscaled (Lanczos) to 1080 x 1920."""
    h = 512 / zoom
    w = h * 9 / 16
    x0 = clamp(cx - w / 2, 0, 790 - w)
    y0 = clamp((512 - h) / 2 + dy, 0, 512 - h)
    return img.resize((W, H), Image.LANCZOS, box=(x0, y0, x0 + w, y0 + h))


def frame_ny(t):
    k = ny_entry(t)
    n = plan.NY[k]
    if n.get('mode') == 'tri':
        return triptych(t)
    i = int(round((t - n['t']) * FPS))
    held = i >= len(n['src'])
    src = src_frame(n['src'][min(i, len(n['src']) - 1)])
    nxt = plan.NY[k + 1]['t'] if k + 1 < len(plan.NY) else plan.MATCH_CUT
    u = seg(t, n['t'], nxt)
    img = vertical(src, n['cx'], zoom=1.0 + 0.05 * u)          # slow push-in, editorial
    if n.get('whip'):
        # the last frames tilt down fast: vertical motion blur grows (the 3D takes over the same move)
        w = seg(t, 7.58, 7.76)
        if w > 0:
            img = vblur(img, int(4 + 160 * w ** 2), offset=int(60 * w ** 2))
    if held and n.get('freeze_flash'):
        img = shutter(img, t - (n['t'] + len(n['src']) / FPS))
    return img


def vblur(img, length, offset=0):
    """Directional (vertical) motion blur: average of shifted copies."""
    a = np.asarray(img).astype(np.float32)
    acc = np.zeros_like(a)
    n = 12
    for k in range(n):
        d = int(offset + (k / (n - 1) - 0.5) * length)
        acc += np.roll(a, -d, axis=0)
    return Image.fromarray(np.clip(acc / n, 0, 255).astype(np.uint8))


def shutter(img, dt):
    """Photo freeze: white flash, then the frame held, slightly desaturated, with a thin frame line."""
    a = np.asarray(img).astype(np.float32)
    g = a.mean(2, keepdims=True)
    a = a * 0.75 + g * 0.25
    fl = math.exp(-dt * 14)
    a = a * (1 - fl) + 255 * fl
    out = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(out)
    m = 54
    d.rectangle((m, m + 150, W - m, H - m - 150), outline=PAPER, width=3)
    d.text((m + 6, H - m - 140), 'NEW YORK — %s' % tc(dt + 6.675), font=font(MONO, 26), fill=PAPER)
    return out


def tc(t):
    f = int(t * FPS)
    return '00:00:%02d:%02d' % (f // FPS, f % FPS)


def triptych(t):
    """Pickup: three 16:9 bands stacked, each appears on its beat; native scale x1.37."""
    img = Image.new('RGB', (W, H), COAL)
    bh, gap = 600, 30
    y0 = (H - 3 * bh - 2 * gap) // 2
    for n in plan.NY[:3]:
        if t < n['t']:
            continue
        i = min(int(round((t - n['t']) * FPS)), len(n['src']) - 1)
        fr = src_frame(n['src'][i])
        ch = 790 * bh / W
        band = fr.resize((W, bh), Image.LANCZOS, box=(0, (512 - ch) / 2, 790, (512 + ch) / 2))
        k = ease_out(seg(t, n['t'], n['t'] + 0.18))
        wide = int(W * k)
        y = y0 + n['band'] * (bh + gap)
        img.paste(band.crop((0, 0, max(1, wide), bh)), (0, y))
        fl = math.exp(-(t - n['t']) * 16)
        if fl > 0.02:
            white = Image.new('RGB', (max(1, wide), bh), (255, 255, 255))
            img.paste(Image.blend(band.crop((0, 0, max(1, wide), bh)), white, fl * 0.85), (0, y))
    d = ImageDraw.Draw(img)
    a = seg(t, 0.15, 0.45)
    if a > 0:
        d.text((54, y0 - 26 - 12), 'NEW YORK CITY', font=font(MONO, 26), fill=tuple(int(c * a) for c in PAPER))
        d.text((W - 54, y0 - 26 - 12), '40.7128° N   74.0060° W', font=font(MONO, 26), fill=tuple(int(c * a) for c in GREY), anchor='ra')
    return img


# ------------------------------------------------------------------------------------- renders ---
def _load_render(shot, f):
    p = os.path.join(ROOT, 'renders', shot, 'f%05d.png' % f)
    if not os.path.exists(p):
        return None
    try:
        im = Image.open(p).convert('RGB')
    except Exception:
        return None
    return im.resize((W, H), Image.LANCZOS) if im.size != (W, H) else im


def _inbetween(A, B, t):
    """Frame at fraction t between two rendered frames: optical flow both ways (DIS, half
    resolution), backward warps blended. Plain cross-fade if OpenCV is missing."""
    try:
        import cv2
    except ImportError:
        return Image.blend(A, B, t)
    a, b = np.asarray(A), np.asarray(B)
    s = 0.5
    ga = cv2.cvtColor(cv2.resize(a, None, fx=s, fy=s, interpolation=cv2.INTER_AREA), cv2.COLOR_RGB2GRAY)
    gb = cv2.cvtColor(cv2.resize(b, None, fx=s, fy=s, interpolation=cv2.INTER_AREA), cv2.COLOR_RGB2GRAY)
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    fab = cv2.resize(dis.calc(ga, gb, None), (W, H)) / s
    fba = cv2.resize(dis.calc(gb, ga, None), (W, H)) / s
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    wa = cv2.remap(a, xx - t * fab[..., 0], yy - t * fab[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    wb = cv2.remap(b, xx - (1 - t) * fba[..., 0], yy - (1 - t) * fba[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    out = wa.astype(np.float32) * (1 - t) + wb.astype(np.float32) * t
    return Image.fromarray(np.clip(out + 0.5, 0, 255).astype(np.uint8))


def render(shot, f):
    """Rendered frame; a frame not rendered (yet) is rebuilt from the nearest rendered frames of the
    same shot on each side (motion-compensated in-between)."""
    im = _load_render(shot, f)
    if im is not None:
        return im
    t0, t1 = (int(round(x * FPS)) for x in plan.SHOTS[shot])
    a = b = None
    for g in range(f - 1, max(t0, f - 12) - 1, -1):
        a = _load_render(shot, g)
        if a is not None:
            break
    for h in range(f + 1, min(t1, f + 12) + 1):
        b = _load_render(shot, h)
        if b is not None:
            break
    if a is None or b is None:
        return a or b or nearest_render(shot, f)
    return _inbetween(a, b, (f - g) / (h - g))


def nearest_render(shot, f):
    """Preview while the renders are in progress: the nearest final frame, or else the nearest
    previz still of the same shot (renders/previz)."""
    t0, t1 = (round(x * FPS) for x in plan.SHOTS[shot])
    best, bd = None, 10 ** 9
    for d in range(0, 4):
        for g in (f - d, f + d):
            if os.path.exists(os.path.join(ROOT, 'renders', shot, 'f%05d.png' % g)):
                return render(shot, g)
    pv = os.path.join(ROOT, 'renders', 'previz')
    for name in os.listdir(pv):
        g = int(name[1:6])
        if t0 <= g <= t1 and abs(g - f) < bd:
            best, bd = os.path.join(pv, name), abs(g - f)
    for g in range(t0, t1 + 1):
        if os.path.exists(os.path.join(ROOT, 'renders', shot, 'f%05d.png' % g)) and abs(g - f) < bd:
            best, bd = os.path.join(ROOT, 'renders', shot, 'f%05d.png' % g), abs(g - f)
    if best is None:
        return Image.new('RGB', (W, H), (40, 40, 40))
    return Image.open(best).convert('RGB').resize((W, H), Image.LANCZOS)


def frame_3d(t, preview=False):
    f = int(round(t * FPS))
    get = nearest_render if preview else render
    x0, x1 = plan.WHIP_OUT - 0.02, plan.WHIP_OUT + 0.06    # whip SH1 -> SH2, mixed at the blur peak
    if t < x0:
        img = get('SH1', f)
    elif t > x1:
        img = get('SH2', f)
    else:
        a, b = get('SH1', f), get('SH2', f)
        img = Image.blend(a, b, seg(t, x0, x1))
    return img


def grade(img, warm=0.0, lift=0.0, contrast=1.0, sat=1.0):
    a = np.asarray(img).astype(np.float32) / 255
    if contrast != 1.0:
        a = 0.5 + (a - 0.5) * contrast
        a = np.clip(a, 0, 1)
        a = a * a * (3 - 2 * a) * (contrast - 1) / 2 + a * (1 - (contrast - 1) / 2)
    if warm:
        lum = a.mean(2, keepdims=True)
        a = a + warm * lum * np.array([0.06, 0.015, -0.05]) + warm * (1 - lum) * np.array([-0.01, 0.0, 0.015])
    if sat != 1.0:
        g = a.mean(2, keepdims=True)
        a = g + (a - g) * sat
    if lift:
        a = lift + a * (1 - lift)
    return Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))


def glow(img, amount=0.22, thresh=0.80, radius=28):
    a = np.asarray(img).astype(np.float32) / 255
    hi = np.clip((a - thresh) / (1 - thresh), 0, 1)
    hb = np.asarray(Image.fromarray((hi * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(radius))).astype(np.float32) / 255
    return Image.fromarray((np.clip(a + amount * hb, 0, 1) * 255).astype(np.uint8))


def look_3d(img, t):
    """Street: matched to the footage (lifted warm blacks, warm highlights). Interiors: neutral."""
    store = B(4, 3.6) <= t < plan.WHIP_OUT
    gallery = t >= plan.GALLERY_DOOR
    if gallery:
        return glow(grade(img, contrast=1.04), amount=0.10)
    if store:
        return glow(grade(img, warm=0.25, contrast=1.06, lift=0.012), amount=0.30)
    return glow(grade(img, warm=0.9, contrast=1.08, lift=0.03, sat=0.92), amount=0.22)


# ---------------------------------------------------------------------------------------- site ---
SITE = os.path.join(ROOT, 'compositing', 'site')
SITE_T0 = B(16, 1.0)            # the 3D screen fills the frame -> the capture takes over


def frame_site(t):
    n = len([f for f in os.listdir(SITE) if f.endswith('.png')])
    i = int(clamp((t - SITE_T0) * FPS, 0, n - 1))
    img = Image.open(os.path.join(SITE, 's%04d.png' % i)).convert('RGB')
    # editorial push-ins on the beats (the page itself is untouched)
    z = 1.0
    for k, bt in enumerate((B(17), B(17, 2))):
        z += 0.06 * ease_out(seg(t, bt, bt + 0.35))
    if z > 1.0:
        w, h = W / z, H / z
        img = img.resize((W, H), Image.LANCZOS, box=((W - w) / 2, (H - h) * 0.35, (W - w) / 2 + w, (H - h) * 0.35 + h))
    return img


# ----------------------------------------------------------------------------------- signature ---
def logo(width):
    """The artist's logo: grey oval + the letters file, as on the site."""
    k = ('logo', width)
    if k in _cache:
        return _cache[k]
    hgt = int(width * 768 / 1627)
    ov = Image.new('RGBA', (width * 2, hgt * 2), (0, 0, 0, 0))
    ImageDraw.Draw(ov).ellipse((0, 0, width * 2 - 1, hgt * 2 - 1), fill=(131, 131, 131, 255))
    ov = ov.resize((width, hgt), Image.LANCZOS)
    let = Image.open(os.path.join(ROOT, 'assets', 'originals', 'svr-logo-letters.webp')).convert('RGBA')
    lw = int(width * 0.80)
    let = let.resize((lw, int(lw * let.height / let.width)), Image.LANCZOS)
    ov.alpha_composite(let, ((width - lw) // 2, (hgt - let.height) // 2))
    _cache[k] = ov
    return ov


def signature(t):
    t0 = plan.SIGN_IN
    img = Image.new('RGB', (W, H), PAPER)
    d = ImageDraw.Draw(img)
    # logo drops in, snaps on the final hit
    k = ease_out(seg(t, t0 + 0.05, t0 + 0.6))
    hit = plan.FINAL_HIT
    snap = 1.0 + 0.06 * math.exp(-max(0, t - hit) * 9) * (t >= hit)
    lw = int(560 * (0.92 + 0.08 * k) * snap)
    lg = logo(lw)
    if k > 0:
        a = lg.copy()
        a.putalpha(a.getchannel('A').point(lambda v: int(v * k)))
        img.paste(a, ((W - lg.width) // 2, int(640 - lg.height / 2 + 30 * (1 - k))), a)
    # A STREET OF ART: word by word on the beats
    words = [('A STREET', B(18, 1)), ('OF ART', B(18, 2))]
    y = 1000
    for wtxt, bt in words:
        u = ease_out(seg(t, bt, bt + 0.3))
        if u > 0:
            f = font(ARCHIVO, 150)
            tw = d.textlength(wtxt, font=f)
            lay = Image.new('L', (W, 170), 0)
            ImageDraw.Draw(lay).text(((W - tw) / 2, 170 * (1 - u)), wtxt, font=f, fill=255)
            img.paste(Image.new('RGB', (W, 170), INK), (0, y), lay)
        y += 160
    # red line on the final hit, then the credit
    u = ease_out(seg(t, hit, hit + 0.35))
    if u > 0:
        lw2 = int(520 * u)
        d.rectangle(((W - lw2) // 2, 1352, (W + lw2) // 2, 1358), fill=SIGNAL)
    u = seg(t, hit + 0.15, hit + 0.6)
    if u > 0:
        col = tuple(int(PAPER[i] + (INK[i] - PAPER[i]) * u) for i in range(3))
        d.text((W / 2, 1410), 'DIRECTION ARTISTIQUE ET RÉALISATION', font=font(MONO, 28), fill=col, anchor='ma')
        d.text((W / 2, 1456), 'NM DESIGN', font=font(ARCHIVO, 64), fill=col, anchor='ma')
    u = seg(t, t0 + 0.3, t0 + 0.8)
    if u > 0:
        col = tuple(int(PAPER[i] + (GREY[i] - PAPER[i]) * u) for i in range(3))
        d.text((54, 180), 'SVR ART — NEW YORK', font=font(MONO, 26), fill=col)
        d.text((W - 54, 180), 'PAINTER — FR', font=font(MONO, 26), fill=col, anchor='ra')
    # flash in from the previous picture
    fl = math.exp(-(t - t0) * 10)
    if fl > 0.02:
        img = Image.blend(img, Image.new('RGB', (W, H), (255, 255, 255)), fl)
    return img


# --------------------------------------------------------------------------------------- type ---
def chapter(img, t):
    """Small chapter label, top left, typed on."""
    chapters = [(B(0), plan.MATCH_CUT - 0.3, '01', 'NEW YORK'), (B(3, 2), plan.WHIP_OUT - 0.2, '02', 'CUSTOM SNEAKERS'),
                (B(8, 0.5), B(13) - 0.2, '03', 'THE GALLERY'), (B(13, 0.5), B(16) - 0.2, '04', 'PAINT—BOARDS'),
                (SITE_T0 + 0.2, B(18) - 0.15, '05', 'THE WEBSITE')]
    d = ImageDraw.Draw(img)
    for a, b, num, name in chapters:
        if a <= t < b:
            s = '%s — %s' % (num, name)
            n = int(len(s) * seg(t, a, a + 0.35))
            out = seg(t, b - 0.12, b)
            col = tuple(int(c * (1 - out)) for c in PAPER)
            d.ellipse((54, 132, 68, 146), fill=SIGNAL if (int(t * 2) % 2 == 0 or n < len(s)) else (120, 30, 18))
            d.text((82, 126), s[:n], font=font(MONO, 26), fill=col)
    return img


def kinetic(img, t):
    """Big words, one per beat, rising behind a red line (bottom left)."""
    groups = [
        ([('A', B(0)), ('STREET', B(0, 1)), ('OF', B(0, 2)), ('ART.', B(0, 3))], B(1) - 0.05, 'white'),
        ([('WEAR', B(5, 0.1)), ('THE', B(5, 1)), ('ART.', B(5, 2))], B(6) - 0.1, 'white'),
        ([('PAINT—', B(13, 0.1)), ('BOARDS', B(13, 1))], B(14) - 0.1, 'white'),
    ]
    for words, end, _ in groups:
        if not (words[0][1] <= t < end):
            continue
        cur = [w for w in words if w[1] <= t][-1]
        u = ease_out(seg(t, cur[1], cur[1] + 0.16))
        out = seg(t, end - 0.1, end)
        f = font(ARCHIVO, 250)
        lay = Image.new('L', (W, 300), 0)
        ImageDraw.Draw(lay).text((54, 300 * (1 - u) + 10 + 300 * out), cur[0], font=f, fill=255)
        y = 1490
        shadow = lay.filter(ImageFilter.GaussianBlur(14)).point(lambda v: int(v * 0.45))
        img.paste(Image.new('RGB', (W, 300), (0, 0, 0)), (0, y + 6), shadow)
        img.paste(Image.new('RGB', (W, 300), PAPER), (0, y), lay)
        ImageDraw.Draw(img).rectangle((54, y + 300, 54 + int(300 * (1 - out)), y + 306), fill=SIGNAL)
    # gallery: the site's own line, in its Bodoni italic
    a, b = B(8, 0.5), B(9, 3)
    if a <= t < b:
        u = ease_out(seg(t, a, a + 0.5)) * (1 - seg(t, b - 0.25, b))
        d = ImageDraw.Draw(img)
        col = tuple(int(c * u) for c in (30, 28, 25))
        lay = Image.new('L', (W, 140), 0)
        ImageDraw.Draw(lay).text((W / 2, 70), 'Faces the street already knows.', font=font(BODONI, 64), fill=int(255 * u), anchor='mm')
        img.paste(Image.new('RGB', (W, 140), (24, 22, 20)), (0, 1640), lay)
    return img


def make_grain(n=8, seed=3):
    if 'grain' not in _cache:
        r = np.random.default_rng(seed)
        g = []
        for k in range(n):
            x = r.normal(0, 1, (H // 2, W // 2)).astype(np.float32)
            x = np.asarray(Image.fromarray(((x * 40) + 128).clip(0, 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)).astype(np.float32) - 128
            g.append(x / 40)
        _cache['grain'] = g
    return _cache['grain']


def finish(img, t, strength):
    a = np.asarray(img).astype(np.float32)
    g = make_grain()[int(t * FPS) % 8]
    lum = a.mean(2, keepdims=True) / 255
    a += (g[..., None] * strength * 255) * (0.35 + 0.65 * (1 - np.abs(lum - 0.5) * 2))
    yy, xx = np.mgrid[0:H, 0:W]
    if 'vig' not in _cache:
        r = np.sqrt(((xx - W / 2) / (W * 0.62)) ** 2 + ((yy - H / 2) / (H * 0.62)) ** 2)
        _cache['vig'] = (1 - 0.28 * np.clip(r - 0.45, 0, 1) ** 1.6)[..., None].astype(np.float32)
    a *= _cache['vig']
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


# -------------------------------------------------------------------------------------- frame ---
def frame(f, preview=False):
    t = f / FPS
    mix = plan.MATCH_CUT
    if t < mix - 0.02:
        img = frame_ny(t)
        g = 0.02
    elif t < mix + 0.04:                       # the match cut, inside the blur
        a = frame_ny(min(t, 7.75))
        b = look_3d(frame_3d(t, preview), t)
        img = Image.blend(a, b, seg(t, mix - 0.02, mix + 0.04))
        g = 0.03
    elif t < SITE_T0:
        img = look_3d(frame_3d(t, preview), t)
        if t > SITE_T0 - 0.25:                  # screen -> capture, same page, same place
            img = Image.blend(img, frame_site(SITE_T0), seg(t, SITE_T0 - 0.25, SITE_T0))
        g = 0.035
    elif t < plan.SIGN_IN:
        img = frame_site(t)
        g = 0.02
    else:
        img = signature(t)
        g = 0.025
    if plan.SIGN_IN - 0.25 < t < plan.SIGN_IN:  # white-out into the signature, on the downbeat
        img = Image.blend(img, Image.new('RGB', (W, H), (255, 255, 255)), seg(t, plan.SIGN_IN - 0.25, plan.SIGN_IN) ** 2)
    if t < plan.SIGN_IN:
        img = kinetic(img, t)
        img = chapter(img, t)
    # downbeat flashes on the first cuts (photo flash)
    for bt in (B(1), B(2)):
        if 0 <= t - bt < 0.12:
            img = Image.blend(img, Image.new('RGB', (W, H), (255, 255, 255)), 0.55 * math.exp(-(t - bt) * 30))
    return finish(img, t, g)


def _work(args):
    f, preview = args
    img = frame(f, preview)
    if preview:
        img = img.resize((W // 2, H // 2), Image.LANCZOS)
    return np.asarray(img).tobytes()


def film(preview=False, out=None, frames=None):
    import multiprocessing as mp
    os.makedirs(os.path.join(ROOT, 'final'), exist_ok=True)
    wav = os.path.join(ROOT, 'audio', 'NYC_music_extended_48k.wav')
    out = out or os.path.join(ROOT, 'final', 'SVR_ART_A_STREET_OF_ART_PREVIEW_540x960.mp4' if preview else 'SVR_ART_A_STREET_OF_ART_1080x1920_30fps.mp4')
    frames = frames or list(range(NFRAMES))
    footage()
    cmd = ['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % ((W // 2, H // 2) if preview else (W, H)), '-r', str(FPS), '-i', '-',
           '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'slow' if not preview else 'veryfast',
           '-crf', '17' if not preview else '23', '-maxrate', '14M', '-bufsize', '28M', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-color_primaries', 'bt709',
           '-color_trc', 'bt709', '-colorspace', 'bt709', '-c:a', 'aac', '-b:a', '320k', '-ar', '48000',
           '-movflags', '+faststart', '-shortest', out]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    workers = int(os.environ.get('WORKERS', '3'))
    with mp.Pool(workers) as pool:
        for k in range(0, len(frames), workers * 3):                 # bounded window: memory stays flat
            for buf in pool.map(_work, [(f, preview) for f in frames[k:k + workers * 3]]):
                p.stdin.write(buf)
            print('\r%d/%d' % (min(k + workers * 3, len(frames)), len(frames)), end='', flush=True)
    p.stdin.close()
    p.wait()
    print('\n', out)


if __name__ == '__main__':
    if sys.argv[1] == 'frame':
        os.makedirs(os.path.join(ROOT, 'compositing', 'check'), exist_ok=True)
        for f in sys.argv[2].split(','):
            frame(int(f), preview=True).save(os.path.join(ROOT, 'compositing', 'check', 'c%05d.png' % int(f)))
    elif sys.argv[1] == 'film':
        film(preview='--preview' in sys.argv)
