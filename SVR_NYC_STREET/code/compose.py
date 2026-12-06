"""Final compositing: New York footage + Blender renders + site capture + type + signature.

    python3 code/compose.py frame 240[,300...]   # check frames -> compositing/check/
    python3 code/compose.py film [--preview]     # final/ (see OUTPUTS)

Resolution: SVR_RES=4k (default, 2160 x 3840, vertical UHD) or SVR_RES=1080 (1080 x 1920). Every
size below is written in 1080-wide units and scaled with P(): type, lines and logo are drawn natively
at the output resolution, never enlarged.

Picture sources (V2 mastering):
  0.00 – 7.75  New York: 14 Pexels 4K vertical clips (plan.NY4K), same edit as V1, cut on the beats,
               one source frame per film frame (no frame invented)
  7.70 –37.07  renders/SH1, renders/SH2 (Blender EEVEE, native 2160 x 3840) — match cut at 7.72
 36.9  –40.79  compositing/site4k (Playwright capture of the site, frame by frame, 2160 x 3840)
 40.79 –44.00  signature
Grade: one look for the whole film (deep, not crushed blacks; warm whites; restrained saturation).
The artworks (gallery, boards) get no colour change: luminance contrast, grain and vignette only.
"""
import glob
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

RES = os.environ.get('SVR_RES', '4k')
W, H = (2160, 3840) if RES == '4k' else (1080, 1920)
U = W / 1080.0
FPS = plan.FPS
B = plan.B
NFRAMES = int(round(plan.DURATION * FPS))
FONT = os.path.join(ROOT, 'assets', 'fonts')
NYDIR = os.path.join(ROOT, 'compositing', 'ny4k')
COAL, PAPER, SIGNAL, INK, GREY = (11, 11, 11), (237, 232, 222), (255, 59, 29), (20, 19, 16), (140, 139, 134)

_cache = {}


def P(v):
    """1080-wide units -> output pixels."""
    return int(round(v * U))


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
def _ny_end(k):
    n = plan.NY4K[k]
    if n.get('mode') == 'tri':
        return B(0)
    return plan.NY4K[k + 1]['t'] if k + 1 < len(plan.NY4K) else plan.MATCH_CUT + 0.1


def prepare_ny():
    """Extracts the frames each shot uses from its 4K clip (once): compositing/ny4k/kNN_iii.jpg."""
    os.makedirs(NYDIR, exist_ok=True)
    for k, n in enumerate(plan.NY4K):
        cnt = n.get('nfr') or int(math.ceil((_ny_end(k) - n['t']) * FPS)) + 2
        if os.path.exists(os.path.join(NYDIR, 'k%02d_%03d.jpg' % (k, cnt - 1))):
            continue
        clip = glob.glob(os.path.join(ROOT, 'footage', 'pexels_4k', 'pexels_%s_*.mp4' % n['clip']))[0]
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', '%.3f' % n['inp'], '-i', clip, '-frames:v', str(cnt),
                        '-q:v', '1', '-qmin', '1', '-start_number', '0', os.path.join(NYDIR, 'k%02d_%%03d.jpg' % k)], check=True)


def ny_count(k):
    key = ('nycount', k)
    if key not in _cache:
        _cache[key] = len(glob.glob(os.path.join(NYDIR, 'k%02d_*.jpg' % k)))
    return _cache[key]


def ny_src(k, i):
    return Image.open(os.path.join(NYDIR, 'k%02d_%03d.jpg' % (k, i))).convert('RGB')


def ny_entry(t):
    cur = None
    for k, n in enumerate(plan.NY4K):
        if n['t'] <= t + 1e-6:
            cur = k
    return cur


def vertical(img, zoom=1.0, dy=0.0):
    """Vertical source -> output frame, with the editorial push-in (zoom >= 1)."""
    sw, sh = img.size
    w, h = sw / zoom, sh / zoom
    x0 = (sw - w) / 2
    y0 = clamp((sh - h) / 2 + dy, 0, sh - h)
    return img.resize((W, H), Image.LANCZOS, box=(x0, y0, x0 + w, y0 + h))


def frame_ny(t):
    k = ny_entry(t)
    n = plan.NY4K[k]
    if n.get('mode') == 'tri':
        return triptych(t)
    cnt = ny_count(k)
    i = int(round((t - n['t']) * FPS))
    held = i >= cnt
    img = vertical(ny_src(k, min(i, cnt - 1)), zoom=1.0 + 0.04 * seg(t, n['t'], _ny_end(k)))
    if n.get('whip'):
        # the last frames tilt down fast: vertical motion blur grows (the 3D takes over the same move)
        w = seg(t, 7.58, 7.76)
        if w > 0:
            img = vblur(img, P(4 + 160 * w ** 2), offset=P(60 * w ** 2))
    if held and n.get('freeze_flash'):
        img = shutter(img, t - (n['t'] + cnt / FPS))
    return img


def vblur(img, length, offset=0):
    """Directional (vertical) motion blur: average of shifted copies."""
    a = np.asarray(img).astype(np.float32)
    acc = np.zeros_like(a)
    n = 16
    for k in range(n):
        d = int(offset + (k / (n - 1) - 0.5) * length)
        acc += np.roll(a, -d, axis=0)
    return Image.fromarray(np.clip(acc / n, 0, 255).astype(np.uint8))


def shutter(img, dt):
    """Photo freeze: a short exposure pop, then the frame held, slightly desaturated, thin frame line."""
    a = np.asarray(img).astype(np.float32)
    g = a.mean(2, keepdims=True)
    a = a * 0.78 + g * 0.22
    fl = math.exp(-dt * 16)
    a = a * (1 - 0.6 * fl) + 255 * 0.6 * fl
    out = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(out)
    m = P(54)
    d.rectangle((m, m + P(150), W - m, H - m - P(150)), outline=PAPER, width=max(2, P(3)))
    d.text((m + P(6), H - m - P(140)), 'NEW YORK — %s' % tc(dt + 6.675), font=font(MONO, P(26)), fill=PAPER)
    return out


def tc(t):
    f = int(t * FPS)
    return '00:00:%02d:%02d' % (f // FPS, f % FPS)


def triptych(t):
    """Pickup: three 16:9 bands stacked, each appears on its beat (crops of the 4K vertical clips)."""
    img = Image.new('RGB', (W, H), COAL)
    bh, gap = P(600), P(30)
    y0 = (H - 3 * bh - 2 * gap) // 2
    for k, n in enumerate(plan.NY4K[:3]):
        if t < n['t']:
            continue
        fr = ny_src(k, min(int(round((t - n['t']) * FPS)), ny_count(k) - 1))
        sw, sh = fr.size
        ch = sw * bh / W
        cy = n.get('cy', 0.5) * sh
        band = fr.resize((W, bh), Image.LANCZOS, box=(0, cy - ch / 2, sw, cy + ch / 2))
        u = ease_out(seg(t, n['t'], n['t'] + 0.18))
        wide = max(1, int(W * u))
        y = y0 + n['band'] * (bh + gap)
        piece = band.crop((0, 0, wide, bh))
        fl = math.exp(-(t - n['t']) * 16)
        if fl > 0.02:
            piece = Image.blend(piece, Image.new('RGB', piece.size, (255, 255, 255)), fl * 0.6)
        img.paste(piece, (0, y))
    d = ImageDraw.Draw(img)
    a = seg(t, 0.15, 0.45)
    if a > 0:
        d.text((P(54), y0 - P(38)), 'NEW YORK CITY', font=font(MONO, P(26)), fill=tuple(int(c * a) for c in PAPER))
        d.text((W - P(54), y0 - P(38)), '40.7128° N   74.0060° W', font=font(MONO, P(26)), fill=tuple(int(c * a) for c in GREY), anchor='ra')
    return img


# ------------------------------------------------------------------------------------- renders ---
RENDER_DIRS = (tuple(os.environ['SVR_RENDER_DIRS'].split(',')) if os.environ.get('SVR_RENDER_DIRS')
               else ('renders4k', 'renders') if RES == '4k' else ('renders', 'renders4k'))


def _load_render(shot, f):
    for d in RENDER_DIRS:
        p = os.path.join(ROOT, d, shot, 'f%05d.png' % f)
        if os.path.exists(p):
            break
    else:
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


_MOTION = {}


def motion_3d(shot, f):
    """Image motion per frame (fraction of the width) measured on the 3D cameras and animated
    objects by scenes/street.py (mode 'motion')."""
    if not _MOTION:
        for line in open(os.path.join(ROOT, 'compositing', 'motion_3d.txt')):
            k = line.split()
            if len(k) == 4 and k[0] == 'MOTION':
                _MOTION[(k[1], int(k[2]))] = float(k[3])
    return _MOTION.get((shot, f), 0.0)


MB_EEVEE = 0.08      # same threshold as scenes/street.py: above it the render already has motion blur
MB_MIN = 0.002


def vector_blur(im, prev, nxt, n=8):
    """180-degree shutter motion blur from optical flow: each pixel is averaged along its own motion
    path, a quarter frame towards the next frame and a quarter frame towards the previous one
    (2 x n samples). Replaces EEVEE's velocity blur, which leaves a hatched fringe at 4 samples."""
    import cv2
    a = np.asarray(im)
    s = 0.5
    g = lambda x: cv2.cvtColor(cv2.resize(np.asarray(x), None, fx=s, fy=s, interpolation=cv2.INTER_AREA), cv2.COLOR_RGB2GRAY)
    ga = g(im)
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    flows = []
    for other in (nxt, prev):
        if other is not None:
            flows.append(cv2.resize(dis.calc(ga, g(other), None), (W, H)) / s)
    if not flows:
        return im
    if len(flows) == 1:
        flows.append(-flows[0])
    yy, xx = _grid()
    acc = np.zeros(a.shape, np.float32)
    for F in flows:
        for k in range(n):
            u = 0.25 * (k + 0.5) / n
            acc += cv2.remap(a, xx + u * F[..., 0], yy + u * F[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    return Image.fromarray(np.clip(acc / (2 * n) + 0.5, 0, 255).astype(np.uint8))


_GRID = {}


def _grid():
    if 'g' not in _GRID:
        _GRID['g'] = tuple(x.astype(np.float32) for x in np.mgrid[0:H, 0:W])
    return _GRID['g']


def render(shot, f):
    """Rendered frame (with flow-based motion blur where the render has none); a frame not rendered
    (yet) is rebuilt from the nearest rendered frames of the same shot on each side
    (motion-compensated in-between)."""
    im = _load_render(shot, f)
    if im is not None:
        m = motion_3d(shot, f)
        if MB_MIN < m < MB_EEVEE and os.environ.get('SVR_VBLUR', '1') == '1':
            t0, t1 = (int(round(x * FPS)) for x in plan.SHOTS[shot])
            prev = _load_render(shot, f - 1) if f - 1 >= t0 else None
            nxt = _load_render(shot, f + 1) if f + 1 <= t1 else None
            im = vector_blur(im, prev, nxt)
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
    for d in range(0, 4):
        for g in (f - d, f + d):
            im = _load_render(shot, g)
            if im is not None:
                return im
    best, bd = None, 10 ** 9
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


# --------------------------------------------------------------------------------------- grade ---
def _curve(a, contrast):
    """Luminance-preserving S-curve (applied to the luminance only: hues and saturation untouched)."""
    if contrast == 1.0:
        return a
    lum = (a * np.array([0.2126, 0.7152, 0.0722], np.float32)).sum(2, keepdims=True)
    x = np.clip(0.5 + (lum - 0.5) * contrast, 0, 1)
    x = x * x * (3 - 2 * x) * (contrast - 1) / 2 + x * (1 - (contrast - 1) / 2)
    return a * (x / np.maximum(lum, 1e-4))


def grade(img, warm=0.0, lift=0.0, contrast=1.0, sat=1.0, cool_shadows=0.0):
    a = np.asarray(img).astype(np.float32) / 255
    a = _curve(a, contrast)
    lum = a.mean(2, keepdims=True)
    if warm:
        a = a + warm * lum * np.array([0.06, 0.015, -0.05]) + warm * (1 - lum) * np.array([-0.01, 0.0, 0.015])
    if cool_shadows:
        a = a + cool_shadows * np.clip(0.45 - lum, 0, 0.45) * np.array([-0.05, 0.0, 0.04])
    if sat != 1.0:
        g = a.mean(2, keepdims=True)
        a = g + (a - g) * sat
    if lift:
        a = lift + a * (1 - lift)
    return Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))


def glow(img, amount=0.22, thresh=0.80, radius=28):
    a = np.asarray(img).astype(np.float32) / 255
    hi = np.clip((a - thresh) / (1 - thresh), 0, 1)
    small = Image.fromarray((hi * 255).astype(np.uint8)).resize((W // 4, H // 4), Image.BILINEAR)
    hb = np.asarray(small.filter(ImageFilter.GaussianBlur(radius * U / 4)).resize((W, H), Image.BILINEAR)).astype(np.float32) / 255
    return Image.fromarray((np.clip(a + amount * hb, 0, 1) * 255).astype(np.uint8))


def look_ny(img):
    """The 14 stock clips come from different cameras: one look (deep blacks, warm whites, calmer colour)."""
    return grade(img, warm=0.35, contrast=1.06, sat=0.86, lift=0.008, cool_shadows=0.5)


def look_3d(img, t):
    """Street: same look as the New York footage. Store: deep, warm. Gallery: neutral (the works)."""
    store = B(4, 3.6) <= t < plan.WHIP_OUT
    gallery = t >= plan.GALLERY_DOOR
    if gallery:
        return glow(grade(img, contrast=1.05), amount=0.08)
    if store:
        return glow(grade(img, warm=0.2, contrast=1.07, lift=0.006), amount=0.26)
    return glow(grade(img, warm=0.6, contrast=1.06, lift=0.01, sat=0.9, cool_shadows=0.4), amount=0.18)


def bloom(img, k):
    """Exposure pop on a downbeat (replaces V1's white flashes): highlights open, no white frame."""
    if k <= 0.01:
        return img
    a = np.asarray(glow(img, amount=0.5 * k, thresh=0.6, radius=40)).astype(np.float32)
    return Image.fromarray(np.clip(a * (1 + 0.18 * k), 0, 255).astype(np.uint8))


# ---------------------------------------------------------------------------------------- site ---
SITE = os.path.join(ROOT, 'compositing', 'site4k' if RES == '4k' else 'site')
SITE_T0 = B(16, 1.0)            # the 3D screen fills the frame -> the capture takes over


def frame_site(t):
    if 'site_n' not in _cache:
        _cache['site_n'] = len([f for f in os.listdir(SITE) if f.endswith('.png')])
    i = int(clamp((t - SITE_T0) * FPS, 0, _cache['site_n'] - 1))
    img = Image.open(os.path.join(SITE, 's%04d.png' % i)).convert('RGB')
    if img.size != (W, H):
        img = img.resize((W, H), Image.LANCZOS)
    # editorial push-ins on the beats (the page itself is untouched)
    z = 1.0
    for bt in (B(17), B(17, 2)):
        z += 0.06 * ease_out(seg(t, bt, bt + 0.35))
    if z > 1.0:
        w, h = W / z, H / z
        img = img.resize((W, H), Image.LANCZOS, box=((W - w) / 2, (H - h) * 0.35, (W - w) / 2 + w, (H - h) * 0.35 + h))
    return img


# ------------------------------------------------------------------- the screen -> site hand-off ---
_SCREEN = {}
PIN_F0 = 1077        # first frame after the whip to the screen


def screen_quad(f):
    """Corners of the gallery screen in the image (pixels; tl, tr, br, bl) at film frame f (may be
    fractional), exported from the 3D camera by scenes/street.py (mode 'motion')."""
    if not _SCREEN:
        for line in open(os.path.join(ROOT, 'compositing', 'motion_3d.txt')):
            k = line.split()
            if len(k) == 10 and k[0] == 'SCREEN':
                _SCREEN[int(k[1])] = np.array([float(x) for x in k[2:]]).reshape(4, 2)
    f0 = int(math.floor(f))
    a, b = _SCREEN.get(f0), _SCREEN.get(f0 + 1)
    if a is None:
        return None
    q = a if b is None else a + (b - a) * (f - f0)
    return q * np.array([W, H])


def pin_site(img, f, n=8):
    """The 4K capture of the site's first frame laid on the gallery screen in perspective (it replaces
    the screen's texture), motion-blurred over the same 180-degree shutter as the render. On the beat
    the camera lands with the screen exactly filling the frame, so the cut to the capture is invisible."""
    import cv2
    q = screen_quad(f)
    if q is None:
        return img
    if 'pin_src' not in _cache:
        _cache['pin_src'] = np.asarray(frame_site(SITE_T0)).astype(np.float32)
    full = _cache['pin_src']
    # pre-shrink the page to about its size on screen (no aliasing of the text when it is small)
    s = clamp(float(np.linalg.norm(q[1] - q[0])) / W, 0.05, 1.0)
    src = full if s > 0.9 else cv2.resize(full, (max(2, int(W * s)), max(2, int(H * s))), interpolation=cv2.INTER_AREA)
    h, w = src.shape[:2]
    corners = np.float32([[0, 0], [w, 0], [w, h], [0, h]])
    ones = np.ones((h, w), np.float32)
    k = n if motion_3d('SH2', f) > 0.002 else 1
    acc = np.zeros((H, W, 3), np.float32)
    macc = np.zeros((H, W), np.float32)
    for i in range(k):
        qq = screen_quad(f + (0.5 * (i + 0.5) / k - 0.25) if k > 1 else f)
        M = cv2.getPerspectiveTransform(corners, qq.astype(np.float32))
        mk = cv2.warpPerspective(ones, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
        acc += cv2.warpPerspective(src, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0) * mk[..., None]
        macc += mk
    acc /= k
    macc /= k
    out = np.asarray(img).astype(np.float32) * (1 - macc[..., None]) + acc
    return Image.fromarray(np.clip(out + 0.5, 0, 255).astype(np.uint8))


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
    lg = logo(int(P(560) * (0.92 + 0.08 * k) * snap))
    if k > 0:
        a = lg.copy()
        a.putalpha(a.getchannel('A').point(lambda v: int(v * k)))
        img.paste(a, ((W - lg.width) // 2, int(P(640) - lg.height / 2 + P(30) * (1 - k))), a)
    # A STREET OF ART: word by word on the beats
    y = P(1000)
    for wtxt, bt in (('A STREET', B(18, 1)), ('OF ART', B(18, 2))):
        u = ease_out(seg(t, bt, bt + 0.3))
        if u > 0:
            f = font(ARCHIVO, P(150))
            tw = d.textlength(wtxt, font=f)
            lay = Image.new('L', (W, P(170)), 0)
            ImageDraw.Draw(lay).text(((W - tw) / 2, P(170) * (1 - u)), wtxt, font=f, fill=255)
            img.paste(Image.new('RGB', (W, P(170)), INK), (0, y), lay)
        y += P(160)
    # red line on the final hit, then the credit
    u = ease_out(seg(t, hit, hit + 0.35))
    if u > 0:
        lw2 = int(P(520) * u)
        d.rectangle(((W - lw2) // 2, P(1352), (W + lw2) // 2, P(1358)), fill=SIGNAL)
    u = seg(t, hit + 0.15, hit + 0.6)
    if u > 0:
        col = tuple(int(PAPER[i] + (INK[i] - PAPER[i]) * u) for i in range(3))
        d.text((W / 2, P(1410)), 'DIRECTION ARTISTIQUE ET RÉALISATION', font=font(MONO, P(28)), fill=col, anchor='ma')
        d.text((W / 2, P(1456)), 'NM DESIGN', font=font(ARCHIVO, P(64)), fill=col, anchor='ma')
    u = seg(t, t0 + 0.3, t0 + 0.8)
    if u > 0:
        col = tuple(int(PAPER[i] + (GREY[i] - PAPER[i]) * u) for i in range(3))
        d.text((P(54), P(180)), 'SVR ART — NEW YORK', font=font(MONO, P(26)), fill=col)
        d.text((W - P(54), P(180)), 'PAINTER — FR', font=font(MONO, P(26)), fill=col, anchor='ra')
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
            d.ellipse((P(54), P(132), P(68), P(146)), fill=SIGNAL if (int(t * 2) % 2 == 0 or n < len(s)) else (120, 30, 18))
            d.text((P(82), P(126)), s[:n], font=font(MONO, P(26)), fill=col)
    return img


def kinetic(img, t):
    """Big words, one per beat, rising behind a red line (bottom left)."""
    groups = [
        ([('A', B(0)), ('STREET', B(0, 1)), ('OF', B(0, 2)), ('ART.', B(0, 3))], B(1) - 0.05),
        ([('WEAR', B(5, 0.1)), ('THE', B(5, 1)), ('ART.', B(5, 2))], B(6) - 0.1),
        ([('PAINT—', B(13, 0.1)), ('BOARDS', B(13, 1))], B(14) - 0.1),
    ]
    for words, end in groups:
        if not (words[0][1] <= t < end):
            continue
        cur = [w for w in words if w[1] <= t][-1]
        u = ease_out(seg(t, cur[1], cur[1] + 0.16))
        out = seg(t, end - 0.1, end)
        f = font(ARCHIVO, P(250))
        lh = P(300)
        lay = Image.new('L', (W, lh), 0)
        ImageDraw.Draw(lay).text((P(54), lh * (1 - u) + P(10) + lh * out), cur[0], font=f, fill=255)
        y = P(1490)
        shadow = lay.filter(ImageFilter.GaussianBlur(P(14))).point(lambda v: int(v * 0.45))
        img.paste(Image.new('RGB', (W, lh), (0, 0, 0)), (0, y + P(6)), shadow)
        img.paste(Image.new('RGB', (W, lh), PAPER), (0, y), lay)
        ImageDraw.Draw(img).rectangle((P(54), y + lh, P(54) + int(P(300) * (1 - out)), y + lh + P(6)), fill=SIGNAL)
    # gallery: the site's own line, in its Bodoni italic
    a, b = B(8, 0.5), B(9, 3)
    if a <= t < b:
        u = ease_out(seg(t, a, a + 0.5)) * (1 - seg(t, b - 0.25, b))
        lay = Image.new('L', (W, P(140)), 0)
        ImageDraw.Draw(lay).text((W / 2, P(70)), 'Faces the street already knows.', font=font(BODONI, P(64)), fill=int(255 * u), anchor='mm')
        img.paste(Image.new('RGB', (W, P(140)), (24, 22, 20)), (0, P(1640)), lay)
    return img


# -------------------------------------------------------------------------------------- finish ---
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
    if 'vig' not in _cache:
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        r = np.sqrt(((xx - W / 2) / (W * 0.62)) ** 2 + ((yy - H / 2) / (H * 0.62)) ** 2)
        _cache['vig'] = (1 - 0.22 * np.clip(r - 0.45, 0, 1) ** 1.6)[..., None].astype(np.float32)
    a *= _cache['vig']
    return Image.fromarray(np.clip(a + 0.5, 0, 255).astype(np.uint8))


# -------------------------------------------------------------------------------------- frame ---
def frame(f, preview=False):
    t = f / FPS
    mix = plan.MATCH_CUT
    if t < mix - 0.02:
        img = look_ny(frame_ny(t))
        g = 0.018
    elif t < mix + 0.04:                       # the match cut, inside the blur
        a = look_ny(frame_ny(min(t, 7.75)))
        b = look_3d(frame_3d(t, preview), t)
        img = Image.blend(a, b, seg(t, mix - 0.02, mix + 0.04))
        g = 0.024
    elif t < SITE_T0:
        img = look_3d(frame_3d(t, preview), t)
        if int(round(t * FPS)) >= PIN_F0:        # screen -> capture: same page, same place, same scale
            img = pin_site(img, int(round(t * FPS)))
        g = 0.028
    elif t < plan.SIGN_IN:
        img = frame_site(t)
        g = 0.016
    else:
        img = signature(t)
        g = 0.02
    if plan.SIGN_IN - 0.25 < t < plan.SIGN_IN:  # white-out into the signature, on the downbeat
        img = Image.blend(img, Image.new('RGB', (W, H), PAPER), seg(t, plan.SIGN_IN - 0.25, plan.SIGN_IN) ** 2)
    if t < plan.SIGN_IN:
        img = kinetic(img, t)
        img = chapter(img, t)
    for bt in (B(1), B(2)):                      # downbeats of the city montage: exposure pop
        if 0 <= t - bt < 0.15:
            img = bloom(img, math.exp(-(t - bt) * 24))
    return finish(img, t, g)


FCACHE = os.path.join(ROOT, 'compositing', 'frames4k' if RES == '4k' else 'frames')


def needs_3d(f):
    return plan.MATCH_CUT - 0.02 <= f / FPS < SITE_T0


def _work(args):
    """One finished frame. Final frames are kept in compositing/frames4k (SVR_FCACHE=1 writes them):
    the parts without 3D can be composited while the 3D is still rendering."""
    f, preview = args
    cp = os.path.join(FCACHE, 'c%05d.png' % f)
    if not preview and os.path.exists(cp):
        img = Image.open(cp).convert('RGB')
    else:
        img = frame(f, preview)
        if not preview and os.environ.get('SVR_FCACHE') == '1':
            os.makedirs(FCACHE, exist_ok=True)
            img.save(cp, compress_level=3)
    if preview:
        img = img.resize((W // 4, H // 4) if RES == '4k' else (W // 2, H // 2), Image.LANCZOS)
    return np.asarray(img).tobytes()


OUTPUTS = {
    # name: (codec args, size)
    'master': ['-c:v', 'libx265', '-preset', 'slow', '-crf', '12', '-pix_fmt', 'yuv420p10le', '-tag:v', 'hvc1',
               '-x265-params', 'vbv-maxrate=90000:vbv-bufsize=180000:colorprim=bt709:transfer=bt709:colormatrix=bt709:log-level=error'],
}


V1_AUDIO = os.path.join(ROOT, 'final', 'V1_backup', 'SVR_ART_A_STREET_OF_ART_V1_1080x1920_30fps.mp4')


def film(preview=False, frames=None):
    """Composites every frame once and feeds three encoders in a single ffmpeg:
    the UHD master (HEVC Main10, CRF 12), a UHD H.264 version, and a 1080 x 1920 H.264 copy small
    enough for git. The soundtrack is the validated V1's AAC stream copied bit for bit (the film's
    timing is unchanged, so picture and sound stay in sync)."""
    import multiprocessing as mp
    os.makedirs(os.path.join(ROOT, 'final'), exist_ok=True)
    prepare_ny()
    frames = frames or list(range(NFRAMES))
    fin = lambda n: os.path.join(ROOT, 'final', n)
    if preview:
        size = (W // 4, H // 4) if RES == '4k' else (W // 2, H // 2)
        outs = [(None, ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p'],
                 fin('SVR_ART_A_STREET_OF_ART_PREVIEW.mp4'))]
    else:
        size = (W, H)
        outs = [(None, OUTPUTS['master'], fin('SVR_ART_A_STREET_OF_ART_%dx%d_30fps_MASTER_HEVC.mp4' % (W, H))),
                (None, ['-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-pix_fmt', 'yuv420p', '-profile:v', 'high',
                        '-level', '5.2', '-maxrate', '100M', '-bufsize', '200M'],
                 fin('SVR_ART_A_STREET_OF_ART_%dx%d_30fps_H264.mp4' % (W, H)))]
        if RES == '4k':
            outs.append(('scale=1080:1920:flags=lanczos', ['-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p',
                                                           '-profile:v', 'high', '-maxrate', '15M', '-bufsize', '30M'],
                         fin('SVR_ART_A_STREET_OF_ART_1080x1920_30fps_V2.mp4')))
    n = len(outs)
    fc = '[0:v]split=%d%s' % (n, ''.join('[s%d]' % k for k in range(n)))
    for k, (flt, _, _) in enumerate(outs):
        fc += ';[s%d]%s[v%d]' % (k, flt or 'null', k)
    cmd = ['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % size, '-r', str(FPS), '-i', '-',
           '-i', V1_AUDIO, '-filter_complex', fc]
    for k, (_, venc, out) in enumerate(outs):
        cmd += ['-map', '[v%d]' % k, '-map', '1:a', *venc,
                '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
                '-c:a', 'copy', '-movflags', '+faststart', '-shortest', out]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    workers = int(os.environ.get('WORKERS', '3'))
    with mp.Pool(workers) as pool:
        for k in range(0, len(frames), workers * 2):                 # bounded window: memory stays flat
            for buf in pool.map(_work, [(f, preview) for f in frames[k:k + workers * 2]]):
                p.stdin.write(buf)
            print('\r%d/%d' % (min(k + workers * 2, len(frames)), len(frames)), end='', flush=True)
    p.stdin.close()
    p.wait()
    print('\n', [o[2] for o in outs])
    return [o[2] for o in outs]


if __name__ == '__main__':
    if sys.argv[1] == 'frame':
        prepare_ny()
        os.makedirs(os.path.join(ROOT, 'compositing', 'check'), exist_ok=True)
        for f in sys.argv[2].split(','):
            frame(int(f), preview='--final' not in sys.argv).save(os.path.join(ROOT, 'compositing', 'check', 'c%05d.png' % int(f)))
    elif sys.argv[1] == 'precompose':          # frames that do not depend on the 3D renders
        prepare_ny()
        os.environ['SVR_FCACHE'] = '1'
        todo = [f for f in range(NFRAMES) if not needs_3d(f) and not os.path.exists(os.path.join(FCACHE, 'c%05d.png' % f))]
        for k, f in enumerate(todo):
            _work((f, False))
            print('\r%d/%d' % (k + 1, len(todo)), end='', flush=True)
        print()
    elif sys.argv[1] == 'film':
        film(preview='--preview' in sys.argv)
