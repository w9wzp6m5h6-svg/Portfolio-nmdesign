"""Art-direction documents generated from the film itself (so they never drift from the edit).

    python3 -m reel.docs

03_DIRECTION_ARTISTIQUE/Storyboard  STORYBOARD.png (+ _p2), STORYBOARD.md, frames/
03_DIRECTION_ARTISTIQUE/Moodboard   MOODBOARD.png
03_DIRECTION_ARTISTIQUE/Palette     PALETTE.png
03_DIRECTION_ARTISTIQUE/Typographies TYPOGRAPHIES.png
04_SCENES/Scene_0X_*                preview clip + key frames of each scene
05_MOTION_DESIGN/*                  isolated technique clips cut from the preview
"""
import os
import subprocess

from PIL import Image, ImageDraw, ImageFont

from . import engine as E
from . import paths
from . import render as R

PAPER, INK, SIGNAL, GREY = E.PAPER, E.INK, E.SIGNAL, (98, 94, 86)
FOLDERS = {'S01': 'Scene_01_Intro', 'S02': 'Scene_02_Face', 'S03': 'Scene_03_Process', 'S04': 'Scene_04_Object',
           'S05': 'Scene_05_Exhibition', 'S06': 'Scene_06_Signature'}
PREVIEW = os.path.join(paths.RENDERS, 'Previsualisations', 'SVR_BeyondTheCanvas_preview_540x960_30fps.mp4')


def F(path, size):
    return ImageFont.truetype(path, size)


def wrap(d, s, font, width):
    words, lines, cur = s.split(), [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if d.textlength(t, font=font) > width and cur:
            lines.append(cur); cur = w
        else:
            cur = t
    if cur:
        lines.append(cur)
    return lines


def storyboard():
    R.init(540, 960, 30, False)
    ctx, S = R.G['ctx'], R.G['S']
    out = os.path.join(paths.DA, 'Storyboard')
    fr = os.path.join(out, 'frames')
    os.makedirs(fr, exist_ok=True)
    rows = []
    n = 0
    for sc in S:
        for sh in sc.shots:
            n += 1
            mid = (sc.start + (sh.b0 + sh.b1) / 2) * ctx.beat
            if 'End card' in sh.name:
                mid = (sc.start + 11) * ctx.beat
            elif sc.id == 'S01':
                mid = (sc.start + 6.6) * ctx.beat
            im = R.render_frame(mid)
            name = '%02d_%s_%s.jpg' % (n, sc.id, ''.join(ch if ch.isalnum() else '_' for ch in sh.name)[:40])
            im.save(os.path.join(fr, name), quality=88)
            a, b = (sc.start + sh.b0) * ctx.beat, (sc.start + sh.b1) * ctx.beat
            rows.append(dict(n=n, sc=sc, sh=sh, img=im, tc_in=E.tc(a, 30), tc_out=E.tc(b, 30), dur=b - a,
                             beats='%g–%g' % (sc.start + sh.b0, sc.start + sh.b1), file=name))
    # sheets: 4 columns x 3 rows per page
    tw, th = 300, 533
    cw, ch = 360, 860
    per = 12
    fT, fM, fS = F(paths.FONT_DISPLAY, 34), F(paths.FONT_MONO, 15), F(paths.FONT_TEXT, 17)
    pages = []
    for pi in range(0, len(rows), per):
        chunk = rows[pi:pi + per]
        page = Image.new('RGB', (4 * cw + 80, 130 + 3 * ch), PAPER)
        d = ImageDraw.Draw(page)
        d.text((40, 70), 'SVR — BEYOND THE CANVAS · STORYBOARD', font=F(paths.FONT_DISPLAY, 46), fill=INK, anchor='ls')
        d.text((page.width - 40, 70), 'NM DESIGN × SVR ART · %g BPM · %.1f s · page %d' % (ctx.bpm, R.duration(), pi // per + 1),
               font=fM, fill=GREY, anchor='rs')
        for i, r in enumerate(chunk):
            x, y = 40 + (i % 4) * cw, 110 + (i // 4) * ch
            page.paste(r['img'].resize((tw, th)), (x, y))
            d.rectangle([x, y, x + tw, y + th], outline=(180, 174, 164))
            d.text((x, y + th + 34), '%02d' % r['n'], font=fT, fill=SIGNAL, anchor='ls')
            d.text((x + 52, y + th + 18), '%s  %s → %s' % (r['sc'].id, r['tc_in'], r['tc_out']), font=fM, fill=GREY, anchor='ls')
            d.text((x + 52, y + th + 37), '%.2f s · beats %s' % (r['dur'], r['beats']), font=fM, fill=GREY, anchor='ls')
            yy = y + th + 66
            for line in wrap(d, r['sh'].name, fS, tw + 40)[:2]:
                d.text((x, yy), line, font=fS, fill=INK, anchor='ls'); yy += 22
            for label, val in (('SRC', r['sh'].source), ('CAM', r['sh'].move), ('CUT', r['sh'].transition),
                               ('SFX', r['sh'].sound), ('NOTE', r['sh'].note)):
                if not val:
                    continue
                for j, line in enumerate(wrap(d, val, fM, tw - 10)[:3]):
                    d.text((x, yy), (label.ljust(5) if j == 0 else '     ') + line, font=fM, fill=GREY if label != 'NOTE' else SIGNAL,
                           anchor='ls')
                    yy += 19
        pages.append(page)
    for i, p in enumerate(pages):
        p.save(os.path.join(out, 'STORYBOARD%s.png' % ('' if i == 0 else '_p%d' % (i + 1))))
    # markdown
    md = ['# SVR — BEYOND THE CANVAS · Storyboard', '',
          'Generated from the edit (`python3 -m reel.docs`). Grid: %g BPM (beat = %.4f s), %d beats, %.3f s. '
          'Timecodes at 30 fps.' % (ctx.bpm, ctx.beat, R.G['total'], R.duration()), '',
          '| # | Scene | In → Out | Beats | Shot | Source | Camera / animation | Transition | Sound | Note |',
          '|---|---|---|---|---|---|---|---|---|---|']
    for r in rows:
        sh = r['sh']
        md.append('| %02d | %s %s | %s → %s | %s | %s | %s | %s | %s | %s | %s |' % (
            r['n'], r['sc'].id, r['sc'].title, r['tc_in'], r['tc_out'], r['beats'], sh.name, sh.source, sh.move,
            sh.transition, sh.sound, sh.note))
    md += ['', 'Frames: `frames/`. Coordinates in "Source" are pixels of the original pictures (see 01_SOURCES/INVENTORY.md).']
    with open(os.path.join(out, 'STORYBOARD.md'), 'w', encoding='utf-8') as fh:
        fh.write('\n'.join(md) + '\n')
    return rows, S, ctx


def palette():
    out = os.path.join(paths.DA, 'Palette')
    os.makedirs(out, exist_ok=True)
    chips = [('Noir charbon', '#0B0B0B', E.COAL, 'background, intro, objects'),
             ('Beige papier', '#EDE8DE', E.PAPER, 'end card, type cards, monumental type'),
             ('Beige secondaire', '#E4DED1', E.PAPER_2, 'paper texture'),
             ('Rouge signal', '#FF3B1D', E.SIGNAL, 'REC, red line, wipes, misregistration'),
             ('Rouge profond', '#C8290F', E.SIGNAL_INK, 'red text on paper'),
             ('Gris', '#8C8B86', E.GREY, 'secondary labels'),
             ('Encre', '#141310', E.INK, 'type on paper'),
             ('Gris logo', '#838383', E.OVAL, 'the original oval of the SVR logo')]
    im = Image.new('RGB', (1600, 900), E.PAPER)
    d = ImageDraw.Draw(im)
    d.text((60, 90), 'PALETTE — SITE TOKENS', font=F(paths.FONT_DISPLAY, 60), fill=E.INK, anchor='ls')
    for i, (name, hx, rgb, use) in enumerate(chips):
        x, y = 60 + (i % 4) * 380, 150 + (i // 4) * 360
        d.rectangle([x, y, x + 340, y + 220], fill=rgb, outline=(190, 184, 174))
        d.text((x, y + 260), name.upper(), font=F(paths.FONT_DISPLAY, 34), fill=E.INK, anchor='ls')
        d.text((x, y + 292), hx, font=F(paths.FONT_MONO, 22), fill=E.INK, anchor='ls')
        d.text((x, y + 320), use, font=F(paths.FONT_MONO, 15), fill=(98, 94, 86), anchor='ls')
    im.save(os.path.join(out, 'PALETTE.png'))


def typographies():
    out = os.path.join(paths.DA, 'Typographies')
    os.makedirs(out, exist_ok=True)
    im = Image.new('RGB', (1600, 1300), E.COAL)
    d = ImageDraw.Draw(im)
    d.text((60, 330), 'SVR', font=F(paths.FONT_DISPLAY, 330), fill=E.PAPER, anchor='ls')
    d.text((600, 160), 'ARCHIVO — width 62 %, weight 850', font=F(paths.FONT_MONO, 26), fill=E.GREY, anchor='ls')
    d.text((600, 210), 'monumental type, words of the montage, titles', font=F(paths.FONT_MONO, 20), fill=E.GREY, anchor='ls')
    d.text((600, 320), 'BEYOND THE CANVAS', font=F(paths.FONT_DISPLAY, 96), fill=E.PAPER, anchor='ls')
    d.rectangle([60, 400, 1540, 404], fill=E.SIGNAL)
    d.text((60, 520), 'REC 00:00:12:08   02 / THE FACE   N°01 — PORTRAIT ON SHEET MUSIC', font=F(paths.FONT_MONO, 34), fill=E.PAPER, anchor='ls')
    d.text((60, 570), 'GEIST MONO 500 — interface voice: REC, timecodes, chapters, labels (tracking 0.12–0.3 em)',
           font=F(paths.FONT_MONO, 20), fill=E.GREY, anchor='ls')
    d.text((60, 760), 'Beyond the canvas. To the wood.', font=F(paths.FONT_SERIF, 110), fill=E.PAPER, anchor='ls')
    d.text((60, 810), 'BODONI MODA ITALIC (Didone, the family of the logo) — the few soft lines', font=F(paths.FONT_MONO, 20),
           fill=E.GREY, anchor='ls')
    d.text((60, 990), 'Paint-Board — gold grills, raw wood', font=F(paths.FONT_TEXT, 64), fill=E.PAPER, anchor='ls')
    d.text((60, 1040), 'ARCHIVO 500 — documents only (not in the film)', font=F(paths.FONT_MONO, 20), fill=E.GREY, anchor='ls')
    d.text((60, 1220), 'Self-hosted from the site (OFL). In the film: XXL type cut by the frame, letter-by-letter rises behind a line, '
           'red mis-registered copies, type-on for mono labels.', font=F(paths.FONT_MONO, 17), fill=E.GREY, anchor='ls')
    im.save(os.path.join(out, 'TYPOGRAPHIES.png'))


def moodboard(rows):
    out = os.path.join(paths.DA, 'Moodboard')
    os.makedirs(out, exist_ok=True)
    W, H = 2000, 1400
    im = Image.new('RGB', (W, H), E.COAL)
    d = ImageDraw.Draw(im)
    d.text((50, 95), 'MOODBOARD — SVR / BEYOND THE CANVAS', font=F(paths.FONT_DISPLAY, 70), fill=E.PAPER, anchor='ls')
    d.text((W - 50, 95), 'clip codes × fashion editorial × painter', font=F(paths.FONT_MONO, 22), fill=E.GREY, anchor='rs')
    sel = paths.SEL
    srcs = [('svr-portrait-sheet-music-873.webp', 'THE PORTRAIT · sheet music'), ('expo_full_vertical.png', 'BLACK WALLS · spotlights'),
            ('svr-studio-macbook-1179.webp', 'SCREEN · the designs')]
    x = 50
    for f, lab in srcs:
        s = Image.open(os.path.join(sel, f)).convert('RGB')
        h = 700
        w = int(s.width * h / s.height)
        im.paste(s.resize((w, h), Image.LANCZOS), (x, 140))
        d.text((x, 870), lab, font=F(paths.FONT_MONO, 20), fill=E.PAPER, anchor='ls')
        x += w + 30
    y = 140
    for i in (1, 2, 3, 4):
        b = Image.open(os.path.join(sel, 'svr-paint-board-0%d-900.webp' % i)).convert('RGBA')
        w = W - x - 50
        h = int(b.height * w / b.width)
        bb = b.resize((w, h), Image.LANCZOS)
        im.paste(bb, (x, y), bb)
        y += h + 22
    d.text((x, y + 20), 'RAW WOOD · the Paint-Boards', font=F(paths.FONT_MONO, 20), fill=E.PAPER, anchor='ls')
    picks = [r for r in rows if r['sh'].name.startswith(('Black, smoke', 'Screen → wood', 'Orbit', 'Lateral', 'Type: BEYOND', 'End card'))]
    x = 50
    for r in picks[:6]:
        t = r['img'].resize((230, 409))
        im.paste(t, (x, 930))
        x += 250
    cx = x + 20
    for i, (rgb, hx) in enumerate(((E.COAL, '#0B0B0B'), (E.PAPER, '#EDE8DE'), (E.SIGNAL, '#FF3B1D'), (E.GREY, '#8C8B86'))):
        d.rectangle([cx, 930 + i * 104, cx + 90, 930 + i * 104 + 84], fill=rgb, outline=(70, 70, 70))
        d.text((cx + 110, 930 + i * 104 + 52), hx, font=F(paths.FONT_MONO, 24), fill=E.PAPER, anchor='ls')
    im.save(os.path.join(out, 'MOODBOARD.png'))


def clip(src, t0, dur, out):
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-ss', '%.3f' % t0, '-i', src, '-t', '%.3f' % dur, '-c:v', 'libx264',
                    '-crf', '26', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-an', '-movflags', '+faststart', out], check=True)


def scenes_and_motion(rows, S, ctx):
    for sc in S:
        folder = os.path.join(paths.SCENES, FOLDERS[sc.id])
        os.makedirs(folder, exist_ok=True)
        a = sc.start * ctx.beat
        clip(PREVIEW, a, sc.beats * ctx.beat, os.path.join(folder, '%s_%s_preview.mp4' % (sc.id, sc.title.replace(' ', '_'))))
        for r in rows:
            if r['sc'] is sc:
                r['img'].save(os.path.join(folder, 'key_%02d.jpg' % r['n']), quality=88)
    m = paths.MOTION
    B = ctx.beat
    st = {s.id: s.start for s in S}
    items = [('Animations', 'letters_rise_behind_red_line.mp4', st['S01'] + 2.8, 2.6),
             ('Animations', 'logo_iris_and_letters_unmask.mp4', st['S06'] + 4.8, 3.2),
             ('Compositions', 'orbit_paint_board_3d.mp4', st['S04'], 4.0),
             ('Compositions', 'exhibition_travelling_type.mp4', st['S05'] + 1.0, 4.0),
             ('Transitions', 'smoke_to_painted_smoke.mp4', st['S01'] + 6.5, 3.0),
             ('Transitions', 'paper_to_red_panel_to_studio.mp4', st['S02'] + 8.8, 2.2),
             ('Transitions', 'screen_to_wood_shape_match.mp4', st['S03'] + 2.5, 3.5),
             ('Transitions', 'studio_light_off_to_spotlights.mp4', st['S04'] + 8.5, 3.0),
             ('Effets', 'smoke_volumetric_procedural.mp4', st['S01'], 3.0),
             ('Effets', 'photo_flashes_montage.mp4', st['S06'], 5.5),
             ('Effets', 'raking_light_on_wood.mp4', st['S03'] + 7.0, 1.75),
             ('Effets', 'rack_focus_paper.mp4', st['S02'] + 8.0, 1.5)]
    for sub, name, b0, nb in items:
        os.makedirs(os.path.join(m, sub), exist_ok=True)
        clip(PREVIEW, b0 * B, nb * B, os.path.join(m, sub, name))


def main():
    rows, S, ctx = storyboard()
    palette()
    typographies()
    moodboard(rows)
    if os.path.exists(PREVIEW):
        scenes_and_motion(rows, S, ctx)
    print('docs written')


if __name__ == '__main__':
    main()
