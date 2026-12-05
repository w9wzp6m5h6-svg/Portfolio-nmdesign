"""Renders the edit.

    python3 -m clip.render preview          # 540x960, 24 fps (fast)
    python3 -m clip.render stills 3.2 14 …  # PNG stills at preview size (add --master for 2160x3840)
    python3 -m clip.render master           # 2160x3840 24 fps master + 1080x1920 Instagram, in one pass

Rushes are first "conformed": the exact native frames each shot needs are extracted once
(crop region at source resolution, never upscaled at this stage), then every output frame is
built in Python: camera move inside the crop, grade, overlays, grain. One output frame = one
native source frame (no duplicated or interpolated frames).
"""
import json
import math
import multiprocessing as mp
import os
import shutil
import subprocess
import sys
import time

from PIL import Image, ImageChops, ImageDraw

from . import art as A
from . import timeline as TL

E, SC = A.E, A.SC
ROOT = TL.ROOT
SCRATCH = os.environ.get('SVR_CLIP_CACHE', os.path.join(ROOT, '.cache'))
G = {}


# ---------------------------------------------------------------- geometry of a rush crop
def crop_rect(s, p):
    """Crop (x, y, w, h) in source pixels at progress p."""
    W, H = s['src_w'], s['src_h']
    band = s.get('layout') == 'band'
    if band:
        ar = s.get('band_ar', 1.78)
        bw, bh = W, W / ar
        if bh > H:
            bh, bw = H, H * ar
    else:
        if W / H > 9 / 16:
            bw, bh = H * 9 / 16, H
        else:
            bw, bh = W, W * 16 / 9
    e = E.ease_io_sine(p)
    z = E.lerp(s.get('z0', 1.0), s.get('z1', s.get('z0', 1.0)), e)
    c0 = s.get('c0', (0.5, 0.5))
    c1 = s.get('c1', c0)
    cx, cy = E.lerp(c0[0], c1[0], e) * W, E.lerp(c0[1], c1[1], e) * H
    w, h = bw / z, bh / z
    x = min(max(cx - w / 2, 0), W - w)
    y = min(max(cy - h / 2, 0), H - h)
    return x, y, w, h


def conform_dir(s, scale_tag):
    return os.path.join(SCRATCH, 'conform', scale_tag, '%02d_%s_%s_%.3f' % (s['block'], s['id'], s.get('layout', 'full'), s['src']))


def conform(edit, out_h):
    """Extract the native frames of every rush shot (bounding box of its crop), once per output size."""
    tag = str(out_h)
    jobs = []
    for s in edit['shots']:
        if s['kind'] != 'rush':
            continue
        d = conform_dir(s, tag)
        n = s['f1'] - s['f0']
        if os.path.isdir(d) and len(os.listdir(d)) >= n:
            continue
        r0, r1 = crop_rect(s, 0.0), crop_rect(s, 1.0)
        x0, y0 = int(min(r0[0], r1[0])), int(min(r0[1], r1[1]))
        x1 = int(math.ceil(max(r0[0] + r0[2], r1[0] + r1[2])))
        y1 = int(math.ceil(max(r0[1] + r0[3], r1[1] + r1[3])))
        x1, y1 = min(x1, s['src_w']), min(y1, s['src_h'])
        smallest_h = min(r0[3], r1[3])
        target_h = out_h if s.get('layout') != 'band' else out_h * 0.6
        k = min(1.0, 1.25 * target_h / smallest_h)          # downscale only (preview); never upscale here
        sw, sh_ = max(2, int((x1 - x0) * k) // 2 * 2), max(2, int((y1 - y0) * k) // 2 * 2)
        os.makedirs(d, exist_ok=True)
        vf = 'crop=%d:%d:%d:%d,scale=%d:%d:flags=lanczos' % (x1 - x0, y1 - y0, x0, y0, sw, sh_)
        cmd = ['ffmpeg', '-y', '-v', 'error', '-ss', '%.4f' % s['src'], '-i', os.path.join(ROOT, s['file']),
               '-frames:v', str(n), '-vf', vf, '-q:v', '2', os.path.join(d, '%04d.jpg')]
        meta = dict(box=[x0, y0, x1, y1], scale=k, n=n)
        jobs.append((cmd, d, meta))
    for cmd, d, meta in jobs:
        subprocess.run(cmd, check=True)
        got = len([f for f in os.listdir(d) if f.endswith('.jpg')])
        meta['got'] = got
        with open(os.path.join(d, 'meta.json'), 'w') as fh:
            json.dump(meta, fh)
    return len(jobs)


# ---------------------------------------------------------------- grade
LUTS = {}


def grade(img, kind):
    if kind not in LUTS:
        LUTS['mono'] = E.lut(contrast=1.18, pivot=0.42, lift=-0.015, gain=1.04, warm=0.25, cool_shadows=0.2)
        LUTS['warm'] = E.lut(contrast=1.12, pivot=0.42, lift=-0.01, warm=0.3)
        hue_red = [255 if (h < 8 or h > 243) else 0 for h in range(256)]
        sat_hi = [0 if v < 70 else min(255, (v - 70) * 3) for v in range(256)]
        LUTS['red'] = (hue_red, sat_hi)
    if kind == 'warm':
        return E.desat(img, 0.45).point(LUTS['warm'])
    gray = img.convert('L').convert('RGB')
    if kind == 'mono_red':
        h, s, v = img.convert('HSV').split()
        m = ImageChops.multiply(h.point(LUTS['red'][0]), s.point(LUTS['red'][1]))
        keep = Image.blend(gray, img, 0.85)
        gray = Image.composite(keep, gray, m)
    return gray.point(LUTS['mono'])


# ---------------------------------------------------------------- frames
def rush_frame(s, k, p):
    ctx = G['ctx']
    d = conform_dir(s, G['tag'])
    meta = G.setdefault('meta', {}).get(d)
    if meta is None:
        meta = json.load(open(os.path.join(d, 'meta.json')))
        G['meta'][d] = meta
    k = min(k, meta['got'] - 1)
    key = (d, k)
    if G.get('last_key') == key:
        src = G['last_img']
    else:
        src = Image.open(os.path.join(d, '%04d.jpg' % (k + 1))).convert('RGB')
        G['last_key'], G['last_img'] = key, src
    x, y, w, h = crop_rect(s, p)
    bx, by, _, _ = meta['box']
    sc = meta['scale']
    box = (max(0.0, (x - bx) * sc), max(0.0, (y - by) * sc), min(src.width, (x - bx + w) * sc), min(src.height, (y - by + h) * sc))
    if s.get('layout') == 'band':
        bw = ctx.W
        bh = int(round(bw / s.get('band_ar', 1.78)))
        band = src.resize((bw, bh), Image.LANCZOS, box=box)
        band = grade(band, s.get('grade', 'mono'))
        out = ctx.canvas(E.COAL)
        out.paste(band, (0, int(ctx.u(960) - bh / 2)))
        return out
    img = src.resize((ctx.W, ctx.H), Image.LANCZOS, box=box)
    return grade(img, s.get('grade', 'mono'))


def svr_title(ctx, img, p, dur):
    """Red line crosses, SVR rises letter by letter behind it, then pushes out of frame."""
    bl = p * 8.0                     # beats of the shot (4 beats here, scaled to the reel timing)
    push = 1.0 + 0.05 * p + 0.42 * E.ease_in(E.seg(p, 0.8, 1.0))
    zx, zy = ctx.u(540), ctx.u(1010)
    Z = lambda yy: zy + (ctx.u(yy) - zy) * push
    line_y = Z(1200)
    lp = E.ease_io(E.seg(p, 0.0, 0.18))
    d = ImageDraw.Draw(img)
    if lp > 0:
        d.rectangle([0, line_y, ctx.W * lp, line_y + ctx.u(7) * push], fill=E.SIGNAL)
    rise = [E.ease_out_expo(E.seg(p, 0.16 + i * 0.07, 0.5 + i * 0.07)) for i in range(3)]
    if rise[0] > 0:
        mis = ctx.u(9) * E.ease_in(E.seg(p, 0.75, 1.0)) * push
        E.monumental(ctx, img, 'SVR', zx, line_y - ctx.u(14) * push, ctx.u(1000) * push, E.PAPER, rise=rise,
                     clip_below=line_y, offset=(mis, mis * 0.4) if mis > 0.5 else None)
    art = E.seg(p, 0.45, 0.65)
    if art > 0:
        s = E.type_on('ART — FR', art)
        w = E.text(ctx, img, s, 540 - 70, Z(1320) / ctx.s, E.paths.FONT_MONO, 30 * push, E.PAPER, anchor='ls', tracking=0.22)
        if art >= 1:
            d.rectangle([ctx.u(540 - 70) + w + ctx.u(22), Z(1320) - ctx.u(24) * push, ctx.u(540 - 70) + w + ctx.u(66),
                         Z(1320) - ctx.u(2) * push], fill=E.SIGNAL)
    return img


def kinetic_word(ctx, img, word, p):
    """Big word rising behind a hairline at the bottom of a shot, leaving at its end."""
    from PIL import ImageFont
    ref = ImageFont.truetype(E.paths.FONT_DISPLAY, 1000)
    size = 210 if len(word) <= 7 else 160
    wpx = ctx.u(size) * sum(ref.getlength(ch) for ch in word) / 1000 * 0.99
    wpx = min(wpx, ctx.u(960))
    base = ctx.u(1560)
    rise = []
    for j in range(len(word)):
        r_in = E.ease_out_expo(E.seg(p, 0.08 + j * 0.035, 0.45 + j * 0.035))
        r_out = E.ease_in(E.seg(p, 0.86 + j * 0.008, 1.0))
        rise.append(r_in * (1 - r_out))
    if max(rise) > 0:
        E.monumental(ctx, img, word, ctx.u(64) + wpx / 2, base, wpx, E.PAPER, rise=rise, clip_below=base + ctx.u(6), ink=True)
        lw = E.ease_io(E.seg(p, 0.0, 0.2)) * (1 - E.seg(p, 0.9, 1.0))
        if lw > 0:
            ImageDraw.Draw(img).rectangle([ctx.u(64), base + ctx.u(8), ctx.u(64) + wpx * lw, base + ctx.u(12)], fill=E.SIGNAL)
    return img


def find_shot(i):
    for s in G['edit']['shots']:
        if s['f0'] <= i < s['f1']:
            return s
    return G['edit']['shots'][-1]


def render_frame(i):
    ctx, edit = G['ctx'], G['edit']
    t = i / edit['fps']
    s = find_shot(i)
    k = i - s['f0']
    n = max(1, s['f1'] - s['f0'])
    p = E.clamp(k / max(1, n - 1))
    blk = next(b for b in edit['blocks'] if b['n'] == s['block'])
    card = s['kind'] == 'art' and s['fn'] in ('word', 'signature')
    if s['kind'] == 'rush':
        img = rush_frame(s, k, p)
        if s.get('smoke'):
            m = E.smoke(ctx, t, ox=0.12, oy=1.05, drift=0.4, spread=0.5, density=s['smoke'])
            img = E.add_smoke(ctx, img, m, (150, 156, 166), 0.7)
        if s.get('overlay') == 'svr_title':
            img = svr_title(ctx, img, p, s['t1'] - s['t0'])
    else:
        img = A.FUNCS[s['fn']](ctx, p, s)
        if img.mode != 'RGB':
            img = img.convert('RGB')
    if not card:
        img = E.vignette(ctx, img, 0.32)
        if s.get('word'):
            img = kinetic_word(ctx, img, s['word'], p)
        # HUD
        if blk['n'] == 1:
            a = E.seg(t, 0.15, 0.5)
            if a > 0:
                E.rec(ctx, img, t, 'SVR ART × NM DESIGN', alpha=a)
                E.crop_marks(ctx, img, color=tuple(int(11 + 109 * E.seg(t, 0.4, 1.2)) for _ in range(3)))
        elif blk['n'] != 12:
            E.rec(ctx, img, t, blk['label'])
            E.crop_marks(ctx, img)
    elif s['fn'] == 'signature' and p > 0.6:
        E.rec(ctx, img, t, None, color=E.INK, stopped=True, alpha=E.seg(p, 0.6, 0.7))
    # transitions: white whiteout into the signature, flashes on the drop / accents / spotlights
    for f in edit['flashes']:
        dt = t - f['t']
        if 0 <= dt < 0.18:
            img = E.flash(img, f['k'] * math.exp(-dt / 0.04))
    return E.grain(ctx, img, t)


def frame_bytes(i):
    return render_frame(i).tobytes()


def init(W, H, master, edit_path):
    G['ctx'] = E.Ctx(W, H, 24, master)
    with open(edit_path) as fh:
        G['edit'] = json.load(fh)
    G['tag'] = str(H)


# ---------------------------------------------------------------- run
def run_pipe(W, H, master, n, cmd, workers, edit_path):
    with mp.Pool(workers, initializer=init, initargs=(W, H, master, edit_path)) as pool:
        proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        t0 = time.time()
        # bounded window: the encoder can be slower than the renderers; never hold more than
        # `window` frames in memory (a 4K RGB frame is 25 MB)
        window = workers * 3
        i = 0
        for start in range(0, n, window):
            for buf in pool.imap(frame_bytes, range(start, min(n, start + window))):
                proc.stdin.write(buf)
                if i % max(1, n // 20) == 0:
                    el = time.time() - t0
                    print('frame %d/%d  %.1f fps  eta %.0f s' % (i, n, (i + 1) / el, (n - i) / ((i + 1) / el)), flush=True)
                i += 1
        proc.stdin.close()
        proc.wait()
        if proc.returncode:
            raise SystemExit('ffmpeg failed')


TAGS = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']


def main(argv):
    mode = argv[0] if argv else 'preview'
    c = TL.cfg()
    edit_path = os.path.join(TL.PROJ, 'edit.json')
    edit = json.load(open(edit_path))
    renders = os.path.join(ROOT, '05_RENDERS')
    os.makedirs(renders, exist_ok=True)
    audio = os.path.join(ROOT, '01_MUSIQUE', 'mix', 'MIX_temp_music_plus_sfx.wav')
    if mode == 'stills':
        master = '--master' in argv
        W, H = c['resolution_master'] if master else c['resolution_preview']
        conform(edit, H)
        init(W, H, master, edit_path)
        out = os.path.join(SCRATCH, 'stills_%d' % H)
        os.makedirs(out, exist_ok=True)
        for a in argv[1:]:
            if a.startswith('--'):
                continue
            t = float(a)
            render_frame(int(round(t * edit['fps']))).save(os.path.join(out, 't%06.2f.png' % t))
        print(out)
        return
    if mode == 'preview':
        W, H = c['resolution_preview']
        conform(edit, H)
        out = os.path.join(renders, 'PREVIEW_540x960_24fps.mp4')
        cmd = ['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % (W, H), '-r', '24', '-i', '-']
        if os.path.exists(audio):
            cmd += ['-i', audio, '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '192k', '-shortest']
        cmd += ['-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-crf', '23',
                '-preset', 'medium'] + TAGS + ['-movflags', '+faststart', out]
        run_pipe(W, H, False, edit['frames'], cmd, 4, edit_path)
        print(out)
        return
    if mode == 'master':
        W, H = c['resolution_master']
        conform(edit, H)
        stems = os.path.join(ROOT, '01_MUSIQUE', 'mix')
        base = 'SVR_ART_x_NM_DESIGN'
        o_m = os.path.join(renders, base + '_MASTER_2160x3840_24p_Rec709.mov')
        o_ig = os.path.join(renders, base + '_INSTAGRAM_1080x1920_24p_TEMP-MUSIC.mp4')
        o_ig_sfx = os.path.join(renders, base + '_INSTAGRAM_1080x1920_24p_SFX-ONLY.mp4')
        fc = ('[0:v]split=3[a][b][c];[a]scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[vm];'
              '[b]scale=1080:1920:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p[vi];'
              '[c]scale=1080:1920:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p[vs]')
        cmd = ['ffmpeg', '-y', '-v', 'error', '-stats', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % (W, H), '-r', '24',
               '-i', '-', '-i', os.path.join(stems, 'MIX_temp_music_plus_sfx.wav'), '-i', os.path.join(stems, 'MIX_sfx_only.wav'),
               '-filter_complex', fc,
               '-map', '[vm]', '-map', '2:a', '-c:v', 'libx264', '-preset', 'medium', '-crf', '12', '-profile:v', 'high',
               '-x264-params', 'keyint=48:min-keyint=24'] + TAGS + ['-c:a', 'pcm_s24le', '-r', '24', o_m,
               '-map', '[vi]', '-map', '1:a', '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-maxrate', '18M', '-bufsize', '36M',
               '-profile:v', 'high'] + TAGS + ['-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-r', '24', '-movflags', '+faststart', o_ig,
               '-map', '[vs]', '-map', '2:a', '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-maxrate', '18M', '-bufsize', '36M',
               '-profile:v', 'high'] + TAGS + ['-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-r', '24', '-movflags', '+faststart', o_ig_sfx]
        run_pipe(W, H, True, edit['frames'], cmd, int(os.environ.get('SVR_WORKERS', '3')), edit_path)
        print(o_m, o_ig, o_ig_sfx, sep='\n')
        return
    raise SystemExit(__doc__)


if __name__ == '__main__':
    main(sys.argv[1:])
