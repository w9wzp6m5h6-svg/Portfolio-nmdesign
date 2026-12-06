"""Builds the 2.5D relief meshes of the photographed objects (sneakers, pouch, Paint-Boards).

    python3 code/make_reliefs.py

Only one photograph exists of each object, so a true 360° model would mean inventing the hidden
sides. Instead each cut-out keeps its photo as the texture (pixels unchanged) and gets a depth
from its own silhouette: distance to the edge -> rounded profile ("inflation"). Seen within about
±35° of the photo's viewpoint the object has real volume, parallax, self-shadow and reflections;
the camera never goes further round. The decks are rigid boards: flat top, 12 mm thick, kicktails
bent up at both ends.

Writes models/relief_<name>.npz: vertices (m), triangles, uvs.
"""
import os

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
P = os.path.join(ROOT, 'assets', 'prepared')
OUT = os.path.join(ROOT, 'models')
os.makedirs(OUT, exist_ok=True)


def grid_mesh(alpha, step, width_m, zfun):
    """Front surface on a regular grid inside the silhouette, plus a back surface, joined at the rim."""
    h, w = alpha.shape
    ys = np.arange(0, h, step)
    xs = np.arange(0, w, step)
    inside = alpha[np.ix_(ys, xs)] > 0.5
    # keep cells whose 4 corners are inside
    cell = inside[:-1, :-1] & inside[1:, :-1] & inside[:-1, 1:] & inside[1:, 1:]
    used = np.zeros_like(inside)
    used[:-1, :-1] |= cell; used[1:, :-1] |= cell; used[:-1, 1:] |= cell; used[1:, 1:] |= cell
    idx = -np.ones(inside.shape, int)
    idx[used] = np.arange(used.sum())
    gy, gx = np.nonzero(used)
    px, py = xs[gx], ys[gy]
    s = width_m / w
    X = (px - w / 2) * s
    Y = (h / 2 - py) * s
    Zf, Zb = zfun(py, px)
    n = len(X)
    vf = np.stack([X, Y, Zf], 1)
    vb = np.stack([X, Y, Zb], 1)
    uv = np.stack([px / (w - 1), 1 - py / (h - 1)], 1)
    cy, cx = np.nonzero(cell)
    a, b, c, d = idx[cy, cx], idx[cy, cx + 1], idx[cy + 1, cx + 1], idx[cy + 1, cx]
    front = np.concatenate([np.stack([a, d, c], 1), np.stack([a, c, b], 1)])
    back = front[:, ::-1] + n
    # rim: edges of the cell set that belong to one cell only -> quads between front and back
    edges = {}
    for tri in np.stack([a, b, c, d], 1):
        for e0, e1 in ((tri[0], tri[1]), (tri[1], tri[2]), (tri[2], tri[3]), (tri[3], tri[0])):
            k = (min(e0, e1), max(e0, e1))
            edges[k] = None if k in edges else (e0, e1)
    rim = []
    for v in edges.values():
        if v is not None:
            e0, e1 = v
            rim += [(e1, e0, e0 + n), (e1, e0 + n, e1 + n)]
    tris = np.concatenate([front, back, np.array(rim, int).reshape(-1, 3)])
    return np.concatenate([vf, vb]), tris, np.concatenate([uv, uv])


def inflate(name, width_m, depth_m, back_m, step=5, flat=0.22):
    im = Image.open(os.path.join(P, name + '.png')).convert('RGBA')
    alpha = np.asarray(im)[..., 3] / 255.0
    dt = ndimage.distance_transform_edt(alpha > 0.5)
    r = flat * max(alpha.shape)            # beyond this distance from the edge the surface is flat
    u = np.clip(dt / r, 0, 1)
    prof = np.sqrt(1 - (1 - u) ** 2)       # quarter circle: round at the edge, flat inside
    prof = ndimage.gaussian_filter(prof, 2)

    def zf(py, px):
        p = prof[py, px]
        return depth_m * p, -back_m * p
    v, t, uv = grid_mesh(alpha, step, width_m, zf)
    np.savez_compressed(os.path.join(OUT, 'relief_%s.npz' % name), v=v.astype(np.float32), t=t.astype(np.int32), uv=uv.astype(np.float32))
    return len(v), len(t)


def deck(name, length_m=0.80, thick=0.012, kick=0.045, step=4):
    im = Image.open(os.path.join(P, name + '.png')).convert('RGBA')
    alpha = np.asarray(im)[..., 3] / 255.0
    h, w = alpha.shape

    def zf(py, px):
        x = np.abs(px / (w - 1) * 2 - 1)            # 0 centre, 1 tip
        bend = np.clip((x - 0.72) / 0.28, 0, 1) ** 2 * kick
        conc = 0.004 * (1 - ((py / (h - 1)) * 2 - 1) ** 2)   # slight concave across the width
        z = bend - conc
        return z, z - thick
    v, t, uv = grid_mesh(alpha, step, length_m, zf)
    np.savez_compressed(os.path.join(OUT, 'relief_%s.npz' % name), v=v.astype(np.float32), t=t.astype(np.int32), uv=uv.astype(np.float32))
    return len(v), len(t)


if __name__ == '__main__':
    # sizes: an AF1 is ~0.30 m long; the gold one is photographed from above the toe (0.30 m tall in frame)
    print('af1 cartoon', inflate('sneaker_af1_cartoon', 0.33, 0.055, 0.030))
    print('af1 gold', inflate('sneaker_af1_gold', 0.245, 0.06, 0.035))
    print('pouch', inflate('pouch_scarface', 0.34, 0.018, 0.012, flat=0.08))
    for k in range(1, 6):
        print('deck', k, deck('board_%02d' % k))
