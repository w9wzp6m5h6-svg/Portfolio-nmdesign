import os

CODE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(CODE, '..', '..', '..'))       # SVR_REEL_CAMPAIGN/
SOURCES = os.path.join(ROOT, '01_SOURCES')
ASSETS = os.path.join(ROOT, '02_ASSETS')
DA = os.path.join(ROOT, '03_DIRECTION_ARTISTIQUE')
SCENES = os.path.join(ROOT, '04_SCENES')
MOTION = os.path.join(ROOT, '05_MOTION_DESIGN')
RENDERS = os.path.join(ROOT, '06_RENDERS')
PROJECT = os.path.join(ROOT, '07_PROJECT')
CONFIG = os.path.join(PROJECT, 'Configuration', 'timeline.json')

SEL = os.path.join(ASSETS, 'Images_selectionnees')
TYPE = os.path.join(ASSETS, 'Typographies')
FONT_DISPLAY = os.path.join(TYPE, 'Archivo-Condensed62-W850.woff')
FONT_TEXT = os.path.join(TYPE, 'Archivo-W500.woff')
FONT_MONO = os.path.join(TYPE, 'GeistMono-W500.woff')
FONT_MONO_B = os.path.join(TYPE, 'GeistMono-W600.woff')
FONT_SERIF = os.path.join(TYPE, 'BodoniModa-Italic-Opsz96.woff')
INK = os.path.join(ASSETS, 'Textures', 'ink-mask.webp')
LOGO_LETTERS = os.path.join(SOURCES, 'Logos', 'svr-logo-letters.webp')
