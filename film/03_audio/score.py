"""
NM DESIGN — Inside the Creative Mind · musique originale + sound design.

Tout est synthétisé ici, à partir de zéro (oscillateurs, bruit, FM, modèle de
piano additif, réverbération par convolution sur une réponse synthétique) :
aucun sample, aucune boucle, aucune musique tierce. La bande-son est donc libre
de droits par construction — elle appartient au projet.

Structure (calée sur film/05_montage/timeline.json, 120 BPM, drop à 9,6 s) :
  0–9,6   salon : ton de pièce, TV étouffée, clic, extinction, pas, nappe qui
          monte, pulsation, riser, textures numériques, respiration
  9,6     explosion (impact + accord + beat)
  9,6–45,6 partie centrale rythmée ; chapitre « type » volontairement dépouillé
  45,6–56 conclusion : trait du monogramme, accord final, piano, queue de réverb

    python3 -I film/03_audio/score.py   →  film/03_audio/build/*.wav
                                           film/05_montage/build/score_events.json
"""
import json, os
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TL = json.load(open(os.path.join(ROOT, '05_montage', 'timeline.json')))
OUT_AUDIO = os.path.join(ROOT, '03_audio', 'build')
OUT_EVENTS = os.path.join(ROOT, '05_montage', 'build')
os.makedirs(OUT_AUDIO, exist_ok=True); os.makedirs(OUT_EVENTS, exist_ok=True)

SR = 48000
DUR = TL['duration'] + 0.5
N = int(DUR * SR)
BPM = TL['bpm']; BEAT = 60 / BPM; BAR = 4 * BEAT
DROP = TL['drop']
CUE = TL['cues']
CH = {c['id']: c for c in TL['chapters']}
rng = np.random.default_rng(1952)

def beat(k):  # temps absolu du k-ième temps (k peut être négatif : avant le drop)
    return DROP + k * BEAT

def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)

def tt(n):
    return np.arange(n) / SR

# ---------------------------------------------------------------- buses
class Bus:
    def __init__(self):
        self.x = np.zeros((2, N))
    def add(self, sig, t0, gain=1.0, pan=0.0):
        """sig mono (n,) ou stéréo (2,n) ; pan -1..1 (loi à puissance constante)."""
        i0 = int(round(t0 * SR))
        if sig.ndim == 1:
            a = (pan + 1) * np.pi / 4
            sig = np.stack([sig * np.cos(a), sig * np.sin(a)]) * np.sqrt(2)
        if i0 < 0:
            sig = sig[:, -i0:]; i0 = 0
        n = min(sig.shape[1], N - i0)
        if n > 0:
            self.x[:, i0:i0 + n] += sig[:, :n] * gain

dry, rev, dly, pads, arps = Bus(), Bus(), Bus(), Bus(), Bus()
events = {'arp': [], 'kick': [], 'clap': [], 'hat': [], 'whoosh': [], 'piano': [], 'blip': [], 'impact': []}

# ---------------------------------------------------------------- filters
def lp(x, fc, order=2):
    return sosfilt(butter(order, min(fc, SR * 0.45), 'low', fs=SR, output='sos'), x, axis=-1)
def hp(x, fc, order=2):
    return sosfilt(butter(order, fc, 'high', fs=SR, output='sos'), x, axis=-1)
def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, min(hi, SR * 0.45)], 'band', fs=SR, output='sos'), x, axis=-1)

def sweep_filter(x, fcs, kind='band', q=0.35, block=256):
    """Filtre à fréquence variable (traité par blocs, état conservé)."""
    out = np.zeros_like(x); zi = None; prev = None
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

def pink(n):
    w = np.fft.rfft(rng.standard_normal(n))
    f = np.fft.rfftfreq(n, 1 / SR); f[0] = f[1]
    p = np.fft.irfft(w / np.sqrt(f), n)
    return p / np.max(np.abs(p))

def env_ar(n, a, r, curve=4.0):
    t = tt(n); e = np.ones(n)
    if a > 0:
        e = np.minimum(e, t / a)
    e *= np.exp(-curve * np.maximum(0, t - a) / max(r, 1e-3))
    return e

def fade(sig, fi=0.005, fo=0.02):
    n = sig.shape[-1]; e = np.ones(n)
    a = int(fi * SR); b = int(fo * SR)
    if a: e[:a] = np.linspace(0, 1, a)
    if b: e[-b:] = np.minimum(e[-b:], np.linspace(1, 0, b))
    return sig * e

# ---------------------------------------------------------------- instruments
def polyblep_saw(f, n, phase0=0.0):
    dt = f / SR
    ph = (phase0 + dt * np.arange(n)) % 1.0
    s = 2 * ph - 1
    m1 = ph < dt; x = ph[m1] / dt; s[m1] -= x + x - x * x - 1
    m2 = ph > 1 - dt; x = (ph[m2] - 1) / dt; s[m2] -= x * x + x + x + 1
    return s

def pad_chord(notes, t0, dur, gain=0.12, cutoff=1800, attack=1.4, release=1.8, cut_end=None, bus=pads):
    n = int((dur + release) * SR)
    out = np.zeros((2, n))
    for m in notes:
        for side, det in ((0, -0.09), (1, 0.09)):
            v = polyblep_saw(hz(m + det), n, rng.random()) + 0.6 * polyblep_saw(hz(m - det * 0.5), n, rng.random())
            out[side] += v
    t = tt(n)
    e = np.clip(t / attack, 0, 1) ** 1.5 * np.clip((dur + release - t) / release, 0, 1)
    if cut_end is not None:
        fcs = np.geomspace(cutoff, cut_end, n)
        out = np.stack([sweep_filter(out[k], fcs, 'low', block=512) for k in range(2)])
    else:
        out = lp(out, cutoff, 2)
    out *= e / len(notes)
    bus.add(out, t0, gain)
    rev.add(out, t0, gain * 0.5)

def fm_pluck(m, t0, vel=1.0, ratio=2.0, index=2.2, decay=3.2, pan=0.0, gain=0.11, send=0.35, delay=0.22, ev=True):
    n = int(1.6 * SR); t = tt(n); f = hz(m)
    I = index * np.exp(-t * 9) + 0.15
    s = np.sin(2 * np.pi * f * t + I * np.sin(2 * np.pi * f * ratio * t))
    s *= np.minimum(1, t / 0.002) * np.exp(-t * decay) * vel
    s = lp(s, 7000)
    arps.add(s, t0, gain, pan)
    rev.add(s, t0, gain * send, pan)
    dly.add(s, t0, gain * delay, -pan)
    if ev:
        events['arp'].append({'t': round(t0, 4), 'midi': m, 'vel': round(vel, 3), 'pan': pan})

def piano(m, t0, vel=0.8, dur=3.5, gain=0.16, send=0.45, pan=0.0, ev=True):
    n = int(dur * SR); t = tt(n); f = hz(m)
    B = 0.00035; s = np.zeros(n)
    for k in range(1, 14):
        fk = k * f * np.sqrt(1 + B * k * k)
        if fk > 12000: break
        s += (1 / k ** 1.25) * np.exp(-t * (0.55 + 0.42 * k) * (1 + (m - 60) / 60)) * np.sin(2 * np.pi * fk * t + rng.random() * 6.28)
    ham = bp(noise(int(0.02 * SR)), 800, 3500) * np.exp(-tt(int(0.02 * SR)) * 250) * 0.15
    s[:len(ham)] += ham
    s *= np.minimum(1, t / 0.003) * vel
    s = lp(s, 2600 + 2400 * vel)          # piano « feutre »
    s = fade(s, 0, 0.3)
    dry.add(s, t0, gain, pan)
    rev.add(s, t0, gain * send, pan)
    if ev:
        events['piano'].append({'t': round(t0, 4), 'midi': m, 'vel': vel})

def kick(t0, vel=1.0, gain=0.55, ev=True):
    n = int(0.55 * SR); t = tt(n)
    f = 44 + 90 * np.exp(-t * 30)
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) * np.exp(-t * 6.5)
    s += hp(noise(n), 2500) * np.exp(-t * 400) * 0.25
    s = np.tanh(s * 1.4) * vel
    dry.add(s, t0, gain)
    if ev:
        events['kick'].append(round(t0, 4))

def clap(t0, vel=1.0, gain=0.22, ev=True):
    n = int(0.4 * SR); t = tt(n); s = np.zeros(n)
    for k, off in enumerate((0, 0.009, 0.019)):
        i = int(off * SR); seg = n - i
        s[i:] += noise(seg) * np.exp(-tt(seg) * (180 if k < 2 else 22))
    s = bp(s, 900, 3200) * vel
    dry.add(s, t0, gain, 0.05)
    rev.add(s, t0, gain * 0.6)
    if ev:
        events['clap'].append(round(t0, 4))

def hat(t0, vel=0.7, open_=False, gain=0.07, pan=0.25, ev=True):
    n = int((0.25 if open_ else 0.06) * SR); t = tt(n)
    s = hp(noise(n), 7500, 4) * np.exp(-t * (14 if open_ else 70)) * vel
    dry.add(s, t0, gain, pan)
    if ev:
        events['hat'].append(round(t0, 4))

def rim(t0, vel=0.6, gain=0.08, pan=-0.2):
    n = int(0.08 * SR); t = tt(n)
    s = (np.sin(2 * np.pi * 1650 * t) * 0.6 + bp(noise(n), 2000, 6000)) * np.exp(-t * 90) * vel
    dry.add(s, t0, gain, pan); rev.add(s, t0, gain * 0.4, pan)

def sub(m, t0, dur, gain=0.3, vel=1.0):
    n = int((dur + 0.08) * SR); t = tt(n)
    s = np.sin(2 * np.pi * hz(m) * t) + 0.25 * np.sin(4 * np.pi * hz(m) * t)
    s = np.tanh(1.6 * s) * np.minimum(1, t / 0.008) * np.clip((dur + 0.08 - t) / 0.08, 0, 1) * vel
    dry.add(lp(s, 380), t0, gain)

def whoosh(t_peak, dur=0.9, gain=0.16, lo=250, hi=4200, direction=1, ev=True):
    n = int(dur * SR); t = tt(n); x = t / dur
    fcs = lo * (hi / lo) ** np.sin(np.pi * np.minimum(x * 1.15, 1)) if True else None
    s = sweep_filter(noise(n), fcs, 'band', q=0.45)
    e = np.exp(-((x - 0.62) / 0.22) ** 2)
    s *= e
    pan_l = np.cos((np.clip(x, 0, 1) * direction + 1) * np.pi / 4)
    pan_r = np.sin((np.clip(x, 0, 1) * direction + 1) * np.pi / 4)
    st = np.stack([s * pan_l, s * pan_r]) * np.sqrt(2)
    dry.add(st, t_peak - dur * 0.62, gain)
    rev.add(st, t_peak - dur * 0.62, gain * 0.5)
    if ev:
        events['whoosh'].append(round(t_peak, 4))

def click(t0, gain=0.12, tone=3200, pan=0.0, double=False):
    n = int(0.03 * SR); t = tt(n)
    s = bp(noise(n), tone * 0.6, tone * 1.6) * np.exp(-t * 600)
    s += np.sin(2 * np.pi * tone * t) * np.exp(-t * 900) * 0.5
    if double:
        i = int(0.012 * SR); s2 = np.zeros(n); s2[i:] = s[:n - i] * 0.6; s = s + s2
    dry.add(s, t0, gain, pan)

def blip(t0, m, gain=0.07, pan=0.0, crush=False, ev=True):
    n = int(0.12 * SR); t = tt(n)
    s = np.sin(2 * np.pi * hz(m) * t) * np.exp(-t * 40)
    if crush:
        s = np.round(s * 6) / 6
    dry.add(s, t0, gain, pan); rev.add(s, t0, gain * 0.3, pan)
    if ev:
        events['blip'].append({'t': round(t0, 4), 'midi': m})

def impact(t0, gain=0.5, ev=True):
    n = int(3.2 * SR); t = tt(n)
    f = 34 + 30 * np.exp(-t * 3)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.3)
    s += lp(noise(n), 900) * np.exp(-t * 7) * 0.5
    s = np.tanh(s * 1.3)
    dry.add(s, t0, gain)
    rev.add(s, t0, gain * 0.35)
    shim = hp(noise(n), 6000) * np.exp(-t * 2.2) * 0.25
    rev.add(np.stack([shim, np.roll(shim, 300)]), t0, gain * 0.5)
    if ev:
        events['impact'].append(round(t0, 4))

def riser(t0, t1, gain=0.2, lo=200, hi=7000):
    n = int((t1 - t0) * SR); x = np.linspace(0, 1, n)
    s = sweep_filter(noise(n), lo * (hi / lo) ** (x ** 1.6), 'band', q=0.3)
    s *= x ** 2.2
    tone = np.sin(2 * np.pi * np.cumsum(180 * 2 ** (2.2 * x ** 1.5)) / SR) * x ** 3 * 0.25
    st = np.stack([s + tone, np.roll(s, 211) + tone])
    dry.add(fade(st, 0.05, 0.01), t0, gain)
    rev.add(fade(st, 0.05, 0.01), t0, gain * 0.4)

def reverse_swell(t_end, dur=0.9, gain=0.2):
    n = int(dur * SR); t = tt(n)
    s = hp(noise(n), 3500) * np.exp(-t * 4)
    s = s[::-1]
    dry.add(np.stack([s, np.roll(s, 97)]), t_end - dur, gain)

# ---------------------------------------------------------------- reverb / delay
def make_ir(seconds=2.6, predelay=0.02):
    n = int(seconds * SR); t = tt(n)
    ir = np.zeros((2, n + int(predelay * SR)))
    for k in range(2):
        x = noise(n) * np.exp(-6.9 * t / seconds)
        bright = hp(x, 300) * np.exp(-t * 3.0)
        dark = lp(x, 2500)
        ir[k, int(predelay * SR):] = 0.35 * bright + dark
    return ir / np.sqrt(np.sum(ir ** 2) / 2)

# ================================================================ COMPOSITION
# Accords (MIDI) — ré mineur / fa majeur
Dm9 = [50, 57, 60, 64, 65]          # D3 A3 C4 E4 F4
Bbmaj9 = [46, 53, 57, 60, 62]       # Bb2 F3 A3 C4 D4
Fmaj7 = [53, 57, 60, 64, 67]        # F3 A3 C4 E4 G4
Cadd9 = [48, 55, 62, 64, 67]        # C3 G3 D4 E4 G4
Gm9 = [43, 50, 57, 58, 62]          # G2 D3 A3 Bb3 D4
A7sus = [45, 52, 55, 62, 64]        # A2 E3 G3 D4 E4
Fmaj9 = [41, 48, 57, 60, 64, 67]    # F2 C3 A3 C4 E4 G4
ROOT = {id(Dm9): 38, id(Bbmaj9): 34, id(Fmaj7): 41, id(Cadd9): 36, id(Gm9): 31, id(A7sus): 33, id(Fmaj9): 29}

# progression par mesure (mesure 0 = drop à 9,6 s ; 2 s par mesure)
PROG = [Dm9, Bbmaj9,                 # spark
        Fmaj7, Cadd9,                # inspiration
        Gm9, A7sus,                  # type (dépouillé)
        Dm9, Bbmaj9, Fmaj7,          # interface
        Dm9, Bbmaj9, Fmaj7, Cadd9,   # form
        Bbmaj9, Cadd9,               # colour
        Dm9, Bbmaj9, A7sus]          # motion
ARP_PAT = [0, 2, 4, 2, 1, 3, 4, 3]   # indices dans l'accord (+12 sur certaines notes)

def bar_t(b):
    return DROP + b * BAR

def section_of(b):
    t = bar_t(b) + 0.01
    for c in TL['chapters']:
        if c['start'] <= t < c['end']:
            return c['id']
    return None

# ---- Acte 1 : le monde réel -------------------------------------------------
# ton de pièce
room = lp(pink(N), 600) * 0.0045
dry.add(np.stack([room, np.roll(room, 4000)]), 0, 1.0)
# TV : musique étouffée à travers la pièce (un accord chaud passé dans un passe-bas)
tv_end = CUE['tv_off']
n_tv = int(tv_end * SR)
tv = np.zeros(n_tv)
for m in [57, 60, 64, 69]:
    tv += np.sin(2 * np.pi * hz(m) * tt(n_tv) + rng.random() * 6) * (0.6 + 0.4 * np.sin(tt(n_tv) * 2.1 + m))
tv = lp(tv + bp(noise(n_tv), 300, 1200) * 0.5, 650, 4) * 0.011
tv = fade(tv, 0.6, 0.012)
dry.add(tv, 0, 1.0, -0.1)
# télécommande + extinction
click(CUE['remote_click'], 0.09, 2600, 0.15, double=True)
n_off = int(0.35 * SR); t_off = tt(n_off)
off = np.sin(2 * np.pi * (220 * np.exp(-t_off * 9)) * t_off) * np.exp(-t_off * 14) * 0.6 + lp(noise(n_off), 300) * np.exp(-t_off * 30)
dry.add(off, CUE['tv_off'], 0.12)
click(CUE['tv_off'], 0.05, 1200)
# se lever : froissement de tissu
n_r = int(0.7 * SR)
rustle = bp(noise(n_r), 900, 4500) * np.exp(-((tt(n_r) - 0.3) / 0.16) ** 2)
dry.add(rustle, CUE['stand_up'] - 0.1, 0.05, 0.1)
# pas
for k, ts in enumerate(CUE['steps']):
    n_s = int(0.18 * SR); ts_ = tt(n_s)
    st = lp(noise(n_s), 220) * np.exp(-ts_ * 38) * 1.4 + bp(noise(n_s), 1800, 5000) * np.exp(-ts_ * 60) * 0.12
    dry.add(st, ts, 0.06 + 0.01 * k, -0.15 if k % 2 else 0.15)
# nappe qui s'ouvre pendant la marche jusqu'à l'iMac
pad_chord([38, 50, 57, 60, 64], CUE['pad_in'], DROP - CUE['pad_in'] - 0.35, gain=0.16, cutoff=260, cut_end=2600,
          attack=3.2, release=0.25)
# pulsation sourde, comme un cœur qui accélère, sur la grille du tempo
for k in range(-8, 0):
    tk = beat(k)
    if tk < CUE['pulse_in'] or tk > CUE['breath']:
        continue
    v = 0.35 + 0.65 * (tk - CUE['pulse_in']) / (DROP - CUE['pulse_in'])
    n_p = int(0.45 * SR); tp = tt(n_p)
    p = np.sin(2 * np.pi * (40 + 40 * np.exp(-tp * 25)) * tp) * np.exp(-tp * 8) * v
    dry.add(lp(p, 200), tk, 0.42)
# basse en croches filtrée qui entre à mi-chemin
for k in range(-12, 0):
    tk = DROP + k * BEAT / 2
    if tk < 7.6 or tk > CUE['breath'] - 0.1:
        continue
    sub(38, tk, 0.2, gain=0.12 * (0.4 + 0.6 * (tk - 7.6) / (DROP - 7.6)))
# arpège lointain qui annonce l'idée
for k, m in enumerate([62, 69, 72, 76, 74, 69, 72, 77, 76, 72, 74, 81]):
    tk = 6.6 + k * BEAT / 2 * 1.0
    if tk > CUE['breath'] - 0.1:
        break
    fm_pluck(m, tk, vel=0.25 + 0.05 * k, pan=-0.4 if k % 2 else 0.4, gain=0.07, send=0.6, delay=0.3, ev=False)
riser(CUE['riser'][0], CUE['riser'][1], gain=0.13)
# textures numériques à l'approche de l'écran
g0, g1 = CUE['screen_glitch']
tk = g0
while tk < g1:
    blip(tk, int(rng.integers(84, 100)), gain=0.035 + 0.03 * (tk - g0) / (g1 - g0), pan=float(rng.uniform(-0.7, 0.7)), crush=True, ev=False)
    tk += float(rng.choice([0.0625, 0.125, 0.125, 0.1875]))
whoosh(CUE['enter_screen'] + 0.5, 1.1, 0.12, 300, 5000)
# respiration : tout s'arrête, aspiration inversée vers le drop
reverse_swell(DROP, 0.25, 0.18)

# ---- Drop + partie centrale --------------------------------------------------
impact(DROP, 0.55)
pad_chord(Dm9 + [74], DROP, BAR * 2 - 0.2, gain=0.15, cutoff=3200, attack=0.02, release=1.2)

n_bars = len(PROG)
for b in range(n_bars):
    t0 = bar_t(b); ch = PROG[b]; sec = section_of(b); root = ROOT[id(ch)]
    # nappes
    if b >= 2 and sec != 'type':
        pad_chord(ch, t0, BAR, gain=0.11 if sec != 'form' else 0.12, cutoff=2400 if sec in ('form', 'motion') else 1700,
                  attack=0.25, release=0.9)
    if sec == 'type':
        pad_chord([n + 12 for n in ch[1:]], t0, BAR, gain=0.07, cutoff=1100, attack=0.8, release=1.5)
    # arpèges FM (croches) — pilotent aussi les éclosions de couleur à l'image
    if sec != 'type':
        for i in range(8):
            ti = t0 + i * BEAT / 2
            idx = ARP_PAT[i]
            m = ch[idx % len(ch)] + 12 + (12 if (i in (2, 6) and sec in ('spark', 'colour', 'motion')) else 0)
            vel = 0.55 + 0.35 * (i % 2 == 0) + (0.1 if sec in ('form', 'motion') else 0)
            fm_pluck(m, ti, vel=min(vel, 1), pan=[-0.5, 0.5, -0.25, 0.25][i % 4],
                     ratio=3.5 if sec in ('colour',) else 2.0, gain=0.085)
        if sec in ('colour', 'motion'):          # double-croches brillantes
            for i in range(16):
                if i % 2:
                    ti = t0 + i * BEAT / 4
                    fm_pluck(ch[(i // 2) % len(ch)] + 24, ti, vel=0.35, pan=0.6 if i % 4 == 1 else -0.6, ratio=3.5, gain=0.05,
                             send=0.5, ev=False)
    # basse
    if sec == 'type':
        sub(root, t0, BAR - 0.1, gain=0.07)
    elif sec in ('form', 'motion'):
        for i in range(8):
            sub(root + (12 if i % 4 == 3 else 0), t0 + i * BEAT / 2, BEAT / 2 - 0.04, gain=0.2)
    else:
        sub(root, t0, BEAT * 1.5, gain=0.21); sub(root, t0 + BEAT * 2, BEAT * 0.5, gain=0.16); sub(root + 12, t0 + BEAT * 3, BEAT * 0.9, gain=0.13)
    # batterie
    if sec == 'type':
        for i in range(8):
            rim(t0 + i * BEAT / 2, 0.35 + 0.25 * (i % 2 == 0))      # tic-tac de composition
        continue
    for i in range(4):
        tb = t0 + i * BEAT
        if i in (0, 2):
            kick(tb, 1.0)
        if sec in ('form', 'motion') and i == 1:
            kick(tb + BEAT * 0.75, 0.7)
        if i in (1, 3) and not (sec == 'spark' and b == 0):
            clap(tb, 0.9)
        # hats
        if not (sec == 'spark' and b == 0):
            hat(tb + BEAT / 2, 0.8)
            if sec in ('form', 'motion', 'colour'):
                hat(tb + BEAT / 4, 0.45, pan=-0.3); hat(tb + 3 * BEAT / 4, 0.4, pan=-0.3)
    if sec == 'form' and b == 12:
        hat(t0 + 3.5 * BEAT, 0.8, open_=True)

# piano du chapitre « type » : la composition se pose
TYPE0 = CH['type']['start']
for k, (dt, m, v) in enumerate([(0, 74, .7), (.5, 70, .55), (1.0, 69, .6), (1.5, 65, .5), (2.0, 76, .7), (2.5, 74, .55), (3.0, 67, .5), (3.25, 69, .55), (3.5, 72, .45)]):
    piano(m, TYPE0 + dt, v, 3.2)
piano(43, TYPE0, 0.6, 4); piano(50, TYPE0, 0.5, 4); piano(45, TYPE0 + 2, 0.6, 4); piano(52, TYPE0 + 2, 0.5, 4)
# relance de la batterie à la sortie du chapitre type
for i in range(6):
    clap(CH['interface']['start'] - 0.375 + i * 0.0625, 0.25 + i * 0.12, gain=0.14, ev=False)

# transitions de chapitres
for c in TL['chapters']:
    if c['id'] in ('inspiration', 'interface', 'form', 'colour', 'motion'):
        whoosh(c['start'], 0.8, 0.13, direction=1 if c['id'] in ('interface', 'colour') else -1)
whoosh(CH['type']['start'], 1.0, 0.08, 200, 2000)
whoosh(31.6, 0.6, 0.09)           # entrée du montage 3D
whoosh(42.6, 0.7, 0.09)           # entrée de la timeline de montage

# ---- sound design de l'univers ----------------------------------------------
IF0 = CH['interface']['start']
for k in range(10):                                   # le wireframe se dessine
    click(IF0 + 0.2 + k * 0.13, 0.035, 4200 + 300 * (k % 3), pan=float(rng.uniform(-.5, .5)))
riser(IF0 + 1.3, IF0 + 1.62, gain=0.06, lo=2000, hi=9000)      # balayage du rendu
for k, tk in enumerate([24.0, 24.5, 25.0, 25.5, 26.8]):         # changements d'écran
    click(tk, 0.06, 1800, pan=0.2 if k % 2 else -0.2, double=True)
click(26.2, 0.11, 2400, double=True)                             # tap « Add to bag »
fm_pluck(84, 26.26, 0.5, ratio=3.5, gain=0.06, ev=False); fm_pluck(91, 26.36, 0.45, ratio=3.5, gain=0.05, ev=False)
for ts in (29.6, 30.6):                                          # changement de coloris : scan
    riser(ts - 0.05, ts + 0.45, gain=0.05, lo=1500, hi=8000)
for k in range(6):                                               # rayons X
    blip(31.0 + k * 0.08, 96 - k, 0.03, crush=True, ev=False)
click(36.4, 0.09, 3000, double=True); blip(36.45, 88, 0.06)      # pipette
COL0 = 37.0
for k in range(24):                                              # nuancier : chaque couleur a une note
    blip(COL0 + k * 0.075, [74, 77, 81, 84, 86, 89, 93, 96][k % 8] - (12 if k < 8 else 0), 0.035,
         pan=-0.6 + 1.2 * (k % 6) / 5)
for k in range(12):                                              # timecode / défilement
    click(42.7 + k * 0.19, 0.025, 5200)

# ---- conclusion --------------------------------------------------------------
reverse_swell(CUE['monogram'][0], 0.6, 0.2)
n_c = int(0.6 * SR); tc = tt(n_c)
dry.add(np.sin(2 * np.pi * 48 * tc) * np.exp(-tc * 5), CUE['monogram'][0], 0.3)
# le trait se dessine : une note qui file
m0, m1 = CUE['monogram']
n_m = int((m1 - m0 + 0.6) * SR); tm = tt(n_m)
gl = np.sin(2 * np.pi * np.cumsum(880 * 2 ** (0.5 * np.clip(tm / (m1 - m0), 0, 1))) / SR)
gl *= np.minimum(1, tm / 0.4) * np.exp(-np.maximum(0, tm - (m1 - m0)) * 6) * 0.25
rev.add(np.stack([gl, np.roll(gl, 500)]), m0, 0.08)
dry.add(gl, m0, 0.025)
# le logo : accord final, basse ronde, cloche
LOGO = CUE['logo']
pad_chord(Fmaj9, LOGO, 6.0, gain=0.11, cutoff=2000, attack=0.05, release=2.6)
for k, m in enumerate([41, 48, 57, 64, 67]):
    piano(m, LOGO + k * 0.012, 0.7, 6.5, gain=0.12)
sub(29, LOGO, 3.0, gain=0.15)
n_b = int(1.2 * SR); tb_ = tt(n_b)
dry.add(np.sin(2 * np.pi * 42 * tb_) * np.exp(-tb_ * 2.2), LOGO, 0.35)
fm_pluck(93, LOGO + 0.02, 0.6, ratio=3.5, decay=1.2, gain=0.07, send=0.8, ev=False)
# la signature : une note de piano
piano(76, CUE['tagline'], 0.55, 5, gain=0.13)
piano(72, CUE['tagline'] + 1.1, 0.4, 5, gain=0.1)
piano(81, 51.4, 0.32, 5, gain=0.08)

# ================================================================ MIX
print('mixing…')
ir = make_ir()
kick_env = np.zeros(N)
for tk in events['kick']:
    i = int(tk * SR); n = min(int(0.35 * SR), N - i)
    kick_env[i:i + n] = np.maximum(kick_env[i:i + n], np.exp(-tt(n) * 9))
duck = 1 - 0.45 * kick_env

# delay ping-pong 3/16
d = int(BEAT * 0.75 * SR)
dl = np.zeros((2, N)); src = lp(dly.x, 4000)
for k in range(1, 5):
    sh = d * k
    if sh >= N: break
    side = k % 2
    dl[side, sh:] += src[(1 - side) if k % 2 else side, :N - sh] * (0.45 ** k)

wet = np.stack([fftconvolve(rev.x[k] + 0.3 * dl[k], ir[k])[:N] for k in range(2)])
wet = hp(wet, 150)
mix = dry.x + (hp(pads.x, 110) + arps.x) * duck + dl * 0.6 + wet * 0.55
mix = hp(mix, 30)

# compresseur doux de bus + limiteur à saturation douce
rms = np.sqrt(lp(np.mean(mix ** 2, axis=0), 12, 1).clip(1e-12))
thr = 0.12
gain = np.where(rms > thr, (rms / thr) ** (1 / 2.2 - 1), 1.0)
mix *= gain
# automation de section (après compression : préserve les contrastes voulus)
auto_pts = [(0, 1.0), (CH['type']['start'] - 0.05, 1.0), (CH['type']['start'] + 0.3, 0.56), (CH['type']['end'] - 0.6, 0.6),
            (CH['type']['end'], 0.9), (CH['form']['start'], 1.0), (CH['colour']['start'], 0.93), (CH['motion']['start'], 1.0),
            (CUE['logo'] - 0.1, 1.0), (CUE['logo'] + 0.05, 0.8), (DUR, 0.8)]
ts_ = tt(N)
mix *= np.interp(ts_, [a for a, _ in auto_pts], [b for _, b in auto_pts])
peak = np.max(np.abs(mix))
mix = np.tanh(mix / peak * 1.25) / np.tanh(1.25) * 0.89
# fondu final
fo0, fo1 = CUE['fade_out']
e = np.ones(N); ts = tt(N)
e[ts > fo1 - 0.6] = np.clip((DUR - ts[ts > fo1 - 0.6]) / (DUR - fo1 + 0.6), 0, 1) ** 2
mix *= e

def write_wav(path, x):
    import wave
    y = (np.clip(x, -1, 1) * 32767).astype('<i2').T.copy()
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(y.tobytes())

write_wav(os.path.join(OUT_AUDIO, 'score_mix.wav'), mix)
# enveloppe d'énergie (pour l'image : waveform de la timeline, pulsations)
hop = SR // TL['fps']
env_frames = [float(np.sqrt(np.mean(mix[:, i:i + hop] ** 2))) for i in range(0, N - hop, hop)]
events['energy'] = [round(v, 5) for v in env_frames]
events['meta'] = {'sr': SR, 'bpm': BPM, 'drop': DROP, 'bar': BAR}
for k in ('kick', 'clap', 'hat', 'whoosh', 'impact'):
    events[k] = sorted(events[k])
events['arp'].sort(key=lambda e: e['t'])
json.dump(events, open(os.path.join(OUT_EVENTS, 'score_events.json'), 'w'))
print('ok', len(events['arp']), 'arp notes,', len(events['kick']), 'kicks')
