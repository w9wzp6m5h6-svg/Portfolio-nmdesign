"""NM Design — original score + sound design, synthesized. All cue times in VOICE time (film = voice + 0.5)."""
import numpy as np, wave, sys
from scipy.signal import butter, sosfilt, fftconvolve

SR = 48000; OFF = 0.5; DUR = 23.0; N = int(SR * DUR)
rng = np.random.default_rng(7)
t_all = np.arange(N) / SR

def S(tv): return int((tv + OFF) * SR)          # voice time -> sample
def mtof(m): return 440.0 * 2 ** ((m - 69) / 12)
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo, hi], 'band', fs=SR, output='sos'), x)
NOTE = {'C':0,'C#':1,'Db':1,'D':2,'Eb':3,'E':4,'F':5,'F#':6,'G':7,'Ab':8,'A':9,'Bb':10,'B':11}
def m(n):  # 'D4' -> midi
    name, octv = n[:-1], int(n[-1]); return 12 * (octv + 1) + NOTE[name]

L = np.zeros(N); R = np.zeros(N)
def add(buf_l, buf_r, x, start, pan=0.0, g=1.0):
    s = max(0, start); e = min(N, start + len(x)); x = x[s - start:e - start]
    gl = g * np.cos((pan + 1) * np.pi / 4); gr = g * np.sin((pan + 1) * np.pi / 4)
    buf_l[s:e] += x * gl; buf_r[s:e] += x * gr

# ---------------- reverb ----------------
def make_ir(sec=3.2, seed=1):
    r = np.random.default_rng(seed); n = int(SR * sec); tt = np.arange(n) / SR
    env = np.exp(-tt * 6.9 / sec)
    a = lp(r.standard_normal(n), 6000) * env; b = lp(r.standard_normal(n), 6000) * env
    a[:int(.012 * SR)] *= np.linspace(0, 1, int(.012 * SR)); b[:int(.017 * SR)] *= np.linspace(0, 1, int(.017 * SR))
    return a / np.sqrt(np.sum(a ** 2)), b / np.sqrt(np.sum(b ** 2))
IRL, IRR = make_ir()
def verb(l, r, wet=0.35):
    mono = (l + r) * 0.5
    return l * (1 - wet) + fftconvolve(mono, IRL)[:N] * wet * 3, r * (1 - wet) + fftconvolve(mono, IRR)[:N] * wet * 3

# ================= MUSIC BUS =================
ML = np.zeros(N); MR = np.zeros(N)

# ---- pads: chord timeline (voice time) ----
CH = [
    (-0.5, ['D3', 'A3', 'C4', 'E4', 'F4']),
    (3.5, ['Bb2', 'F3', 'A3', 'D4']),
    (6.0, ['F2', 'C3', 'A3', 'E4', 'G4']),
    (7.68, ['G2', 'D3', 'F3', 'A3', 'Bb3']),
    (8.92, ['D3', 'A3', 'E4', 'F4']),
    (9.92, ['Bb2', 'F3', 'C4', 'D4']),
    (11.34, ['C3', 'G3', 'D4', 'E4']),
    (13.34, ['Bb2', 'F3', 'A3', 'D4']),
    (15.64, ['A2', 'E3', 'A3', 'D4', 'E4']),
    (16.56, ['D2', 'A2', 'D3', 'F3', 'A3', 'E4']),
]
def pad_voice(freq, n, seed):
    r = np.random.default_rng(seed); tt = np.arange(n) / SR
    out = np.zeros(n)
    for det in (-0.07, 0.0, 0.065):
        f = freq * 2 ** (det / 12)
        ph = r.random()
        saw = 2 * ((tt * f + ph) % 1) - 1
        out += saw
    out += 0.8 * np.sin(2 * np.pi * freq * tt)
    return out
for i, (st, notes) in enumerate(CH):
    en = CH[i + 1][0] if i + 1 < len(CH) else DUR - OFF
    a = S(st) - int(0.25 * SR); b = S(en) + int(1.4 * SR)   # overlap for crossfade
    n = b - a
    x = np.zeros(n); y = np.zeros(n)
    for j, nn in enumerate(notes):
        v = pad_voice(mtof(m(nn)), n, i * 10 + j)
        p = (j / max(1, len(notes) - 1)) * 1.2 - 0.6
        x += v * np.cos((p + 1) * np.pi / 4); y += v * np.sin((p + 1) * np.pi / 4)
    env = np.ones(n); at = int(1.1 * SR); rl = int(1.6 * SR)
    env[:at] = np.sin(np.linspace(0, np.pi / 2, at)) ** 2; env[-rl:] = np.cos(np.linspace(0, np.pi / 2, rl)) ** 2
    x = lp(x * env, 1400, 4); y = lp(y * env, 1400, 4)
    s_ = max(0, a); e_ = min(N, a + n); ML[s_:e_] += x[s_ - a:e_ - a]; MR[s_:e_] += y[s_ - a:e_ - a]
# global pad dynamics: intensity curve (progressive build)
def curve(points):
    xs = np.array([S(p[0]) for p in points]); ys = np.array([p[1] for p in points])
    return np.interp(np.arange(N), xs, ys)
pad_level = curve([(-0.5, 0.0), (0.3, 0.75), (3.4, 0.9), (3.6, 0.3), (5.9, 0.25), (6.05, 1.0), (7.6, 0.9), (13.2, 1.15), (14.9, 1.05), (15.1, 0.35), (15.6, 0.5), (15.7, 1.25), (16.4, 1.2), (16.5, 0.2), (16.6, 1.25), (21.5, 1.0), (22.4, 0.0)])
ML *= pad_level * 0.012; MR *= pad_level * 0.012

# ---- piano ----
def piano(freq, dur=4.0, vel=1.0):
    n = int(dur * SR); tt = np.arange(n) / SR; out = np.zeros(n); B = 0.00035
    for k in range(1, 10):
        fk = k * freq * np.sqrt(1 + B * k * k)
        if fk > 16000: break
        amp = (1 / k ** 1.25) * (1 + 0.3 * (k == 2))
        dec = 1.6 + 0.9 * k * (freq / 440) ** 0.5
        out += amp * np.sin(2 * np.pi * fk * tt + k) * np.exp(-tt * dec)
    ham = lp(rng.standard_normal(int(0.01 * SR)), 3000) * np.linspace(1, 0, int(0.01 * SR)) * 0.08
    out[:len(ham)] += ham
    atk = int(0.004 * SR); out[:atk] *= np.linspace(0, 1, atk)
    return lp(out * vel, 5200)
PL = np.zeros(N); PR = np.zeros(N)
PIANO = [
    (1.1, ['D5'], 0.55), (1.78, ['F5'], 0.55), (2.62, ['A5'], 0.6), (2.62, ['D4'], 0.3),
    (5.5, ['A3'], 0.4),
    (6.0, ['C4', 'A4'], 0.4), (6.94, ['C5', 'E5'], 0.55),
    (8.0, ['D5'], 0.45), (9.06, ['F5'], 0.45), (10.46, ['A5'], 0.5),
    (12.5, ['E5', 'C6'], 0.55),
    (15.64, ['A4', 'E5'], 0.45),
    (16.56, ['D3', 'A3', 'D4', 'F4', 'A4', 'D5'], 0.55), (18.32, ['A5'], 0.35),
]
for tv, notes, vel in PIANO:
    for j, nn in enumerate(notes):
        x = piano(mtof(m(nn)), 5.0, vel)
        add(PL, PR, x, S(tv) + j * int(0.012 * SR), pan=(m(nn) - 66) / 30, g=1.0)
ML += PL * 0.075; MR += PR * 0.075

# ---- sub bass ----
BASS = [(6.0, 'F1', 1.6, 0.55), (7.68, 'G1', 1.2, 0.55), (8.92, 'D2', 1.0, 0.6), (9.92, 'Bb1', 1.4, 0.65), (11.34, 'C2', 1.9, 0.7), (13.34, 'Bb1', 1.5, 0.6), (15.64, 'A1', 0.85, 0.75), (16.56, 'D1', 4.0, 0.9)]
for tv, nn, d, g in BASS:
    n = int((d + 0.6) * SR); tt = np.arange(n) / SR; f = mtof(m(nn))
    x = np.sin(2 * np.pi * f * tt) + 0.25 * np.sin(4 * np.pi * f * tt)
    env = np.minimum(1, tt / 0.08) * np.where(tt < d, 1, np.exp(-(tt - d) * 8))
    add(ML, MR, x * env * g * 0.09, S(tv))

# ---- pulse (7.68 .. 13.3), crescendo ----
q = 0.43
for i, tv in enumerate(np.arange(7.68, 13.3, q / 2)):
    lvl = 0.3 + 0.7 * (tv - 7.68) / (13.3 - 7.68)
    n = int(0.06 * SR); tt = np.arange(n) / SR
    tick = hp(rng.standard_normal(n), 7000) * np.exp(-tt * 70) * (1.0 if i % 2 == 0 else 0.55)
    add(ML, MR, tick * 0.02 * lvl, S(tv), pan=0.35 if i % 2 else -0.35)
    if i % 2 == 0:
        n2 = int(0.35 * SR); tt2 = np.arange(n2) / SR
        f = 55 * np.exp(-tt2 * 18) + 42
        thump = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt2 * 11)
        add(ML, MR, thump * 0.10 * lvl, S(tv))

# ================= SFX BUS =================
XL = np.zeros(N); XR = np.zeros(N)
def impact(g=1.0, dur=2.6, f0=95, f1=36):
    n = int(dur * SR); tt = np.arange(n) / SR
    f = f1 + (f0 - f1) * np.exp(-tt * 9)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 2.2)
    air = lp(rng.standard_normal(n), 2500) * np.exp(-tt * 3.5) * 0.25
    x = body + air; x[:int(.003 * SR)] *= np.linspace(0, 1, int(.003 * SR))
    return x * g
def whoosh(dur=0.7, lo=300, hi=5000, g=1.0, rev=False):
    n = int(dur * SR); tt = np.linspace(0, 1, n)
    nz = rng.standard_normal(n); out = np.zeros(n); seg = 512
    for s0 in range(0, n, seg):
        c = tt[s0]; fc = lo * (hi / lo) ** (c if not rev else 1 - c)
        blk = nz[max(0, s0 - 2048):s0 + seg]
        y = bp(blk, max(60, fc * 0.6), min(20000, fc * 1.6), 2)[-min(seg, n - s0):]
        out[s0:s0 + len(y)] = y
    env = np.sin(np.pi * tt) ** 2 * (tt ** 0.6 if not rev else 1)
    return out * env * g
def glint(g=1.0):
    n = int(1.6 * SR); tt = np.arange(n) / SR; out = np.zeros(n)
    for i, f in enumerate([2637, 3520, 4186, 5274]):
        d = int(i * 0.045 * SR)
        out[d:] += np.sin(2 * np.pi * f * tt[:n - d]) * np.exp(-tt[:n - d] * 5) * (0.6 ** i)
    return out * g
def tickui(g=1.0):
    n = int(0.05 * SR); tt = np.arange(n) / SR
    return (np.sin(2 * np.pi * 2200 * tt) * np.exp(-tt * 120) + hp(rng.standard_normal(n), 5000) * np.exp(-tt * 200) * 0.3) * g
def riser(dur, g=1.0):
    n = int(dur * SR); tt = np.linspace(0, 1, n); nz = rng.standard_normal(n)
    out = np.zeros(n); seg = 1024
    for s0 in range(0, n, seg):
        fc = 400 * (9000 / 400) ** tt[s0]
        blk = nz[max(0, s0 - 2048):s0 + seg]
        y = bp(blk, fc * 0.7, min(20000, fc * 1.3), 2)[-min(seg, n - s0):]
        out[s0:s0 + len(y)] = y
    return out * tt ** 2.2 * g

# --- ivory film: lighter, airier sound design ---
add(XL, XR, impact(0.45, 2.2, 70, 32), S(-0.5))
add(XL, XR, whoosh(1.3, 300, 2500, 0.16), S(-0.5), pan=-0.3)            # the ink stroke
add(XL, XR, whoosh(0.35, 800, 7000, 0.22), S(0.82), pan=0.2)            # dive into the diagonal
for tv, pn in ((1.1, -0.2), (1.78, 0.2), (2.62, 0.0)):
    add(XL, XR, whoosh(0.28, 1500, 9000, 0.12), S(tv - 0.12), pan=pn)
    add(XL, XR, glint(0.025), S(tv + 0.03), pan=pn)
add(XL, XR, whoosh(0.5, 3000, 400, 0.18, rev=True), S(3.4))
add(XL, XR, tickui(0.05), S(4.2)); add(XL, XR, tickui(0.04), S(5.0))
add(XL, XR, riser(0.55, 0.06), S(5.45))
add(XL, XR, impact(0.28, 1.6, 90, 40), S(5.98))
add(XL, XR, glint(0.04), S(6.02), pan=0.2)
add(XL, XR, whoosh(0.45, 400, 6000, 0.22), S(7.42), pan=0.0)            # scroll push
add(XL, XR, whoosh(0.45, 600, 6000, 0.2), S(8.72), pan=0.4)
add(XL, XR, whoosh(0.45, 400, 6000, 0.22), S(9.8), pan=-0.2)            # scroll push
add(XL, XR, whoosh(0.4, 4000, 800, 0.15, rev=True), S(11.0))
add(XL, XR, tickui(0.11), S(12.66)); add(XL, XR, glint(0.05), S(12.7), pan=0.2)   # the click
add(XL, XR, whoosh(0.45, 500, 5000, 0.18), S(13.2))
for i in range(8):
    tv = 13.34 + i * (15.64 - 13.34) / 8
    add(XL, XR, tickui(0.05 + 0.01 * i), S(tv), pan=(-0.3 if i % 2 else 0.3))
add(XL, XR, whoosh(0.4, 5000, 500, 0.22, rev=True), S(14.9))
add(XL, XR, riser(0.65, 0.1), S(14.98))
add(XL, XR, impact(0.3, 1.5, 95, 40), S(15.6))
add(XL, XR, riser(0.7, 0.08), S(15.85))
add(XL, XR, impact(0.42, 3.4, 90, 30), S(16.5))
add(XL, XR, glint(0.06), S(16.6), pan=0.25)
add(XL, XR, glint(0.035), S(17.55), pan=-0.25)
# ================= MIX =================
ML, MR = verb(ML, MR, 0.4)
XL, XR = verb(XL, XR, 0.25)

# voice
w = wave.open(sys.argv[1]); v = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(float) / 32768
V = np.zeros(N); V[S(0):S(0) + len(v)] = v[:N - S(0)]
# ducking envelope from voice
e = np.abs(V); e = lp(e, 8, 1)
act = np.clip((20 * np.log10(e + 1e-6) + 46) / 10, 0, 1)
gs = np.zeros(N); a_at = np.exp(-1 / (0.04 * SR)); a_rl = np.exp(-1 / (0.45 * SR)); g = 0.0
for i in range(0, N, 48):  # block-rate smoothing
    tgt = act[i]; c = a_at if tgt > g else a_rl ** 48
    g = tgt + (g - tgt) * (a_at ** 48 if tgt > g else a_rl ** 48); gs[i:i + 48] = g
duck = 10 ** (-7.5 * gs / 20)
duck_x = 10 ** (-3 * gs / 20)

music_g = 10 ** (-4 / 20)
OL = V * 1.0 + ML * duck * music_g + XL * duck_x
OR = V * 1.0 + MR * duck * music_g + XR * duck_x
# master fade
fo = int(0.5 * SR); OL[-fo:] *= np.linspace(1, 0, fo) ** 2; OR[-fo:] *= np.linspace(1, 0, fo) ** 2
pk = max(np.abs(OL).max(), np.abs(OR).max()); OL /= pk / 0.9; OR /= pk / 0.9
out = (np.stack([OL, OR], 1) * 32767).astype(np.int16)
wo = wave.open(sys.argv[2], 'w'); wo.setnchannels(2); wo.setsampwidth(2); wo.setframerate(SR); wo.writeframes(out.tobytes()); wo.close()
# stems for checks
mu = (np.stack([ML * music_g, MR * music_g], 1)); mu = (mu / np.abs(mu).max() * 0.9 * 32767).astype(np.int16)
wo = wave.open(sys.argv[2].replace('.wav', '_music.wav'), 'w'); wo.setnchannels(2); wo.setsampwidth(2); wo.setframerate(SR); wo.writeframes(mu.tobytes()); wo.close()
print('ok', pk)
