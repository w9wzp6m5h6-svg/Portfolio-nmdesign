"""SVR — BEYOND THE CANVAS. The six scenes, shot by shot.

Every shot is placed in beats (see Configuration/timeline.json). Coordinates of the works are
source pixels of the original pictures (see 03_DIRECTION_ARTISTIQUE/Storyboard/STORYBOARD.md).
"""
from PIL import Image, ImageDraw

from . import paths
from .engine import (COAL, GREY, INK, OVAL, PAPER, SIGNAL, add_smoke, band_mask, board_quad, camera, clamp, crop_marks,
                     ease_in, ease_io, ease_io_quart, ease_io_sine, ease_out, ease_out_expo, fade, flash, focus, lerp,
                     lit, monumental, place, place_quad, radial_mask, rec, seg, smoke, text, type_on, wobble)

M = paths.FONT_MONO
SERIF = paths.FONT_SERIF
SANS = paths.FONT_TEXT
DISPLAY = paths.FONT_DISPLAY


class Shot:
    def __init__(self, b0, b1, fn, name, source='', move='', transition='', sound='', note=''):
        self.b0, self.b1, self.fn, self.name = b0, b1, fn, name
        self.source, self.move, self.transition, self.sound, self.note = source, move, transition, sound, note


class Scene:
    def __init__(self, sid, title, beats, shots, grade, vig, label, hud=True):
        self.id, self.title, self.beats, self.shots = sid, title, beats, shots
        self.grade, self.vig, self.label, self.hud = grade, vig, label, hud
        self.start = 0.0


# ======================================================================== helpers
def mono(ctx, img, s, x, y, size=25, color=PAPER, anchor='ls', tracking=0.12, alpha=1.0, box=False):
    if box and s:
        f = ctx.font(M, size)
        w = sum(f.getlength(ch) for ch in s) + tracking * f.size * (len(s) - 1)
        x0 = ctx.u(x) - (w / 2 if anchor[0] == 'm' else 0)
        pad = ctx.u(14)
        ImageDraw.Draw(img).rectangle([x0 - pad, ctx.u(y) - f.size - pad * 0.6, x0 + w + pad, ctx.u(y) + pad * 0.9], fill=COAL)
    return text(ctx, img, s, x, y, M, size, color, anchor=anchor, tracking=tracking, alpha=alpha)


def mid_focus(ctx, cx=0.5, cy=0.5, rx=0.42, ry=0.26):
    return radial_mask(ctx, cx, cy, rx, ry, inner=0.35, power=1.2)


def hand(t, amp_px=2.5, amp_rot=0.25, seed=0.0):
    """Handheld micro-movement (source px, degrees)."""
    return wobble(t, seed) * amp_px, wobble(t, seed + 3) * amp_px, wobble(t, seed + 7, 0.5) * amp_rot


def red_wipe(ctx, img, k, from_bottom=True):
    """Signal-red panel: k=0 nothing, k=1 full frame."""
    if k <= 0:
        return img
    h = int(round(ctx.H * clamp(k)))
    d = ImageDraw.Draw(img)
    if from_bottom:
        d.rectangle([0, ctx.H - h, ctx.W, ctx.H], fill=SIGNAL)
    else:
        d.rectangle([0, 0, ctx.W, h], fill=SIGNAL)
    return img


def outline_numeral(ctx, img, s, cx, baseline, size, color=(84, 81, 75)):
    """Outlined giant numeral (stroke only), like the deck numbers of the site."""
    from PIL import ImageChops
    f = ctx.font(DISPLAY, size)
    sw = max(1, int(round(ctx.u(2))))
    full = Image.new('L', img.size, 0)
    ImageDraw.Draw(full).text((ctx.u(cx), ctx.u(baseline)), s, font=f, fill=255, anchor='ms', stroke_width=sw, stroke_fill=255)
    inner = Image.new('L', img.size, 0)
    ImageDraw.Draw(inner).text((ctx.u(cx), ctx.u(baseline)), s, font=f, fill=255, anchor='ms')
    img.paste(color, (0, 0), ImageChops.subtract(full, inner))


def wall(ctx, cy=0.5, strength=38):
    """Charcoal wall lit from above."""
    c = ctx.canvas(COAL)
    m = radial_mask(ctx, 0.5, cy, 0.75, 0.5, inner=0.0, power=1.8)
    lit_wall = Image.new('RGB', c.size, (COAL[0] + strength, COAL[1] + strength - 1, COAL[2] + strength - 3))
    return Image.composite(lit_wall, c, m)


def show_board(ctx, img, key, cx, cy, width, yaw=0.0, pitch=-3.0, light_pos=0.5, light_w=0.22, shadow=True, alpha=1.0):
    """A Paint-Board as an object: rigid plane in perspective, wood edge (thickness), raking light."""
    src = ctx.src[key]
    aspect = src.w / src.h
    X, Y, Wd = ctx.u(cx), ctx.u(cy), ctx.u(width)
    if shadow:
        q = board_quad(X + ctx.u(18), Y + ctx.u(46), Wd * 1.01, aspect, yaw, pitch)
        sh = Image.new('RGBA', img.size, (0, 0, 0, 0))
        bb = place_quad(ctx, sh, src, q, tint=(0, 0, 0))
        if bb:
            x0, y0, x1, y1 = bb
            pad = int(ctx.u(60))
            box = (max(0, x0 - pad), max(0, y0 - pad), min(img.width, x1 + pad), min(img.height, y1 + pad))
            region = sh.crop(box)
            a = region.getchannel('A').point(lambda v: int(v * 0.55 * alpha))
            small = a.resize((max(1, a.width // 6), max(1, a.height // 6)), Image.BILINEAR)
            from PIL import ImageFilter
            a = small.filter(ImageFilter.GaussianBlur(ctx.u(5))).resize(a.size, Image.BICUBIC)
            img.paste((0, 0, 0), box[:2], a)
    th = 0.018 * Wd
    back = board_quad(X, Y, Wd, aspect, yaw, pitch, z=th)
    place_quad(ctx, img, src, back, alpha=alpha, tint=(122, 92, 58))
    front = board_quad(X, Y, Wd, aspect, yaw, pitch)

    def light(layer, x0, y0):
        m = band_mask(layer.size, light_pos, light_w, angle=18)
        return lit(layer, m, low=0.8, high=1.14)

    place_quad(ctx, img, src, front, alpha=alpha, light=light)


# ======================================================================== S01 — THE INTRO
def s01_main(ctx, p, bl, t):
    c = ctx.canvas(COAL)
    dens = seg(bl, 0.1, 1.6) * (1 - 0.45 * seg(bl, 4.6, 7.6))
    if dens > 0.01:
        c = add_smoke(ctx, c, smoke(ctx, t, ox=0.1, oy=1.04, drift=0.36, spread=0.5, density=1.2 * dens), (146, 156, 172), 0.8)
    push = 1.0 + 0.05 * ease_io_sine(bl / 8.0) + 0.42 * ease_in(seg(bl, 6.2, 8.0))
    zx, zy = ctx.u(540), ctx.u(1010)

    def Z(y):
        return zy + (ctx.u(y) - zy) * push

    line_y = Z(1200)
    lp = ease_io(seg(bl, 3.0, 3.55))
    if lp > 0:
        th = ctx.u(7) * push
        ImageDraw.Draw(c).rectangle([0, line_y, ctx.W * lp, line_y + th], fill=SIGNAL)
    rise = [ease_out_expo(seg(bl, 3.5 + i * 0.24, 4.7 + i * 0.24)) for i in range(3)]
    if rise[0] > 0:
        mis = ctx.u(9) * ease_in(seg(bl, 6.6, 8.0)) * push
        monumental(ctx, c, 'SVR', zx, line_y - ctx.u(14) * push, ctx.u(1000) * push, PAPER, rise=rise,
                   clip_below=line_y, offset=(mis, mis * 0.4) if mis > 0.5 else None)
    sub = seg(bl, 5.0, 5.9)
    if sub > 0:
        f = ctx.font(SERIF, 66 * push)
        ImageDraw.Draw(c).text((zx, Z(1318)), type_on('Beyond the canvas.', sub), font=f, fill=PAPER, anchor='ms')
    art = seg(bl, 5.7, 6.2)
    if art > 0:
        s = type_on('ART — FR', art)
        w = text(ctx, c, s, 540 - 70, (Z(1400)) / ctx.s, M, 30 * push, PAPER, anchor='ls', tracking=0.22)
        if art >= 1:
            ImageDraw.Draw(c).rectangle([ctx.u(540 - 70) + w + ctx.u(22), Z(1400) - ctx.u(24) * push,
                                         ctx.u(540 - 70) + w + ctx.u(66), Z(1400) - ctx.u(2) * push], fill=SIGNAL)
    fg = seg(bl, 5.4, 6.6) * (1 - seg(bl, 7.5, 8.0))
    if fg > 0.01:
        c = add_smoke(ctx, c, smoke(ctx, t * 1.3, ox=-0.05, oy=1.12, drift=0.85, spread=0.32, density=1.0 * fg, seed=4.0,
                                    rise=0.17), (168, 176, 188), 0.6)
    return c


# ======================================================================== S02 — THE FACE
def s02_wide(ctx, p, bl, t):
    e = ease_io_sine(p)
    c = camera(ctx, ctx.src['P'], lerp(436, 520, e), lerp(551, 420, e), lerp(1862, 960, e))
    spot = radial_mask(ctx, 0.5, 0.45, 0.62, 0.42, inner=0.2, power=1.4)
    c = Image.composite(c, fade(c, 0.55), spot)
    carry = 1 - seg(bl, 0.0, 1.4)
    if carry > 0.01:
        c = add_smoke(ctx, c, smoke(ctx, t, ox=0.1, oy=1.04, drift=0.36, spread=0.5, density=0.8 * carry), (146, 156, 172), 0.7)
    lab = seg(bl, 0.5, 1.5) * (1 - seg(bl, 2.5, 2.9))
    if lab > 0:
        mono(ctx, c, type_on('N°01 — PORTRAIT ON SHEET MUSIC', seg(bl, 0.5, 1.5)), 70, 1430, 26)
        mono(ctx, c, type_on('PAINT OVER COLLAGED SCORES', seg(bl, 0.9, 1.8)), 70, 1470, 22, GREY)
    return c


def cu(cx0, cy0, h0, cx1, cy1, h1, sharp=(0.5, 0.5, 0.36, 0.22), blur=12, seed=0.0, src='P', rot=0.0):
    def fn(ctx, p, bl, t):
        e = ease_io_sine(p)
        dx, dy, dr = hand(t, 2.0, 0.22, seed)
        c = camera(ctx, ctx.src[src], lerp(cx0, cx1, e) + dx, lerp(cy0, cy1, e) + dy, lerp(h0, h1, e), rot + dr)
        if sharp:
            c = focus(ctx, c, radial_mask(ctx, sharp[0], sharp[1], sharp[2], sharp[3], inner=0.3, power=1.2), blur)
        return c
    return fn


def s02_paper(ctx, p, bl, t):
    e = ease_io_sine(p)
    c = camera(ctx, ctx.src['P'], 176, lerp(285, 340, e), lerp(640, 580, e), -0.6)
    rack = 1 - ease_out(seg(bl, 8.0, 8.9))
    if rack > 0.02:
        c = focus(ctx, c, Image.new('L', c.size, int(255 * (1 - rack))), 22 * rack + 2)
    lab = seg(bl, 8.4, 9.0)
    if lab > 0:
        mono(ctx, c, type_on('ARPÈGES · MAIN GAUCHE · LEGATO', lab), 70, 1470, 24, PAPER)
    return red_wipe(ctx, c, ease_in(seg(bl, 9.45, 10.0)))


# ======================================================================== S03 — THE PROCESS
ST_WIDE_END = (640, 960, 1760, -0.4)
ST_BOARD = (580, 622, 1594, 11.85)      # screen design (gold grills) levelled and centred


def s03_studio(ctx, p, bl, t):
    e = ease_io_sine(p)
    dx, dy, dr = hand(t, 3.0, 0.3, 1.0)
    c = camera(ctx, ctx.src['ST'], lerp(560, ST_WIDE_END[0], e) + dx, lerp(990, ST_WIDE_END[1], e) + dy,
               lerp(1880, ST_WIDE_END[2], e), lerp(1.2, ST_WIDE_END[3], e) + dr)
    lab = seg(bl, 0.6, 1.5)
    if lab > 0:
        mono(ctx, c, type_on('STUDIO — 2024.08.11', lab), 70, 1470, 26, PAPER)
    return red_wipe(ctx, c, 1 - ease_out(seg(bl, 0.0, 0.5)), from_bottom=False)


def s03_push(ctx, p, bl, t):
    e = ease_io(p)
    hold = 1 - e
    dx, dy, dr = hand(t, 3.0 * hold, 0.3 * hold, 1.0)
    a, b = ST_WIDE_END, ST_BOARD
    c = camera(ctx, ctx.src['ST'], lerp(a[0], b[0], e) + dx, lerp(a[1], b[1], e) + dy, lerp(a[2], b[2], e),
               lerp(a[3], b[3], e) + dr)
    lab = seg(bl, 3.0, 3.8)
    if lab > 0:
        mono(ctx, c, type_on('FROM THE SCREEN', lab), 540, 360, 30, PAPER, anchor='ms', tracking=0.24, box=True)
    return c


def s03_scan(ctx, p, bl, t):
    screen = camera(ctx, ctx.src['ST'], *ST_BOARD)
    dim = seg(bl, 4.6, 5.75)
    bg = fade(screen, 0.55 + 0.45 * ease_io(dim))
    wood = bg.copy()
    place(ctx, wood, ctx.src['B1'], ctx.u(540), ctx.u(960), ctx.u(1000))
    x = ctx.W * ease_io(seg(bl, 4.6, 5.35))
    m = Image.new('L', screen.size, 0)
    ImageDraw.Draw(m).rectangle([0, 0, x, ctx.H], fill=255)
    right = fade(screen, 0.25 * dim)
    c = Image.composite(wood, right, m)
    if 0 < x < ctx.W:
        ImageDraw.Draw(c).rectangle([x - ctx.u(2), 0, x + ctx.u(2), ctx.H], fill=SIGNAL)
    if bl < 5.7:
        mono(ctx, c, 'FROM THE SCREEN', 540, 360, 30, PAPER, anchor='ms', tracking=0.24, box=bl < 5.3,
             alpha=1 - seg(bl, 5.3, 5.7))
    tw = seg(bl, 5.1, 5.75)
    if tw > 0:
        f = ctx.font(SERIF, 72)
        ImageDraw.Draw(c).text((ctx.u(540), ctx.u(1380)), type_on('to the wood.', tw), font=f, fill=PAPER, anchor='ms')
    return c


def s03_keys(ctx, p, bl, t):
    e = ease_io_sine(p)
    c = camera(ctx, ctx.src['ST'], lerp(680, 720, e), lerp(1160, 1180, e), lerp(800, 740, e), -9.0)
    return focus(ctx, c, band_mask(c.size, 0.5, 0.16, angle=80), 10)


def s03_lips(ctx, p, bl, t):
    e = ease_io_sine(p)
    c = camera(ctx, ctx.src['B5'], lerp(190, 228, e), lerp(122, 138, e), lerp(680, 600, e))
    return lit(c, band_mask(c.size, lerp(0.25, 0.75, e), 0.28, angle=15), 0.8, 1.15)


def s03_wood(ctx, p, bl, t):
    e = ease_io_sine(p)
    c = camera(ctx, ctx.src['B1F'], lerp(190, 420, e), 118, lerp(720, 640, e))
    c = lit(c, band_mask(c.size, lerp(-0.1, 1.1, e), 0.2, angle=12), 0.74, 1.22)
    lab = seg(bl, 7.3, 8.0)
    if lab > 0:
        mono(ctx, c, type_on('RAW WOOD — BLACK & WHITE — BY HAND', lab), 70, 1470, 24, PAPER)
    return c


def s03_object(ctx, p, bl, t):
    c = wall(ctx)
    e = ease_io_sine(p)
    show_board(ctx, c, 'B1', 540, 960, lerp(1000, 1060, e), yaw=lerp(0, -14, e), pitch=lerp(0, -4, e),
               light_pos=lerp(0.15, 0.45, e))
    lab = seg(bl, 9.0, 9.7)
    if lab > 0:
        mono(ctx, c, type_on('PAINT-BOARD — GOLD GRILLS', lab), 70, 1470, 26, PAPER)
    return c


# ======================================================================== S04 — THE OBJECT
def s04_orbit(ctx, p, bl, t):
    c = wall(ctx)
    e = ease_io_sine(p)
    outline_numeral(ctx, c, '02', 540, 760, lerp(560, 600, e))
    show_board(ctx, c, 'B1', 540, 980, lerp(1060, 1120, e), yaw=lerp(-14, 24, e), pitch=lerp(-4, -2, e),
               light_pos=lerp(0.85, 0.15, e), light_w=0.2)
    mono(ctx, c, 'PAINT-BOARD', 70, 1430, 26, PAPER)
    mono(ctx, c, 'GOLD GRILLS — PAINT ON RAW WOOD', 70, 1470, 22, GREY)
    return c


def board_cu(key, cx0, cx1, cy, w0, w1):
    def fn(ctx, p, bl, t):
        e = ease_io_sine(p)
        c = camera(ctx, ctx.src[key], lerp(cx0, cx1, e), cy, 1920 * lerp(w0, w1, e) / 1080)
        c = lit(c, band_mask(c.size, lerp(0.8, 0.2, e), 0.26, angle=14), 0.78, 1.18)
        return focus(ctx, c, mid_focus(ctx, 0.5, 0.5, 0.5, 0.16), 9)
    return fn


def s04_rack(key, numeral, title, from_right, last=False):
    def fn(ctx, p, bl, t):
        c = wall(ctx)
        slide = ease_out_expo(seg(p, 0.0, 0.42))
        x0 = 1650 if from_right else -570
        cx = lerp(x0, 540, slide)
        drift = ease_io_sine(seg(p, 0.35, 1.0))
        yaw = lerp(28 if from_right else -28, 0, slide) + lerp(0, -7 if from_right else 7, drift)
        outline_numeral(ctx, c, numeral, 540, 760, 580)
        show_board(ctx, c, key, cx, 980, 1090, yaw=yaw, pitch=-3, light_pos=lerp(0.2, 0.8, p), light_w=0.22)
        mono(ctx, c, type_on('PAINT-BOARD', seg(p, 0.2, 0.45)), 70, 1430, 26, PAPER)
        mono(ctx, c, type_on(title, seg(p, 0.3, 0.6)), 70, 1470, 22, GREY)
        if last:
            k = ease_in(seg(p, 0.55, 1.0))
            c = Image.composite(c, fade(c, k), band_mask(c.size, lerp(0.5, 1.4, k), 0.2, angle=20)) if k < 1 else fade(c, 1)
            c = fade(c, ease_in(seg(p, 0.75, 1.0)))
        return c
    return fn


# ======================================================================== S05 — THE EXHIBITION
def s05_lights(ctx, p, bl, t):
    c = camera(ctx, ctx.src['EX'], 600, 980, 1880)
    keys = [(0.0, 0.0), (0.32, 0.0), (0.36, 0.75), (0.44, 0.08), (0.58, 0.85), (0.66, 0.35), (0.8, 0.6), (1.2, 1.0)]
    k = 1.0
    for (b0, v0), (b1, v1) in zip(keys, keys[1:]):
        if b0 <= bl <= b1:
            k = lerp(v0, v1, (bl - b0) / (b1 - b0))
            break
    return fade(c, 1 - k)


def s05_travel(ctx, p, bl, t):
    e = ease_io_sine(p)
    dx, dy, dr = hand(t, 1.5, 0.15, 2.0)
    c = camera(ctx, ctx.src['EX'], lerp(700, 430, e) + dx, lerp(990, 975, e) + dy, lerp(1500, 1380, e), lerp(-0.6, 0.5, e) + dr)
    for i, (word, b0, base) in enumerate((('BLACK WALLS.', 1.7, 1250), ('FOCUSED LIGHT.', 2.5, 1405))):
        n = len(word)
        rise = []
        for j in range(n):
            r_in = ease_out_expo(seg(bl, b0 + j * 0.05, b0 + j * 0.05 + 0.7))
            r_out = ease_in(seg(bl, 4.3 + j * 0.02, 4.75 + j * 0.02))
            rise.append(r_in * (1 - r_out))
        if max(rise) > 0:
            size = 150
            from PIL import ImageFont
            ref = ImageFont.truetype(DISPLAY, 1000)
            wpx = ctx.u(size) * sum(ref.getlength(ch) for ch in word) / 1000 * 0.99
            monumental(ctx, c, word, ctx.u(64) + wpx / 2, ctx.u(base), wpx, PAPER, rise=rise,
                       clip_below=ctx.u(base) + ctx.u(4), ink=True)
    lab = seg(bl, 1.4, 2.3) * (1 - seg(bl, 4.4, 4.8))
    if lab > 0:
        mono(ctx, c, type_on('EXHIBITION — 2025.12.02', seg(bl, 1.4, 2.3)), 70, 1470, 24, PAPER)
    return c


def s05_approach(ctx, p, bl, t):
    e = ease_io(p)
    dx, dy, dr = hand(t, 1.2, 0.12, 2.5)
    c = camera(ctx, ctx.src['EX'], lerp(430, 467, e) + dx, lerp(975, 905, e) + dy, lerp(1380, 760, e), lerp(0.5, 0, e) + dr)
    return c


def s05_boards(ctx, p, bl, t):
    e = ease_io_sine(p)
    c = camera(ctx, ctx.src['EX'], lerp(185, 200, e), 905, lerp(660, 610, e))
    lab = seg(bl, 7.2, 7.9)
    if lab > 0:
        mono(ctx, c, type_on('SCREEN — WOOD — WALL', lab), 540, 1470, 26, PAPER, anchor='ms', tracking=0.2, box=True)
    return c


def s05_woman(ctx, p, bl, t):
    e = ease_io_sine(p)
    c = camera(ctx, ctx.src['EX'], lerp(772, 778, e), lerp(800, 785, e), lerp(620, 540, e))
    return focus(ctx, c, mid_focus(ctx, 0.5, 0.45, 0.38, 0.3), 10)


# ======================================================================== S06 — THE SIGNATURE
def word_card(word, bg, fg, mis=False, push=0.06, width=1180):
    def fn(ctx, p, bl, t):
        c = ctx.canvas(bg)
        k = 1 + push * ease_out(p)
        monumental(ctx, c, word, ctx.u(540), ctx.u(1180) + ctx.u(260) * (k - 1), ctx.u(width) * k, fg,
                   offset=(ctx.u(10), ctx.u(4)) if mis else None, ink=True)
        return c
    return fn


def still(key, cx, cy, h, rot=0.0, push=0.06):
    def fn(ctx, p, bl, t):
        return camera(ctx, ctx.src[key], cx, cy, h * (1 - push * ease_out(p)), rot)
    return fn


def s06_card(ctx, p, bl, t):
    c = ctx.canvas(PAPER)
    d = ImageDraw.Draw(c)
    # the original logo: grey oval + paper letters
    bw = ctx.u(880) * (1 + 0.025 * (1 - ease_out(seg(bl, 5.65, 9.5))))
    bh = bw * 768 / 1627
    cx, cy = ctx.u(540), ctx.u(860)
    iris = ease_out_expo(seg(bl, 5.65, 6.2))
    if iris > 0:
        ow, oh = bw * iris, bh * iris
        key = ('oval', int(bw))
        ov = ctx._cache.get(key)
        if ov is None:
            ss = 3
            big = Image.new('L', (int(bw * ss), int(bh * ss)), 0)
            ImageDraw.Draw(big).ellipse([0, 0, big.width - 1, big.height - 1], fill=255)
            ov = big.resize((int(bw), int(bh)), Image.LANCZOS)
            ctx._cache[key] = ov
        m = ov.resize((max(1, int(ow)), max(1, int(oh))), Image.BICUBIC)
        c.paste(OVAL, (int(cx - ow / 2), int(cy - oh / 2)), m)
    lr = ease_out(seg(bl, 5.95, 6.6))
    if lr > 0:
        L = ctx.logo_letters
        lw, lh = bw * 0.6644, bh * 0.8685
        lx, ly = cx - bw / 2 + bw * 0.169, cy - bh / 2 + bh * 0.0521
        key = ('letters', int(lw))
        li = ctx._cache.get(key)
        if li is None:
            li = L.resize((int(lw), int(lh)), Image.LANCZOS)
            ctx._cache[key] = li
        a = li.getchannel('A')
        keep = int(li.height * lr)
        top = li.height - keep
        mis = ctx.u(8) * (1 - ease_out(seg(bl, 6.2, 7.0)))
        if keep > 0:
            region = a.crop((0, top, li.width, li.height))
            if mis > 0.5:
                c.paste(SIGNAL, (int(lx + mis), int(ly + top + mis * 0.4)), region)
            c.paste(PAPER, (int(lx), int(ly + top)), region)
    art = seg(bl, 6.6, 7.2)
    if art > 0:
        s = type_on('ART — FR', art)
        w = text(ctx, c, s, 540, 1205, M, 40, INK, anchor='ms', tracking=0.3)
        if art >= 1:
            x1 = ctx.u(540) + w / 2 + ctx.u(26)
            d.rectangle([x1, ctx.u(1205) - ctx.u(30), x1 + ctx.u(58), ctx.u(1205) - ctx.u(2)], fill=SIGNAL)
    sig = seg(bl, 7.0, 7.7)
    if sig > 0:
        text(ctx, c, type_on('NM DESIGN × SVR', sig), 540, 1395, M, 30, INK, anchor='ms', tracking=0.3)
        rule = ease_io(seg(bl, 7.0, 7.8))
        d.line([(ctx.u(540) - ctx.u(150) * rule, ctx.u(1330)), (ctx.u(540) + ctx.u(150) * rule, ctx.u(1330))],
               fill=(150, 146, 138), width=max(1, int(ctx.u(2))))
    top = seg(bl, 6.4, 7.2)
    if top > 0:
        text(ctx, c, type_on('BEYOND THE CANVAS', top), 540, 470, M, 24, (110, 106, 98), anchor='ms', tracking=0.34)
    crop_marks(ctx, c, color=(176, 170, 160), inset=(70, 380))
    whiteout = 1 - ease_out(seg(bl, 5.0, 5.7))
    return flash(c, whiteout * 0.9) if whiteout > 0 else c


# ======================================================================== the film
def montage():
    seq = [
        (0.75, still('P', 540, 470, 540), 0.85, 'Smoke at the lips (painting)'),
        (0.75, word_card('BEYOND', SIGNAL, COAL, width=1240), 0.0, 'Type: BEYOND on signal red'),
        (0.75, still('B1F', 445, 118, 640), 0.7, 'Gold grills (board)'),
        (0.75, word_card('THE', PAPER, INK, width=1300), 0.0, 'Type: THE on paper'),
        (0.25, still('ST', 560, 440, 1150, 8), 0.5, 'Designs on screen'),
        (0.25, still('B5', 205, 125, 640), 0.0, 'Lips, cigarette (board)'),
        (0.25, still('EX', 467, 905, 900), 0.5, 'Exhibition, big canvas'),
        (0.25, still('B3F', 430, 125, 640), 0.0, 'Tongue (board)'),
        (0.25, still('P', 450, 250, 560), 0.5, 'Fists, cigarette (painting)'),
        (0.25, still('B4F', 330, 140, 660), 0.0, 'Profile, cigarette (board)'),
        (0.25, word_card('CANVAS.', COAL, PAPER, mis=True, width=1250), 0.6, 'Type: CANVAS. red mis-registration'),
        (0.25, still('P', 436, 551, 1862), 0.0, 'The painting, whole'),
    ]
    shots, flashes, b = [], [], 0.0
    for dur, fn, fl, name in seq:
        shots.append(Shot(b, b + dur, fn, name, transition='hard cut on the beat' + (', photo flash' if fl else ''),
                          sound='impact' if 'Type' in name else ('flash' if fl else 'tick')))
        if fl:
            flashes.append((b, fl))
        b += dur
    shots.append(Shot(b, 13.0, s06_card, 'End card — logo, ART — FR, NM DESIGN × SVR',
                      source='Logo SVR ART (original letters + oval)', move='iris on the oval, letters unmasked bottom→top, then still',
                      transition='white flash into paper', sound='low impact + air'))
    return shots, flashes


def build(ctx):
    S = []
    S.append(Scene('S01', 'THE INTRO', 8, [
        Shot(0, 8, s01_main, 'Black, smoke, REC — red line reveals SVR', source='Recreated from the HeyGen intro layout (no watermark)',
             move='slow push-in, accelerating to the cut', transition='hard cut on beat 8',
             sound='projector hum, REC beep, whoosh, letter ticks, riser, hit'),
    ], grade=dict(contrast=1.05, cool_shadows=0.6), vig=0.45, label='SVR — BEYOND THE CANVAS'))

    S.append(Scene('S02', 'THE FACE', 10, [
        Shot(0, 3, s02_wide, 'Wide on the work → dolly to the face', source='Portrait on sheet music (P)',
             move='push-in 1862→960 src px', transition='intro smoke dissolves into the painted smoke', sound='air, soft whoosh'),
        Shot(3, 4.5, cu(548, 392, 610, 566, 398, 560, seed=1), 'Close: the face, eyes closed', source='P (560, 395)',
             move='slow push + handheld', sound='tick'),
        Shot(4.5, 5.5, cu(436, 262, 580, 456, 214, 530, sharp=(0.5, 0.42, 0.4, 0.24), seed=2), 'Fists, cigarette, smoke',
             source='P (450, 230)', move='tilt up to the cigarette tip', sound='tick'),
        Shot(5.5, 6.0, cu(300, 436, 540, 310, 440, 520, seed=3), 'Jewellery: the watch', source='P (300, 440)', sound='tick'),
        Shot(6.0, 6.5, cu(566, 790, 560, 560, 812, 530, seed=4), 'Jewellery: chain and cross', source='P (560, 800)', sound='tick'),
        Shot(6.5, 8.0, cu(540, 478, 580, 540, 470, 520, sharp=(0.5, 0.5, 0.42, 0.24), seed=5), 'Smoke at the lips',
             source='P (540, 470)', move='slow push', sound='air'),
        Shot(8.0, 10.0, s02_paper, 'The old score: ARPÈGES (rack focus)', source='P (176, 300)',
             move='rack focus blur→sharp, tilt down', transition='signal-red panel rises', sound='paper, swipe'),
    ], grade=dict(contrast=1.08, warm=0.35), vig=0.5, label='02 / THE FACE'))

    S.append(Scene('S03', 'THE PROCESS', 10, [
        Shot(0, 2.5, s03_studio, 'Studio: the designs on the MacBook', source='Studio story 2024.08.11 (ST)',
             move='lateral handheld dolly', transition='red panel retracts upward', sound='room, keyboard ambience'),
        Shot(2.5, 4.5, s03_push, 'Push into the screen, camera levels the deck', source='ST, design 2 (gold grills)',
             move='push + roll 0→11.85°', sound='whoosh'),
        Shot(4.5, 5.75, s03_scan, 'Screen → wood: the painted board replaces the design', source='ST + Paint-Board gold grills (B1)',
             move='scan line wipe, screen light dies', transition='shape match: deck on screen = painted deck', sound='scan zap'),
        Shot(5.75, 6.25, s03_keys, 'Keyboard (digital side)', source='ST keyboard', sound='key taps'),
        Shot(6.25, 7.0, s03_lips, 'Painted lips + cigarette (the other design)', source='5th Paint-Board, centre only (B5)',
             move='slow push, raking light', sound='brush stroke'),
        Shot(7.0, 8.75, s03_wood, 'Raw wood and brushwork, raking light', source='B1', move='lateral macro slide',
             sound='brush strokes', note='INSERT TO SHOOT: hands painting, side camera, 120 fps'),
        Shot(8.75, 10, s03_object, 'The board becomes an object', source='B1', move='starts to turn (yaw 0→-14°)', sound='low swell'),
    ], grade=dict(contrast=1.06, cool_shadows=0.3), vig=0.35, label='03 / THE PROCESS'))

    S.append(Scene('S04', 'THE OBJECT', 10, [
        Shot(0, 4, s04_orbit, 'Orbit around the board', source='B1', move='virtual orbit yaw -14→+24°, dolly in, raking light',
             sound='orbit whoosh'),
        Shot(4, 5, board_cu('B1F', 400, 470, 118, 400, 350), 'Macro: the gold grills', source='B1', move='slide + light', sound='tick'),
        Shot(5, 5.5, board_cu('B2F', 430, 470, 112, 360, 330), 'Macro: gold tooth', source='Paint-Board 02', sound='tick'),
        Shot(5.5, 7.0, s04_rack('B2', '03', 'SUNGLASSES, GOLD TEETH — RAW WOOD', True), 'Rack: board 03 slides in',
             source='Paint-Board 02 (site n°03)', move='slide + yaw', sound='slide, wood knock'),
        Shot(7.0, 8.5, s04_rack('B3', '04', 'TONGUE, HAND, HAIR — RAW WOOD', False), 'Rack: board 04', source='Paint-Board 03',
             move='slide + yaw', sound='slide, wood knock'),
        Shot(8.5, 10, s04_rack('B4', '05', 'PROFILE, CIGARETTE — RAW WOOD', True, last=True), 'Rack: board 05 — light goes out',
             source='Paint-Board 04', move='slide + yaw, light sweeps off', transition='studio light dies → black', sound='slide, knock, light off'),
    ], grade=dict(contrast=1.08, warm=0.05), vig=0.42, label='04 / THE OBJECT'))

    S.append(Scene('S05', 'THE EXHIBITION', 10, [
        Shot(0, 1.2, s05_lights, 'Black → the spotlights come on', source='Exhibition story 2025.12.02 (EX, full height)',
             transition='exhibition light answers the studio light', sound='switch clunk, hum'),
        Shot(1.2, 5, s05_travel, 'Lateral travelling along the black walls', source='EX', move='dolly right→left, push',
             sound='room, type ticks'),
        Shot(5, 7, s05_approach, 'Approach: the big canvas on sheet music', source='EX (467, 905)', move='push-in', sound='swell'),
        Shot(7, 8.5, s05_boards, 'The boards on the wall (= the designs on the screen)', source='EX (185, 905)', sound='tick'),
        Shot(8.5, 10, s05_woman, 'Portrait on the wall', source='EX (775, 790)', move='slow push', transition='flash', sound='riser'),
    ], grade=dict(contrast=1.08, cool_shadows=0.5), vig=0.45, label='05 / THE EXHIBITION'))

    m, flashes = montage()
    S.append(Scene('S06', 'THE SIGNATURE', 13, m, grade=dict(contrast=1.1), vig=0.3, label='06 / THE SIGNATURE'))

    cfg = {s['id']: s['beats'] for s in ctx.cfg['scenes']}
    b = 0.0
    for sc in S:
        if cfg.get(sc.id) != sc.beats:
            raise SystemExit('timeline.json: %s must last %s beats (shots are placed in beats inside the scene)' % (sc.id, sc.beats))
        sc.start = b
        b += sc.beats
    s06 = S[-1].start
    global_flashes = [(S[4].start + 10.0, 0.9)] + [(s06 + fb, k) for fb, k in flashes]
    return S, b, global_flashes


def events(S):
    """Sound events in absolute beats: (beat, kind, params)."""
    st = {s.id: s.start for s in S}
    ev = [(0, 'hum', {'dur': 8.2}), (0, 'room', {'dur': 61.5}), (0.5, 'beep', {}), (3.0, 'whoosh', {'dur': 0.6}),
          (6.0, 'riser', {'dur': 2.0}), (8.0, 'hit', {})]
    ev += [(3.5 + i * 0.24, 'tick', {'v': 0.8}) for i in range(3)]
    ev += [(5.0 + i * 0.06, 'type', {}) for i in range(0, 18, 3)]
    for sc in S:
        for sh in sc.shots[1:] if sc.id != 'S06' else sc.shots:
            ev.append((sc.start + sh.b0, 'tick', {'v': 0.5}))
    s2, s3, s4, s5, s6 = st['S02'], st['S03'], st['S04'], st['S05'], st['S06']
    ev += [(s2 + 0.2, 'whoosh', {'dur': 1.6, 'soft': True}), (s2 + 8.0, 'paper', {'dur': 1.4}), (s2 + 9.4, 'swipe', {'dur': 0.6})]
    ev += [(s3 + 2.6, 'whoosh', {'dur': 1.6, 'soft': True}), (s3 + 4.6, 'scan', {'dur': 0.75}), (s3 + 5.75, 'keys', {'dur': 0.5}),
           (s3 + 6.3, 'brush', {}), (s3 + 7.1, 'brush', {}), (s3 + 7.8, 'brush', {}), (s3 + 8.4, 'brush', {}),
           (s3 + 8.75, 'swell', {'dur': 1.25})]
    ev += [(s4 + 0.0, 'orbit', {'dur': 4.0}), (s4 + 5.5, 'slide', {}), (s4 + 5.75, 'knock', {}), (s4 + 7.0, 'slide', {}),
           (s4 + 7.25, 'knock', {}), (s4 + 8.5, 'slide', {}), (s4 + 8.75, 'knock', {}), (s4 + 9.3, 'lightoff', {})]
    ev += [(s5 + 0.34, 'switch', {}), (s5 + 0.57, 'switch', {'v': 0.6}), (s5 + 0.5, 'hum', {'dur': 9.6, 'v': 0.5}),
           (s5 + 1.7, 'whoosh', {'dur': 0.7, 'soft': True}), (s5 + 2.5, 'whoosh', {'dur': 0.7, 'soft': True}),
           (s5 + 5.0, 'swell', {'dur': 2.0}), (s5 + 8.5, 'riser', {'dur': 1.5})]
    for sh in S[5].shots[:-1]:
        kind = 'impact' if 'Type' in sh.name else ('flash' if 'flash' in sh.transition else None)
        if kind:
            ev.append((s6 + sh.b0, kind, {}))
    ev += [(s5 + 10.0, 'flash', {}), (s6 + 3.0, 'riser', {'dur': 2.0}), (s6 + 5.0, 'flash', {'v': 1.0}),
           (s6 + 5.65, 'boom', {}), (s6 + 6.6, 'type', {}), (s6 + 6.85, 'type', {}), (s6 + 7.05, 'type', {}),
           (s6 + 7.3, 'type', {}), (s6 + 7.5, 'type', {})]
    return sorted(ev, key=lambda e: e[0])
