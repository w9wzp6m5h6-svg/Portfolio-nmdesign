"""SVR — BEYOND THE CANVAS — renderer.

    python3 -m reel.render preview            # 540x960 @ 30 fps, fast check
    python3 -m reel.render stills 2.1 7.5 ... # PNG stills (add --master for 2160x3840)
    python3 -m reel.render master             # one pass → 4K/120, 4K/60, Instagram 1080x1920/30

Every frame is computed (camera moves on stills): the 120 fps master holds 120 distinct images per
second, not duplicated or interpolated frames. The 30 fps Instagram version blends pairs of 120 fps
frames (180° shutter) for natural motion blur.
"""
import math
import multiprocessing as mp
import os
import subprocess
import sys
import time

from PIL import Image

from . import engine as E
from . import paths
from . import scenes as SC

G = {}


def init(W, H, fps, master):
    ctx = E.Ctx(W, H, fps, master)
    S, total_beats, flashes = SC.build(ctx)
    luts = {sc.id: E.lut(**sc.grade) for sc in S}
    G.update(ctx=ctx, S=S, total=total_beats, flashes=flashes, luts=luts)


def duration():
    ctx = G['ctx']
    return G['total'] * ctx.beat + 0.0


def locate(b):
    S = G['S']
    sc = S[-1]
    for s in S:
        if s.start <= b < s.start + s.beats:
            sc = s
            break
    bl = b - sc.start
    sh = sc.shots[-1]
    for x in sc.shots:
        if x.b0 <= bl < x.b1:
            sh = x
            break
    p = E.clamp((bl - sh.b0) / max(1e-6, sh.b1 - sh.b0))
    return sc, sh, bl, p


def render_frame(t):
    ctx = G['ctx']
    b = t / ctx.beat
    sc, sh, bl, p = locate(b)
    img = sh.fn(ctx, p, bl, t)
    if img.mode != 'RGB':
        img = img.convert('RGB')
    card = ('Type' in sh.name) or ('End card' in sh.name)
    if not card:
        img = img.point(G['luts'][sc.id])
        img = E.vignette(ctx, img, sc.vig)
    # HUD: REC + timecode + chapter, crop marks
    if sc.id == 'S01':
        a = E.seg(bl, 0.4, 0.65)
        if a > 0:
            E.rec(ctx, img, t, sc.label, alpha=a)
            col = tuple(int(11 + (120 - 11) * E.seg(bl, 0.8, 1.6)) for _ in range(3))
            E.crop_marks(ctx, img, color=col)
    elif 'End card' in sh.name:
        if bl >= 7.75:
            E.rec(ctx, img, t, None, color=E.INK, stopped=True, alpha=E.seg(bl, 7.75, 8.0))
    elif not card:
        E.rec(ctx, img, t, sc.label)
        E.crop_marks(ctx, img)
    for fb, k in G['flashes']:
        dt = t - fb * ctx.beat
        if 0 <= dt < 0.16:
            img = E.flash(img, k * math.exp(-dt / 0.035))
    img = E.grain(ctx, img, t)
    return img


def frame_bytes(i):
    ctx = G['ctx']
    return render_frame(i / ctx.fps).tobytes()


# ---------------------------------------------------------------- outputs
def ffmpeg_preview(W, H, fps, out):
    return ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % (W, H), '-r', str(fps),
            '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-crf', '25',
            '-preset', 'fast', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
            '-movflags', '+faststart', out]


def ffmpeg_master(W, H, audio, out120, out60, out_ig, crf=14):
    tags = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']
    fc = ('[0:v]split=3[a][b][c];'
          '[a]scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[v120];'
          '[b]select=not(mod(n\\,2)),setpts=N/(60*TB),scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[v60];'
          '[c]tmix=frames=2:weights=1 1,select=eq(mod(n\\,4)\\,1),setpts=N/(30*TB),'
          'scale=1080:1920:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p[vig]')
    x264 = lambda crf_, extra=(): ['-c:v', 'libx264', '-preset', 'medium', '-crf', str(crf_), '-profile:v', 'high'] + list(extra)
    cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-stats', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % (W, H),
           '-r', '120', '-i', '-', '-i', audio, '-filter_complex', fc,
           '-map', '[v120]', '-map', '1:a'] + x264(crf, ['-x264-params', 'keyint=240:min-keyint=24']) + tags + \
          ['-c:a', 'pcm_s24le', '-r', '120', out120,
           '-map', '[v60]', '-map', '1:a'] + x264(crf, ['-x264-params', 'keyint=120:min-keyint=12']) + tags + \
          ['-c:a', 'pcm_s24le', '-r', '60', out60,
           '-map', '[vig]', '-map', '1:a'] + x264(18, ['-maxrate', '20M', '-bufsize', '40M', '-x264-params', 'keyint=60']) + tags + \
          ['-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-r', '30', '-movflags', '+faststart', out_ig]
    return cmd


def run_pipe(W, H, fps, master, n, cmd, workers):
    with mp.Pool(workers, initializer=init, initargs=(W, H, fps, master)) as pool:
        proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        t0 = time.time()
        for i, buf in enumerate(pool.imap(frame_bytes, range(n), chunksize=2)):
            proc.stdin.write(buf)
            if i % max(1, n // 40) == 0:
                el = time.time() - t0
                print('frame %d/%d  %.1f fps  eta %.0f s' % (i, n, (i + 1) / el, (n - i) / ((i + 1) / el)), flush=True)
        proc.stdin.close()
        proc.wait()
        if proc.returncode:
            raise SystemExit('ffmpeg failed (%d)' % proc.returncode)


def main(argv):
    mode = argv[0] if argv else 'preview'
    cfg = E.load_config()
    if mode == 'stills':
        master = '--master' in argv
        W, H = cfg['resolution_master'] if master else cfg['resolution_preview']
        init(W, H, cfg['fps_master'], master)
        out = os.path.join(paths.RENDERS, 'Previsualisations', 'stills_%dx%d' % (W, H))
        os.makedirs(out, exist_ok=True)
        for a in argv[1:]:
            if a.startswith('--'):
                continue
            t = float(a)
            render_frame(t).save(os.path.join(out, 't%06.2f.png' % t))
        print(out)
        return
    if mode == 'preview':
        W, H = cfg['resolution_preview']
        fps = cfg['fps_preview']
        init(W, H, fps, False)
        n = int(math.ceil(duration() * fps))
        out = os.path.join(paths.RENDERS, 'Previsualisations', 'SVR_BeyondTheCanvas_preview_%dx%d_%dfps.mp4' % (W, H, fps))
        run_pipe(W, H, fps, False, n, ffmpeg_preview(W, H, fps, out), workers=4)
        print(out)
        return
    if mode == 'master':
        W, H = cfg['resolution_master']
        fps = cfg['fps_master']
        init(W, H, fps, False)            # timing only
        n = int(math.ceil(duration() * fps))
        audio = os.path.join(paths.RENDERS, 'Audio', 'SVR_BeyondTheCanvas_SFX_stem_48k24.wav')
        if not os.path.exists(audio):
            raise SystemExit('render the sound first: python3 -m reel.audio')
        base = 'SVR_BeyondTheCanvas'
        o120 = os.path.join(paths.RENDERS, 'Masters', base + '_MASTER_2160x3840_120fps_Rec709.mov')
        o60 = os.path.join(paths.RENDERS, 'Masters', base + '_MASTER_2160x3840_60fps_Rec709.mov')
        oig = os.path.join(paths.RENDERS, 'Exports_Instagram', base + '_Instagram_1080x1920_30fps.mp4')
        workers = int(os.environ.get('SVR_WORKERS', '3'))
        run_pipe(W, H, fps, True, n, ffmpeg_master(W, H, audio, o120, o60, oig), workers)
        print(o120, o60, oig, sep='\n')
        return
    raise SystemExit(__doc__)


if __name__ == '__main__':
    main(sys.argv[1:])
