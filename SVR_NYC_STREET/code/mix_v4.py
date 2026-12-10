"""V4 sound: the original NY soundtrack (unchanged, full level) + the sound of what is on screen,
kept under the music.

    python3 code/mix_v4.py            -> compositing/v4/mix_v4.wav (48 kHz, stereo, 44.0 s)

Sources
  * music       final/V1_backup/...V1_1080x1920_30fps.mp4 (validated mix of audio/ny_original_soundtrack.wav)
  * Mixkit SFX  audio/sfx_v4/mixkit_<id>.wav (Mixkit Free Licence; re-downloaded if missing from
                https://assets.mixkit.co/active_storage/sfx/<id>/<id>.wav)
  * native      the train arriving, from the Pexels clip 12312930 (the elevated subway shot)
  * synthesised brush / palette-knife foley for the studio shots (filtered noise, made here)

Every accent is placed on the frame where it happens on screen (ball on the ground at 12.00 s,
ball through the net 15.33 s, gloves on the bag 29.94 / 30.41 / 31.21 / 31.92 s, cuts and whips).
"""
import os
import subprocess
import urllib.request

import numpy as np
from scipy import signal

import plan

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 48000
DUR = plan.DURATION
SFX = os.path.join(ROOT, 'audio', 'sfx_v4')
MUSIC = os.path.join(ROOT, 'final', 'V1_backup', 'SVR_ART_A_STREET_OF_ART_V1_1080x1920_30fps.mp4')
OUT = os.path.join(ROOT, 'compositing', 'v4', 'mix_v4.wav')
B = plan.B


def decode(path, ss=0.0, dur=None):
    cmd = ['ffmpeg', '-nostdin', '-v', 'error', '-ss', '%.4f' % ss, '-i', path]
    if dur:
        cmd += ['-t', '%.4f' % dur]
    cmd += ['-vn', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-']
    a = np.frombuffer(subprocess.run(cmd, capture_output=True, check=True).stdout, np.float32)
    return a.reshape(-1, 2).astype(np.float64)


def mixkit(n, ss=0.0, dur=None):
    p = os.path.join(SFX, 'mixkit_%d.wav' % n)
    if not os.path.exists(p):
        os.makedirs(SFX, exist_ok=True)
        urllib.request.urlretrieve('https://assets.mixkit.co/active_storage/sfx/%d/%d.wav' % (n, n), p)
    return decode(p, ss, dur)


def db(x):
    return 10 ** (x / 20)


ACCENTS = 3.0   # dB added to every accent (levels below are relative to this)


def to_peak(a, dbfs):
    return a * db(dbfs + ACCENTS) / max(np.abs(a).max(), 1e-9)


def to_rms(a, dbfs):
    return a * db(dbfs) / max(np.sqrt((a ** 2).mean()), 1e-9)


def fades(a, fin=0.01, fout=0.02):
    a = a.copy()
    n = len(a)
    i, o = min(n, int(fin * SR)), min(n, int(fout * SR))
    if i:
        a[:i] *= (np.sin(np.linspace(0, np.pi / 2, i)) ** 2)[:, None]
    if o:
        a[n - o:] *= (np.cos(np.linspace(0, np.pi / 2, o)) ** 2)[:, None]
    return a


def pan(a, p):
    """p in -1 (left) .. 1 (right), constant power."""
    th = (p + 1) * np.pi / 4
    return a * np.array([np.cos(th), np.sin(th)]) * np.sqrt(2)


def filt(a, kind, f):
    sos = signal.butter(2, f, kind, fs=SR, output='sos')
    return signal.sosfilt(sos, a, axis=0)


bus = np.zeros((int(DUR * SR), 2))


def put(a, t):
    i = int(round(t * SR))
    j = min(len(bus), i + len(a))
    if j > i:
        bus[max(i, 0):j] += a[max(0, -i):j - i]


def brush(dur, lo, hi, seed, grain=0.5):
    """Bristles / knife on canvas: band-limited noise with a slow random amplitude texture."""
    r = np.random.default_rng(seed)
    n = int(dur * SR)
    x = filt(r.normal(0, 1, (n, 2)), 'bandpass', [lo, hi])
    tex = filt(r.normal(0, 1, (n, 1)), 'lowpass', 35)
    tex = 1 + grain * tex / (np.abs(tex).max() + 1e-9)
    env = np.minimum(1, np.linspace(0, dur, n) / 0.06) * np.minimum(1, np.linspace(dur, 0, n) / 0.18)
    return x * tex * env[:, None]


def build():
    # ---- 01 New York: the street under the opening -------------------------------------------
    put(fades(to_rms(mixkit(2930, 10.0, 8.2), -33), 1.2, 0.6), 0.0)            # traffic
    put(fades(to_rms(mixkit(361, 30.0, 7.6), -37), 1.5, 0.5), 0.3)             # passers-by
    put(fades(to_peak(mixkit(3021, 3.6, 2.6), -15), 0.5, 0.6), 6.6)            # train rushes past the match cut (7.72)
    # ---- 02 the street: subway ----------------------------------------------------------------
    put(fades(to_rms(mixkit(2680, 5.0, 3.6), -34), 0.3, 0.15), 7.75)           # under the city
    clip = [f for f in os.listdir(os.path.join(ROOT, 'footage', 'pexels_v4')) if '12312930' in f][0]
    nat = decode(os.path.join(ROOT, 'footage', 'pexels_v4', clip), 16.25, B(4) - B(3, 2))
    put(fades(to_rms(nat, -27), 0.04, 0.1), B(3, 2))                           # its own sound (elevated train)
    put(fades(to_peak(mixkit(2681, 9.9, 1.1), -18), 0.05, 0.12), B(4))         # brakes on the platform
    put(fades(to_peak(mixkit(1490, 0.0, 1.2), -19), 0.01, 0.3), B(4, 2) - 0.72)  # whip -> court
    # ---- the court ----------------------------------------------------------------------------
    put(fades(to_rms(filt(mixkit(2930, 30.0, 5.5), 'lowpass', 2500), -36), 0.1, 0.3), B(4, 2) - 0.02)
    put(fades(to_peak(mixkit(2076, 0.45, 0.40), -15), 0.005, 0.1), 12.00 - 0.055)  # ball hits the ground
    put(fades(to_peak(mixkit(2084), -14), 0.005, 0.1), 15.33 - 0.135)          # through the net
    put(fades(to_peak(mixkit(1492), -18), 0.01, 0.15), B(7) - 1.09)             # whip -> studio
    # ---- 03 the studio (synthesised foley) ----------------------------------------------------
    for t, d, lo, hi, seed in [(17.00, 0.45, 900, 5500, 1), (18.05, 0.50, 900, 5500, 2),
                               (19.10, 0.55, 300, 2600, 3), (20.25, 0.60, 900, 5000, 4)]:
        put(to_peak(brush(d, lo, hi, seed), -26), t)
    # ---- 04 the gallery -----------------------------------------------------------------------
    put(fades(to_peak(mixkit(1486, 0.0, 2.6), -24), 0.05, 1.2), 637 / plan.FPS - 0.19)
    put(fades(to_peak(mixkit(1490, 0.0, 1.2), -24), 0.01, 0.3), B(11) - 0.72)
    # ---- 05 custom sneakers -------------------------------------------------------------------
    put(fades(to_peak(mixkit(2093), -14), 0.002, 0.08), B(12) - 0.10)
    put(fades(to_peak(mixkit(2093), -15), 0.002, 0.08), (B(12) + B(13)) / 2 - 0.10)
    # ---- training: the gloves on the bag ------------------------------------------------------
    hits = {'A': 0.06, 'B': 1.28, 'C': 2.435}
    for t, k, lv in [(29.94, 'A', -19), (30.41, 'B', -16), (31.21, 'C', -15), (31.92, 'A', -16)]:
        put(fades(to_peak(mixkit(2198, hits[k], 0.55), lv), 0.003, 0.12), t - 0.05)
    put(fades(to_peak(mixkit(1490, 0.0, 1.2), -19), 0.01, 0.3), B(14) - 0.72)  # whip -> boards
    # ---- 06 paint-boards: each board slides in from its side ----------------------------------
    for i in range(1, 5):
        ti = B(14) + i * plan.BEAT / 2
        side = -1 if i % 2 == 0 else 1
        put(pan(fades(to_peak(mixkit(1490, 0.40, 0.55), -27), 0.01, 0.2), 0.55 * side), ti + 0.08 - 0.32)
    # ---- the city from above, the pouch -------------------------------------------------------
    put(fades(to_rms(mixkit(2930, 50.0, 1.2), -34), 0.1, 0.2), B(15))
    put(fades(to_peak(mixkit(1492), -18), 0.01, 0.15), B(15, 2) - 1.09)         # whip -> pouch
    put(fades(to_peak(mixkit(2093), -17), 0.002, 0.08), B(15, 2) - 0.03)


def main():
    build()
    sfx = filt(bus, 'highpass', 35)
    music = decode(MUSIC)[:len(bus)]
    music = np.pad(music, ((0, len(bus) - len(music)), (0, 0)))
    mix = music + sfx
    print('music peak %.1f dBFS, sfx peak %.1f dBFS, mix peak %.1f dBFS' % tuple(
        20 * np.log10(np.abs(x).max()) for x in (music, sfx, mix)))
    r = lambda x: 10 * np.log10((x ** 2).mean() + 1e-12)
    for s, e, lab in [(0, 7.7, 'new york'), (7.7, 11.3, 'subway'), (11.3, 16.8, 'court'), (16.8, 21.2, 'studio'),
                      (21.2, 25.5, 'gallery'), (25.5, 29.9, 'works / sneakers'), (29.9, 32.05, 'training'),
                      (32.05, 36.4, 'boards / city / pouch')]:
        i, j = int(s * SR), int(e * SR)
        print('  %-22s music %6.1f dB   sound of the image %6.1f dB' % (lab, r(music[i:j]), r(sfx[i:j])))
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    raw = OUT + '.f32'
    mix.astype(np.float32).tofile(raw)
    # brick-wall at -1 dBFS (only touches the few frames where an accent sits on a music peak)
    subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', raw,
                    '-af', 'alimiter=limit=0.89:attack=3:release=60:level=disabled:latency=1', '-c:a', 'pcm_s24le', OUT],
                   check=True)
    os.remove(raw)
    print('wrote', OUT)


if __name__ == '__main__':
    main()
