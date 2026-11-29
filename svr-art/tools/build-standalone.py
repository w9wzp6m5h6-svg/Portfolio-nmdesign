#!/usr/bin/env python3
"""SVR ART — one-file build.

Packs the whole site (HTML, CSS, JS, fonts, images, the clip) into a single
self-contained HTML file that opens anywhere, even straight from a phone or a
mail attachment, with no server:

    python3 svr-art/tools/build-standalone.py [output.html]

Each asset is embedded once (base64) and resolved at load time, so a picture used
in several places does not weigh several times. The clip is embedded as MP4 only
(H.264 plays in every browser).
"""
import base64
import mimetypes
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.normpath(os.path.join(HERE, '..'))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(SITE, 'dist', 'svr-art.html')

mimetypes.add_type('image/webp', '.webp')
mimetypes.add_type('font/woff2', '.woff2')
mimetypes.add_type('video/mp4', '.mp4')


def read(path):
    with open(os.path.join(SITE, path), encoding='utf-8') as fh:
        return fh.read()


def data_uri(path):
    with open(os.path.join(SITE, path), 'rb') as fh:
        raw = fh.read()
    mime = mimetypes.guess_type(path)[0] or 'application/octet-stream'
    return 'data:%s;base64,%s' % (mime, base64.b64encode(raw).decode('ascii'))


html = read('index.html')
css = read('assets/css/style.css')

# CSS: fonts and textures, inline (each is used once)
css = re.sub(r"url\('\.\./(fonts|img)/([^']+)'\)", lambda m: "url('%s')" % data_uri('assets/%s/%s' % (m.group(1), m.group(2))), css)

# JS, in the same order as the page loads them
scripts = re.findall(r'<script src="(assets/js/[^"]+)" defer></script>', html)
js = {s: read(s) for s in scripts}
js['assets/js/clip.js'] = js['assets/js/clip.js'] \
    .replace("video.poster = 'assets/video/svr-clip-' + name + '.webp';", "video.poster = __R('assets/video/svr-clip-' + name + '.webp');") \
    .replace("video.src = 'assets/video/svr-clip-' + name + (canWebm ? '.webm' : '.mp4');", "video.src = __R('assets/video/svr-clip-' + name + '.mp4');")
for name in ('wide', 'tall'):
    assert "__R('assets/video/svr-clip-' + name" in js['assets/js/clip.js']

# HTML: drop preloads, external stylesheet and script tags, <source> (the clip is set by JS)
html = re.sub(r'\s*<link rel="preload"[^>]*>', '', html)
html = html.replace('<link rel="stylesheet" href="assets/css/style.css">', '<style>\n' + css + '\n</style>')
html = re.sub(r'\s*<script src="assets/js/[^"]+" defer></script>', '', html)
html = re.sub(r'\s*<source src="assets/video/[^"]+" type="[^"]+">', '', html)
html = html.replace('href="assets/img/favicon.svg"', 'href="%s"' % data_uri('assets/img/favicon.svg'))
html = re.sub(r'\s(srcset|sizes)="[^"]*"', '', html)            # one source per image: the largest is in src
html = html.replace('<meta property="og:image" content="assets/video/svr-clip-wide.webp">', '')

# Every remaining asset path becomes a key, resolved once at load
assets = set(re.findall(r'assets/(?:img|video)/[\w\-.]+\.(?:webp|png|svg|mp4)', html))
assets |= {'assets/video/svr-clip-%s.%s' % (n, e) for n in ('wide', 'tall') for e in ('mp4', 'webp')}
html = re.sub(r'\s(src|poster)="(assets/[^"]+)"', r' data-a-\1="\2"', html)

registry = '{' + ','.join('"%s":"%s"' % (a, data_uri(a)) for a in sorted(assets)) + '}'
boot = """<script>
window.__A = %s;
window.__R = function (p) { return window.__A[p] || p; };
(function () {
  ['src', 'poster'].forEach(function (k) {
    document.querySelectorAll('[data-a-' + k + ']').forEach(function (el) {
      el.setAttribute(k, __R(el.getAttribute('data-a-' + k)));
      el.removeAttribute('data-a-' + k);
    });
  });
  ['data-src', 'data-preview'].forEach(function (k) {
    document.querySelectorAll('[' + k + '^="assets/"]').forEach(function (el) { el.setAttribute(k, __R(el.getAttribute(k))); });
  });
})();
</script>""" % registry

body_end = boot + ''.join('\n<script>\n%s\n</script>' % js[s] for s in scripts) + '\n</body>'
html = html.replace('</body>', body_end, 1)

os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
with open(OUT, 'w', encoding='utf-8') as fh:
    fh.write(html)
left = re.findall(r'(?<![-\w])(?:src|href|poster)="assets/[^"]+"', html)
print('%s  %.1f MB  (%d embedded assets, unresolved refs: %d)' % (OUT, os.path.getsize(OUT) / 1e6, len(assets), len(left)))
