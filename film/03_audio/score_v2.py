"""
NM — Creative Universe (V2) · instrumental original + sound design.

Brief : l'énergie de « Headlines » (rap mélodique, nocturne, confiant, premium).
Le morceau original n'est pas intégrable (droits). Cette piste en est
l'alternative légale : une composition **originale**, synthétisée de zéro
(aucun sample, aucune boucle, aucune mélodie empruntée), sur la même grille
que Headlines : 152 BPM, ressenti demi-tempo (76), fa dièse mineur. Ainsi le
montage tombe juste avec l'une ou l'autre bande-son.

Deux stems sont exportés séparément :
  music  : 808, batterie, nappes, cloches, voix synthétique (« ooh »)
  sfx    : tout le sound design (pièce, télécommande, pas, tunnel, moteur,
           vinyle, obturateur, clavier, interface, CRT…)
→ version « musique originale » = music + sfx
→ version « Headlines » = sfx seul, à placer sous le morceau dans Instagram.

    python3 -I film/03_audio/score_v2.py
      → film/03_audio/build/v2_{music,sfx,mix}.wav
      → film/05_montage/build/score_v2_events.json   (synchro image)
"""
import json, os
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

rng = np.random.default_rng(152)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TL = json.load(open(os.path.join(ROOT, '05_montage', 'timeline_v2.json')))
OUT_AUDIO = os.path.join(ROOT, '03_audio', 'build')
OUT_EVENTS = os.path.join(ROOT, '05_montage', 'build')
os.makedirs(OUT_AUDIO, exist_ok=True); os.makedirs(OUT_EVENTS, exist_ok=True)

SR = 48000
DUR = TL['duration']
N = int((DUR + 0.6) * SR)
E8 = 60 / TL['bpm']            # un temps à 152
S16 = E8 / 2                    # double-croche du demi-tempo
BAR = TL['bar']                 # 8 temps à 152 = une mesure à 76
CUE = TL['cues']
CH = {c['id']: c for c in TL['chapters']}

def bt(b, s=0.0):               # temps de la mesure b, pas s (0..15)
    return b * BAR + s * S16

def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)

def tt(n):
    return np.arange(n) / SR

# ---------------------------------------------------------------- bus (deux stems)
class Bus:
    def __init__(self):
        self.x = np.zeros((2, N))
    def add(self, sig, t0, gain=1.0, pan=0.0):
        i0 = int(round(t0 * SR))
        if sig.ndim == 1:
            a = (pan + 1) * np.pi / 4
            sig = np.stack([sig * np.cos(a), sig * np.sin(a)]) * np.sqrt(2)
        if i0 < 0:
            sig = sig[:, -i0:]; i0 = 0
        n = min(sig.shape[1], N - i0)
        if n > 0:
            self.x[:, i0:i0 + n] += sig[:, :n] * gain

M_dry, M_rev, M_dly, M_pad, M_808 = Bus(), Bus(), Bus(), Bus(), Bus()
X_dry, X_rev = Bus(), Bus()
EV = {k: [] for k in ('kick', 'snare', 'hat', 'b808', 'pad', 'bell', 'impact', 'pass', 'shutter', 'key', 'click',
                     'whoosh', 'tick', 'needle')}

# ---------------------------------------------------------------- filtres & outils
def lp(x, fc, order=2):
    return sosfilt(butter(order, min(fc, SR * 0.45), 'low', fs=SR, output='sos'), x, axis=-1)
def hp(x, fc, order=2):
    return sosfilt(butter(order, fc, 'high', fs=SR, output='sos'), x, axis=-1)
def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, min(hi, SR * 0.45)], 'band', fs=SR, output='sos'), x, axis=-1)

def sweep_filter(x, fcs, kind='band', q=0.35, block=256):
    out = np.zeros_like(x); zi = None
    for b in range(0, len(x), block):
        fc = float(fcs[min(b, len(fcs) - 1)])
        if kind == 'band':
            sos = butter(2, [max(30, fc * (1 - q)), min(SR * 0.45, fc * (1 + q))], 'band', fs=SR, output='sos')
        else:
            sos = butter(2, min(fc, SR * 0.45), kind, fs=SR, output='sos')
        if zi is None:
            zi = np.zeros((sos.shape[0], 2))
        out[b:b + block], zi = sosfilt(sos, x[b:b + block], zi=zi)
    return out

def noise(n):
    return rng.standard_normal(n)

def brown(n):
    b = np.cumsum(rng.standard_normal(n)); b -= np.linspace(b[0], b[-1], n)
    return b / (np.max(np.abs(b)) + 1e-9)

def pink(n):
    w = np.fft.rfft(rng.standard_normal(n))
    f = np.fft.rfftfreq(n, 1 / SR); f[0] = f[1]
    p = np.fft.irfft(w / np.sqrt(f), n)
    return p / np.max(np.abs(p))

def fade(sig, fi=0.005, fo=0.02):
    n = sig.shape[-1]; e = np.ones(n)
    a = int(fi * SR); b = int(fo * SR)
    if a: e[:a] = np.linspace(0, 1, a)
    if b: e[-b:] = np.minimum(e[-b:], np.linspace(1, 0, b))
    return sig * e

def saw(f, n, phase0=0.0):
    dt = f / SR
    ph = (phase0 + np.cumsum(np.full(n, dt) if np.isscalar(f) else dt)) % 1.0
    dt = np.broadcast_to(dt, ph.shape)
    s = 2 * ph - 1
    m1 = ph < dt; x = ph[m1] / dt[m1]; s[m1] -= x + x - x * x - 1
    m2 = ph > 1 - dt; x = (ph[m2] - 1) / dt[m2]; s[m2] -= x * x + x + x + 1
    return s

# ================================================================ INSTRUMENTS (music)
def kick(t0, vel=1.0, gain=0.62):
    n = int(0.35 * SR); t = tt(n)
    f = 52 + 120 * np.exp(-t * 38)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 11)
    s += hp(noise(n), 3000) * np.exp(-t * 500) * 0.3
    M_dry.add(np.tanh(1.5 * s) * vel, t0, gain)
    EV['kick'].append(round(t0, 4))

def b808(m, t0, dur, vel=1.0, glide_to=None, glide_at=0.6, gain=0.24):
    """808 : sinus long, attaque qui claque, saturation pour être audible sur téléphone."""
    n = int((dur + 0.12) * SR); t = tt(n)
    f = np.full(n, hz(m))
    if glide_to is not None:
        k = np.clip((t - dur * glide_at) / 0.07, 0, 1)
        f = hz(m) * (hz(glide_to) / hz(m)) ** (k * k * (3 - 2 * k))
    f = f * (1 + 0.9 * np.exp(-t * 60))                # « punch » de hauteur
    s = np.sin(2 * np.pi * np.cumsum(f) / SR)
    env = np.minimum(1, t / 0.003) * np.exp(-t * 0.55) * np.clip((dur + 0.12 - t) / 0.12, 0, 1)
    s = np.tanh(1.5 * s * env) * 0.7 + 0.3 * s * env     # un peu d'harmoniques → audible sur petit HP
    M_808.add(lp(s, 420, 4) * vel, t0, gain)
    EV['b808'].append({'t': round(t0, 4), 'dur': round(dur, 3), 'midi': m})

def snare(t0, vel=1.0, gain=0.32, room=0.45):
    n = int(0.45 * SR); t = tt(n)
    body = np.sin(2 * np.pi * np.cumsum(190 + 60 * np.exp(-t * 60)) / SR) * np.exp(-t * 28)
    snap = bp(noise(n), 1500, 9000) * np.exp(-t * 22)
    clap = np.zeros(n)
    for k, off in enumerate((0, 0.008, 0.017)):
        i = int(off * SR); clap[i:] += noise(n - i) * np.exp(-tt(n - i) * (200 if k < 2 else 30))
    clap = bp(clap, 1000, 4000)
    s = (0.55 * body + 0.6 * snap + 0.7 * clap) * vel
    M_dry.add(s, t0, gain, 0.04)
    M_rev.add(s, t0, gain * room)
    EV['snare'].append(round(t0, 4))

def rim(t0, vel=0.6, gain=0.1, pan=-0.15):
    n = int(0.08 * SR); t = tt(n)
    s = (np.sin(2 * np.pi * 1750 * t) * 0.6 + bp(noise(n), 2000, 6000)) * np.exp(-t * 90) * vel
    M_dry.add(s, t0, gain, pan); M_rev.add(s, t0, gain * 0.5, pan)

def hat(t0, vel=0.7, open_=False, gain=0.06, pan=0.22):
    n = int((0.22 if open_ else 0.045) * SR); t = tt(n)
    s = hp(noise(n), 8000, 4) * np.exp(-t * (16 if open_ else 95)) * vel
    M_dry.add(s, t0, gain, pan)
    EV['hat'].append(round(t0, 4))

def pad(notes, t0, dur, gain=0.11, cutoff=1500, attack=0.9, release=1.6, muffle=None):
    gain *= 2.5
    """Nappe chaude et voilée (saws désaccordés, passe-bas, un souffle d'air)."""
    n = int((dur + release) * SR); t = tt(n)
    out = np.zeros((2, n))
    for m in notes:
        for side, det in ((0, -0.08), (1, 0.08)):
            out[side] += saw(hz(m + det), n, rng.random()) + 0.5 * saw(hz(m - det * 0.6), n, rng.random())
    air = hp(noise(n), 5000) * 0.04
    out += np.stack([air, np.roll(air, 400)])
    e = np.clip(t / attack, 0, 1) ** 1.5 * np.clip((dur + release - t) / release, 0, 1)
    out = lp(out, muffle or cutoff, 2) * e / len(notes)
    M_pad.add(out, t0, gain)
    M_rev.add(out, t0, gain * 0.6)
    EV['pad'].append({'t': round(t0, 4), 'dur': round(dur, 3), 'notes': notes})

def bell(m, t0, vel=0.8, gain=0.07, pan=0.0, send=0.5, delay=0.35):
    """Cloche FM douce : le motif nocturne."""
    n = int(2.4 * SR); t = tt(n); f = hz(m)
    I = 1.8 * np.exp(-t * 6) + 0.2
    s = np.sin(2 * np.pi * f * t + I * np.sin(2 * np.pi * f * 3.5 * t)) * np.minimum(1, t / 0.002) * np.exp(-t * 2.2) * vel
    s = lp(s, 6000)
    M_dry.add(s, t0, gain, pan); M_rev.add(s, t0, gain * send, pan); M_dly.add(s, t0, gain * delay, -pan)
    EV['bell'].append({'t': round(t0, 4), 'midi': m})

def ooh(m, t0, dur, gain=0.05, pan=0.0, vib=0.18):
    gain *= 0.16
    """« Voix » synthétique (filtre à formants sur une dent de scie) : le côté rap mélodique, sans voix."""
    n = int((dur + 0.6) * SR); t = tt(n)
    f = hz(m) * (1 + 0.004 * np.sin(2 * np.pi * 5.2 * t) * np.clip((t - 0.25) / 0.4, 0, 1) * vib / 0.18)
    src = saw(f, n, rng.random())
    s = 0.9 * bp(src, 320, 480) + 0.6 * bp(src, 760, 1000) + 0.25 * bp(src, 2400, 2900)
    e = np.clip(t / 0.18, 0, 1) * np.clip((dur + 0.6 - t) / 0.6, 0, 1)
    s = s * e
    M_dry.add(s, t0, gain, pan); M_rev.add(s, t0, gain * 0.6, pan); M_dly.add(s, t0, gain * 0.2, -pan)

def sub_pulse(t0, m=30, gain=0.22, vel=1.0):
    n = int(0.5 * SR); t = tt(n)
    s = np.sin(2 * np.pi * hz(m + 12) * t) * np.exp(-t * 9) * np.minimum(1, t / 0.004) * vel
    M_dry.add(np.tanh(1.3 * s), t0, gain)

# ================================================================ SOUND DESIGN (sfx)
def x_add(s, t0, gain, pan=0.0, rev=0.3):
    X_dry.add(s, t0, gain, pan)
    if rev:
        X_rev.add(s, t0, gain * rev, pan)

def click(t0, gain=0.1, tone=3200, pan=0.0, double=False, rev=0.15, kind='click'):
    n = int(0.03 * SR); t = tt(n)
    s = bp(noise(n), tone * 0.6, tone * 1.6) * np.exp(-t * 600) + np.sin(2 * np.pi * tone * t) * np.exp(-t * 900) * 0.5
    if double:
        i = int(0.012 * SR); s2 = np.zeros(n); s2[i:] = s[:n - i] * 0.6; s = s + s2
    x_add(s, t0, gain, pan, rev)
    EV[kind].append(round(t0, 4))

def whoosh(t_peak, dur=0.8, gain=0.14, lo=250, hi=4200, direction=1, rev=0.4):
    n = int(dur * SR); t = tt(n); x = t / dur
    s = sweep_filter(noise(n), lo * (hi / lo) ** np.sin(np.pi * np.minimum(x * 1.15, 1)), 'band', q=0.45)
    s *= np.exp(-((x - 0.62) / 0.22) ** 2)
    a = (np.clip(x, 0, 1) * direction + 1) * np.pi / 4
    st = np.stack([s * np.cos(a), s * np.sin(a)]) * np.sqrt(2)
    X_dry.add(st, t_peak - dur * 0.62, gain); X_rev.add(st, t_peak - dur * 0.62, gain * rev)
    EV['whoosh'].append(round(t_peak, 4))

def impact(t0, gain=0.5, low=34):
    n = int(3.0 * SR); t = tt(n)
    f = low + 36 * np.exp(-t * 3)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.4)
    s += lp(noise(n), 800) * np.exp(-t * 8) * 0.55
    s = np.tanh(1.3 * s)
    X_dry.add(s, t0, gain); X_rev.add(s, t0, gain * 0.3)
    shim = hp(noise(n), 6000) * np.exp(-t * 2.4) * 0.22
    X_rev.add(np.stack([shim, np.roll(shim, 300)]), t0, gain * 0.5)
    EV['impact'].append(round(t0, 4))

def riser(t0, t1, gain=0.18, lo=180, hi=7500):
    n = int((t1 - t0) * SR); x = np.linspace(0, 1, n)
    s = sweep_filter(noise(n), lo * (hi / lo) ** (x ** 1.6), 'band', q=0.3) * x ** 2.2
    st = np.stack([s, np.roll(s, 211)])
    X_dry.add(fade(st, 0.05, 0.01), t0, gain); X_rev.add(fade(st, 0.05, 0.01), t0, gain * 0.4)

def reverse_swell(t_end, dur=0.8, gain=0.18, hpf=3000):
    n = int(dur * SR); t = tt(n)
    s = (hp(noise(n), hpf) * np.exp(-t * 4))[::-1]
    X_dry.add(np.stack([s, np.roll(s, 97)]), t_end - dur, gain)

def room_tone(t0, t1, gain=0.02):
    n = int((t1 - t0) * SR)
    s = lp(pink(n), 700) + 0.3 * lp(brown(n), 120)
    X_dry.add(fade(np.stack([s, np.roll(s, 1500)]), 0.4, 0.4), t0, gain)

def footstep(t0, gain=0.16, pan=0.0):
    n = int(0.25 * SR); t = tt(n)
    thud = np.sin(2 * np.pi * np.cumsum(70 + 40 * np.exp(-t * 40)) / SR) * np.exp(-t * 26)
    scuff = bp(noise(n), 500, 2500) * np.exp(-t * 30) * 0.4
    x_add(thud + scuff, t0, gain, pan, 0.25)

def fabric(t0, dur=0.6, gain=0.06):
    n = int(dur * SR); x = np.linspace(0, 1, n)
    s = bp(noise(n), 800, 5000) * np.sin(np.pi * x) ** 2 * (0.6 + 0.4 * np.abs(np.sin(x * 23)))
    x_add(s, t0, gain, 0.1, 0.2)

def crt_off(t0, gain=0.2):
    """Extinction d'un téléviseur : petit « ploc » grave, sifflement qui chute, grésillement."""
    n = int(1.1 * SR); t = tt(n)
    pop = np.sin(2 * np.pi * np.cumsum(90 * np.exp(-t * 8) + 30) / SR) * np.exp(-t * 18)
    whine = np.sin(2 * np.pi * np.cumsum(15600 * np.exp(-t * 2.5)) / SR) * np.exp(-t * 5) * 0.05
    crack = hp(noise(n), 2500) * np.exp(-t * 14) * (rng.random(n) < 0.02) * 2.0
    x_add(pop + whine + crack, t0, gain, 0.0, 0.35)

def pass_by(t0, gain=0.05, pan=0.0):
    """Lumière de tunnel qui passe : bref souffle doppler."""
    n = int(0.32 * SR); x = np.linspace(0, 1, n)
    s = sweep_filter(noise(n), 1800 * 2 ** (-(x - 0.5) * 1.6), 'band', q=0.35) * np.exp(-((x - 0.45) / 0.18) ** 2)
    X_dry.add(s, t0 - 0.14, gain, pan)
    EV['pass'].append(round(t0, 4))

def road(t0, t1, gain=0.06):
    n = int((t1 - t0) * SR)
    s = lp(brown(n), 160) + 0.35 * bp(pink(n), 300, 1600)
    X_dry.add(fade(np.stack([s, np.roll(s, 900)]), 0.15, 0.25), t0, gain)

def engine(t0, dur=1.2, gain=0.16):
    """Montée en régime (V8 synthétique) : fondamentale + explosions de cylindres."""
    n = int(dur * SR); t = tt(n); x = t / dur
    f0 = 38 + 52 * (x ** 0.7)
    ph = np.cumsum(f0) / SR
    s = saw(f0, n) * 0.6 + np.sin(2 * np.pi * 2 * ph) * 0.5
    s *= 0.7 + 0.3 * np.sign(np.sin(2 * np.pi * 4 * ph))
    s = sweep_filter(np.tanh(2.2 * s), 600 + 900 * x, 'low', block=256) * np.clip(t / 0.05, 0, 1) * np.clip((dur - t) / 0.35, 0, 1)
    x_add(s, t0, gain, -0.1, 0.25)

def needle_drop(t0, gain=0.2):
    n = int(0.6 * SR); t = tt(n)
    s = np.sin(2 * np.pi * 60 * t) * np.exp(-t * 20) + bp(noise(n), 1200, 6000) * np.exp(-t * 35) * 0.5
    x_add(s, t0, gain, 0.0, 0.2)
    EV['needle'].append(round(t0, 4))

def crackle(t0, t1, gain=0.05):
    n = int((t1 - t0) * SR)
    pops = (rng.random(n) < 0.0009) * rng.standard_normal(n) * 3
    s = hp(lp(pops, 6000), 900) + 0.15 * bp(pink(n), 2000, 7000)
    X_dry.add(fade(np.stack([s, np.roll(s, 37)]), 0.05, 0.2), t0, gain)

def shutter(t0, gain=0.22):
    """Obturateur mécanique : miroir + rideaux (« ka-tchik »)."""
    n = int(0.16 * SR); t = tt(n); s = np.zeros(n)
    for off, tone, g in ((0.0, 2600, 1.0), (0.055, 3400, 0.8)):
        i = int(off * SR); m = n - i; tm = tt(m)
        s[i:] += (bp(noise(m), tone * 0.5, tone * 1.8) * np.exp(-tm * 260) + np.sin(2 * np.pi * 120 * tm) * np.exp(-tm * 60) * 0.5) * g
    x_add(s, t0, gain, 0.05, 0.2)
    EV['shutter'].append(round(t0, 4))

def film_advance(t0, gain=0.07):
    for k in range(5):
        click(t0 + k * 0.028, gain * (0.6 + 0.4 * (k % 2)), 2100 + 300 * (k % 3), 0.1, rev=0.05, kind='click')

def key(t0, gain=0.07, pan=0.0):
    tone = 2200 + 1600 * rng.random()
    n = int(0.05 * SR); t = tt(n)
    s = bp(noise(n), tone * 0.5, tone * 1.5) * np.exp(-t * 300) + np.sin(2 * np.pi * 180 * t) * np.exp(-t * 120) * 0.25
    x_add(s, t0, gain * (0.7 + 0.3 * rng.random()), pan, 0.08)
    EV['key'].append(round(t0, 4))

def glitch(t0, gain=0.06, pan=0.0):
    n = int(0.09 * SR); t = tt(n)
    s = np.sign(np.sin(2 * np.pi * (900 + 1800 * rng.random()) * t)) * np.exp(-t * 40)
    s = np.round(s * 4) / 4
    x_add(s, t0, gain, pan, 0.2)

def paper(t0, gain=0.06, pan=0.0):
    n = int(0.28 * SR); x = np.linspace(0, 1, n)
    s = sweep_filter(noise(n), 2500 * 2 ** (x * 1.2), 'band', q=0.5) * np.sin(np.pi * x) ** 1.5
    x_add(s, t0, gain, pan, 0.25)

def scrub(t0, t1, speed, gain=0.05):
    """Défilement de la tête de lecture : bruit filtré dont la hauteur suit la vitesse."""
    n = int((t1 - t0) * SR); x = np.linspace(0, 1, n)
    v = np.interp(x, np.linspace(0, 1, len(speed)), speed)
    s = sweep_filter(noise(n), 400 + 3200 * v, 'band', q=0.4) * (0.3 + v)
    X_dry.add(fade(s, 0.05, 0.08), t0, gain)

def tape_rewind(t0, dur=0.75, gain=0.12):
    n = int(dur * SR); x = np.linspace(0, 1, n)
    s = sweep_filter(saw(300 + 2400 * x ** 0.6, n) * 0.4 + noise(n) * 0.6, 800 + 4000 * x, 'band', q=0.4)
    x_add(fade(s * np.sin(np.pi * x) ** 0.6, 0.02, 0.1), t0, gain, 0.0, 0.3)

def tick(t0, gain=0.05, tone=2400):
    click(t0, gain, tone, 0.0, rev=0.25, kind='tick')

def pop(t0, m=78, gain=0.08):
    n = int(0.25 * SR); t = tt(n)
    s = np.sin(2 * np.pi * hz(m) * t * (1 + 0.5 * np.exp(-t * 60))) * np.exp(-t * 22)
    x_add(s, t0, gain, 0.1, 0.5)

def digital_crackle(t0, t1, gain=0.05):
    k = t0
    while k < t1:
        glitch(k, gain * (0.5 + rng.random()), (rng.random() - 0.5) * 0.8)
        k += S16 * (0.5 + rng.random())

# ---------------------------------------------------------------- réverbération / delay
def make_ir(seconds=2.4, predelay=0.02):
    n = int(seconds * SR); t = tt(n)
    ir = np.zeros((2, n + int(predelay * SR)))
    for k in range(2):
        x = noise(n) * np.exp(-6.9 * t / seconds)
        ir[k, int(predelay * SR):] = 0.3 * hp(x, 300) * np.exp(-t * 3.0) + lp(x, 2600)
    return ir / np.sqrt(np.sum(ir ** 2) / 2)

# ================================================================ HARMONIE
# fa dièse mineur — progression originale i – VI – iv – v (accords de 9e, voix ouvertes)
Fsm9 = [54, 57, 61, 64, 68]          # F#3 A3 C#4 E4 G#4
Dmaj9 = [50, 54, 57, 61, 64]          # D3 F#3 A3 C#4 E4
Bm9 = [47, 50, 54, 57, 61]            # B2 D3 F#3 A3 C#4
Csm11 = [49, 54, 56, 59, 64]          # C#3 F#3 G#3 B3 E4
Fsadd9 = [54, 61, 64, 68, 73]         # résolution finale, plus ouverte
ROOT808 = {id(Fsm9): 30, id(Dmaj9): 38, id(Bm9): 35, id(Csm11): 37, id(Fsadd9): 30}
PROG = {3: Fsm9, 4: Dmaj9, 5: Bm9, 6: Csm11, 7: Fsm9, 8: Dmaj9, 9: Bm9, 10: Csm11, 11: Fsm9, 12: Dmaj9, 13: Bm9,
        14: Fsm9, 15: Dmaj9, 16: Bm9, 17: Fsadd9}

# motif de cloche (original) : deux mesures, notes de la gamme de fa# mineur
BELL_A = [(0, 73), (3, 76), (6, 78), (10, 76), (12, 73)]
BELL_B = [(0, 71), (3, 73), (6, 69), (11, 68), (14, 66)]
# ligne « ooh » (mélodie longue, comme un refrain fredonné)
OOH = {3: [(0, 73, 1.4), (8, 71, 1.4)], 4: [(0, 69, 2.6)], 5: [(0, 71, 1.4), (8, 69, 1.2)], 6: [(0, 68, 2.8)],
       7: [(0, 73, 1.4), (8, 76, 1.4)], 8: [(0, 74, 2.6)], 11: [(0, 73, 1.4), (8, 71, 1.4)], 12: [(0, 69, 2.6)],
       13: [(0, 71, 2.6)], 14: [(0, 73, 3.0)], 16: [(0, 69, 2.4)], 17: [(0, 73, 1.6)]}

KICK_A, KICK_B = [0, 7, 10], [0, 3, 10, 13]

def drums_bar(b, pattern='A', hats=True, roll=False, kick_on=True, snare_on=True, skip_until=0, hat16=False, vel=1.0):
    kicks = KICK_A if pattern == 'A' else KICK_B
    for s in kicks:
        if s >= skip_until and kick_on:
            kick(bt(b, s), vel * (1.0 if s == 0 else 0.85))
    if snare_on and 8 >= skip_until:
        snare(bt(b, 8), vel)
    if hats:
        step = 1 if hat16 else 2
        for s in range(0, 16, step):
            if s < skip_until:
                continue
            if roll and s >= 12:
                continue
            acc = 0.85 if s % 4 == 0 else 0.6
            hat(bt(b, s), acc * vel, pan=0.18 if s % 4 else 0.26)
        if roll:                                  # roulement en triolets de triples croches
            for k in range(9):
                hat(bt(b, 12) + k * (4 * S16 / 9), (0.35 + 0.05 * k) * vel, pan=-0.1 + 0.03 * k)

def bass_bar(b, chord, pattern='A', skip_until=0, vel=1.0, glide=True):
    r = ROOT808[id(chord)]
    if pattern == 'A':
        notes = [(0, 7, r), (7, 3, r), (10, 6, r + 12 if glide else r)]
    else:
        notes = [(0, 3, r), (3, 7, r), (10, 3, r), (13, 3, r + 7)]
    for s, d, m in notes:
        if s < skip_until:
            continue
        g = (r + 12) if (glide and pattern == 'A' and s == 7) else None
        b808(m if g is None else r, bt(b, s), d * S16, vel, glide_to=g)

# ================================================================ ACTE 1 — le quotidien
T_OFF = CUE['tv_off']
room_tone(0.0, 8.2, 0.022)
# la TV : la musique du film, entendue « à travers » le téléviseur (étouffée, mono, pièce)
pad(Fsm9, 0.0, T_OFF - 0.02, gain=0.07, release=0.02, muffle=520, attack=0.3)
for b in (0,):
    for s in (0, 7, 10):
        n = int(0.3 * SR); t = tt(n)
        k = np.sin(2 * np.pi * np.cumsum(55 + 80 * np.exp(-t * 30)) / SR) * np.exp(-t * 10)
        M_dry.add(lp(k, 300), bt(b, s), 0.12)
    M_dry.add(lp(bp(noise(int(0.2 * SR)), 300, 900) * np.exp(-tt(int(0.2 * SR)) * 25), 700), bt(0, 8), 0.05)
click(CUE['remote_click'], 0.14, 2800, 0.25, double=True)
crt_off(T_OFF, 0.22)
fabric(CUE['stand_up'] - 0.15, 0.7, 0.07)
for i, ts in enumerate(CUE['steps']):
    footstep(ts, 0.16 * (0.85 + 0.15 * (i % 2)), (-0.15 if i % 2 else 0.15))
# le monde intérieur se réveille : pouls sourd sur les noires, nappe qui monte
for k in range(7):
    tq = CUE['pad_in'] + k * 2 * E8
    if tq < CUE['breath']:
        sub_pulse(tq, 30, 0.13 + 0.03 * k, 0.8)
pad(Fsm9, CUE['pad_in'], 9.35 - CUE['pad_in'], gain=0.06, cutoff=600, attack=2.8, release=0.15)
ooh(73, bt(2, 0), 2.6, gain=0.03)
bell(73, bt(2, 8), 0.5, gain=0.04)
bell(76, bt(2, 11), 0.45, gain=0.035)
# la plongée : riser, souffle, crépitement numérique, aspiration inversée, respiration
riser(CUE['riser'][0], CUE['riser'][1], 0.16)
whoosh(CUE['footage_end'] + 0.05, 0.9, 0.12, 200, 3000)
for k in range(6):
    key(8.0 + k * S16 * 0.5 + rng.random() * 0.02, 0.04, 0.2)
digital_crackle(CUE['screen_fill'], CUE['breath'] - 0.05, 0.035)
reverse_swell(CUE['breath'], 0.9, 0.2, 2500)

# ================================================================ DROP + UNIVERS
DROP = CUE['drop']
impact(DROP, 0.5)
for b in range(3, 9):
    chord = PROG[b]
    pad(chord, bt(b), BAR, gain=0.1, cutoff=1700 if b != 5 else 1300)
pattern = {3: 'A', 4: 'B', 5: 'A', 6: 'A', 7: 'B', 8: 'A'}
for b in range(3, 9):
    p = pattern[b]
    if b == 5:     # le vinyle : silence, l'aiguille se pose, la batterie revient au 2e temps
        drums_bar(b, p, skip_until=4)
        bass_bar(b, PROG[b], p, skip_until=4)
    elif b == 8:   # le numérique : la batterie s'arrête avant le retour à la réalité
        drums_bar(b, p, roll=False)
        bass_bar(b, PROG[b], p)
    else:
        drums_bar(b, p, roll=(b in (4, 7)), hat16=(b == 7))
        bass_bar(b, PROG[b], p)
for b in (3, 5, 7):
    for s, m in BELL_A:
        bell(m, bt(b, s), 0.75, pan=0.25)
    for s, m in BELL_B:
        bell(m, bt(b + 1, s), 0.7, pan=-0.25)
for b, notes in OOH.items():
    if b < 9:
        for s, m, d in notes:
            ooh(m, bt(b, s), d, gain=0.045, pan=0.1)

# 03 tunnel : grondement de route, chaque lampe qui passe, sortie de tunnel
road(DROP, CUE['tunnel_exit'] + 0.3, 0.05)
for k in range(int((CUE['tunnel_exit'] - DROP) / E8) + 1):
    pass_by(DROP + 0.2 + k * E8, 0.035 + 0.01 * (k % 2), 0.5 if k % 2 else -0.5)
whoosh(CUE['tunnel_exit'] + 0.12, 0.9, 0.16, 300, 6000)
# 04 voiture : montée en régime, glissements de lumière à chaque plan
engine(bt(4) - 0.05, 1.4, 0.15)
for k in range(1, 4):
    whoosh(bt(4, 4 * k) + 0.05, 0.5, 0.06, 1500, 7000, 1 if k % 2 else -1, 0.3)
# 05 vinyle : l'aiguille, le craquement, les pads frappés
needle_drop(CUE['needle'], 0.22)
crackle(CUE['needle'], bt(6), 0.06)
# 06 photo : obturateur sur les temps forts, avance du film
SHUTTERS = [bt(6, 4), bt(6, 8), bt(6, 12)]
for k, ts in enumerate(SHUTTERS):
    shutter(ts, 0.22)
    if k == 1:
        film_advance(ts + 0.32, 0.05)
whoosh(bt(7) + 0.02, 0.6, 0.08, 400, 5000)
# 07 compositions : papier / swipe à chaque composition
for k in range(4):
    paper(bt(7, 4 * k), 0.05, 0.3 if k % 2 else -0.3)
# 08 numérique : frappe au clavier, clics, glitchs, puis aspiration vers le retour
k = bt(8)
while k < bt(8, 11):
    key(k, 0.06, (rng.random() - 0.5) * 0.6)
    k += S16 * (0.45 + 0.6 * rng.random())
for s in (4, 8, 10):
    click(bt(8, s), 0.09, 4200, 0.1, kind='click')
digital_crackle(bt(8, 12), bt(9) - 0.05, 0.04)
reverse_swell(bt(9), 0.8, 0.2, 2000)

# ================================================================ LE CRÉATEUR
RET = CUE['return']
whoosh(RET + 0.25, 0.9, 0.14, 4000, 300, -1)          # on ressort de l'écran
room_tone(RET, CUE['dive_ui'] + 0.4, 0.026)
pad(PROG[9], RET, BAR, gain=0.1, cutoff=1500)
drums_bar(9, 'A', hats=False)                          # entendu « depuis la pièce » (filtré au mixage)
bass_bar(9, PROG[9], 'A')
riser(CUE['desk_hold'] + 0.2, CUE['dive_ui'] - 0.08, 0.12, 300, 5000)
whoosh(CUE['dive_ui'] + 0.05, 0.7, 0.12, 300, 5000)
for b in (10, 11, 12, 13):
    pad(PROG[b], bt(b), BAR, gain=0.1)
pattern = {10: 'A', 11: 'B', 12: 'A', 13: 'B'}
for b in (10, 11, 12, 13):
    if b == 13:
        drums_bar(b, 'B', roll=False)
        bass_bar(b, PROG[b], 'B')
    else:
        drums_bar(b, pattern[b], roll=(b == 11))
        bass_bar(b, PROG[b], pattern[b])
for b in (11,):
    for s, m in BELL_A:
        bell(m, bt(b, s), 0.7, pan=0.25)
    for s, m in BELL_B:
        bell(m, bt(b + 1, s), 0.65, pan=-0.25)
for b in (11, 12, 13):
    for s, m, d in OOH.get(b, []):
        ooh(m, bt(b, s), d, gain=0.04, pan=0.1)
# interface (temps virtuels de la V1 ramenés au tempo : ÷ 1,2667)
IF = CH['interface']; R_ = IF['rate']
v2r = lambda v: IF['start'] + v / R_
for v in (0.25, 0.4, 0.6, 0.72, 0.8, 0.88, 0.98):      # le fil de fer se dessine
    click(v2r(v * 1.25), 0.05, 5200, 0.25, rev=0.1)
for v in (2.4, 2.9, 3.4, 3.9, 5.2):                     # changements d'écran
    whoosh(v2r(v) + 0.08, 0.35, 0.05, 1500, 6000, 1, 0.2)
click(v2r(4.6), 0.12, 2600, 0.0, double=True)            # « Add to bag »
pop(v2r(4.6) + 0.12, 81, 0.05)
whoosh(v2r(6.0), 0.7, 0.14, 300, 6000)                   # plongée dans la chaussure
FO = CH['form']
f2r = lambda v: FO['start'] + v / FO['rate']
for v in (2.0, 3.0):
    whoosh(f2r(v) + 0.25, 0.6, 0.08, 2000, 8000, 1, 0.3)
digital_crackle(f2r(3.4), f2r(3.4) + 0.25, 0.03)
# montage : la tête de lecture parcourt le film, puis rembobinage et effondrement
ED = CH['edit']
for k in range(6):
    click(ED['start'] + 0.1 + k * E8, 0.05, 3800, 0.15, kind='click')
scrub(ED['start'] + 0.8, CUE['collapse'], [0.2, 0.6, 1.0, 1.0, 0.6, 0.3], 0.04)
tape_rewind(CUE['collapse'] - 0.05, 0.75, 0.12)

# ================================================================ SIGNATURE
M0, M1 = CUE['monogram']
# le trait : une note qui file et monte
n = int((M1 - M0 + 0.4) * SR); t = tt(n); x = np.clip(t / (M1 - M0), 0, 1)
f = hz(61) * 2 ** (x * x * (3 - 2 * x) * (5 / 12))
s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.clip(t / 0.15, 0, 1) * np.clip((M1 - M0 + 0.4 - t) / 0.4, 0, 1)
s += 0.3 * np.sin(2 * np.pi * np.cumsum(f * 2) / SR) * np.clip(t / 0.15, 0, 1) * np.clip((M1 - M0 + 0.4 - t) / 0.4, 0, 1)
M_dry.add(s, M0, 0.035); M_rev.add(s, M0, 0.06)
pad(PROG[14], bt(14), BAR + 0.1, gain=0.09, cutoff=1200, attack=1.2)
for s_, m, d in OOH[14]:
    ooh(m, bt(14, s_), d, gain=0.04)
pop(M1, 78, 0.09)                                        # le point se pose
# le logo
LOGO = CUE['logo']
impact(LOGO, 0.28, 38)
b808(38, LOGO, 1.5, 0.8)
pad(Dmaj9, LOGO, BAR, gain=0.1, cutoff=1500)
bell(73, LOGO, 0.8, gain=0.06)
bell(78, LOGO + 3 * S16, 0.6, gain=0.04, pan=0.3)
snare(CUE['vol'], 0.7, gain=0.18, room=0.9)              # « VOL. 01 » sur la caisse claire
kick(CUE['vol'] + 2 * S16, 0.6)
# la face B : groove minimal pendant la liste des titres
pad(Bm9, bt(16), BAR, gain=0.09, cutoff=1400)
drums_bar(16, 'A', vel=0.75)
bass_bar(16, Bm9, 'A', vel=0.8)
for s_, m, d in OOH[16]:
    ooh(m, bt(16, s_), d, gain=0.035)
T0, T1 = CUE['tracklist']
for k in range(10):
    tick(T0 + k * (T1 - T0) / 10, 0.05, 2200 + 110 * k)
# vol. 02
bell(76, CUE['next'], 0.7, gain=0.05, pan=-0.2)
bell(81, CUE['next'] + 2 * S16, 0.5, gain=0.04, pan=0.2)
pad(Fsadd9, bt(17), CUE['tv_off_end'] - bt(17), gain=0.09, cutoff=1600, release=0.05)
for s_, m, d in OOH[17]:
    ooh(m, bt(17, s_), d, gain=0.035)
b808(30, bt(17), 1.4, 0.7)
kick(bt(17), 0.7)
# fin : la TV s'éteint (rappel de la scène 1) ; tout se coupe, il ne reste que la pièce
crt_off(CUE['tv_off_end'], 0.24)
room_tone(CUE['tv_off_end'] - 0.05, DUR + 0.5, 0.02)

# ================================================================ MIX
def render_rev(bus, seconds, wet):
    ir = make_ir(seconds)
    return np.stack([fftconvolve(bus.x[k], ir[k])[:N] for k in range(2)]) * wet

# delay ping-pong (croche pointée à 76 = 3 doubles)
d = int(3 * S16 * SR)
dl = np.zeros((2, N)); src = lp(M_dly.x, 4500)
for k in range(1, 6):
    g = 0.5 ** k
    ch = k % 2
    dl[ch, d * k:] += src[(ch + k) % 2, :N - d * k] * g
# sidechain : les nappes et la voix respirent avec le kick
sc = np.zeros(N)
for tk in EV['kick']:
    i = int(tk * SR); m = min(N - i, int(0.3 * SR))
    if m > 0:
        sc[i:i + m] = np.maximum(sc[i:i + m], np.exp(-tt(m) * 9))
duck = 1 - 0.45 * sc
music = M_dry.x + M_808.x + M_pad.x * duck + 0.55 * dl + render_rev(M_rev, 2.6, 0.4) * (1 - 0.25 * sc)
sfx = X_dry.x + render_rev(X_rev, 2.2, 0.5)

# perspective sonore : au retour dans la pièce (acte « le créateur »), la musique est filtrée
fc = np.full(N, 18000.0)
def ramp(t0, t1, f0, f1):
    i0, i1 = int(t0 * SR), int(t1 * SR)
    fc[i0:i1] = np.geomspace(f0, f1, i1 - i0)
ramp(RET - 0.05, RET + 0.35, 18000, 420)
fc[int((RET + 0.35) * SR):int((CUE['desk_hold'] + 0.4) * SR)] = 420
ramp(CUE['desk_hold'] + 0.4, CUE['dive_ui'], 420, 18000)
music = np.stack([sweep_filter(music[k], fc, 'low', block=512) for k in range(2)])

# automation : la respiration avant le drop, le break de la signature
g = np.ones(N)
def gain_ramp(t0, t1, a, b):
    i0, i1 = int(t0 * SR), int(t1 * SR); g[i0:i1] = np.linspace(a, b, i1 - i0)
gain_ramp(CUE['breath'] - 0.02, CUE['breath'] + 0.02, 1, 0.0)
g[int((CUE['breath'] + 0.02) * SR):int((DROP - 0.004) * SR)] = 0.0
gain_ramp(DROP - 0.004, DROP, 0, 1)
gain_ramp(RET - 0.05, RET + 0.35, 1, 0.5)                           # retour dans la pièce : la musique s'éloigne
g[int((RET + 0.35) * SR):int((CUE['desk_hold'] + 0.4) * SR)] = 0.5
gain_ramp(CUE['desk_hold'] + 0.4, CUE['dive_ui'], 0.5, 1)
gain_ramp(CUE['collapse'] + 0.55, bt(14) - 0.02, 1, 0.35)          # rembobinage → le break
gain_ramp(CUE['tv_off_end'] - 0.01, CUE['tv_off_end'] + 0.03, 1, 0)  # tout se coupe avec la TV
g[int((CUE['tv_off_end'] + 0.03) * SR):] = 0
music *= g

def glue(x, drive=1.25):
    return np.tanh(x * drive) / np.tanh(drive)

music = glue(music, 1.1)
sfx = glue(sfx, 1.1)
mix = glue(music * 0.92 + sfx * 0.85, 1.15)

def write_wav(path, x):
    x = x[:, :int(DUR * SR)]
    x = x / max(1e-9, np.max(np.abs(x))) * 0.89
    import wave
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(x.T, -1, 1) * 32767).astype('<i2').tobytes())

# chaque fichier est normalisé en crête ; le niveau final (−14 LUFS) est fixé à l'assemblage
write_wav(os.path.join(OUT_AUDIO, 'v2_mix.wav'), mix)
write_wav(os.path.join(OUT_AUDIO, 'v2_music.wav'), music)
write_wav(os.path.join(OUT_AUDIO, 'v2_sfx.wav'), sfx)

# énergie par image (synchro de l'image : forme d'onde, pulsations)
fps = TL['fps']; hop = SR // fps
mono = mix.mean(0)
energy = [float(np.sqrt(np.mean(mono[i * hop:(i + 1) * hop] ** 2))) for i in range(int(DUR * fps))]
emax = max(energy)
EV['energy'] = [round(e / emax, 4) for e in energy]
EV['meta'] = {'bpm': TL['bpm'], 'bar': BAR, 'drop': DROP}
for k in ('kick', 'snare', 'hat', 'shutter', 'key', 'click', 'whoosh', 'tick', 'pass', 'impact', 'needle'):
    EV[k] = sorted(EV[k])
json.dump(EV, open(os.path.join(OUT_EVENTS, 'score_v2_events.json'), 'w'))
print('ok', {k: len(v) for k, v in EV.items() if isinstance(v, list)})
