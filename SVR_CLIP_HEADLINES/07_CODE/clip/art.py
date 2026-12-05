"""SVR's real works, filmed by a virtual camera (reuses the engine of SVR_REEL_CAMPAIGN).

Every function: f(ctx, p, shot) -> RGB image, p = 0..1 progress through the shot.
The paintings are only framed, moved (rigid planes), lit and focused — never redrawn.
"""
import os
import sys

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
REEL = os.path.normpath(os.path.join(HERE, '..', '..', '..', 'SVR_REEL_CAMPAIGN', '07_PROJECT', 'Code'))
if REEL not in sys.path:
    sys.path.insert(0, REEL)

from reel import engine as E          # noqa: E402
from reel import scenes as SC         # noqa: E402

COAL, PAPER, SIGNAL, INK, GREY = E.COAL, E.PAPER, E.SIGNAL, E.INK, E.GREY


def caption(ctx, img, s, p, a=0.15, b=0.5, y=1500):
    k = E.seg(p, a, b)
    if k > 0:
        SC.mono(ctx, img, E.type_on(s, k), 70, y, 24, PAPER)


def studio_screen(ctx, p, sh):
    """SVR's studio photo: push + roll into the gold-grills design, then a scan line swaps it for the painted board."""
    st = ctx.src['ST']
    e = E.ease_io(E.seg(p, 0.0, 0.62))
    a, b = (640, 960, 1760, -0.4), (580, 622, 1594, 11.85)
    if p < 0.62:
        c = E.camera(ctx, st, E.lerp(a[0], b[0], e), E.lerp(a[1], b[1], e), E.lerp(a[2], b[2], e), E.lerp(a[3], b[3], e))
        caption(ctx, c, 'STUDIO — SVR — 2024.08.11', p, 0.05, 0.4)
        return c
    screen = E.camera(ctx, st, *b)
    k = E.seg(p, 0.62, 1.0)
    bg = E.fade(screen, 0.55 + 0.45 * E.ease_io(k))
    wood = bg.copy()
    E.place(ctx, wood, ctx.src['B1'], ctx.u(540), ctx.u(960), ctx.u(1000))
    x = ctx.W * E.ease_io(E.seg(k, 0.0, 0.7))
    m = Image.new('L', screen.size, 0)
    ImageDraw.Draw(m).rectangle([0, 0, x, ctx.H], fill=255)
    c = Image.composite(wood, E.fade(screen, 0.25 * k), m)
    if 0 < x < ctx.W:
        ImageDraw.Draw(c).rectangle([x - ctx.u(3), 0, x + ctx.u(3), ctx.H], fill=SIGNAL)
    if k > 0.55:
        f = ctx.font(E.paths.FONT_SERIF, 76)
        ImageDraw.Draw(c).text((ctx.u(540), ctx.u(1380)), E.type_on('from the screen to the wood.', E.seg(k, 0.55, 1.0)),
                               font=f, fill=PAPER, anchor='ms')
    return c


def board_wood(ctx, p, sh):
    e = E.ease_io_sine(p)
    c = E.camera(ctx, ctx.src['B1F'], E.lerp(160, 430, e), 118, E.lerp(700, 620, e))
    return E.lit(c, E.band_mask(c.size, E.lerp(-0.1, 1.1, e), 0.2, angle=12), 0.74, 1.22)


def portrait_orbit(ctx, p, sh):
    """The painting as a rigid plane on a charcoal wall, the camera orbits a few degrees (real perspective)."""
    c = SC.wall(ctx, cy=0.48, strength=44)
    e = E.ease_io_sine(p)
    src = ctx.src['P']
    width = E.lerp(960, 1120, e)
    q = E.board_quad(ctx.u(540), ctx.u(930), ctx.u(width), src.w / src.h, E.lerp(-16, 6, e), E.lerp(4, -2, e), dist=2.6)
    sh_q = [(x + ctx.u(26), y + ctx.u(34)) for x, y in q]
    shadow = Image.new('RGBA', c.size, (0, 0, 0, 0))
    E.place_quad(ctx, shadow, src, sh_q, tint=(0, 0, 0))
    a = shadow.getchannel('A').point(lambda v: int(v * 0.5))
    small = a.resize((c.width // 8, c.height // 8), Image.BILINEAR)
    from PIL import ImageFilter
    a = small.filter(ImageFilter.GaussianBlur(ctx.u(4))).resize(c.size, Image.BICUBIC)
    c.paste((0, 0, 0), (0, 0), a)

    def light(layer, x0, y0):
        return E.lit(layer, E.band_mask(layer.size, E.lerp(0.2, 0.75, e), 0.34, angle=20), 0.8, 1.12)

    E.place_quad(ctx, c, src, q, light=light)
    caption(ctx, c, 'N°01 — PORTRAIT ON SHEET MUSIC', p, 0.25, 0.7, y=1620)
    return c


CU = {
    'face': (548, 392, 610, 566, 398, 520, (0.5, 0.5, 0.36, 0.22)),
    'fists': (436, 262, 560, 456, 214, 500, (0.5, 0.42, 0.4, 0.24)),
    'watch': (300, 436, 520, 312, 440, 480, (0.5, 0.5, 0.4, 0.24)),
}


def portrait_cu(ctx, p, sh):
    x0, y0, h0, x1, y1, h1, sharp = CU[sh['which']]
    e = E.ease_io_sine(p)
    dx, dy, dr = SC.hand(sh['t0'] + p, 2.0, 0.2, len(sh['which']))
    c = E.camera(ctx, ctx.src['P'], E.lerp(x0, x1, e) + dx, E.lerp(y0, y1, e) + dy, E.lerp(h0, h1, e), dr)
    return E.focus(ctx, c, E.radial_mask(ctx, *sharp, inner=0.3, power=1.2), 12)


def portrait_paper(ctx, p, sh):
    e = E.ease_io_sine(p)
    c = E.camera(ctx, ctx.src['P'], 176, E.lerp(285, 340, e), E.lerp(640, 580, e), -0.6)
    rack = 1 - E.ease_out(E.seg(p, 0.0, 0.5))
    if rack > 0.02:
        c = E.focus(ctx, c, Image.new('L', c.size, int(255 * (1 - rack))), 22 * rack + 2)
    caption(ctx, c, 'ARPÈGES · MAIN GAUCHE · LEGATO', p, 0.35, 0.75)
    return SC.red_wipe(ctx, c, E.ease_in(E.seg(p, 0.78, 1.0)))


def board_orbit(ctx, p, sh):
    c = SC.wall(ctx)
    e = E.ease_io_sine(p)
    SC.outline_numeral(ctx, c, '02', 540, 760, E.lerp(560, 600, e))
    SC.show_board(ctx, c, sh.get('key', 'B1'), 540, 980, E.lerp(1060, 1120, e), yaw=E.lerp(-16, 22, e), pitch=E.lerp(-4, -2, e),
                  light_pos=E.lerp(0.85, 0.15, e), light_w=0.2)
    caption(ctx, c, 'PAINT-BOARD — GOLD GRILLS — RAW WOOD', p, 0.1, 0.45, y=1430)
    return c


def board_macro(ctx, p, sh):
    e = E.ease_io_sine(p)
    c = E.camera(ctx, ctx.src[sh.get('key', 'B1F')], E.lerp(400, 470, e), 118, 1920 * E.lerp(400, 350, e) / 1080)
    c = E.lit(c, E.band_mask(c.size, E.lerp(0.8, 0.2, e), 0.26, angle=14), 0.78, 1.18)
    return E.focus(ctx, c, SC.mid_focus(ctx, 0.5, 0.5, 0.5, 0.16), 9)


def board_rack(ctx, p, sh):
    return SC.s04_rack(sh['key'], sh['numeral'], sh['title'] + ' — RAW WOOD', sh.get('from_right', True))(ctx, p, 0, 0)


def expo_lights(ctx, p, sh):
    c = E.camera(ctx, ctx.src['EX'], 600, 980, 1880)
    keys = [(0.0, 0.0), (0.25, 0.0), (0.3, 0.8), (0.4, 0.1), (0.55, 0.9), (0.65, 0.4), (0.8, 0.7), (1.0, 1.0)]
    k = 1.0
    for (a0, v0), (a1, v1) in zip(keys, keys[1:]):
        if a0 <= p <= a1:
            k = E.lerp(v0, v1, (p - a0) / (a1 - a0))
            break
    return E.fade(c, 1 - k)


def expo_travel(ctx, p, sh):
    e = E.ease_io_sine(p)
    dx, dy, dr = SC.hand(sh['t0'] + p, 1.5, 0.15, 2.0)
    c = E.camera(ctx, ctx.src['EX'], E.lerp(700, 470, e) + dx, E.lerp(990, 975, e) + dy, E.lerp(1500, 1380, e), E.lerp(-0.6, 0.5, e) + dr)
    caption(ctx, c, 'EXHIBITION — SVR — 2025.12.02', p, 0.1, 0.5, y=1700)
    return c


def expo_approach(ctx, p, sh):
    e = E.ease_io(p)
    dx, dy, dr = SC.hand(sh['t0'] + p, 1.2, 0.12, 2.5)
    return E.camera(ctx, ctx.src['EX'], E.lerp(470, 467, e) + dx, E.lerp(975, 905, e) + dy, E.lerp(1380, 760, e), E.lerp(0.5, 0, e) + dr)


def expo_boards(ctx, p, sh):
    e = E.ease_io_sine(p)
    c = E.camera(ctx, ctx.src['EX'], E.lerp(185, 200, e), 905, E.lerp(660, 610, e))
    k = E.seg(p, 0.3, 0.8)
    if k > 0:
        SC.mono(ctx, c, E.type_on('SCREEN — WOOD — WALL', k), 540, 1470, 26, PAPER, anchor='ms', tracking=0.2, box=True)
    return c


def portrait_whole(ctx, p, sh):
    e = E.ease_io_sine(p)
    c = E.camera(ctx, ctx.src['P'], 436, 551, E.lerp(1862, 1660, e))
    c = E.lit(c, E.band_mask(c.size, E.lerp(-0.2, 1.2, e), 0.3, angle=24), 0.82, 1.12)
    k = E.seg(p, 0.35, 0.85)
    if k > 0:
        f = ctx.font(E.paths.FONT_SERIF, 64)
        ImageDraw.Draw(c).text((ctx.u(540), ctx.u(1650)), E.type_on('Faces the street already knows.', k), font=f, fill=PAPER,
                               anchor='ms', stroke_width=max(1, int(ctx.u(2))), stroke_fill=COAL)
    return c


def still(ctx, p, sh):
    return E.camera(ctx, ctx.src[sh['key']], sh['cx'], sh['cy'], sh['h'] * (1 - 0.06 * E.ease_out(p)))


def word(ctx, p, sh):
    bg = {'signal': SIGNAL, 'paper': PAPER, 'coal': COAL}[sh['bg']]
    fg = COAL if sh['bg'] == 'signal' else (INK if sh['bg'] == 'paper' else PAPER)
    c = ctx.canvas(bg)
    k = 1 + 0.06 * E.ease_out(p)
    w = sh['word']
    width = 1250 if len(w) <= 6 else 1060
    E.monumental(ctx, c, w, ctx.u(540), ctx.u(1180) + ctx.u(260) * (k - 1), ctx.u(width) * k, fg,
                 offset=(ctx.u(10), ctx.u(4)) if sh['bg'] == 'coal' else None, ink=True)
    return c


def signature(ctx, p, sh):
    # the end card of the reel, its timing mapped onto these 8 beats
    return SC.s06_card(ctx, p, 5.0 + 8.0 * p, sh['t0'] + p)


FUNCS = dict(studio_screen=studio_screen, board_wood=board_wood, portrait_orbit=portrait_orbit, portrait_cu=portrait_cu,
             portrait_paper=portrait_paper, board_orbit=board_orbit, board_macro=board_macro, board_rack=board_rack,
             expo_lights=expo_lights, expo_travel=expo_travel, expo_approach=expo_approach, expo_boards=expo_boards,
             portrait_whole=portrait_whole, still=still, word=word, signature=signature)
