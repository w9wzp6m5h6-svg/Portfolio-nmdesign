"""V4 gallery plate: the artist's works hung, in perspective, on the wall of a real gallery shot
(Pexels 39807324, 2160 x 3840, 24 fps, no people).

Every painting already on that wall belongs to someone else, so each one is first removed (its area is
refilled with the wall, rebuilt from a smooth fit of the wall around it plus the camera's own noise),
then one of SVR ART's works is hung in the same place. The works are used exactly as supplied: no
retouch, no colour change; only the light of the room (the wall's brightness where they hang),
the lens softness and the grain are applied, as a real camera would.

    python3 code/gallery_v4.py detect      # finds and tracks the painting quads -> compositing/v4/gal_quads.json
    python3 code/gallery_v4.py check 40,90,150
    python3 code/gallery_v4.py render      # -> compositing/v4/gal/gNNN.jpg (plates for compose_v4)
"""
import json
import os
import sys

import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..'))
SRC = os.path.join(ROOT, 'compositing', 'v4', 'gal_src')
OUT = os.path.join(ROOT, 'compositing', 'v4', 'gal')
QJ = os.path.join(ROOT, 'compositing', 'v4', 'gal_quads.json')
F0, F1 = 20, 175


def load(n):
    return cv2.imread(os.path.join(SRC, 'g%03d.jpg' % n))


def painting_mask(img):
    """Pixels that are not the white wall, in the wall band (paintings + their frames)."""
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    s = hsv[..., 1].astype(np.float32) / 255
    v = hsv[..., 2].astype(np.float32) / 255
    # local wall brightness (the wall is lit unevenly): compare to a heavily blurred V
    big = cv2.resize(cv2.resize(v, (54, 96), interpolation=cv2.INTER_AREA), (img.shape[1], img.shape[0]), interpolation=cv2.INTER_CUBIC)
    m = ((s > 0.16) | (v < big - 0.16)).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    return m


def quad_of(cnt):
    hull = cv2.convexHull(cnt)
    peri = cv2.arcLength(hull, True)
    for e in np.linspace(0.01, 0.08, 15):
        ap = cv2.approxPolyDP(hull, e * peri, True)
        if len(ap) == 4:
            q = ap.reshape(4, 2).astype(np.float32)
            break
    else:
        r = cv2.minAreaRect(cnt)
        q = cv2.boxPoints(r).astype(np.float32)
    # order tl, tr, br, bl
    c = q.mean(0)
    ang = np.arctan2(q[:, 1] - c[1], q[:, 0] - c[0])
    q = q[np.argsort(ang)]          # -pi..pi from left going clockwise in image coords: tl first?
    s = q.sum(1)
    k = int(np.argmin(s))           # tl = smallest x+y
    q = np.roll(q, -k, axis=0)
    if q[1][0] < q[3][0]:           # make sure the second point is tr
        q = q[[0, 3, 2, 1]]
    return q


def detect_frame(img):
    m = painting_mask(img)
    h, w = m.shape
    n, lab, st, cen = cv2.connectedComponentsWithStats(m, 8)
    out = []
    for i in range(1, n):
        x, y, bw, bh, area = st[i]
        if area < 1500 or y < h * 0.25 or y + bh > h * 0.75 or bh < 40:
            continue
        if bw > w * 0.9 or bh > h * 0.4:
            continue
        fill = area / float(bw * bh)
        if fill < 0.55:
            continue
        cnts, _ = cv2.findContours((lab[y:y + bh, x:x + bw] == i).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        cnt = max(cnts, key=cv2.contourArea) + np.array([x, y])
        q = quad_of(cnt)
        out.append(dict(q=q.tolist(), cx=float(cen[i][0]), cy=float(cen[i][1]), area=int(area), x=int(x), w=int(bw)))
    out.sort(key=lambda d: d['cx'])
    return out


def detect():
    frames = {}
    for n in range(F0, F1 + 1):
        frames[n] = detect_frame(load(n))
        print(n, [(int(d['cx']), int(d['cy']), d['area']) for d in frames[n]])
    json.dump(frames, open(QJ, 'w'))


def check(ns):
    frames = json.load(open(QJ))
    for n in ns:
        img = load(n)
        for k, d in enumerate(frames[str(n)]):
            q = np.array(d['q'], np.int32)
            cv2.polylines(img, [q], True, (0, 0, 255), 6)
            cv2.putText(img, str(k), tuple(q[0]), cv2.FONT_HERSHEY_SIMPLEX, 3, (0, 0, 255), 6)
        cv2.imwrite(os.path.join(ROOT, 'compositing', 'v4', 'chk_%03d.jpg' % n), cv2.resize(img, (540, 960)))


# ------------------------------------------------------------------------------ plane tracking ---
FOCAL = 3000.0          # px, 4K vertical phone footage (~65 deg on the long side); see docs
KEYS = (60, 100, 140)
_sift = None


def wall_feature_mask(n, img_shape):
    """Features are taken only on the wall plane: around the paintings detected in this frame."""
    frames = json.load(open(QJ))
    m = np.zeros(img_shape[:2], np.uint8)
    for d in frames[str(n)]:
        if d['area'] < 5000 or d['cy'] < 1700 or d['cy'] > 2300:
            continue
        q = np.array(d['q'], np.float32)
        c = q.mean(0)
        cv2.fillConvexPoly(m, ((q - c) * 1.25 + c).astype(np.int32), 255)
    return m


def sift_pts(n):
    global _sift
    if _sift is None:
        _sift = cv2.SIFT_create(nfeatures=6000)
    img = load(n)
    g = cv2.cvtColor(cv2.resize(img, (1080, 1920), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY)
    m = cv2.resize(wall_feature_mask(n, img.shape), (1080, 1920), interpolation=cv2.INTER_NEAREST)
    kp, des = _sift.detectAndCompute(g, m)
    return np.float32([k.pt for k in kp]) * 2, des


def homog(a, b, cache={}):
    """H mapping frame a -> frame b (wall plane)."""
    for n in (a, b):
        if n not in cache:
            cache[n] = sift_pts(n)
    pa, da = cache[a]
    pb, db = cache[b]
    mt = cv2.BFMatcher(cv2.NORM_L2).knnMatch(da, db, k=2)
    good = [m for m, n2 in mt if m.distance < 0.75 * n2.distance]
    src = np.float32([pa[m.queryIdx] for m in good])
    dst = np.float32([pb[m.trainIdx] for m in good])
    H, inl = cv2.findHomography(src, dst, cv2.RANSAC, 4.0, maxIters=5000, confidence=0.999)
    return H, int(inl.sum()), len(good)


def track():
    """Homography of every frame to its nearest keyframe, and between keyframes."""
    res = {'keys': {}, 'frames': {}}
    for i in range(len(KEYS) - 1):
        H, ni, ng = homog(KEYS[i], KEYS[i + 1])
        res['keys']['%d>%d' % (KEYS[i], KEYS[i + 1])] = H.tolist()
        print('key', KEYS[i], KEYS[i + 1], ni, ng)
    for n in range(F0, F1 + 1):
        k = min(KEYS, key=lambda k: abs(k - n))
        if n == k:
            H, ni, ng = np.eye(3), 0, 0
        else:
            H, ni, ng = homog(k, n)
        res['frames'][n] = dict(key=k, H=H.tolist(), inl=ni, good=ng)
        print(n, k, ni, ng)
    json.dump(res, open(os.path.join(ROOT, 'compositing', 'v4', 'gal_track.json'), 'w'))



def _gray(n):
    return cv2.cvtColor(load(n), cv2.COLOR_BGR2GRAY)


def flow_h(a, b):
    """Frame-to-frame homography of the wall plane (KLT on the paintings and their surroundings)."""
    ga, gb = _gray(a), _gray(b)
    m = wall_feature_mask(a, ga.shape)
    pts = cv2.goodFeaturesToTrack(ga, 3000, 0.005, 8, mask=m, blockSize=7)
    nxt, st, _ = cv2.calcOpticalFlowPyrLK(ga, gb, pts, None, winSize=(31, 31), maxLevel=4)
    back, st2, _ = cv2.calcOpticalFlowPyrLK(gb, ga, nxt, None, winSize=(31, 31), maxLevel=4)
    ok = (st[:, 0] == 1) & (st2[:, 0] == 1) & (np.linalg.norm(back - pts, axis=2)[:, 0] < 0.6)
    H, inl = cv2.findHomography(pts[ok], nxt[ok], cv2.RANSAC, 1.5, maxIters=4000, confidence=0.999)
    return H, int(inl.sum()), int(ok.sum())


def track2():
    """Each painting followed corner by corner: detection when it is whole in frame, otherwise the
    previous position carried by the frame-to-frame wall homography."""
    frames = json.load(open(QJ))
    Hs = {}
    for n in range(F0, F1):
        H, ni, nok = flow_h(n, n + 1)
        Hs[n] = H
        print('flow', n, ni, nok, flush=True)
    whole = lambda q: q[:, 0].min() > 8 and q[:, 0].max() < 2152
    # seeds: paintings in the wall band, whole, in the frame where they are largest
    tracks = []
    for n in range(F0, F1 + 1):
        for d in frames[str(n)]:
            if d['area'] < 6000 or not (1700 < d['cy'] < 2300):
                continue
            q = np.array(d['q'], np.float64)
            if not whole(q):
                continue
            c = q.mean(0)
            for t in tracks:
                if n - 1 in t['q'] and np.linalg.norm(np.array(t['q'][n - 1]).mean(0) - c) < 80:
                    t['det'][n] = q
                    t['q'][n] = q
                    break
            else:
                tracks.append(dict(det={n: q}, q={n: q}))
        # carry every track that was not detected in this frame
        for t in tracks:
            if n not in t['q'] and n - 1 in t['q']:
                t['q'][n] = cv2.perspectiveTransform(np.array(t['q'][n - 1])[None], Hs[n - 1])[0]
    # merge tracks of the same painting (a painting can be lost and found again)
    merged = []
    for t in tracks:
        for m in merged:
            common = set(m['q']) & set(t['q'])
            if common and np.mean([np.linalg.norm(np.array(m['q'][k]).mean(0) - np.array(t['q'][k]).mean(0)) for k in common]) < 60:
                m['det'].update(t['det'])
                m['q'].update(t['q'])
                break
        else:
            merged.append(dict(det=dict(t['det']), q=dict(t['q'])))
    # final: anchor = detection, gaps forward and backward through the homographies, then a blend
    out = []
    for m in merged:
        if len(m['det']) < 4:
            continue
        ks = sorted(m['det'])
        fwd, bwd = {}, {}
        cur = None
        for n in range(F0, F1 + 1):
            if n in m['det']:
                cur = m['det'][n]
            elif cur is not None:
                cur = cv2.perspectiveTransform(np.array(cur)[None], Hs[n - 1])[0]
            if cur is not None:
                fwd[n] = np.array(cur)
        cur = None
        for n in range(F1, F0 - 1, -1):
            if n in m['det']:
                cur = m['det'][n]
            elif cur is not None:
                cur = cv2.perspectiveTransform(np.array(cur)[None], np.linalg.inv(Hs[n]))[0]
            if cur is not None:
                bwd[n] = np.array(cur)
        q = {}
        for n in range(F0, F1 + 1):
            if n in m['det']:
                q[n] = m['det'][n]
            elif n in fwd and n in bwd:
                prv = max([k for k in ks if k < n], default=None)
                nx = min([k for k in ks if k > n], default=None)
                w = 0.5 if prv is None or nx is None else (n - prv) / float(nx - prv)
                q[n] = fwd[n] * (1 - w) + bwd[n] * w
            else:
                q[n] = fwd.get(n, bwd.get(n))
        # temporal smoothing of the corners (detections jitter by a pixel or two)
        arr = np.array([q[n] for n in range(F0, F1 + 1)])
        k = np.array([1, 4, 6, 4, 1], np.float64) / 16
        pad = np.concatenate([arr[:1].repeat(2, 0), arr, arr[-1:].repeat(2, 0)])
        sm = sum(k[i] * pad[i:i + len(arr)] for i in range(5))
        out.append(dict(seed=ks[len(ks) // 2], ndet=len(ks), q={n: sm[n - F0].tolist() for n in range(F0, F1 + 1)}))
        print('track', ks[0], ks[-1], len(ks), np.array(m['det'][ks[len(ks)//2]]).mean(0).astype(int))
    json.dump(dict(tracks=out, H={n: Hs[n].tolist() for n in Hs}), open(os.path.join(ROOT, 'compositing', 'v4', 'gal_tracks.json'), 'w'))



# ------------------------------------------------------------------------------------- render ---
PREP = os.path.join(ROOT, 'assets', 'prepared')
A_ASPECT = 1.449        # the first painting (width / height), measured over 35 frames (f = FOCAL)
# slot (left to right on the wall) -> the artist's work (files from assets/prepared, unchanged)
WORKS = ['painting_smoking_profile', 'painting_hand_gloves', 'painting_braids', 'painting_mic_sheet_music',
         'painting_red_cap']
RECT = np.float32([[0, 0], [A_ASPECT, 0], [A_ASPECT, 1], [0, 1]])
R0, R1 = 20, 147         # source frames used (the back-wall painting enters at 148)


def wall_model():
    """Wall coordinates (unit = height of painting A) of every painting, and per-frame wall->image."""
    T = json.load(open(os.path.join(ROOT, 'compositing', 'v4', 'gal_tracks.json')))['tracks']
    frames = json.load(open(QJ))
    det = []      # per track: set of frames where it is detected whole
    for t in T:
        ds = set()
        for n in range(F0, F1 + 1):
            q = np.array(t['q'][str(n)])
            for d in frames[str(n)]:
                qd = np.array(d['q'])
                if np.abs(qd - q).max() < 25 and qd[:, 0].min() > 8 and qd[:, 0].max() < 2152:
                    ds.add(n)
        det.append(ds)
    wall = {0: RECT.astype(np.float64)}
    for _ in range(3):
        for k in range(1, len(T)):
            if k in wall:
                continue
            acc = []
            for n in sorted(det[k]):
                known = [j for j in wall if n in det[j]]
                if not known:
                    continue
                src = np.concatenate([np.array(T[j]['q'][str(n)]) for j in known])
                dst = np.concatenate([wall[j] for j in known])
                G, _ = cv2.findHomography(src.astype(np.float32), dst.astype(np.float32), 0)
                acc.append(cv2.perspectiveTransform(np.array(T[k]['q'][str(n)], np.float32)[None], G)[0])
            if len(acc) >= 3:
                wall[k] = np.median(np.array(acc), 0)
                print('wall', k, len(acc), np.round(wall[k], 3).tolist())
    G = {}
    for n in range(F0, F1 + 1):
        use = [j for j in wall if n in det[j]] or list(wall)
        src = np.concatenate([wall[j] for j in use]).astype(np.float32)
        dst = np.concatenate([np.array(T[j]['q'][str(n)]) for j in use]).astype(np.float32)
        G[n] = cv2.findHomography(src, dst, 0)[0]
    # light temporal smoothing of the wall->image mapping (through the projected corners)
    corners = np.float32([[0, 0], [4, 0], [4, 1], [0, 1]])
    arr = np.array([cv2.perspectiveTransform(corners[None], G[n])[0] for n in range(F0, F1 + 1)])
    kk = np.array([1, 4, 6, 4, 1], np.float64) / 16
    pad = np.concatenate([arr[:1].repeat(2, 0), arr, arr[-1:].repeat(2, 0)])
    sm = sum(kk[i] * pad[i:i + len(arr)] for i in range(5))
    G = {n: cv2.getPerspectiveTransform(corners, sm[n - F0].astype(np.float32)) for n in range(F0, F1 + 1)}
    return T, wall, G


def _srgb2lin(a):
    return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)


def _lin2srgb(a):
    a = np.clip(a, 0, 1)
    return np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055)


def framed(name):
    """The work, unchanged, in a thin black gallery frame (frame = 2.2% of the height)."""
    im = cv2.imread(os.path.join(PREP, name + '.png'), cv2.IMREAD_COLOR)
    h, w = im.shape[:2]
    b = max(2, int(round(0.022 * h)))
    out = np.full((h + 2 * b, w + 2 * b, 3), 18, np.uint8)
    out[b:b + h, b:b + w] = im
    return out, b


def fill_wall(img, region, ring, noise_sd, rng):
    """Region refilled with the wall: per-channel quadratic fit of the ring around it + camera noise."""
    ys, xs = np.nonzero(ring)
    if len(xs) > 40000:
        sel = rng.choice(len(xs), 40000, replace=False)
        ys, xs = ys[sel], xs[sel]
    x0, y0 = xs.mean(), ys.mean()
    sc = max(xs.std(), ys.std(), 1.0)
    def basis(x, y):
        u, v = (x - x0) / sc, (y - y0) / sc
        return np.stack([np.ones_like(u), u, v, u * u, u * v, v * v], 1)
    A = basis(xs.astype(np.float64), ys.astype(np.float64))
    ry, rx = np.nonzero(region)
    Bm = basis(rx.astype(np.float64), ry.astype(np.float64))
    for ch in range(3):
        coef, *_ = np.linalg.lstsq(A, img[ys, xs, ch].astype(np.float64), rcond=None)
        img[ry, rx, ch] = (Bm @ coef).astype(np.float32)
    nz = rng.normal(0, noise_sd, (len(ry), 1)).astype(np.float32)
    img[ry, rx] += nz
    return img


def push_pull(img, wgt, levels=10):
    """Fills where wgt == 0 with a smooth membrane through the known pixels (multi-scale)."""
    pyr = [(img * wgt[..., None], wgt.copy())]
    for _ in range(levels):
        im, wt = pyr[-1]
        if min(wt.shape) < 8:
            break
        pyr.append((cv2.pyrDown(im), cv2.pyrDown(wt)))
    im, wt = pyr[-1]
    cur = im / np.maximum(wt, 1e-6)[..., None]
    for im, wt in reversed(pyr[:-1]):
        up = cv2.pyrUp(cur, dstsize=(wt.shape[1], wt.shape[0]))
        a = np.clip(wt * 4, 0, 1)[..., None] if False else None
        est = im / np.maximum(wt, 1e-6)[..., None]
        k = np.clip(wt, 0, 1)[..., None]
        cur = est * k + up * (1 - k)
    return cur



def render_frame(n, T, wall, G, works, rng_seed=0):
    rng = np.random.default_rng(rng_seed + n)
    src = load(n).astype(np.float32)
    img = src.copy()
    h, w = img.shape[:2]
    # 1) remove every painting already on the wall: its pixels (non-wall, near its tracked quad)
    #    are refilled by a push-pull (membrane) interpolation of the wall around them, so the fill
    #    meets the real wall exactly at its edge, plus the plate's own noise
    pm = painting_mask(src.astype(np.uint8))
    gray = cv2.cvtColor(src.astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32)
    hp = gray - cv2.GaussianBlur(gray, (0, 0), 2)
    rem = np.zeros((h, w), np.uint8)
    for k, t in enumerate(T):
        q = np.array(t['q'][str(n)], np.float32)
        Hu = cv2.getPerspectiveTransform(np.float32([[0, 0], [1, 0], [1, 1], [0, 1]]), q)
        zone = cv2.perspectiveTransform(np.float32([[-0.14, -0.12], [1.14, -0.12], [1.14, 1.3], [-0.14, 1.3]])[None], Hu)[0]
        core = cv2.perspectiveTransform(np.float32([[-0.06, -0.05], [1.06, -0.05], [1.06, 1.22], [-0.06, 1.22]])[None], Hu)[0]
        zm = np.zeros((h, w), np.uint8)
        cv2.fillConvexPoly(zm, zone.astype(np.int32), 1)
        cm = np.zeros((h, w), np.uint8)
        cv2.fillConvexPoly(cm, core.astype(np.int32), 1)
        rem |= (pm & zm) | cm
    rem = cv2.dilate(rem, np.ones((11, 11), np.uint8))
    if rem.any():
        ys, xs = np.nonzero(rem)
        x0, x1 = max(xs.min() - 80, 0), min(xs.max() + 80, w)
        y0, y1 = max(ys.min() - 80, 0), min(ys.max() + 80, h)
        roi = img[y0:y1, x0:x1]
        mk = rem[y0:y1, x0:x1].astype(np.float32)
        filled = push_pull(roi, 1 - mk)
        nz = cv2.GaussianBlur(rng.normal(0, 1, mk.shape).astype(np.float32), (0, 0), 0.8)
        nz *= 0.5 / max(float(nz.std()), 1e-3)          # the wall in the plate is very clean (codec)
        filled += nz[..., None]
        soft = cv2.GaussianBlur(mk, (0, 0), 3)
        soft = np.maximum(soft, cv2.erode(mk, np.ones((7, 7), np.uint8)))[..., None]
        img[y0:y1, x0:x1] = roi * (1 - soft) + filled * soft
    wall_only = img.copy()
    # wall luminance (light of the room), for the works
    lum_wall = cv2.GaussianBlur(cv2.cvtColor(np.clip(wall_only, 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 25) / 255
    ref = 0.93
    # 2) hang the artist's works
    for k, t in enumerate(T):
        if k not in wall or k >= len(works):
            continue
        tex, b = works[k]
        th, tw = tex.shape[:2]
        wq = wall[k]
        cx, cy = wq[:, 0].mean(), wq[:, 1].mean()
        hh = (np.linalg.norm(wq[3] - wq[0]) + np.linalg.norm(wq[2] - wq[1])) / 2
        hh *= 1.06 if k else 1.0
        ww = hh * tw / th
        rect = np.float32([[cx - ww / 2, cy - hh / 2], [cx + ww / 2, cy - hh / 2], [cx + ww / 2, cy + hh / 2], [cx - ww / 2, cy + hh / 2]])
        q = cv2.perspectiveTransform(rect[None], G[n])[0]
        x0, y0 = np.floor(q.min(0)).astype(int) - 40
        x1, y1 = np.ceil(q.max(0)).astype(int) + 60
        x0, y0 = max(x0, 0), max(y0, 0)
        x1, y1 = min(x1, w), min(y1, h)
        if x1 <= x0 + 2 or y1 <= y0 + 2:
            continue
        # pre-shrink the texture to about its size in the frame (no aliasing), then warp (bicubic)
        hpx = max(np.linalg.norm(q[3] - q[0]), np.linalg.norm(q[2] - q[1]))
        s = min(1.0, 1.25 * hpx / th)
        t2 = cv2.resize(tex, (max(2, int(tw * s)), max(2, int(th * s))), interpolation=cv2.INTER_AREA) if s < 1 else tex
        sh, sw = t2.shape[:2]
        M = cv2.getPerspectiveTransform(np.float32([[0, 0], [sw, 0], [sw, sh], [0, sh]]), (q - [x0, y0]).astype(np.float32))
        roi = (x1 - x0, y1 - y0)
        warped = cv2.warpPerspective(t2.astype(np.float32), M, roi, flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT)
        mask = cv2.warpPerspective(np.ones((sh, sw), np.float32), M, roi, flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
        # the frame's soft shadow on the wall (lights from above): shifted down, blurred
        shadow = cv2.GaussianBlur(np.roll(mask, int(0.012 * hpx) + 2, axis=0), (0, 0), 0.02 * hpx + 2)
        sub = img[y0:y1, x0:x1]
        sub *= (1 - 0.28 * shadow * (1 - mask))[..., None]
        # light of the room on the work: the wall's luminance there (colours untouched)
        L = np.clip(lum_wall[y0:y1, x0:x1] / ref, 0.55, 1.08)[..., None]
        lin = _srgb2lin(np.clip(warped, 0, 255) / 255) * L
        wk = _lin2srgb(lin) * 255
        wk = cv2.GaussianBlur(wk, (0, 0), 0.6)                       # lens softness of the plate
        wk += rng.normal(0, 1.6, wk.shape[:2])[..., None].astype(np.float32)   # the plate's noise
        img[y0:y1, x0:x1] = sub * (1 - mask[..., None]) + wk * mask[..., None]
    return np.clip(img + 0.5, 0, 255).astype(np.uint8)


def render(frames=None):
    os.makedirs(OUT, exist_ok=True)
    T, wall, G = wall_model()
    works = [framed(nm) for nm in WORKS]
    frames = frames or list(range(R0, R1 + 1))
    for n in frames:
        cv2.imwrite(os.path.join(OUT, 'g%03d.jpg' % n), render_frame(n, T, wall, G, works), [cv2.IMWRITE_JPEG_QUALITY, 96])
        print('gal', n, flush=True)


if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'detect':
        detect()
    elif cmd == 'track':
        track()
    elif cmd == 'track2':
        track2()
    elif cmd == 'check':
        check([int(x) for x in sys.argv[2].split(',')])
    elif cmd == 'render':
        render([int(x) for x in sys.argv[2].split(',')] if len(sys.argv) > 2 else None)
