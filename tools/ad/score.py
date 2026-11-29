"""NM Design — original score + sound design, synthesized. All cue times in VOICE time (film = voice + 0.5)."""
import numpy as np, wave, sys
from scipy.signal import butter, sosfilt, fftconvolve

SR = 48000; OFF = 0.5; DUR = 34.0; N = int(SR * DUR)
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
    (-0.5, ['D3', 'A3', 'C4', 'E4', 'F4']),          # Dm9
    (8.48, ['Bb2', 'F3', 'A3', 'C4', 'D4']),          # Bbmaj9
    (16.02, ['G2', 'D3', 'F3', 'A3', 'Bb3']),         # Gm9
    (21.82, ['Bb2', 'F3', 'C4', 'D4']),               # Bb add9
    (22.68, ['C3', 'G3', 'D4', 'E4']),                # C add9
    (24.18, ['D3', 'A3', 'E4', 'F4']),                # Dm add9
    (26.2, ['A2', 'E3', 'A3', 'D4', 'E4']),           # Asus4 (tension)
    (27.28, ['D2', 'A2', 'F3', 'A3', 'E4', 'F4']),    # Dm9 wide
    (28.08, ['Bb2', 'F3', 'A3', 'D4']),               # Bbmaj7
    (29.96, ['D2', 'A2', 'D3', 'F3', 'A3', 'E4']),    # Dm9 resolution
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
pad_level = curve([(-0.5, 0.0), (0.2, 0.9), (8.4, 0.95), (9.78, 0.8), (16, 0.75), (21.8, 0.95), (26.9, 1.25), (27.1, 0.15), (27.28, 1.3), (28.1, 0.9), (29.9, 1.1), (33.0, 1.0), (33.5, 0.0)])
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
    (0.72, ['D5'], 0.7), (0.72, ['D4'], 0.35),
    (3.22, ['A4'], 0.5),
    (6.02, ['F5'], 0.5), (7.5, ['E5'], 0.6), (7.5, ['A4'], 0.3),
    (9.78, ['D5', 'A5'], 0.65), (9.78, ['Bb3'], 0.35),
    (13.32, ['A4'], 0.45), (13.86, ['C5'], 0.45), (14.54, ['E5'], 0.5),
    (16.02, ['D5'], 0.4), (18.44, ['F5'], 0.4), (19.2, ['A5'], 0.45), (20.4, ['G5'], 0.35),
    (21.82, ['D5', 'F5'], 0.45), (22.68, ['E5', 'G5'], 0.45), (24.18, ['F5', 'A5'], 0.5),
    (27.28, ['D4', 'A4', 'F5', 'A5'], 0.6),
    (29.96, ['D3', 'A3', 'D4', 'F4', 'A4', 'D5'], 0.55),
]
for tv, notes, vel in PIANO:
    for j, nn in enumerate(notes):
        x = piano(mtof(m(nn)), 5.0, vel)
        add(PL, PR, x, S(tv) + j * int(0.012 * SR), pan=(m(nn) - 66) / 30, g=1.0)
ML += PL * 0.075; MR += PR * 0.075

# ---- sub bass ----
BASS = [(9.78, 'Bb1', 6.0, 0.5), (16.02, 'G1', 5.7, 0.5), (21.82, 'Bb1', 0.86, 0.7), (22.68, 'C2', 1.5, 0.7), (24.18, 'D2', 2.0, 0.7), (26.2, 'A1', 0.95, 0.75), (27.28, 'D1', 0.85, 0.9), (28.08, 'Bb1', 1.9, 0.6), (29.96, 'D1', 3.6, 0.9)]
for tv, nn, d, g in BASS:
    n = int((d + 0.6) * SR); tt = np.arange(n) / SR; f = mtof(m(nn))
    x = np.sin(2 * np.pi * f * tt) + 0.25 * np.sin(4 * np.pi * f * tt)
    env = np.minimum(1, tt / 0.08) * np.where(tt < d, 1, np.exp(-(tt - d) * 8))
    add(ML, MR, x * env * g * 0.09, S(tv))

# ---- pulse (21.3 .. 27.1), quarter = 0.43 s, crescendo ----
q = 0.43
for i, tv in enumerate(np.arange(21.82, 27.12, q / 2)):
    lvl = 0.35 + 0.65 * (tv - 21.82) / (27.1 - 21.82)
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

add(XL, XR, impact(0.9), S(-0.5))
add(XL, XR, whoosh(1.0, 2000, 9000, 0.25), S(-0.5), pan=0)
add(XL, XR, glint(0.05), S(1.0), pan=0.3)
add(XL, XR, tickui(0.09), S(3.22))
add(XL, XR, whoosh(0.6, 400, 3000, 0.35), S(4.45), pan=-0.4)
add(XL, XR, glint(0.035), S(6.1), pan=-0.3)
add(XL, XR, whoosh(0.7, 3000, 300, 0.45, rev=True), S(7.9), pan=0.3)
add(XL, XR, tickui(0.06), S(8.94))
add(XL, XR, impact(0.55, 2.4, 80, 34), S(9.76))
add(XL, XR, glint(0.06), S(9.85), pan=0.2)
add(XL, XR, whoosh(0.7, 300, 4000, 0.3), S(11.2), pan=0.4)
for tv in (13.32, 13.86, 14.54): add(XL, XR, tickui(0.08), S(tv), pan=(tv - 13.9) * 0.6)
add(XL, XR, whoosh(0.5, 2500, 600, 0.3, rev=True), S(13.86))
add(XL, XR, whoosh(0.8, 250, 3500, 0.4), S(14.5), pan=-0.2)
add(XL, XR, whoosh(1.4, 300, 2500, 0.35), S(15.95), pan=0.5)
add(XL, XR, glint(0.04), S(19.2))
add(XL, XR, whoosh(1.0, 200, 3000, 0.35), S(20.3))
add(XL, XR, riser(1.2, 0.12), S(20.62))
add(XL, XR, impact(0.45, 1.6, 90, 40), S(21.82))
add(XL, XR, whoosh(0.5, 500, 6000, 0.3), S(22.5), pan=0.4)
add(XL, XR, whoosh(0.5, 500, 6000, 0.3), S(24.0), pan=-0.4)
add(XL, XR, riser(1.0, 0.16), S(26.12))
add(XL, XR, impact(0.42, 2.8, 100, 34), S(27.26))
add(XL, XR, glint(0.05), S(27.35), pan=-0.2)
add(XL, XR, whoosh(0.6, 3000, 400, 0.25, rev=True), S(29.45))
add(XL, XR, impact(0.5, 3.6, 95, 30), S(29.94))
add(XL, XR, glint(0.07), S(30.0), pan=0.25)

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
