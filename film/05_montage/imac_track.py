"""
Act 1 — suivi de l'écran de l'iMac (remplacement d'écran).

Dans les rushes, l'iMac affiche un tableau Pinterest : des images de tiers.
On suit la dalle (homographie sur la texture de la page, statique, et sur le
cadre noir) pour y incruster un moodboard composé uniquement des réalisations
de Noah. Ancre manuelle sur l'image 270, suivi dans les deux sens.

    python3 -I film/05_montage/imac_track.py <frames_dir> <out.npy> [--debug sheet.png]
"""
import sys, glob, os, json
import numpy as np
import cv2

FIRST, ANCHOR, LAST = 232, 270, 334
QUAD_A = np.float32([[111, 279], [409, 265], [406, 432], [114, 464]])

def roi(shape, quad, pad=14):
    m = np.zeros(shape[:2], np.uint8)
    cv2.fillConvexPoly(m, np.round(quad).astype(np.int32), 255)
    return cv2.dilate(m, np.ones((pad * 2 + 1, pad * 2 + 1), np.uint8))

def step(prev, cur, quad):
    pts = cv2.goodFeaturesToTrack(prev, 600, 0.008, 5, mask=roi(prev.shape, quad))
    if pts is None or len(pts) < 10:
        return quad
    nxt, st, _ = cv2.calcOpticalFlowPyrLK(prev, cur, pts, None, winSize=(31, 31), maxLevel=5,
                                          criteria=(cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 50, 0.01))
    back, st2, _ = cv2.calcOpticalFlowPyrLK(cur, prev, nxt, None, winSize=(31, 31), maxLevel=5)
    fb = np.linalg.norm((back - pts).reshape(-1, 2), axis=1)
    ok = (st.ravel() == 1) & (st2.ravel() == 1) & (fb < 1.2)
    if ok.sum() < 10:
        return quad
    H, _ = cv2.findHomography(pts[ok], nxt[ok], cv2.RANSAC, 2.0)
    if H is None:
        return quad
    return cv2.perspectiveTransform(quad.reshape(-1, 1, 2), H).reshape(-1, 2).astype(np.float32)

def main():
    src, out = sys.argv[1], sys.argv[2]
    debug = sys.argv[sys.argv.index('--debug') + 1] if '--debug' in sys.argv else None
    files = sorted(glob.glob(os.path.join(src, '*.png')))
    gray = {i: cv2.cvtColor(cv2.imread(files[i]), cv2.COLOR_BGR2GRAY) for i in range(FIRST, LAST + 1)}
    quads = {ANCHOR: QUAD_A}
    for i in range(ANCHOR + 1, LAST + 1):
        quads[i] = step(gray[i - 1], gray[i], quads[i - 1])
    for i in range(ANCHOR - 1, FIRST - 1, -1):
        quads[i] = step(gray[i + 1], gray[i], quads[i + 1])
    arr = np.full((len(files), 4, 2), np.nan, np.float32)
    for i, q in quads.items():
        arr[i] = q
    np.save(out, arr)
    # même suivi, à l'échelle 1080 px, pour le compositeur (transition.js)
    k = 1080 / gray[FIRST].shape[1]
    js = [None if np.isnan(q).any() else [[round(float(x) * k, 2), round(float(y) * k, 2)] for x, y in q] for q in arr]
    with open(os.path.splitext(out)[0] + '.json', 'w') as f:
        json.dump(js, f)
    if debug:
        th = []
        for i in range(FIRST, LAST + 1, 3):
            d = cv2.imread(files[i])
            cv2.polylines(d, [np.round(quads[i]).astype(np.int32)], True, (0, 255, 0), 2)
            cv2.putText(d, str(i), (8, 30), cv2.FONT_HERSHEY_SIMPLEX, 1, (0, 255, 255), 2)
            th.append(cv2.resize(d, (171, 304)))
        while len(th) % 8:
            th.append(np.zeros_like(th[0]))
        cv2.imwrite(debug, np.vstack([np.hstack(th[r:r + 8]) for r in range(0, len(th), 8)]))
    print('tracked iMac screen on frames', FIRST, '..', LAST)

if __name__ == '__main__':
    main()
