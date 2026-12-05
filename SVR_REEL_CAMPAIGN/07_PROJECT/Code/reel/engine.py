"""Rendering engine — resolution independent.

Everything is designed in a 1080 x 1920 grid ("units") and drawn at ctx.s = W / 1080,
so the 540 x 960 preview and the 2160 x 3840 master run the very same code.
Images are only moved, scaled, rotated and lit, never redrawn: the paintings stay as painted.
"""
import json
import math
import os

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

from . import paths

# ---------------------------------------------------------------- palette (site tokens)
COAL = (11, 11, 11)
PAPER = (237, 232, 222)
PAPER_2 = (228, 222, 209)
SIGNAL = (255, 59, 29)
SIGNAL_INK = (200, 41, 15)
GREY = (140, 139, 134)
INK = (20, 19, 16)
OVAL = (131, 131, 131)


# ---------------------------------------------------------------- maths
def clamp(x, a=0.0, b=1.0):
    return a if x < a else b if x > b else x


def lerp(a, b, t):
    return a + (b - a) * t


def seg(t, a, b):
    if b <= a:
        return 1.0 if t >= b else 0.0
    return clamp((t - a) / (b - a))


def ease_io(t):
    t = clamp(t)
    return 4 * t * t * t if t < 0.5 else 1 - (-2 * t + 2) ** 3 / 2


def ease_io_sine(t):
    return 0.5 - 0.5 * math.cos(math.pi * clamp(t))


def ease_out(t):
    t = clamp(t)
    return 1 - (1 - t) ** 3


def ease_in(t):
    t = clamp(t)
    return t * t * t


def ease_out_expo(t):
    t = clamp(t)
    return 1.0 if t >= 1 else 1 - 2 ** (-10 * t)


def ease_io_quart(t):
    t = clamp(t)
    return 8 * t ** 4 if t < 0.5 else 1 - (-2 * t + 2) ** 4 / 2


def wobble(t, seed=0.0, freq=0.7):
    """Smooth pseudo-random -1..1 (sum of sines) — handheld camera."""
    return (math.sin(t * freq * 6.283 + seed * 1.7) * 0.6 + math.sin(t * freq * 2.71 * 6.283 + seed * 4.1) * 0.3
            + math.sin(t * freq * 5.3 * 6.283 + seed * 2.3) * 0.1)


# ---------------------------------------------------------------- config / timing
def load_config():
    with open(paths.CONFIG, encoding='utf-8') as fh:
        return json.load(fh)


def tc(t, fps=24):
    f = int(round(t * fps))
    return '%02d:%02d:%02d:%02d' % (f // (3600 * fps), (f // (60 * fps)) % 60, (f // fps) % 60, f % fps)


# ---------------------------------------------------------------- context
class Src:
    """A source picture, kept at its original resolution or upscaled once (Lanczos) for the master."""

    def __init__(self, img, k=1.0):
        self.w, self.h = img.size
        self.k = k
        if k != 1.0:
            img = img.resize((round(self.w * k), round(self.h * k)), Image.LANCZOS)
            if img.mode == 'RGBA':
                rgb = img.convert('RGB').filter(ImageFilter.UnsharpMask(radius=1.4 * k, percent=30, threshold=2))
                rgb.putalpha(img.getchannel('A'))
                img = rgb
            else:
                img = img.filter(ImageFilter.UnsharpMask(radius=1.4 * k, percent=30, threshold=2))
        self.img = img


class Ctx:
    def __init__(self, W, H, fps, master):
        self.W, self.H, self.fps = W, H, fps
        self.s = W / 1080.0
        self.master = master
        self.cfg = load_config()
        self.bpm = float(self.cfg['bpm'])
        self.beat = 60.0 / self.bpm
        k = 2.0 if master else 1.0
        sel = paths.SEL

        def img(name, mode='RGB'):
            return Image.open(os.path.join(sel, name)).convert(mode)

        self.src = {
            'P': Src(img('svr-portrait-sheet-music-873.webp'), k),
            'ST': Src(img('svr-studio-macbook-1179.webp'), k),
            'EX': Src(img('expo_full_vertical.png'), k),
            'B5': Src(img('board05_lips_cigarette_center.png'), k),
        }
        for i in (1, 2, 3, 4):
            b = img('svr-paint-board-0%d-900.webp' % i, 'RGBA')
            self.src['B%d' % i] = Src(b, k)
            flat = Image.new('RGB', b.size, COAL)
            flat.paste(b, (0, 0), b)
            self.src['B%dF' % i] = Src(flat, k)          # board on coal, for close-ups
        letters = Image.open(paths.LOGO_LETTERS).convert('RGBA')
        self.logo_letters = letters
        self._fonts = {}
        self._cache = {}
        self.grain = make_grain(W, H, master)
        self.vig = {}
        ink = Image.open(paths.INK).convert('RGBA').getchannel('A')
        tile = ink.resize((round(320 * self.s * 1.6), round(320 * self.s * 1.6)), Image.BICUBIC)
        self.ink = Image.new('L', (W, H))
        for y in range(0, H, tile.height):
            for x in range(0, W, tile.width):
                self.ink.paste(tile, (x, y))

    # units → px
    def u(self, v):
        return v * self.s

    def font(self, path, size_units):
        key = (path, int(round(size_units * self.s)))
        f = self._fonts.get(key)
        if f is None:
            f = ImageFont.truetype(path, max(4, key[1]))
            self._fonts[key] = f
        return f

    def canvas(self, color=COAL):
        return Image.new('RGB', (self.W, self.H), color)


# ---------------------------------------------------------------- camera on a still
def camera(ctx, src, cx, cy, hsrc, rot=0.0, fill=COAL, size=None):
    """Full-frame view of `src` centred on (cx, cy) source px, showing `hsrc` source px vertically,
    camera rolled by `rot` degrees. One bicubic resample from the (pre-upscaled) source."""
    W, H = size or (ctx.W, ctx.H)
    scale = H / float(hsrc)
    c, s_ = math.cos(math.radians(rot)), math.sin(math.radians(rot))
    k = src.k
    a, b = k * c / scale, -k * s_ / scale
    d, e = k * s_ / scale, k * c / scale
    cc = k * (cx - (W / 2 * c - H / 2 * s_) / scale)
    f = k * (cy - (W / 2 * s_ + H / 2 * c) / scale)
    im = src.img if src.img.mode == 'RGB' else src.img.convert('RGB')
    return im.transform((W, H), Image.AFFINE, (a, b, cc, d, e, f), resample=Image.BICUBIC, fillcolor=fill)


def place(ctx, canvas, src, cx, cy, width, rot=0.0, alpha=1.0):
    """Paste an RGBA source centred at (cx, cy) px, `width` px wide, rotated `rot` degrees."""
    scale = width / float(src.w)
    hw, hh = src.w * scale / 2, src.h * scale / 2
    c, s_ = math.cos(math.radians(rot)), math.sin(math.radians(rot))
    ex = abs(hw * c) + abs(hh * s_)
    ey = abs(hw * s_) + abs(hh * c)
    x0, y0 = int(math.floor(cx - ex)) - 2, int(math.floor(cy - ey)) - 2
    x1, y1 = int(math.ceil(cx + ex)) + 2, int(math.ceil(cy + ey)) + 2
    x0c, y0c, x1c, y1c = max(0, x0), max(0, y0), min(canvas.width, x1), min(canvas.height, y1)
    if x1c <= x0c or y1c <= y0c:
        return
    bw, bh = x1c - x0c, y1c - y0c
    k = src.k
    # local (x, y) → global (x + x0c, y + y0c) → source
    a, b = k * c / scale, k * s_ / scale
    d, e = -k * s_ / scale, k * c / scale
    gx, gy = x0c - cx, y0c - cy
    cc = k * (src.w / 2) + a * gx + b * gy
    f = k * (src.h / 2) + d * gx + e * gy
    im = src.img if src.img.mode == 'RGBA' else src.img.convert('RGBA')
    layer = im.transform((bw, bh), Image.AFFINE, (a, b, cc, d, e, f), resample=Image.BICUBIC)
    if alpha < 1.0:
        layer.putalpha(layer.getchannel('A').point(lambda v: int(v * alpha)))
    canvas.paste(layer, (x0c, y0c), layer)


def homography(src_pts, dst_pts):
    """Coefficients for PIL PERSPECTIVE: maps dst (output) points to src points."""
    A, B = [], []
    for (x, y), (u, v) in zip(dst_pts, src_pts):
        A.append([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.append(u)
        A.append([0, 0, 0, x, y, 1, -v * x, -v * y]); B.append(v)
    return np.linalg.solve(np.array(A, float), np.array(B, float)).tolist()


def board_quad(cx, cy, width, aspect, yaw, pitch, dist=3.2, z=0.0):
    """Corners (tl, tr, br, bl) of a rigid flat board of `width` px seen in perspective."""
    hw, hh = width / 2, width / aspect / 2
    cyw, syw = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
    cp, sp = math.cos(math.radians(pitch)), math.sin(math.radians(pitch))
    D = dist * width
    out = []
    for x, y in ((-hw, -hh), (hw, -hh), (hw, hh), (-hw, hh)):
        X, Y, Z = x, y, z
        X, Z = X * cyw + Z * syw, -X * syw + Z * cyw          # yaw (around vertical axis)
        Y, Z = Y * cp - Z * sp, Y * sp + Z * cp               # pitch (around horizontal axis)
        k = D / (D + Z)
        out.append((cx + X * k, cy + Y * k))
    return out


def place_quad(ctx, canvas, src, quad, alpha=1.0, light=None, tint=None):
    """Paste an RGBA source into a quadrilateral (perspective). `light`: optional L mask builder."""
    xs = [p[0] for p in quad]; ys = [p[1] for p in quad]
    x0, y0 = max(0, int(math.floor(min(xs))) - 2), max(0, int(math.floor(min(ys))) - 2)
    x1, y1 = min(canvas.width, int(math.ceil(max(xs))) + 2), min(canvas.height, int(math.ceil(max(ys))) + 2)
    if x1 <= x0 or y1 <= y0:
        return None
    k = src.k
    sp = [(0, 0), (src.w * k, 0), (src.w * k, src.h * k), (0, src.h * k)]
    dp = [(x - x0, y - y0) for x, y in quad]
    coeffs = homography(sp, dp)
    im = src.img if src.img.mode == 'RGBA' else src.img.convert('RGBA')
    layer = im.transform((x1 - x0, y1 - y0), Image.PERSPECTIVE, coeffs, resample=Image.BICUBIC)
    if tint is not None:
        flat = Image.new('RGBA', layer.size, tint + (255,))
        flat.putalpha(layer.getchannel('A'))
        layer = flat
    if light is not None:
        layer = light(layer, x0, y0)
    if alpha < 1.0:
        layer.putalpha(layer.getchannel('A').point(lambda v: int(v * alpha)))
    canvas.paste(layer, (x0, y0), layer)
    return (x0, y0, x1, y1)


# ---------------------------------------------------------------- type
def text(ctx, canvas, s, x, y, path, size, fill, anchor='ls', tracking=0.0, alpha=1.0):
    """Text in units; tracking in em. Returns advance width in px."""
    f = ctx.font(path, size)
    X, Y = ctx.u(x), ctx.u(y)
    if alpha < 1.0:
        layer = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        col = fill + (int(255 * alpha),)
    else:
        d = ImageDraw.Draw(canvas)
        col = fill
    if not tracking:
        d.text((X, Y), s, font=f, fill=col, anchor=anchor)
        w = f.getlength(s)
    else:
        tr = tracking * f.size
        total = sum(f.getlength(ch) for ch in s) + tr * (len(s) - 1)
        if anchor[0] == 'm':
            X -= total / 2
        elif anchor[0] == 'r':
            X -= total
        a = 'l' + anchor[1]
        for ch in s:
            d.text((X, Y), ch, font=f, fill=col, anchor=a)
            X += f.getlength(ch) + tr
        w = total
    if alpha < 1.0:
        canvas.paste(layer, (0, 0), layer)
    return w


def type_on(s, p):
    """Typewriter: the first round(p * len) characters."""
    n = int(round(clamp(p) * len(s)))
    return s[:n]


def glyph(ctx, ch, path, size_px, fill, ink=False):
    key = ('g', ch, path, int(size_px), fill, ink)
    g = ctx._cache.get(key)
    if g is None:
        f = ImageFont.truetype(path, max(4, int(size_px)))
        x0, y0, x1, y1 = f.getbbox(ch, anchor='ls')
        im = Image.new('L', (x1 - x0 + 4, y1 - y0 + 4), 0)
        ImageDraw.Draw(im).text((2 - x0, 2 - y0), ch, font=f, fill=255, anchor='ls')
        g = (im, x0 - 2, y0 - 2, f.getlength(ch))
        if len(ctx._cache) > 400:
            ctx._cache.clear()
        ctx._cache[key] = g
    return g


def monumental(ctx, canvas, word, cx, baseline, width, fill, rise=None, clip_below=None, ink=True,
               offset=None, offset_color=SIGNAL, tracking=-0.01):
    """Huge condensed word, letter by letter. `width` px for the whole word.
    rise: list of 0..1 per letter (0 = hidden under `clip_below`, 1 = in place).
    offset: (dx, dy) px of a red mis-registered copy printed underneath."""
    path = paths.FONT_DISPLAY
    ref = ImageFont.truetype(path, 1000)
    adv = [ref.getlength(c) for c in word]
    tr = tracking * 1000
    total = sum(adv) + tr * (len(word) - 1)
    size = 1000.0 * width / total
    k = size / 1000.0
    x = cx - width / 2
    for i, ch in enumerate(word):
        m, ox, oy, _ = glyph(ctx, ch, path, size, None)
        r = 1.0 if rise is None else rise[i]
        gh = m.height
        dy = (1 - r) * (gh * 1.05)
        gx, gy = int(round(x + ox)), int(round(baseline + oy + dy))
        mask = m
        if ink:
            reg = ctx.ink.crop((max(0, gx), max(0, gy), max(0, gx) + m.width, max(0, gy) + m.height))
            mask = ImageChops.multiply(m, reg)
        if clip_below is not None:
            keep = int(clip_below - gy)
            if keep <= 0:
                x += adv[i] * k + tr * k
                continue
            if keep < mask.height:
                mask = mask.crop((0, 0, mask.width, keep))
        if offset is not None and (offset[0] or offset[1]):
            canvas.paste(offset_color, (gx + int(offset[0]), gy + int(offset[1])), mask)
        canvas.paste(fill, (gx, gy), mask)
        x += adv[i] * k + tr * k
    return size


# ---------------------------------------------------------------- noise / smoke
_LAT = np.random.default_rng(11).random((256, 256)).astype(np.float32)


def _vnoise(x, y):
    xi = np.floor(x).astype(np.int32); yi = np.floor(y).astype(np.int32)
    xf = x - xi; yf = y - yi
    u = xf * xf * (3 - 2 * xf); v = yf * yf * (3 - 2 * yf)
    xi &= 255; yi &= 255
    x1 = (xi + 1) & 255; y1 = (yi + 1) & 255
    a = _LAT[yi, xi]; b = _LAT[yi, x1]; c = _LAT[y1, xi]; d = _LAT[y1, x1]
    return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v


def fbm(x, y, octaves=5):
    tot = np.zeros_like(x); amp = 0.5; fr = 1.0; norm = 0.0
    for i in range(octaves):
        tot += amp * _vnoise(x * fr + i * 17.3, y * fr - i * 9.1)
        norm += amp; amp *= 0.5; fr *= 2.03
    return tot / norm


_GRID = {}


def smoke(ctx, t, ox=0.15, oy=1.05, drift=0.32, spread=0.55, density=1.0, seed=0.0, rise=0.11, scale=3.2):
    """Volumetric-looking smoke: domain-warped fbm, rising and curling, computed at low resolution.
    Returns an L mask at full size. (ox, oy): source of the plume in frame fractions."""
    gw, gh = 216, 384
    key = (gw, gh)
    if key not in _GRID:
        yy, xx = np.mgrid[0:gh, 0:gw].astype(np.float32)
        _GRID[key] = (xx / gw, yy / gh)
    X, Y = _GRID[key]
    px, py = X * scale * 0.5625, Y * scale
    q1 = fbm(px + seed + t * 0.05, py + t * rise * 3.2 + seed * 3, 4)
    q2 = fbm(px + 5.2 + seed, py + 1.3 + t * rise * 3.2, 4)
    r = fbm(px + 2.6 * q1 + t * 0.07, py + 2.6 * q2 + t * rise * 4.5, 5)
    # plume: rises from (ox, oy), leans right as it goes up, widens
    h = np.clip((oy - Y) / 1.0, 0, None)
    centre = ox + drift * h + 0.05 * np.sin(h * 5 + t * 0.6)
    width = 0.08 + spread * h
    plume = np.exp(-((X - centre) ** 2) / (2 * width ** 2)) * np.clip(1.2 - h * 0.9, 0, 1) * (Y < oy + 0.05)
    dens = np.clip((r - 0.42) / 0.38, 0, 1) ** 1.6 * plume * density
    m = Image.fromarray((np.clip(dens, 0, 1) * 255).astype(np.uint8))
    return m.resize((ctx.W, ctx.H), Image.BICUBIC).filter(ImageFilter.GaussianBlur(ctx.s * 1.2))


def add_smoke(ctx, canvas, mask, color=(170, 178, 190), strength=0.85):
    m = mask if strength >= 1 else mask.point(lambda v: int(v * strength))
    return Image.composite(Image.new('RGB', canvas.size, color), canvas, m)


# ---------------------------------------------------------------- light, focus, grade
def radial_mask(ctx, cx, cy, rx, ry, inner=0.0, power=1.6, low=96):
    """L mask, 255 inside an ellipse (frame fractions), soft falloff. Computed small, upscaled."""
    w, h = 135, 240
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.sqrt(((xx / w - cx) / rx) ** 2 + ((yy / h - cy) / ry) ** 2)
    v = np.clip(1 - (d - inner) / (1 - inner + 1e-6), 0, 1) ** power
    m = Image.fromarray((v * 255).astype(np.uint8))
    return m.resize((ctx.W, ctx.H), Image.BICUBIC)


def band_mask(size, pos, width, angle=0.0, softness=1.0):
    """L mask of a soft light band crossing `size`; pos in 0..1 along the band normal."""
    w, h = max(8, size[0] // 8), max(8, size[1] // 8)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    a = math.radians(angle)
    u = (xx / w) * math.cos(a) + (yy / h) * math.sin(a)
    v = np.exp(-((u - pos) ** 2) / (2 * (width * softness) ** 2))
    return Image.fromarray((v * 255).astype(np.uint8)).resize(size, Image.BICUBIC)


def lit(img, mask, low=0.72, high=1.32):
    """Raking light: darkens away from the band, lifts inside it (no colour change)."""
    lut_lo = [int(clamp(i * low / 255.0) * 255) for i in range(256)]
    lut_hi = [int(clamp(i * high / 255.0) * 255) for i in range(256)]
    base = img.convert('RGB') if img.mode == 'RGBA' else img
    dark = base.point(lut_lo * 3)
    bright = base.point(lut_hi * 3)
    out = Image.composite(bright, dark, mask.resize(base.size) if mask.size != base.size else mask)
    if img.mode == 'RGBA':
        out.putalpha(img.getchannel('A'))
    return out


def focus(ctx, canvas, sharp_mask, radius_units=10):
    """Shallow depth of field: blurs where the mask is dark (lens blur approximation)."""
    W, H = canvas.size
    small = canvas.resize((W // 4, H // 4), Image.BILINEAR).filter(ImageFilter.GaussianBlur(ctx.u(radius_units) / 4))
    return Image.composite(canvas, small.resize((W, H), Image.BICUBIC), sharp_mask)


def lut(contrast=1.0, pivot=0.45, lift=0.0, gain=1.0, gamma=1.0, warm=0.0, cool_shadows=0.0, sat=1.0):
    """Per-channel 8-bit LUT (filmic S-curve + split toning). Applied with Image.point (C speed)."""
    out = []
    for ch in range(3):
        for i in range(256):
            v = i / 255.0
            v = v ** gamma
            v = pivot + (v - pivot) * contrast
            v = v * gain + lift
            # soft shoulder / toe
            v = clamp(v)
            v = v * v * (3 - 2 * v) * 0.35 + v * 0.65
            if ch == 0:
                v += warm * 0.04 * v - cool_shadows * 0.03 * (1 - v) ** 3
            elif ch == 2:
                v += -warm * 0.05 * v + cool_shadows * 0.05 * (1 - v) ** 3
            out.append(int(round(clamp(v) * 255)))
    return out


def desat(img, amount):
    if amount <= 0:
        return img
    g = img.convert('L').convert('RGB')
    return Image.blend(img, g, amount)


def flash(img, k):
    if k <= 0.003:
        return img
    l = [int(round(i + (255 - i) * k)) for i in range(256)]
    return img.point(l * 3)


def fade(img, k, color=COAL):
    if k <= 0.003:
        return img
    if k >= 0.997:
        return Image.new('RGB', img.size, color)
    return Image.blend(img, Image.new('RGB', img.size, color), k)


def vignette(ctx, img, strength=0.35):
    key = round(strength, 2)
    v = ctx.vig.get(key)
    if v is None:
        m = radial_mask(ctx, 0.5, 0.48, 0.95, 0.85, inner=0.25, power=1.4)
        lo = int(255 * (1 - strength))
        v = m.point(lambda x: lo + (255 - lo) * x // 255).convert('RGB')
        ctx.vig[key] = v
    return ImageChops.multiply(img, v)


def make_grain(W, H, master, n=12):
    rng = np.random.default_rng(5)
    out = []
    amp = 9 if master else 7
    for i in range(n):
        g = rng.normal(0, 1, (H, W)).astype(np.float32)
        im = Image.fromarray(np.clip(128 + g * 40, 0, 255).astype(np.uint8))
        im = im.filter(ImageFilter.GaussianBlur(0.55 * W / 1080))
        a = (np.asarray(im).astype(np.int16) - 128) * amp // 22
        pos = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
        neg = Image.fromarray(np.clip(-a, 0, 255).astype(np.uint8))
        out.append((pos, neg))
    return out


def grain(ctx, img, t):
    """Film grain refreshed at 24 fps (whatever the output frame rate), monochrome."""
    pos, neg = ctx.grain[int(t * 24) % len(ctx.grain)]
    p = Image.merge('RGB', (pos, pos, pos))
    n = Image.merge('RGB', (neg, neg, neg))
    return ImageChops.subtract(ImageChops.add(img, p), n)


# ---------------------------------------------------------------- HUD (REC, timecode, crop marks)
def crop_marks(ctx, img, color=(120, 118, 112), inset=(70, 200), length=34, width=2):
    d = ImageDraw.Draw(img)
    W, H = ctx.W, ctx.H
    ix, iy = ctx.u(inset[0]), ctx.u(inset[1])
    L, w = ctx.u(length), max(1, int(round(ctx.u(width))))
    for x, y, sx, sy in ((ix, iy, 1, 1), (W - ix, iy, -1, 1), (ix, H - iy, 1, -1), (W - ix, H - iy, -1, -1)):
        d.line([(x, y), (x + sx * L, y)], fill=color, width=w)
        d.line([(x, y), (x, y + sy * L)], fill=color, width=w)


def rec(ctx, img, t, label=None, color=PAPER, alpha=1.0, y=238, stopped=False):
    d = ImageDraw.Draw(img)
    x = ctx.u(70)
    yy = ctx.u(y)
    r = ctx.u(9)
    on = stopped or (t % 1.0) < 0.62
    if alpha > 0.02:
        col = tuple(int(c * alpha + 11 * (1 - alpha)) for c in color)
        if stopped:
            d.rectangle([x, yy - r, x + 2 * r, yy + r], fill=SIGNAL)
        elif on:
            d.ellipse([x, yy - r, x + 2 * r, yy + r], fill=SIGNAL)
        f = ctx.font(paths.FONT_MONO, 25)
        sw = 0 if stopped else max(1, int(round(ctx.u(1.6))))
        d.text((x + ctx.u(32), yy), ('STOP ' if stopped else 'REC ') + tc(t), font=f, fill=col, anchor='lm',
               stroke_width=sw, stroke_fill=COAL)
        if label:
            d.text((ctx.W - ctx.u(70), yy), label, font=f, fill=col, anchor='rm', stroke_width=sw, stroke_fill=COAL)
