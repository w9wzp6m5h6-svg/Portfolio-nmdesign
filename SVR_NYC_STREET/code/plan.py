"""The film's timing, in seconds of the final film. Every value derives from the musical grid of the
ORIGINAL New York soundtrack (109.96 BPM, bar = 2.18268 s, first downbeat at 1.4971 s).

Imported by build_music.py, the Blender scene (scenes/street.py) and the compositor (compose.py).
"""
FPS = 30
BEAT = 0.54567
BAR = 4 * BEAT                      # 2.18268
PICKUP = 1.4971                     # the track starts 2.74 beats before its first downbeat


def B(n, beat=0.0):
    """Film time of downbeat n (0 = first downbeat of the music), plus `beat` beats."""
    return PICKUP + n * BAR + beat * BEAT


N_BARS = 19                         # pickup + 19 bars + the final hit
END_MUSIC = B(19) + 0.437           # the original recording stops dead 0.437 s after its last downbeat
DURATION = 44.0                     # signature held 0.6 s after the music

# ---- the film ----------------------------------------------------------------------------------
SECTIONS = [
    ('NEW YORK — real footage', 0.0, B(3)),
    ('STREET → SNEAKER STORE', B(3), B(5)),
    ('SNEAKERS', B(5), B(7)),
    ('STREET → GALLERY', B(7), B(8)),
    ('GALLERY — paintings', B(8), B(13)),
    ('PAINT-BOARDS', B(13), B(16)),
    ('SITE', B(16), B(18)),
    ('SIGNATURE', B(18), DURATION),
]

# Real footage edit (source = frame numbers in footage/New_York_SANS_INTERFACE_790x512_30fps.mov).
# 'tri' = three 16:9 bands stacked in the vertical frame (native scale x1.37); 'full' = vertical crop
# (x3.75: soft, kept short); cx = horizontal centre of the crop in source pixels.
def R(a, b, skip=()):
    return [f for f in range(a, b) if f not in skip]


NY = [
    dict(t=0.0, band=0, src=R(375, 397), mode='tri'),           # sunset skyline
    dict(t=B(0, -2), band=1, src=R(113, 129), mode='tri'),      # Brooklyn Bridge from the park
    dict(t=B(0, -1), band=2, src=R(17, 31), mode='tri'),        # skyline through the ferry window
    dict(t=B(0), src=R(244, 261), cx=480),                      # Empire State, low angle
    dict(t=B(0, 1), src=R(46, 62), cx=470),                     # street-sign pole
    dict(t=B(0, 2), src=R(357, 375), cx=390),                   # traffic light, glass tower
    dict(t=B(0, 3), src=R(399, 413), cx=330),                   # towers and trees (414: the original's wipe, unused)
    dict(t=B(1), src=R(425, 440), cx=405),                      # Manhattan Bridge between brick buildings
    dict(t=B(1, 1), src=R(149, 163), cx=500),                   # flag on a facade
    dict(t=B(1, 2), src=R(31, 46, skip=(41,)), cx=560),         # yellow cab, Vanderbilt Ave (41: flash frame)
    dict(t=B(1, 3), src=R(330, 344), cx=420),                   # Times Square
    dict(t=B(2), src=R(163, 180), cx=395),                      # above Manhattan
    dict(t=B(2, 1), src=R(415, 423), cx=420, freeze_flash=True),  # a street, a crossing: photo freeze
    dict(t=B(2, 2), src=R(440, 464), cx=300, whip=True),        # brownstones, low angle -> whip tilt -> 3D
]
# Mastering (V2): the same edit, shot for shot, on 4K vertical sources (Pexels License, 2160 x 3840,
# footage/pexels_4k/, list and licence in docs/LICENCES_NY_4K.md). clip = Pexels id, inp = in-point (s);
# frames are read one source frame per film frame (24 fps clips play 1.25x: no frame invented).
# Tri bands: cy = vertical centre of the 16:9 band in the source (fraction of its height).
NY4K = [
    dict(t=0.0, band=0, clip='33579491', inp=1.2, cy=0.60, mode='tri'),          # sunset skyline
    dict(t=B(0, -2), band=1, clip='34737123', inp=1.0, cy=0.38, mode='tri'),     # Brooklyn Bridge, trees
    dict(t=B(0, -1), band=2, clip='12459866', inp=20.0, cy=0.43, mode='tri'),    # skyline from the ferry
    dict(t=B(0), clip='5825782', inp=3.0),                       # Empire State, low angle
    dict(t=B(0, 1), clip='35909404', inp=0.8),                   # street signs, ONE WAY
    dict(t=B(0, 2), clip='13801266', inp=3.0),                   # traffic light, Wall St
    dict(t=B(0, 3), clip='7065829', inp=3.0),                    # towers, low angle
    dict(t=B(1), clip='36233953', inp=2.0),                      # Manhattan Bridge
    dict(t=B(1, 1), clip='28994406', inp=2.5),                   # flag on a facade
    dict(t=B(1, 2), clip='5834627', inp=3.0),                    # yellow cabs
    dict(t=B(1, 3), clip='40154596', inp=6.0),                   # Times Square
    dict(t=B(2), clip='34155868', inp=12.0),                     # above Manhattan
    dict(t=B(2, 1), clip='37692145', inp=6.3, nfr=8, freeze_flash=True),   # a crossing (cyclist): photo freeze
    dict(t=B(2, 2), clip='5827627', inp=4.0, whip=True),         # brownstone -> whip tilt -> 3D
]
MATCH_CUT = 7.72                    # real brownstones (whip tilt) -> 3D street, same move, 2-frame mix

# 3D shots (Blender cameras). Each is rendered a little beyond its cut for the transitions.
SHOTS = {
    'SH1': (7.70, B(7, 0.35)),       # tilt down into the street, glide, through the window, sneakers
    'SH2': (B(7) - 0.15, B(16, 1.2)),  # whip back to the street, gallery, paintings, boards, screen
}
WHIP_OUT = B(7)                     # whip pan out of the store, on the downbeat
GALLERY_DOOR = B(7, 3)              # the camera crosses the gallery threshold (music muffled)
GALLERY_OPEN = B(8)                 # ... and opens again on the downbeat: first painting
SCREEN_IN = B(16)                   # the camera enters the screen: the site
SIGN_IN = B(18)
FINAL_HIT = B(19)


def as_dict():
    return dict(fps=FPS, beat=BEAT, bar=BAR, pickup=PICKUP, duration=DURATION, end_music=END_MUSIC,
                downbeats=[round(B(n), 4) for n in range(N_BARS + 1)],
                sections=[dict(name=n, start=round(a, 3), end=round(b, 3)) for n, a, b in SECTIONS],
                ny=NY, match_cut=MATCH_CUT, shots=SHOTS, whip_out=WHIP_OUT, gallery_door=GALLERY_DOOR,
                gallery_open=GALLERY_OPEN, screen_in=SCREEN_IN, sign_in=SIGN_IN, final_hit=FINAL_HIT)


if __name__ == '__main__':
    import json, os
    d = as_dict()
    json.dump(d, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'film_plan.json'), 'w'), indent=1)
    for s in d['sections']:
        print('%6.2f – %6.2f  %s' % (s['start'], s['end'], s['name']))
