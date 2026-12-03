"""
Act 1 — masque de l'écran TV.

Les rushes montrent un extrait de « Ratatouille » (Disney/Pixar) à l'écran de la TV.
On ne peut pas diffuser ces images dans un film de marque : l'écran est suivi
image par image (flux optique sur le cadre de la TV et le meuble, homographie
RANSAC) puis remplacé par une version très floutée de lui-même — une simple
lueur chaude, illisible, comme une mise au point sur le premier plan.

    python3 -I film/05_montage/tv_mask.py <frames_in_dir> <frames_out_dir> [--debug <sheet.png>]

Entrée : PNG 512×910 extraites des rushes (jamais le fichier original).
"""
import sys, os, glob
import numpy as np
import cv2

# Coins de la dalle (image 1), annotés à la main sur une grille zoomée.
QUAD0 = np.float32([[84, 181], [465, 179], [457, 394], [92, 395]])
# Second ancrage (image 170) : le suivi dérive de quelques pixels sur 6 s ;
# on suit dans les deux sens et on fond les deux estimations.
KEY1, QUAD1 = 170, np.float32([[69, 121], [491, 121], [484, 360], [79, 360]])
LAST_FRAME = 186          # TV éteinte à ~5,95 s (image 179) ; marge de sécurité
BLUR_SIGMA = 22.0         # assez pour rendre l'image totalement illisible

def roi_mask(shape, quad, outer=110, inner=7):
    m = np.zeros(shape[:2], np.uint8)
    c = quad.mean(0)
    big = c + (quad - c) * 1.0
    x0, y0 = big.min(0) - outer
    x1, y1 = big.max(0) + outer
    m[max(0, int(y0)):int(y1), max(0, int(x0)):int(x1)] = 255
    hole = np.zeros_like(m)
    cv2.fillConvexPoly(hole, quad.astype(np.int32), 255)
    hole = cv2.dilate(hole, np.ones((inner * 2 + 1, inner * 2 + 1), np.uint8))
    m[hole > 0] = 0
    return m

def track(frames, quad_start):
    quads = [quad_start.copy()]
    prev = cv2.cvtColor(frames[0], cv2.COLOR_BGR2GRAY)
    H_acc = np.eye(3)
    for i in range(1, len(frames)):
        cur = cv2.cvtColor(frames[i], cv2.COLOR_BGR2GRAY)
        q = quads[-1]
        pts = cv2.goodFeaturesToTrack(prev, 400, 0.01, 5, mask=roi_mask(prev.shape, q))
        H = np.eye(3)
        if pts is not None and len(pts) >= 8:
            nxt, st, _ = cv2.calcOpticalFlowPyrLK(prev, cur, pts, None, winSize=(25, 25), maxLevel=4,
                                                  criteria=(cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 40, 0.01))
            # contrôle aller-retour : on ne garde que les points cohérents
            back, st2, _ = cv2.calcOpticalFlowPyrLK(cur, prev, nxt, None, winSize=(25, 25), maxLevel=4)
            fb = np.linalg.norm((back - pts).reshape(-1, 2), axis=1)
            good = (st.ravel() == 1) & (st2.ravel() == 1) & (fb < 1.0)
            a, b = pts[good].reshape(-1, 2), nxt[good].reshape(-1, 2)
            if len(a) >= 8:
                Hm, inl = cv2.findHomography(a, b, cv2.RANSAC, 2.0)
                if Hm is not None:
                    H = Hm
        nq = cv2.perspectiveTransform(q.reshape(-1, 1, 2), H).reshape(-1, 2)
        quads.append(nq.astype(np.float32))
        prev = cur
    return quads

def defocus_screen(img, quad):
    h, w = img.shape[:2]
    m = np.zeros((h, w), np.float32)
    cv2.fillConvexPoly(m, np.round(quad).astype(np.int32), 1.0)
    m = cv2.dilate(m, np.ones((5, 5), np.uint8))           # couvre le bord de la dalle
    f = img.astype(np.float32)
    # convolution normalisée : seule la lumière de l'écran est floutée (pas le mur)
    num = cv2.GaussianBlur(f * m[..., None], (0, 0), BLUR_SIGMA)
    den = cv2.GaussianBlur(m, (0, 0), BLUR_SIGMA)[..., None]
    glow = num / np.maximum(den, 1e-4)
    glow = glow * 0.82                                       # un peu moins lumineux
    soft = cv2.GaussianBlur(m, (0, 0), 1.6)[..., None]       # bord adouci de 1–2 px
    out = f * (1 - soft) + glow * soft
    return np.clip(out, 0, 255).astype(np.uint8)

def main():
    src, dst = sys.argv[1], sys.argv[2]
    debug = sys.argv[sys.argv.index('--debug') + 1] if '--debug' in sys.argv else None
    os.makedirs(dst, exist_ok=True)
    files = sorted(glob.glob(os.path.join(src, '*.png')))
    head = [cv2.imread(f) for f in files[:LAST_FRAME + 1]]
    fwd = track(head[:KEY1 + 1], QUAD0)                  # 0 → 170
    bwd = track(head[KEY1::-1], QUAD1)[::-1]             # 170 → 0, remis dans l'ordre
    tail = track(head[KEY1:], QUAD1)                     # 170 → fin du masque
    quads = [(1 - i / KEY1) * fwd[i] + (i / KEY1) * bwd[i] for i in range(KEY1 + 1)] + tail[1:]
    np.save(os.path.join(dst, 'tv_quads.npy'), np.array(quads))
    thumbs = []
    for i, f in enumerate(files):
        img = cv2.imread(f)
        if i <= LAST_FRAME:
            img = defocus_screen(img, quads[i])
            if debug and i % 6 == 0:
                d = img.copy()
                cv2.polylines(d, [np.round(quads[i]).astype(np.int32)], True, (0, 255, 0), 2)
                cv2.putText(d, str(i), (8, 30), cv2.FONT_HERSHEY_SIMPLEX, 1, (0, 255, 255), 2)
                thumbs.append(cv2.resize(d, (171, 304)))
        cv2.imwrite(os.path.join(dst, os.path.basename(f)), img)
    if debug and thumbs:
        while len(thumbs) % 8:
            thumbs.append(np.zeros_like(thumbs[0]))
        rows = [np.hstack(thumbs[r:r + 8]) for r in range(0, len(thumbs), 8)]
        cv2.imwrite(debug, np.vstack(rows))
    print('masked frames 0..%d of %d' % (LAST_FRAME, len(files)))

if __name__ == '__main__':
    main()
