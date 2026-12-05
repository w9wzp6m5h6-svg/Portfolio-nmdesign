"""The edit — 12 blocks of 2 bars, every shot placed in beats of its block (0–8).

Beats are mapped onto the beats DETECTED in the track (clip.music), not onto a fixed tempo:
a shot that starts on beat 4 of block 05 starts on the third bar's detected downbeat.

Rush shot keys
  id        Mixkit id (02_RUSHES/LICENCES.json)      src   in-point in the source, seconds
  layout    'full' (vertical, fills the frame) | 'band' (2.39:1 band across the frame — for 720p sources)
  c0, c1    crop centre (x, y) as fractions of the source frame, start → end   (camera pan)
  z0, z1    zoom: 1 = the largest vertical (or band) crop of the source; >1 = tighter (camera push)
  grade     'mono' | 'mono_red' (monochrome, signal reds kept) | 'warm' (light grade, wood/skin kept)
  speed     always 'conform': each output frame is the next native source frame (no duplicate, no blend)
Art shot keys: fn = name of a function in clip.art, plus its parameters.
"""

BLOCKS = [
    dict(n=1, name='INTRO', label='01 / INTRO', shots=[
        dict(b0=0, b1=4, kind='rush', id='41160', src=0.4, c0=(0.62, 0.5), c1=(0.6, 0.48), z0=1.0, z1=1.12,
             grade='mono_red', note='City at night, neon — slow push', smoke=0.7),
        dict(b0=4, b1=8, kind='rush', id='50951', src=4.0, c0=(0.55, 0.5), c1=(0.55, 0.48), z0=1.0, z1=1.18,
             grade='mono', overlay='svr_title', note='Real smoke, red line, SVR rises letter by letter'),
    ]),
    dict(n=2, name='LIFESTYLE', label='02 / LIFESTYLE', shots=[
        dict(b0=0, b1=3.5, kind='rush', id='1235', src=4.0, c0=(0.5, 0.5), c1=(0.5, 0.47), z0=1.0, z1=1.08,
             grade='mono', note='Silhouette in the dark, glasses on (anonymous)'),
        dict(b0=3.5, b1=6, kind='rush', id='3528', src=5.0, c0=(0.5, 0.62), c1=(0.47, 0.62), z0=1.35, z1=1.42,
             grade='mono', note='Sneakers on the pavement'),
        dict(b0=6, b1=8, kind='rush', id='4893', src=1.2, c0=(0.52, 0.55), c1=(0.52, 0.55), z0=1.0, z1=1.06,
             grade='mono', note='Footsteps — 29.97 fps conformed to 24 = real 1.25x slow motion'),
    ]),
    dict(n=3, name='CITY CULTURE', label='03 / CITY', shots=[
        dict(b0=0, b1=2, kind='rush', id='50989', src=6.0, c0=(0.5, 0.5), c1=(0.5, 0.5), z0=1.0, z1=1.1,
             grade='mono_red', note='Drive through the night, light streaks'),
        dict(b0=2, b1=4, kind='rush', id='4331', src=6.1, c0=(0.42, 0.55), c1=(0.5, 0.55), z0=1.0, z1=1.04,
             grade='mono_red', note='Rain, reflections on the asphalt'),
        dict(b0=4, b1=5, kind='rush', id='1622', src=4.0, c0=(0.6, 0.5), c1=(0.6, 0.5), z0=1.0, z1=1.05,
             grade='mono', note='Train arriving'),
        dict(b0=5, b1=6, kind='rush', id='2026', src=8.5, c0=(0.6, 0.55), c1=(0.6, 0.55), z0=1.05, z1=1.12,
             grade='mono', note='Tunnel exit'),
        dict(b0=6, b1=8, kind='rush', id='22646', src=1.6, layout='band', c0=(0.5, 0.55), c1=(0.5, 0.55), z0=1.0, z1=1.05,
             grade='mono', note='Crossing a wet road at night (720p → band)', word='STREET'),
    ]),
    dict(n=4, name='STUDIO', label='04 / STUDIO', shots=[
        dict(b0=0, b1=2, kind='rush', id='2374', src=6.6, c0=(0.5, 0.5), c1=(0.5, 0.5), z0=1.0, z1=1.12,
             grade='mono', note='The lens opens — preparation (no brand in frame)'),
        dict(b0=2, b1=4.5, kind='rush', id='44074', src=5.0, c0=(0.38, 0.6), c1=(0.42, 0.6), z0=1.0, z1=1.08,
             grade='mono_red', note='Hands on the keyboard, red light'),
        dict(b0=4.5, b1=8, kind='art', fn='studio_screen', note="SVR's real studio: push into the designs on screen"),
    ]),
    dict(n=5, name='PROCESS', label='05 / PROCESS', shots=[
        dict(b0=0, b1=2, kind='rush', id='5197', src=1.0, c0=(0.55, 0.45), c1=(0.52, 0.48), z0=1.0, z1=1.08,
             grade='mono', note='DROP — hand and brush: the work starts with the beat'),
        dict(b0=2, b1=4, kind='rush', id='43444', src=9.0, c0=(0.6, 0.45), c1=(0.6, 0.45), z0=1.0, z1=1.05,
             grade='mono', note='Painting under the lamp'),
        dict(b0=4, b1=5, kind='rush', id='40310', src=2.0, c0=(0.55, 0.45), c1=(0.53, 0.45), z0=1.05, z1=1.12,
             grade='mono', note='Brush stroke, detail'),
        dict(b0=5, b1=6, kind='rush', id='3827', src=3.0, c0=(0.5, 0.5), c1=(0.5, 0.47), z0=1.0, z1=1.04,
             grade='warm', note='Wood grain'),
        dict(b0=6, b1=8, kind='art', fn='board_wood', note="SVR's Paint-Board: raw wood under raking light", word='BY HAND'),
    ]),
    dict(n=6, name='PORTRAIT', label='06 / PORTRAIT', shots=[
        dict(b0=0, b1=3, kind='art', fn='portrait_orbit', note='The real portrait on sheet music, slow 3D orbit'),
        dict(b0=3, b1=4.5, kind='art', fn='portrait_cu', which='face', note='Macro: the face, smoke'),
        dict(b0=4.5, b1=5.5, kind='art', fn='portrait_cu', which='fists', note='Macro: fists, cigarette'),
        dict(b0=5.5, b1=6.25, kind='art', fn='portrait_cu', which='watch', note='Macro: the watch'),
        dict(b0=6.25, b1=8, kind='art', fn='portrait_paper', note='The score: ARPÈGES — rack focus'),
    ]),
    dict(n=7, name='PAINT-BOARD', label='07 / PAINT-BOARD', shots=[
        dict(b0=0, b1=3, kind='art', fn='board_orbit', key='B1', note='Orbit around the gold-grills board'),
        dict(b0=3, b1=4, kind='art', fn='board_macro', key='B1F', note='Macro: grills'),
        dict(b0=4, b1=6, kind='art', fn='board_rack', key='B3', numeral='04', from_right=True, title='TONGUE, HAND, HAIR'),
        dict(b0=6, b1=8, kind='art', fn='board_rack', key='B4', numeral='05', from_right=False, title='PROFILE, CIGARETTE'),
    ]),
    dict(n=8, name='URBAN OBJECT', label='08 / URBAN', shots=[
        dict(b0=0, b1=2, kind='rush', id='21420', src=9.0, layout='band', c0=(0.45, 0.6), c1=(0.5, 0.6), z0=1.0, z1=1.04,
             grade='mono', note='Skate decks on the street (30 fps → real slow motion)'),
        dict(b0=2, b1=5, kind='rush', id='1364', src=4.5, c0=(0.5, 0.5), c1=(0.5, 0.5), z0=1.0, z1=1.1,
             grade='mono', note='Top shot, half-pipe — native vertical 4K', word='CULTURE'),
        dict(b0=5, b1=6.5, kind='rush', id='4568', src=8.2, c0=(0.62, 0.5), c1=(0.6, 0.5), z0=1.0, z1=1.05,
             grade='mono', note='Skaters, graffiti tunnel'),
        dict(b0=6.5, b1=8, kind='art', fn='board_rack', key='B2', numeral='03', from_right=True,
             title='SUNGLASSES, GOLD TEETH', note='Match cut: the deck on the street → the painted deck'),
    ]),
    dict(n=9, name='EXHIBITION', label='09 / EXHIBITION', shots=[
        dict(b0=0, b1=2, kind='rush', id='20841', src=0.5, layout='band', c0=(0.5, 0.5), c1=(0.52, 0.5), z0=1.0, z1=1.05,
             grade='mono', note='Silhouette facing paintings (720p → band)'),
        dict(b0=2, b1=4, kind='rush', id='46425', src=9.0, layout='band', c0=(0.45, 0.5), c1=(0.47, 0.5), z0=1.0, z1=1.03,
             grade='mono', note='Gallery visit — 50 fps conformed to 24 = real 2x slow motion'),
        dict(b0=4, b1=5, kind='art', fn='expo_lights', note='SVR exhibition: the spotlights come on'),
        dict(b0=5, b1=8, kind='art', fn='expo_travel', note='Lateral travelling along the black walls', word='BLACK WALLS.'),
    ]),
    dict(n=10, name='ARTWORK', label='10 / ARTWORK', shots=[
        dict(b0=0, b1=3, kind='art', fn='expo_approach', note='Approach: the big canvas on sheet music'),
        dict(b0=3, b1=5, kind='art', fn='expo_boards', note='The boards on the wall'),
        dict(b0=5, b1=8, kind='art', fn='portrait_whole', note='The painting, whole, light sweep'),
    ]),
    dict(n=11, name='FINAL BUILD-UP', label='11 / SVR', shots='montage'),
    dict(n=12, name='SIGNATURE', label='', shots=[
        dict(b0=0, b1=8, kind='art', fn='signature', note='Paper, SVR ART logo, ART — FR, NM DESIGN × SVR'),
    ]),
]

# Block 11: micro-cuts on the detected accents (kicks and snares), in this order.
MONTAGE = [
    dict(kind='rush', id='2374', src=2.4, c0=(0.5, 0.5), z0=1.2, grade='mono', note='Shutter'),
    dict(kind='art', fn='still', key='P', cx=540, cy=470, h=540, note='Smoke at the lips'),
    dict(kind='rush', id='50989', src=9.0, c0=(0.5, 0.5), z0=1.1, grade='mono_red', note='Light streaks'),
    dict(kind='art', fn='word', word='FACES', bg='signal'),
    dict(kind='art', fn='still', key='B1F', cx=445, cy=118, h=640, note='Gold grills'),
    dict(kind='rush', id='5197', src=6.0, c0=(0.55, 0.45), z0=1.15, grade='mono', note='Brush'),
    dict(kind='art', fn='word', word='THE STREET', bg='paper'),
    dict(kind='rush', id='1364', src=12.0, c0=(0.5, 0.5), z0=1.2, grade='mono', note='Half-pipe'),
    dict(kind='art', fn='still', key='EX', cx=467, cy=905, h=900, note='Exhibition'),
    dict(kind='art', fn='word', word='ALREADY', bg='coal'),
    dict(kind='rush', id='44687', src=10.0, c0=(0.6, 0.5), z0=1.0, grade='mono_red', note='Red lights'),
    dict(kind='art', fn='still', key='B3F', cx=430, cy=125, h=640, note='Tongue'),
    dict(kind='art', fn='word', word='KNOWS.', bg='signal'),
    dict(kind='art', fn='still', key='P', cx=436, cy=551, h=1862, note='The painting, whole'),
]
