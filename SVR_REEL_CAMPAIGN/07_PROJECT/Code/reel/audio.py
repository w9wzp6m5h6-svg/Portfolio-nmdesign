"""SVR — BEYOND THE CANVAS — original sound design (synthesised, no samples, no music).

    python3 -m reel.audio

Writes to 06_RENDERS/Audio:
  SVR_BeyondTheCanvas_SFX_stem_48k24.wav   the sound-design stem (independent track)
  SVR_BeyondTheCanvas_click_<bpm>bpm.wav   click track on the edit grid (to check against the song)
and to 07_PROJECT/Configuration: markers (JSON, CSV, DaVinci Resolve EDL at 30 and 60 fps).

The reference track (Drake, via Spotify) is NOT included: it cannot be downloaded or embedded
legally. Lay it in the NLE from a licensed source, or add it in Instagram; the cuts sit on the
grid of timeline.json — set the track's BPM there and re-render.
"""
import csv
import json
import math
import os
import subprocess
import wave

import numpy as np

from . import engine as E
from . import paths
from . import scenes as SC

SR = 48000
RNG = np.random.default_rng(21)


# ---------------------------------------------------------------- building blocks
def n_(sec):
    return max(1, int(sec * SR))


def env(n, a=0.005, d=0.2, shape=4.0):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a) * shape / max(d, 1e-4))
    return e


def noise(n):
    return RNG.normal(0, 1, n)


def band(x, lo, hi):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    w = np.clip((f - lo * 0.8) / (lo * 0.2 + 1), 0, 1) * np.clip((hi * 1.2 - f) / (hi * 0.2 + 1), 0, 1)
    return np.fft.irfft(X * w, len(x))


def sweep_lp(x, f0, f1):
    """One-pole low-pass whose cut-off glides from f0 to f1."""
    y = np.empty_like(x)
    fc = np.geomspace(max(f0, 20), max(f1, 20), len(x))
    a = 1 - np.exp(-2 * np.pi * fc / SR)
    acc = 0.0
    for i in range(len(x)):
        acc += a[i] * (x[i] - acc)
        y[i] = acc
    return y


def sine(freq, n, f_end=None):
    f = np.full(n, freq) if f_end is None else np.geomspace(freq, f_end, n)
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def reverb(x, seconds=1.2, mix=0.25):
    m = n_(seconds)
    ir = RNG.normal(0, 1, m) * np.exp(-np.arange(m) / SR * 6.0 / seconds)
    ir = band(ir, 200, 7000)
    ir /= np.sqrt(np.sum(ir ** 2)) + 1e-9
    L = len(x) + m
    y = np.fft.irfft(np.fft.rfft(x, L) * np.fft.rfft(ir, L), L)
    return np.concatenate([x, np.zeros(m)]) * (1 - mix) + y * mix


def norm(x, db):
    p = np.max(np.abs(x)) + 1e-9
    return x / p * 10 ** (db / 20)


# ---------------------------------------------------------------- sounds
def s_hum(dur, v=1.0):
    n = n_(dur)
    t = np.arange(n) / SR
    hum = 0.6 * np.sin(2 * np.pi * 50 * t) + 0.3 * np.sin(2 * np.pi * 100 * t) + 0.12 * np.sin(2 * np.pi * 150 * t)
    flutter = band(noise(n), 1500, 6000) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 24 * t))) * 0.25   # 24 fps shutter
    fade = np.minimum(1, t / 0.8) * np.minimum(1, (dur - t) / 0.4)
    return norm((hum + flutter) * fade, -32) * v


def s_room(dur):
    n = n_(dur)
    x = band(noise(n), 40, 700)
    return norm(x, -50)


def s_beep():
    n = n_(0.08)
    return norm(sine(1000, n) * env(n, 0.003, 0.06, 2), -26)


def s_whoosh(dur, soft=False):
    n = n_(dur)
    x = noise(n)
    y = sweep_lp(x, 300, 5000) - sweep_lp(x, 80, 900) * 0.6
    t = np.linspace(0, 1, n)
    e = np.sin(np.pi * t) ** 1.6
    return norm(y * e, -24 if soft else -16)


def s_swipe(dur):
    n = n_(dur)
    y = band(noise(n), 1200, 9000)
    t = np.linspace(0, 1, n)
    return norm(y * t ** 2 * (1 - t) ** 0.3, -17)


def s_riser(dur):
    n = n_(dur)
    t = np.linspace(0, 1, n)
    y = sweep_lp(noise(n), 200, 7000) * 0.7 + sine(180, n, 900) * 0.25
    return norm(y * t ** 2.4, -15)


def s_hit():
    n = n_(1.2)
    t = np.arange(n) / SR
    body = sine(90, n, 38) * np.exp(-t * 4.5)
    snap = band(noise(n), 1500, 9000) * np.exp(-t * 60)
    return norm(reverb(body + 0.5 * snap, 1.4, 0.22), -5)


def s_impact():
    n = n_(0.8)
    t = np.arange(n) / SR
    body = sine(70, n, 40) * np.exp(-t * 6)
    snap = band(noise(n), 800, 8000) * np.exp(-t * 45)
    return norm(reverb(body + 0.6 * snap, 1.0, 0.25), -8)


def s_boom():
    n = n_(3.0)
    t = np.arange(n) / SR
    sub = sine(55, n, 32) * np.exp(-t * 1.6)
    air = band(noise(n), 3000, 12000) * np.exp(-t * 3) * 0.15
    return norm(reverb(sub + air, 2.4, 0.35), -6)


def s_tick(v=0.6):
    n = n_(0.05)
    t = np.arange(n) / SR
    x = band(noise(n), 2500, 10000) * np.exp(-t * 180) + sine(140, n) * np.exp(-t * 60) * 0.4
    return norm(x, -27) * v


def s_type():
    n = n_(0.04)
    t = np.arange(n) / SR
    return norm(band(noise(n), 1800, 6000) * np.exp(-t * 140), -30)


def s_keys(dur):
    n = n_(dur)
    out = np.zeros(n)
    pos = 0
    while pos < n - n_(0.05):
        k = s_type() * RNG.uniform(0.5, 1.0)
        out[pos:pos + len(k)] += k[:n - pos]
        pos += n_(RNG.uniform(0.055, 0.11))
    return out


def s_paper(dur):
    n = n_(dur)
    x = np.zeros(n)
    idx = RNG.integers(0, n, int(dur * 160))
    x[idx] = RNG.normal(0, 1, len(idx))
    x = band(x, 900, 7000)
    t = np.linspace(0, 1, n)
    return norm(x * np.sin(np.pi * t) ** 0.6, -28)


def s_brush():
    n = n_(0.5)
    t = np.arange(n) / SR
    x = band(noise(n), 700, 4500) * (np.minimum(1, t / 0.05) * np.exp(-t * 6))
    scrape = band(noise(n), 150, 600) * np.exp(-t * 8) * 0.4
    return norm(x + scrape, -24)


def s_scan(dur):
    n = n_(dur)
    t = np.arange(n) / SR
    saw = 2 * ((np.cumsum(np.geomspace(2200, 160, n)) / SR) % 1) - 1
    crushed = np.round(saw * 6) / 6
    e = np.minimum(1, t / 0.02) * np.minimum(1, (dur - t) / 0.08)
    return norm(crushed * e * 0.6 + band(noise(n), 3000, 9000) * e * 0.2, -22)


def s_swell(dur):
    n = n_(dur)
    t = np.linspace(0, 1, n)
    x = band(noise(n), 60, 400) * 0.6 + sine(110, n) * 0.3 + sine(165, n) * 0.15
    return norm(x * t ** 1.5 * (1 - t ** 8), -22)


def s_knock():
    n = n_(0.5)
    t = np.arange(n) / SR
    x = (np.sin(2 * np.pi * 190 * t) * np.exp(-t * 28) + 0.5 * np.sin(2 * np.pi * 430 * t) * np.exp(-t * 40)
         + band(noise(n), 1000, 6000) * np.exp(-t * 120) * 0.6)
    return norm(reverb(x, 0.6, 0.2), -14)


def s_switch(v=1.0):
    n = n_(0.6)
    t = np.arange(n) / SR
    x = band(noise(n), 500, 8000) * np.exp(-t * 90) + sine(60, n, 45) * np.exp(-t * 14) * 0.8
    buzz = np.sign(np.sin(2 * np.pi * 50 * t)) * band(noise(n), 100, 900) * np.exp(-t * 10) * 0.15
    return norm(reverb(x + buzz, 0.9, 0.3), -10) * v


def s_lightoff():
    return s_switch(0.8)[:n_(1.0)] * 0.8


def s_flash(v=0.8):
    pre = n_(0.25)
    n = n_(0.4)
    t = np.arange(n) / SR
    whine = sine(3200, pre, 5200) * np.linspace(0, 1, pre) ** 2 * 0.25
    pop = band(noise(n), 1500, 12000) * np.exp(-t * 55) + sine(120, n, 60) * np.exp(-t * 30) * 0.4
    return norm(np.concatenate([whine, pop]), -11) * v, pre     # sound starts `pre` before the flash


def s_click(accent):
    n = n_(0.03)
    t = np.arange(n) / SR
    return sine(1600 if accent else 1000, n) * np.exp(-t * 160) * (0.7 if accent else 0.45)


# ---------------------------------------------------------------- mix
def pan(x, p):
    a = (p + 1) * math.pi / 4
    return np.stack([x * math.cos(a), x * math.sin(a)], 1)


def build():
    ctx = E.Ctx(540, 960, 30, False)
    S, total, flashes = SC.build(ctx)
    beat = ctx.beat
    dur = total * beat                       # exactly the picture
    mix = np.zeros((n_(dur) + n_(4), 2))

    def put(sig, at, p=0.0):
        if sig.ndim == 1:
            sig = pan(sig, p)
        i = max(0, int(at * SR))
        j = min(len(mix), i + len(sig))
        mix[i:j] += sig[:j - i]

    for b, kind, prm in SC.events(S):
        at = b * beat
        d = prm.get('dur', 0) * beat
        v = prm.get('v', 1.0)
        if kind == 'hum': put(s_hum(d, v), at)
        elif kind == 'room': put(s_room(d), at)
        elif kind == 'beep': put(s_beep(), at, -0.4)
        elif kind == 'whoosh': put(s_whoosh(max(d, 0.25), prm.get('soft', False)), at, RNG.uniform(-0.3, 0.3))
        elif kind == 'swipe': put(s_swipe(d), at)
        elif kind == 'riser': put(s_riser(d), at)
        elif kind == 'hit': put(s_hit(), at)
        elif kind == 'impact': put(s_impact(), at)
        elif kind == 'boom': put(s_boom(), at)
        elif kind == 'tick': put(s_tick(v), at, RNG.uniform(-0.2, 0.2))
        elif kind == 'type': put(s_type(), at, RNG.uniform(-0.3, 0.3))
        elif kind == 'keys': put(s_keys(d), at, 0.15)
        elif kind == 'paper': put(s_paper(d), at, -0.1)
        elif kind == 'brush': put(s_brush(), at, RNG.uniform(-0.25, 0.25))
        elif kind == 'scan':
            sig = s_scan(d)
            put(np.stack([sig * np.linspace(1, 0.2, len(sig)), sig * np.linspace(0.2, 1, len(sig))], 1), at)
        elif kind == 'swell': put(s_swell(d), at)
        elif kind == 'orbit':
            sig = s_whoosh(d, soft=True)
            put(np.stack([sig * np.linspace(1, 0.3, len(sig)), sig * np.linspace(0.3, 1, len(sig))], 1), at)
        elif kind == 'slide': put(s_whoosh(0.45), at, 0.2)
        elif kind == 'knock': put(s_knock(), at)
        elif kind == 'lightoff': put(s_lightoff(), at)
        elif kind == 'switch': put(s_switch(v), at, 0.3)
        elif kind == 'flash':
            sig, pre = s_flash(v)
            put(sig, at - pre / SR, RNG.uniform(-0.2, 0.2))
    mix = mix[:n_(dur)]
    tail = n_(0.35)
    mix[-tail:] *= np.linspace(1, 0, tail)[:, None]
    peak = np.max(np.abs(mix))
    mix *= 10 ** (-3 / 20) / peak
    return mix, S, total, beat


def write_wav(path, x):
    v = (np.clip(x, -1, 1) * 8388607).astype('<i4')
    b = np.stack([(v & 0xff), (v >> 8) & 0xff, (v >> 16) & 0xff], -1).astype(np.uint8).tobytes()
    with wave.open(path, 'wb') as w:
        w.setnchannels(x.shape[1]); w.setsampwidth(3); w.setframerate(SR); w.writeframes(b)


def tc_at(sec, fps):
    return E.tc(sec, fps)


def markers(S, total, beat, cfg):
    out = []
    for sc in S:
        out.append(dict(kind='scene', name='%s %s' % (sc.id, sc.title), beat=sc.start))
        for sh in sc.shots:
            out.append(dict(kind='cut', name='%s · %s' % (sc.id, sh.name), beat=sc.start + sh.b0, move=sh.move,
                            transition=sh.transition, sound=sh.sound, note=sh.note))
    out.append(dict(kind='end', name='END — last frame', beat=total))
    off = float(cfg.get('music_start_in_track_seconds', 0.0))
    for m in out:
        sec = m['beat'] * beat
        m.update(seconds=round(sec, 4), bar=int(m['beat'] // cfg['beats_per_bar']) + 1,
                 beat_in_bar=round(m['beat'] % cfg['beats_per_bar'] + 1, 3), tc24=tc_at(sec, 24), tc30=tc_at(sec, 30),
                 frame120=int(round(sec * 120)), track_seconds=round(off + sec, 4))
    return out


def edl(ms, fps, path):
    with open(path, 'w') as fh:
        fh.write('TITLE: SVR_BeyondTheCanvas_markers_%dfps\nFCM: NON-DROP FRAME\n\n' % fps)
        for i, m in enumerate(ms, 1):
            a = tc_at(m['seconds'], fps)
            b = tc_at(m['seconds'] + 1.0 / fps, fps)
            col = {'scene': 'ResolveColorRed', 'cut': 'ResolveColorBlue', 'end': 'ResolveColorYellow'}[m['kind']]
            fh.write('%03d  001      V     C        %s %s %s %s  \n |C:%s |M:%s |D:1\n\n' % (i, a, b, a, b, col, m['name']))


def main():
    cfg = E.load_config()
    mix, S, total, beat = build()
    os.makedirs(os.path.join(paths.RENDERS, 'Audio'), exist_ok=True)
    stem = os.path.join(paths.RENDERS, 'Audio', 'SVR_BeyondTheCanvas_SFX_stem_48k24.wav')
    write_wav(stem, mix)
    # click track on the grid
    n = len(mix)
    click = np.zeros(n)
    b = 0
    while b * beat * SR < n:
        c = s_click(b % cfg['beats_per_bar'] == 0)
        i = int(b * beat * SR)
        click[i:i + len(c)] += c[:n - i]
        b += 1
    write_wav(os.path.join(paths.RENDERS, 'Audio', 'SVR_BeyondTheCanvas_click_%gbpm.wav' % cfg['bpm']), np.stack([click, click], 1) * 0.8)
    ms = markers(S, total, beat, cfg)
    conf = os.path.dirname(paths.CONFIG)
    with open(os.path.join(conf, 'markers.json'), 'w', encoding='utf-8') as fh:
        json.dump(dict(bpm=cfg['bpm'], beat_seconds=beat, total_beats=total, total_seconds=total * beat, markers=ms), fh,
                  ensure_ascii=False, indent=1)
    with open(os.path.join(conf, 'markers.csv'), 'w', newline='', encoding='utf-8') as fh:
        w = csv.writer(fh)
        w.writerow(['kind', 'name', 'bar', 'beat_in_bar', 'beat', 'seconds', 'tc24', 'tc30', 'frame120', 'track_seconds',
                    'move', 'transition', 'sound', 'note'])
        for m in ms:
            w.writerow([m.get(k, '') for k in ('kind', 'name', 'bar', 'beat_in_bar', 'beat', 'seconds', 'tc24', 'tc30',
                                                'frame120', 'track_seconds', 'move', 'transition', 'sound', 'note')])
    for fps in (30, 60):
        edl(ms, fps, os.path.join(conf, 'markers_resolve_%dfps.edl' % fps))
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', stem, '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                       capture_output=True, text=True)
    summary = [l.strip() for l in r.stderr.splitlines() if l.strip().startswith(('I:', 'LRA:', 'Peak:'))]
    print(stem, '%.2f s' % (len(mix) / SR), *summary[-3:], sep='\n')


if __name__ == '__main__':
    main()
