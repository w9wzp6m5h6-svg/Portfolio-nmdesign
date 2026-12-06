"""Extends the ORIGINAL New York soundtrack (15.4 s) to the film length, and writes the timing grid.

    python3 code/build_music.py

Only the original track is used: no other music, no added sound effects.
Analysis (clip.music, numpy): 109.96 BPM, 4/4, a 2.74-beat pickup, then 6 bars (1.497 → 14.593 s),
then the first 0.44 s of a 7th bar where the recording stops dead. The film is the same recording
re-laid bar by bar on its own grid:

    pickup | bars 1–6 | bars 2–6 | bars 1–6 | bars 3–4 | last downbeat hit (the original ending)

= 19 bars + ending = 43.4 s. Every join is on a downbeat; the crossfade (raised cosine, 28 ms) ends
2 ms BEFORE the downbeat, so the kick of the new bar is never touched, and the film grid is exact
(no time lost at the joins). The bar order changes so the 6-bar loop is never heard twice in a row
in the same order. The one mix move: while the camera crosses the gallery door the track is
low-passed (heard from inside) and opens again on the next downbeat.

Writes audio/NYC_music_extended_48k.wav and code/film_timeline.json.
"""
import json
import os
import subprocess
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..'))
sys.path.insert(0, HERE)
import plan  # noqa: E402

SR = 48000
SRC = os.path.join(ROOT, 'audio', 'ny_original_soundtrack.wav')
SRC_END = 15.03                     # the recording stops here (silence after)
ORDER = [(0, 6), (1, 6), (0, 6), (2, 4)]   # source bars [first, last) for each block


def load():
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', SRC, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64).reshape(-1, 2)


def src_bar(k):
    return plan.PICKUP + k * plan.BAR


def lowpass(x, fc):
    """One-pole low-pass, cut-off per sample, stereo."""
    a = 1 - np.exp(-2 * np.pi * fc / SR)
    y = np.empty_like(x)
    acc = x[0].copy()
    for i in range(len(x)):
        acc += a[i] * (x[i] - acc)
        y[i] = acc
    return y


def main():
    x = load()
    s = lambda t: int(round(t * SR))
    total = s(plan.DURATION)
    out = np.zeros((total, 2))
    xf, pre = s(0.028), s(0.002)
    # pieces: (film start, source start, source end); first = pickup from 0, last = ending
    pieces = [(0.0, 0.0, plan.PICKUP)]
    t = plan.PICKUP
    for a, b in ORDER:
        pieces.append((t, src_bar(a), src_bar(b)))
        t += (b - a) * plan.BAR
    pieces.append((t, src_bar(6), SRC_END))
    assert abs(t - plan.B(19)) < 1e-6, (t, plan.B(19))
    for i, (f0, a, b) in enumerate(pieces):
        # each piece starts xf+pre early (its own pre-roll) and runs xf past its end (the source's continuation)
        lead = 0 if i == 0 else xf + pre
        tail = 0 if i == len(pieces) - 1 else xf - pre
        seg = x[s(a) - lead:s(b) + tail].copy()
        g = np.ones(len(seg))
        if lead:
            g[:xf] = np.sin(np.linspace(0, np.pi / 2, xf)) ** 2
        if tail:
            g[-xf:] = np.cos(np.linspace(0, np.pi / 2, xf)) ** 2
        p0 = s(f0) - lead
        out[p0:p0 + len(seg)] += seg * g[:, None]
    # end: 120 ms fade where the original recording is cut, then silence under the signature
    e = s(plan.END_MUSIC)
    out[e - s(0.12):e] *= np.linspace(1, 0, s(0.12))[:, None] ** 2
    out[e:] = 0
    # gallery: muffled from the threshold to the next downbeat
    door, open_ = plan.GALLERY_DOOR, plan.GALLERY_OPEN
    i0, i1 = s(door - 0.05), s(open_ + 0.02)
    tt = np.arange(i0, i1) / SR
    fc = np.interp(tt, [door - 0.05, door + 0.25, open_ - 0.30, open_], [18000, 1100, 1100, 18000])
    out[i0:i1] = lowpass(out[i0:i1], fc) * np.interp(tt, [door, door + 0.25, open_ - 0.3, open_], [1, 1.18, 1.18, 1])[:, None]
    out *= 10 ** (-1 / 20) / np.abs(out).max()
    wav = os.path.join(ROOT, 'audio', 'NYC_music_extended_48k.wav')
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f64le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s24le', wav],
                   input=out.tobytes(), check=True)
    downbeats = [round(plan.B(n), 4) for n in range(20)]
    beats = [round(plan.B(0, k), 4) for k in range(-2, 77)]
    timeline = dict(bpm=round(60 / plan.BEAT, 2), beat=plan.BEAT, bar=plan.BAR, duration=plan.DURATION,
                    music_end=round(plan.END_MUSIC, 3), downbeats=downbeats, beats=beats,
                    pieces=[dict(film=round(f, 4), source=[round(a, 4), round(b, 4)]) for f, a, b in pieces],
                    gallery_lowpass=[round(door, 3), round(open_, 3)])
    json.dump(timeline, open(os.path.join(HERE, 'film_timeline.json'), 'w'), indent=1)
    print('music: %d pieces, ends %.3f s, film %.1f s' % (len(pieces), plan.END_MUSIC, plan.DURATION))
    for p in timeline['pieces']:
        print('  film %7.3f  <- source %s' % (p['film'], p['source']))


if __name__ == '__main__':
    main()
