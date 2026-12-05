"""Sound — music + independent sound-design layers, all placed from the edit (edit.json).

    python3 -m clip.audio

01_MUSIQUE/stems/   STEM_music.wav (the window of the track, exactly the clip's length)
                    STEM_impacts.wav, STEM_flashes.wav, STEM_paint.wav, STEM_ambience.wav, STEM_transitions.wav
01_MUSIQUE/mix/     MIX_temp_music_plus_sfx.wav (music + layers, ducked under impacts), MIX_sfx_only.wav
All 48 kHz / 24-bit stereo, synthesised (no third-party samples), except the music.
"""
import json
import os
import subprocess
import sys

import numpy as np

from . import timeline as TL

REEL = os.path.normpath(os.path.join(TL.ROOT, '..', 'SVR_REEL_CAMPAIGN', '07_PROJECT', 'Code'))
if REEL not in sys.path:
    sys.path.insert(0, REEL)
from reel import audio as RA          # noqa: E402

SR = RA.SR
RNG = np.random.default_rng(9)


def n_(s):
    return max(1, int(s * SR))


def city(dur):
    n = n_(dur)
    bed = RA.band(RA.noise(n), 50, 600) * 0.5 + RA.band(RA.noise(n), 600, 3000) * 0.12
    out = RA.norm(bed, -34)
    t = 0.6
    while t < dur - 1.5:                       # distant cars passing
        L = n_(RNG.uniform(1.8, 3.0))
        w = RA.sweep_lp(RA.noise(L), 200, 1600) * np.sin(np.pi * np.linspace(0, 1, L)) ** 2
        i = n_(t)
        out[i:i + L] += RA.norm(w, -30)[:len(out) - i]
        t += RNG.uniform(1.6, 3.2)
    return out


def rain(dur):
    n = n_(dur)
    x = RA.band(RA.noise(n), 2500, 11000) * 0.6
    drops = np.zeros(n)
    idx = RNG.integers(0, n, int(dur * 260))
    drops[idx] = RNG.normal(0, 1, len(idx))
    x += RA.band(drops, 1500, 9000) * 2
    e = np.minimum(1, np.arange(n) / n_(0.15)) * np.minimum(1, (n - np.arange(n)) / n_(0.15))
    return RA.norm(x * e, -27)


def shutter():
    n = n_(0.12)
    t = np.arange(n) / SR
    a = RA.band(RA.noise(n), 2000, 9000) * np.exp(-t * 160)
    b = np.roll(a, n_(0.045)) * 0.7
    return RA.norm(a + b + np.sin(2 * np.pi * 900 * t) * np.exp(-t * 90) * 0.2, -14)


def build():
    with open(os.path.join(TL.PROJ, 'edit.json')) as fh:
        ed = json.load(fh)
    c = TL.cfg()
    dur = ed['duration']
    N = n_(dur)
    layers = {k: np.zeros((N, 2)) for k in ('impacts', 'flashes', 'paint', 'ambience', 'transitions')}

    def put(layer, sig, at, p=0.0):
        if sig.ndim == 1:
            sig = RA.pan(sig, p)
        i = int(at * SR)
        if i < 0:
            sig, i = sig[-i:], 0
        j = min(N, i + len(sig))
        if j > i:
            layers[layer][i:j] += sig[:j - i]

    B = {b['n']: b for b in ed['blocks']}
    beat = ed['beat_seconds']
    shots = ed['shots']
    # ambience: city at night (blocks 1–3, 8), rain on the wet shots, room tone in the studio blocks
    put('ambience', city(B[3]['t1'] + 0.3), 0)
    put('ambience', city(B[8]['t1'] - B[8]['t0']), B[8]['t0'])
    put('ambience', RA.s_room(B[5]['t1'] - B[4]['t0']) * 2.0, B[4]['t0'])
    put('ambience', RA.s_hum(B[10]['t1'] - B[9]['t0'], 0.5), B[9]['t0'])
    for s in shots:
        a, b = s['t0'], s['t1']
        if s.get('id') in ('4331', '22646'):
            put('ambience', rain(b - a + 0.2), a - 0.1)
        if s.get('id') == '44074':
            put('paint', RA.s_keys(b - a), a, 0.2)
        if s.get('id') in ('5197', '43444', '40310'):
            for k in range(int((b - a) / (beat * 0.9)) + 1):
                put('paint', RA.s_brush(), a + k * beat * 0.9 + 0.05, RNG.uniform(-0.3, 0.3))
        if s.get('fn') == 'board_wood':
            put('paint', RA.s_brush(), a + 0.1, -0.2)
            put('paint', RA.s_brush(), a + beat, 0.2)
        if s.get('fn') == 'board_rack':
            put('transitions', RA.s_whoosh(0.4), a, 0.3)
            put('impacts', RA.s_knock(), a + beat * 0.5)
        if s.get('fn') == 'board_orbit':
            sig = RA.s_whoosh(b - a, soft=True)
            put('transitions', np.stack([sig * np.linspace(1, 0.3, len(sig)), sig * np.linspace(0.3, 1, len(sig))], 1), a)
        if s.get('fn') == 'studio_screen':
            put('transitions', RA.s_whoosh((b - a) * 0.6, soft=True), a)
            put('transitions', RA.s_scan((b - a) * 0.3), a + (b - a) * 0.62)
        if s.get('fn') == 'expo_lights':
            put('impacts', RA.s_switch(0.9), a + (b - a) * 0.27, 0.3)
            put('impacts', RA.s_switch(0.6), a + (b - a) * 0.53, -0.2)
        if s.get('fn') == 'portrait_paper':
            put('paint', RA.s_paper(b - a), a)
            put('transitions', RA.s_swipe((b - a) * 0.3), a + (b - a) * 0.75)
        if s.get('overlay') == 'svr_title':
            put('transitions', RA.s_whoosh(0.5), a)
            for i in range(3):
                put('impacts', RA.s_tick(0.9), a + (b - a) * (0.16 + i * 0.07) + 0.05)
        if s['block'] == 11:
            if s.get('fn') == 'word':
                put('impacts', RA.s_impact() * 0.8, a)
            elif s.get('id') == '2374' or s.get('accent'):
                put('flashes', shutter(), a, RNG.uniform(-0.4, 0.4))
        if s.get('word') and s['block'] != 11:
            put('transitions', RA.s_whoosh(0.35, soft=True), a + (b - a) * 0.08)
    # block transitions: whoosh into motion blocks, riser before the drop and before the signature
    for n in (2, 3, 6, 9):
        put('transitions', RA.s_whoosh(0.7, soft=True), B[n]['t0'] - 0.35)
    drop_block = c.get('drop_on_block', 5)
    put('transitions', RA.s_riser(B[drop_block]['t0'] - B[drop_block - 1]['t0'] - 0.1), B[drop_block - 1]['t0'])
    put('transitions', RA.s_riser(B[12]['t0'] - B[11]['t0']), B[11]['t0'])
    put('impacts', RA.s_hit(), B[drop_block]['t0'])
    put('impacts', RA.s_boom(), B[12]['t0'] + beat * 0.6)
    for f in ed['flashes']:
        sig, pre = RA.s_flash(0.8)
        put('flashes', sig, f['t'] - pre / SR)
    sig, pre = RA.s_flash(1.0)
    put('flashes', sig, B[12]['t0'] - pre / SR)
    for k in range(5):
        put('impacts', RA.s_type(), B[12]['t0'] + beat * (1.6 + k * 0.25))
    return ed, layers, N


def music(ed, N):
    path = os.path.join(TL.ROOT, ed['music'])
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', '%.4f' % ed['window']['start'], '-i', path, '-t', '%.4f' % (N / SR + 0.05),
                          '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    m = np.frombuffer(raw, np.float32).astype(np.float64).reshape(-1, 2)[:N]
    if len(m) < N:
        m = np.vstack([m, np.zeros((N - len(m), 2))])
    tail = n_(0.35)
    m[-tail:] *= np.linspace(1, 0, tail)[:, None]
    return m


def main():
    ed, layers, N = build()
    sd = os.path.join(TL.ROOT, '01_MUSIQUE', 'stems')
    md = os.path.join(TL.ROOT, '01_MUSIQUE', 'mix')
    os.makedirs(sd, exist_ok=True)
    os.makedirs(md, exist_ok=True)
    gains = dict(impacts=0.9, flashes=0.6, paint=0.8, ambience=0.9, transitions=0.7)
    sfx = sum(layers[k] * g for k, g in gains.items())
    for k, v in layers.items():
        RA.write_wav(os.path.join(sd, 'STEM_%s.wav' % k), np.clip(v, -1, 1))
    mus = music(ed, N)
    RA.write_wav(os.path.join(sd, 'STEM_music%s.wav' % ('_TEMP' if ed['music_is_temp'] else '')), np.clip(mus, -1, 1))
    # music ~ -1 dBFS peak, SFX underneath; impacts duck the music a little
    mus = mus / (np.abs(mus).max() + 1e-9) * 10 ** (-2 / 20)
    env = np.abs(layers['impacts']).max(1)
    env = np.convolve(env, np.ones(n_(0.08)) / n_(0.08), 'same')
    duck = 1 - 0.35 * np.clip(env / (env.max() + 1e-9), 0, 1)
    mix = mus * duck[:, None] + sfx * 0.55
    mix *= 10 ** (-1 / 20) / (np.abs(mix).max() + 1e-9)
    sfx_only = sfx * 10 ** (-3 / 20) / (np.abs(sfx).max() + 1e-9)
    RA.write_wav(os.path.join(md, 'MIX_temp_music_plus_sfx.wav'), mix)
    RA.write_wav(os.path.join(md, 'MIX_sfx_only.wav'), sfx_only)
    for f in ('MIX_temp_music_plus_sfx.wav', 'MIX_sfx_only.wav'):
        r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', os.path.join(md, f), '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                           capture_output=True, text=True)
        lines = [l.strip() for l in r.stderr.splitlines() if l.strip().startswith(('I:', 'Peak:'))]
        print(f, '%.3f s' % (N / SR), *lines[-2:])


if __name__ == '__main__':
    main()
