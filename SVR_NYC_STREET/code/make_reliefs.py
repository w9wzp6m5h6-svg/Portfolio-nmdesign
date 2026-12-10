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


def signed_distance(alpha):
    """Signed distance to the silhouette in pixels (> 0 inside), sub-pixel near the edge."""
    a = ndimage.gaussian_filter(alpha.astype(np.float64), 0.8)
    inside = a > 0.5
    sdf = np.where(inside, ndimage.distance_transform_edt(inside) - 0.5,
                   0.5 - ndimage.distance_transform_edt(~inside))
    gy, gx = np.gradient(a)
    g = np.hypot(gx, gy)
    sub = (a - 0.5) / np.maximum(g, 1e-3)
    sdf = np.where((np.abs(sdf) < 1.5) & (g > 0.05), np.clip(sub, -1.5, 1.5), sdf)
    return ndimage.gaussian_filter(sdf, 0.7)


def grid_mesh(alpha, step, width_m, zfun):
    """Front surface on a regular grid strictly inside the silhouette, plus a back surface. Each rim
    vertex of the grid is projected onto the silhouette itself (sub-pixel) and the gap is closed by a
    ring of quads shared by front and back: the outline is the photo's contour, never a staircase,
    and the ring cannot fold because every grid vertex is inside and moves outwards along the normal."""
    h, w = alpha.shape
    sdf = signed_distance(alpha)
    ys = np.arange(0, h, step)
    xs = np.arange(0, w, step)
    inside = sdf[np.ix_(ys, xs)] > 0.35
    cell = inside[:-1, :-1] & inside[1:, :-1] & inside[:-1, 1:] & inside[1:, 1:]
    used = np.zeros_like(inside)
    used[:-1, :-1] |= cell; used[1:, :-1] |= cell; used[:-1, 1:] |= cell; used[1:, 1:] |= cell
    idx = -np.ones(inside.shape, int)
    idx[used] = np.arange(used.sum())
    gy, gx = np.nonzero(used)
    py, px = ys[gy].astype(np.float64), xs[gx].astype(np.float64)
    n = len(px)
    cy, cx = np.nonzero(cell)
    a, b, c, d = idx[cy, cx], idx[cy, cx + 1], idx[cy + 1, cx + 1], idx[cy + 1, cx]
    front = np.concatenate([np.stack([a, d, c], 1), np.stack([a, c, b], 1)])
    edges = {}
    for q in np.stack([a, b, c, d], 1):
        for e0, e1 in ((q[0], q[1]), (q[1], q[2]), (q[2], q[3]), (q[3], q[0])):
            k = (min(e0, e1), max(e0, e1))
            edges[k] = None if k in edges else (e0, e1)
    rim_e = np.array([v for v in edges.values() if v is not None], int)
    rim_v = np.unique(rim_e.ravel())
    # ring vertices: rim vertices projected onto the contour, p <- p - sdf(p) * grad/|grad|
    gsy, gsx = np.gradient(sdf)
    ry, rx = py[rim_v].copy(), px[rim_v].copy()
    for _ in range(6):
        co = [ry, rx]
        s_ = ndimage.map_coordinates(sdf, co, order=1, mode='nearest')
        ny = ndimage.map_coordinates(gsy, co, order=1, mode='nearest')
        nx = ndimage.map_coordinates(gsx, co, order=1, mode='nearest')
        g = np.maximum(np.hypot(ny, nx), 1e-6)
        mv = np.clip(s_, -step, 2.0 * step)
        ry = np.clip(ry - mv * ny / g, 0, h - 1)
        rx = np.clip(rx - mv * nx / g, 0, w - 1)
    m = len(rim_v)
    ring = -np.ones(n, int)
    ring[rim_v] = 2 * n + np.arange(m)
    s = width_m / w
    Zf, Zb = zfun(py, px)
    Zrf, Zrb = zfun(ry, rx)
    vf = np.stack([(px - w / 2) * s, (h / 2 - py) * s, Zf], 1)
    vb = np.stack([(px - w / 2) * s, (h / 2 - py) * s, Zb], 1)
    vr = np.stack([(rx - w / 2) * s, (h / 2 - ry) * s, 0.5 * (Zrf + Zrb)], 1)
    uv = np.stack([px / (w - 1), 1 - py / (h - 1)], 1)
    uvr = np.stack([rx / (w - 1), 1 - ry / (h - 1)], 1)
    back = front[:, ::-1] + n
    e0, e1 = rim_e[:, 0], rim_e[:, 1]
    r0, r1 = ring[e0], ring[e1]
    # same winding as the grid cells: loop (e1, e0, r0, r1) -> triangles (e1, r1, r0), (e1, r0, e0)
    ring_f = np.concatenate([np.stack([e1, r1, r0], 1), np.stack([e1, r0, e0], 1)])
    ring_b = np.concatenate([np.stack([e1 + n, r0, r1], 1), np.stack([e1 + n, e0 + n, r0], 1)])
    tris = np.concatenate([front, back, ring_f, ring_b])
    return np.concatenate([vf, vb, vr]), tris, np.concatenate([uv, uv, uvr])


def edge_texture(name):
    """Colour of the cut-out extended past its edge (nearest opaque pixel), so the contour never
    picks up the white of the original background. Pixels of the object itself are unchanged."""
    im = np.asarray(Image.open(os.path.join(P, name + '.png')).convert('RGBA')).copy()
    solid = im[..., 3] >= 250
    _, (iy, ix) = ndimage.distance_transform_edt(~solid, return_indices=True)
    rgb = im[..., :3][iy, ix]
    rgb[solid] = im[..., :3][solid]
    Image.fromarray(np.dstack([rgb, im[..., 3]])).save(os.path.join(P, name + '_edge.png'))


def inflate(name, width_m, depth_m, back_m, step=3, flat=0.22):
    im = Image.open(os.path.join(P, name + '.png')).convert('RGBA')
    alpha = np.asarray(im)[..., 3] / 255.0
    dt = ndimage.distance_transform_edt(alpha > 0.5)
    r = flat * max(alpha.shape)            # beyond this distance from the edge the surface is flat
    u = np.clip(dt / r, 0, 1)
    prof = np.sqrt(1 - (1 - u) ** 2)       # quarter circle: round at the edge, flat inside
    prof = ndimage.gaussian_filter(prof, 3)

    def zf(py, px):
        p = ndimage.map_coordinates(prof, [py, px], order=1, mode='nearest')
        return depth_m * p, -back_m * p
    v, t, uv = grid_mesh(alpha, step, width_m, zf)
    edge_texture(name)
    np.savez_compressed(os.path.join(OUT, 'relief_%s.npz' % name), v=v.astype(np.float32), t=t.astype(np.int32), uv=uv.astype(np.float32))
    return len(v), len(t)


def deck(name, length_m=0.80, thick=0.012, kick=0.045, step=3):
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
    edge_texture(name)
    np.savez_compressed(os.path.join(OUT, 'relief_%s.npz' % name), v=v.astype(np.float32), t=t.astype(np.int32), uv=uv.astype(np.float32))
    return len(v), len(t)


if __name__ == '__main__':
    import sys
    if 'v3' in sys.argv:          # the Sasuke AF1 (reference of 2026-12), leveled side view, 0.32 m long
        print('af1 sasuke', inflate('sneaker_af1_sasuke', 0.32, 0.055, 0.030))
        sys.exit()
    # sizes: an AF1 is ~0.30 m long; the gold one is photographed from above the toe (0.30 m tall in frame)
    print('af1 cartoon', inflate('sneaker_af1_cartoon', 0.33, 0.055, 0.030))
    print('af1 gold', inflate('sneaker_af1_gold', 0.245, 0.06, 0.035))
    print('pouch', inflate('pouch_scarface', 0.34, 0.018, 0.012, flat=0.08))
    for k in range(1, 6):
        print('deck', k, deck('board_%02d' % k))
