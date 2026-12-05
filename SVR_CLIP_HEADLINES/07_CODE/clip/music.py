"""Music analysis — the edit is cut on what the track actually does.

    python3 -m clip.music analyze <audio> [--start SEC] [--bpm-hint 152] [--out name]
    python3 -m clip.music selftest

From any audio file (wav, mp3, m4a, aiff… via ffmpeg) it detects:
  - onset envelope (spectral flux), per band: kick (30–150 Hz), snare/clap (1.2–6 kHz), hats (6–16 kHz)
  - tempo (autocorrelation tempogram, octave resolved with --bpm-hint), beats (dynamic-programming tracker)
  - downbeats (bar phase that best puts kicks on 1 and snares off 1), bars
  - kick / snare transients (peaks), energy per bar, novelty (section changes)
  - the 38-second window to use (starting on a downbeat at a section change, best energy rise),
    unless --start is given
Writes 01_MUSIQUE/analysis_<name>.json and a waveform PNG with every marker.
Pure numpy (no librosa).
"""
import json
import math
import os
import subprocess
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
MUS = os.path.join(ROOT, '01_MUSIQUE')
SR = 22050
HOP = 256
NFFT = 1024
LATENCY = 0.011      # seconds: spectral-flux peaks land ~11 ms before the true attack (measured by selftest)
TARGET_SECONDS = 38.0


def load(path, sr=SR):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)


def stft_mag(x):
    x = np.concatenate([np.zeros(NFFT // 2), x, np.zeros(NFFT // 2)])     # centred frames: frame i ↔ i·HOP
    win = np.hanning(NFFT)
    n = 1 + (len(x) - NFFT) // HOP
    idx = np.arange(NFFT)[None, :] + HOP * np.arange(n)[:, None]
    frames = x[idx] * win
    return np.abs(np.fft.rfft(frames, axis=1))


def band_flux(S, lo, hi):
    f = np.fft.rfftfreq(NFFT, 1 / SR)
    m = (f >= lo) & (f < hi)
    L = np.log1p(1000 * S[:, m])
    d = np.maximum(0, np.diff(L, axis=0, prepend=L[:1]))
    env = d.sum(1)
    env -= np.convolve(env, np.ones(16) / 16, 'same')          # local mean removal
    env = np.maximum(env, 0)
    return env / (env.max() + 1e-9)


def tempogram_bpm(env, fps, lo=60, hi=190, hint=None):
    ac = np.correlate(env - env.mean(), env - env.mean(), 'full')[len(env) - 1:]
    ac /= ac[0] + 1e-9
    bpms = np.arange(lo, hi + 0.25, 0.25)
    lags = 60.0 * fps / bpms
    score = np.interp(lags, np.arange(len(ac)), ac)
    # harmonics reinforce the true period
    score = score + 0.5 * np.interp(lags * 2, np.arange(len(ac)), ac) + 0.33 * np.interp(lags * 3, np.arange(len(ac)), ac)
    if hint:
        score = score * np.exp(-0.5 * (np.log2(bpms / hint) / 0.25) ** 2) + 1e-6 * score
    i = int(np.argmax(score))
    return float(bpms[i]), bpms, score


def track_beats(env, fps, bpm, tightness=120):
    """Ellis 2007 dynamic-programming beat tracker."""
    period = 60.0 * fps / bpm
    n = len(env)
    score = env.copy()
    back = -np.ones(n, int)
    lo, hi = int(round(period * 0.5)), int(round(period * 2))
    offs = np.arange(-hi, -lo + 1)
    pen = -tightness * (np.log(-offs / period)) ** 2
    for t in range(hi, n):
        prev = score[t + offs] + pen
        k = int(np.argmax(prev))
        score[t] = env[t] + prev[k]
        back[t] = t + offs[k]
    # last beat: best score in the final period
    t = int(np.argmax(score[n - hi:])) + n - hi
    beats = []
    while t >= 0:
        beats.append(t)
        t = back[t]
    return np.array(beats[::-1]) / fps


def peaks(env, fps, thresh, min_gap):
    g = max(1, int(min_gap * fps))
    out = []
    for i in range(1, len(env) - 1):
        if env[i] >= thresh and env[i] >= env[i - 1] and env[i] > env[i + 1]:
            if out and i - out[-1] < g:
                if env[i] > env[out[-1]]:
                    out[-1] = i
                continue
            out.append(i)
    return np.array(out) / fps


def at(env, fps, times, w=0.03):
    k = max(1, int(w * fps))
    return np.array([env[max(0, int(t * fps) - k):int(t * fps) + k + 1].max() if int(t * fps) < len(env) else 0 for t in times])


def analyze(path, start=None, bpm_hint=None, name=None, target=TARGET_SECONDS):
    x = load(path)
    dur = len(x) / SR
    S = stft_mag(x)
    fps = SR / HOP
    full = band_flux(S, 30, 11000)
    kick = band_flux(S, 30, 150)
    snare = band_flux(S, 1200, 6000)
    hats = band_flux(S, 6000, 11000)
    bpm, bpms, sc = tempogram_bpm(full * 0.6 + kick * 0.4, fps, hint=bpm_hint)
    beats = track_beats(full * 0.5 + kick * 0.5, fps, bpm) + LATENCY
    # refine tempo from the tracked beats
    if len(beats) > 8:
        bpm = 60.0 / np.median(np.diff(beats))
    # downbeat phase: kicks on beat 1, snares/claps away from 1 (works for 4/4 trap at full or half time)
    ks, ss = at(kick, fps, beats - LATENCY), at(snare, fps, beats - LATENCY)
    best, phase = -1e9, 0
    for p in range(4):
        one = np.arange(p, len(beats), 4)
        three = np.arange(p + 2, len(beats), 4)
        two_four = np.concatenate([np.arange(p + 1, len(beats), 4), np.arange(p + 3, len(beats), 4)])
        v = ks[one].mean() - 0.5 * ss[one].mean() + 0.25 * ks[three].mean() - 0.1 * ks[two_four].mean()
        if v > best:
            best, phase = v, p
    downbeats = beats[phase::4]
    # energy and novelty per bar
    rms = np.sqrt(np.convolve(x ** 2, np.ones(HOP) / HOP, 'same')[::HOP])
    bars = []
    f = np.fft.rfftfreq(NFFT, 1 / SR)
    chroma_like = np.log1p(S[:, (f > 60) & (f < 5000)])
    prev_vec = None
    for i in range(len(downbeats) - 1):
        a, b = downbeats[i], downbeats[i + 1]
        ia, ib = int(a * fps), int(b * fps)
        e = float(np.sqrt(np.mean(rms[ia:ib] ** 2))) if ib > ia else 0.0
        vec = chroma_like[ia:ib].mean(0) if ib > ia else None
        nov = float(np.linalg.norm(vec - prev_vec) / (np.linalg.norm(prev_vec) + 1e-9)) if (vec is not None and prev_vec is not None) else 0.0
        prev_vec = vec
        bars.append(dict(i=i, t=round(float(a), 4), end=round(float(b), 4), energy=e, novelty=nov,
                         kick=float(kick[ia:ib].mean()) if ib > ia else 0, hats=float(hats[ia:ib].mean()) if ib > ia else 0))
    emax = max(b['energy'] for b in bars) or 1
    nmax = max(b['novelty'] for b in bars) or 1
    for b in bars:
        b['energy'] = round(b['energy'] / emax, 4)
        b['novelty'] = round(b['novelty'] / nmax, 4)
    bar_len = float(np.median(np.diff(downbeats)))
    # window: 38 s ≈ N bars; start on a downbeat; prefer a section change + strong, rising energy
    nbars = int(round(target / bar_len))
    if start is None:
        best_s, best_i = -1e9, 0
        for i in range(0, len(bars) - nbars):
            w = bars[i:i + nbars]
            first = np.mean([b['energy'] for b in w[:max(1, nbars // 6)]])
            mean = np.mean([b['energy'] for b in w])
            last = np.mean([b['energy'] for b in w[-max(1, nbars // 3):]])
            s = 1.0 * mean + 0.6 * bars[i]['novelty'] + 0.4 * (last - first) + 0.3 * min(first, 0.6)
            if s > best_s:
                best_s, best_i = s, i
        start_bar = best_i
    else:
        start_bar = int(np.argmin([abs(b['t'] - start) for b in bars]))
    t0 = bars[start_bar]['t']
    t1 = t0 + nbars * bar_len
    kicks = peaks(kick, fps, 0.35, 60 / bpm * 0.45) + LATENCY
    snares = peaks(snare, fps, 0.35, 60 / bpm * 0.45) + LATENCY
    hits = peaks(full, fps, 0.55, 60 / bpm * 0.9) + LATENCY
    rel = lambda arr: [round(float(v - t0), 4) for v in arr if t0 - 1e-3 <= v < t1]
    res = dict(source=os.path.basename(path), duration=round(dur, 3), bpm=round(float(bpm), 2),
               bpm_candidates=[round(float(b), 2) for b in bpms[np.argsort(sc)[::-1][:6]]],
               beat_seconds=round(60.0 / bpm, 5), bar_seconds=round(bar_len, 5), downbeat_phase=int(phase),
               window=dict(start=round(float(t0), 4), end=round(float(t1), 4), bars=nbars, start_bar=start_bar,
                           chosen='auto' if start is None else 'manual'),
               beats=rel(beats), downbeats=rel(downbeats), kicks=rel(kicks), snares=rel(snares), hits=rel(hits),
               bars=[dict(b, t=round(b['t'] - t0, 4), end=round(b['end'] - t0, 4)) for b in bars[start_bar:start_bar + nbars]],
               all_bars_absolute=bars)
    os.makedirs(MUS, exist_ok=True)
    name = name or os.path.splitext(os.path.basename(path))[0]
    out = os.path.join(MUS, 'analysis_%s.json' % name)
    with open(out, 'w') as fh:
        json.dump(res, fh, indent=1)
    plot(x, res, os.path.join(MUS, 'analysis_%s.png' % name))
    return res, out


def plot(x, res, out):
    from PIL import Image, ImageDraw
    W, H = 2400, 520
    im = Image.new('RGB', (W, H), (237, 232, 222))
    d = ImageDraw.Draw(im)
    t0, t1 = res['window']['start'], res['window']['end']
    seg = x[int(t0 * SR):int(t1 * SR)]
    span = t1 - t0
    step = max(1, len(seg) // W)
    for px in range(W):
        s = seg[px * step:(px + 1) * step]
        a = float(np.abs(s).max()) if len(s) else 0
        d.line([(px, 300 - a * 180), (px, 300 + a * 180)], fill=(20, 19, 16))
    X = lambda t: t / span * W
    for t in res['beats']:
        d.line([(X(t), 90), (X(t), 110)], fill=(140, 139, 134))
    for i, t in enumerate(res['downbeats']):
        d.line([(X(t), 80), (X(t), 500)], fill=(255, 59, 29), width=2 if i % 2 == 0 else 1)
        d.text((X(t) + 3, 60), str(i + 1), fill=(200, 41, 15))
    for t in res['kicks']:
        d.ellipse([X(t) - 4, 130 - 4, X(t) + 4, 130 + 4], fill=(20, 19, 16))
    for t in res['snares']:
        d.rectangle([X(t) - 4, 146, X(t) + 4, 154], fill=(200, 41, 15))
    for b in res['bars']:
        d.rectangle([X(b['t']), 500 - b['energy'] * 40, X(b['end']) - 2, 500], fill=(140, 139, 134))
    d.text((10, 10), '%s  %.2f BPM  window %.2f–%.2f s  %d bars   red = downbeats (bar numbers), dots = kicks, squares = snares, grey = energy/bar'
           % (res['source'], res['bpm'], t0, t1, res['window']['bars']), fill=(20, 19, 16))
    im.save(out)


# ---------------------------------------------------------------- self test on a synthetic trap loop
def selftest():
    sr = 44100
    bpm = 152.0
    beat = 60 / bpm
    offset = 0.731
    dur = 60.0
    n = int(dur * sr)
    y = np.zeros(n)
    rng = np.random.default_rng(1)
    t = np.arange(int(0.4 * sr)) / sr
    kick = np.sin(2 * np.pi * np.cumsum(np.geomspace(110, 45, len(t))) / sr) * np.exp(-t * 9)
    snare = rng.normal(0, 1, len(t)) * np.exp(-t * 22) * 0.6 + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30) * 0.3
    hat = rng.normal(0, 1, int(0.05 * sr)) * np.exp(-np.arange(int(0.05 * sr)) / sr * 90) * 0.15
    pad = 0.05 * np.sin(2 * np.pi * 55 * np.arange(n) / sr)
    true_down = []
    k = 0
    while offset + k * beat < dur - 1:
        tb = offset + k * beat
        i = int(tb * sr)
        if k % 4 == 0:
            true_down.append(tb)
        # trap half-time feel at 152: kick on 1 (+ ghost on the "and" of 2), clap on 3, hats on 8ths
        if k % 4 == 0 or (k % 8 == 5):
            y[i:i + len(kick)] += kick[:n - i]
        if k % 4 == 2:
            y[i:i + len(snare)] += snare[:n - i]
        for h in (0, 0.5):
            j = int((tb + h * beat) * sr)
            y[j:j + len(hat)] += hat[:n - j]
        k += 1
    y += pad
    y /= np.abs(y).max()
    path = os.path.join(MUS, '_selftest_152bpm.wav')
    os.makedirs(MUS, exist_ok=True)
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', path],
                   input=y.astype(np.float32).tobytes(), check=True)
    res, out = analyze(path, start=offset + 4 * 4 * beat, bpm_hint=152, name='_selftest')
    t0 = res['window']['start']
    det = np.array(res['downbeats']) + t0
    td = np.array(true_down)
    signed = [d - td[np.argmin(abs(d - td))] for d in det]
    err = np.abs(signed)
    print('selftest: true 152.00 BPM / detected %.2f BPM; downbeat error max %.1f ms, mean %.1f ms (signed mean %+.1f ms) over %d bars'
          % (res['bpm'], max(err) * 1000, np.mean(err) * 1000, np.mean(signed) * 1000, len(det)))
    os.remove(path)
    return res


if __name__ == '__main__':
    a = sys.argv[1:]
    if not a or a[0] == 'selftest':
        selftest()
    elif a[0] == 'analyze':
        kw = {}
        if '--start' in a:
            kw['start'] = float(a[a.index('--start') + 1])
        if '--bpm-hint' in a:
            kw['bpm_hint'] = float(a[a.index('--bpm-hint') + 1])
        if '--out' in a:
            kw['name'] = a[a.index('--out') + 1]
        res, out = analyze(a[1], **kw)
        print(out, '| %.2f BPM | window %.2f–%.2f s (%s) | %d bars, %d kicks, %d snares'
              % (res['bpm'], res['window']['start'], res['window']['end'], res['window']['chosen'], res['window']['bars'],
                 len(res['kicks']), len(res['snares'])))
