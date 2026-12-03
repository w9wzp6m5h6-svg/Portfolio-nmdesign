"""
Act 1 — fabrication des images finales du plan POV (1080 × 1920).

  1. images masquées (TV floutée, voir tv_mask.py), agrandies en Lanczos ;
  2. incrustation du moodboard (board.png) dans l'écran de l'iMac suivi
     (imac_track.py) : exposition calée image par image sur l'écran d'origine,
     flou de bougé réel (moyenne de sous-positions), léger flou optique ;
  3. étalonnage (ffmpeg) : magenta des LED calmé, ombres froides, hautes
     lumières chaudes, courbe en S douce, accentuation légère.

    python3 -I film/05_montage/build_act1.py
"""
import os, glob, subprocess
import numpy as np
import cv2

HERE = os.path.dirname(os.path.abspath(__file__))
B = os.path.join(HERE, 'build')
SRC = os.path.join(B, 'masked')
RAW = os.path.join(B, 'act1_raw')
OUT = os.path.join(B, 'act1')
W, H = 1080, 1920
GRADE = ("huesaturation=hue=-14:saturation=-0.55:colors=m:strength=3,"
         "huesaturation=saturation=-0.25:colors=b:strength=3,"
         "eq=contrast=1.1:saturation=0.85:gamma=0.82,"
         "colorbalance=rs=-0.05:bs=0.05:rm=-0.02:bm=0.01:rh=0.05:gh=0.015:bh=-0.04,"
         "curves=master='0/0 0.1/0.045 0.3/0.22 0.6/0.55 0.85/0.84 1/0.95',"
         "unsharp=5:5:0.45")

def main():
    os.makedirs(RAW, exist_ok=True); os.makedirs(OUT, exist_ok=True)
    files = sorted(glob.glob(os.path.join(SRC, '*.png')))
    quads = np.load(os.path.join(B, 'imac_quads.npy'))
    sx, sy = W / 512, H / 910
    board = cv2.imread(os.path.join(B, 'board.png')).astype(np.float32)
    bh, bw = board.shape[:2]
    corners = np.float32([[0, 0], [bw, 0], [bw, bh], [0, bh]])
    valid = ~np.isnan(quads[:, 0, 0])
    idx = np.where(valid)[0]

    # niveaux de l'écran d'origine (p3 / p97), lissés dans le temps
    lev = {}
    for i in idx:
        img = cv2.imread(files[i])
        m = np.zeros(img.shape[:2], np.uint8)
        cv2.fillConvexPoly(m, np.round(quads[i]).astype(np.int32), 1)
        m = cv2.erode(m, np.ones((5, 5), np.uint8))
        px = img[m > 0].astype(np.float32)
        if len(px) < 200:
            continue
        lev[i] = (np.percentile(px, 3, axis=0), np.percentile(px, 97, axis=0))
    ks = sorted(lev)
    lo = np.array([lev[k][0] for k in ks]); hi = np.array([lev[k][1] for k in ks])
    ker = np.ones(9) / 9
    lo_s = np.stack([np.convolve(np.pad(lo[:, c], 4, mode='edge'), ker, 'valid') for c in range(3)], 1)
    hi_s = np.stack([np.convolve(np.pad(hi[:, c], 4, mode='edge'), ker, 'valid') for c in range(3)], 1)
    levels = {k: (lo_s[j], hi_s[j]) for j, k in enumerate(ks)}

    def quad_at(f):
        """quad interpolé à un instant fractionnaire (pour le flou de bougé)."""
        a = int(np.floor(f)); b2 = a + 1
        if not (valid[a] if 0 <= a < len(quads) else False):
            return None
        if b2 >= len(quads) or not valid[b2]:
            return quads[a]
        k = f - a
        return quads[a] * (1 - k) + quads[b2] * k

    # carte de dégradé du moodboard : rendu « écran » (pré-filtré par taille)
    for i, f in enumerate(files):
        img = cv2.imread(f)
        up = cv2.resize(img, (W, H), interpolation=cv2.INTER_LANCZOS4).astype(np.float32)
        if valid[i] and i in levels:
            l0, l1 = levels[i]
            # écran : noirs relevés, blancs calés sur l'original
            scr = l0 + (l1 - l0) * (board / 255.0) ** 1.08
            width = np.linalg.norm(quads[i][1] - quads[i][0]) * sx
            if width < bw * 0.9:  # pré-filtrage anti-aliasing quand l'écran est petit
                k = max(1, int(bw / width))
                scr = cv2.GaussianBlur(scr, (0, 0), 0.5 * k)
            acc = np.zeros_like(up); macc = np.zeros(up.shape[:2], np.float32)
            subs = (-0.4, -0.2, 0.0, 0.2, 0.4)
            for d in subs:  # flou de bougé : obturateur ~180°
                q = quad_at(min(max(i + d, idx[0]), idx[-1]))
                if q is None:
                    q = quads[i]
                dst = (q * np.float32([sx, sy])).astype(np.float32)
                Hm = cv2.getPerspectiveTransform(corners, dst)
                acc += cv2.warpPerspective(scr, Hm, (W, H), flags=cv2.INTER_LINEAR)
                mk = np.zeros((bh, bw), np.float32); mk[2:-2, 2:-2] = 1
                macc += cv2.warpPerspective(mk, Hm, (W, H), flags=cv2.INTER_LINEAR)
            acc /= len(subs); macc /= len(subs)
            acc = cv2.GaussianBlur(acc, (0, 0), 1.1)  # douceur optique des rushes agrandis
            soft = cv2.GaussianBlur(macc, (0, 0), 1.2)[..., None]
            glow = cv2.GaussianBlur(acc * soft, (0, 0), 18) * 0.10  # halo de la dalle
            up = up * (1 - soft) + acc * soft + glow
        cv2.imwrite(os.path.join(RAW, os.path.basename(f)), np.clip(up, 0, 255).astype(np.uint8))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', '30', '-i', os.path.join(RAW, '%04d.png'),
                    '-vf', GRADE, '-q:v', '2', '-start_number', '1', os.path.join(OUT, '%04d.jpg')], check=True)
    print('act1 frames →', OUT, len(files))

if __name__ == '__main__':
    main()
