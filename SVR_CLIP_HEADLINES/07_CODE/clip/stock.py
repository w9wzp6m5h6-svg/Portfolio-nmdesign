"""Stock search on Mixkit (Stock Video Free License only), with source URL and license kept per clip.

    python3 -m clip.stock search          # candidates + 360p previews + contact sheets
    python3 -m clip.stock fetch ID ...    # verify license on the item page, download the best resolution

Only items whose page declares https://mixkit.co/license/#videoFree are downloaded
(the Restricted license forbids advertising and commercial projects).
"""
import json
import os
import re
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
RUSH = os.path.join(ROOT, '02_RUSHES')
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
QUERIES = {
    'A_city_night': ['night-city', 'city-traffic', 'night-street', 'neon', 'car-lights'],
    'B_lifestyle': ['man-walking', 'street-style', 'sneakers', 'urban', 'hoodie'],
    'C_creation': ['painting', 'painter', 'paint-brush', 'artist', 'canvas'],
    'D_exhibition': ['art-gallery', 'museum', 'exhibition'],
    'E_skate': ['skateboard', 'skater', 'skatepark'],
    'F_smoke': ['smoke', 'red-light'],
    'G_extra': ['rain-night', 'wet-street', 'graffiti', 'street-art', 'black-and-white', 'wood', 'carpenter',
                'camera-flash', 'photographer', 'fashion-man', 'jewelry', 'chain', 'vertical-city', 'reflection',
                'subway', 'parking', 'tunnel', 'studio-light', 'spotlight', 'slow-motion'],
}


def get(url, out=None, accept='text/html'):
    cmd = ['curl', '-s', '-L', '-A', UA, '-H', 'Accept: ' + accept, '--max-time', '60', url]
    if out:
        cmd[1:1] = ['-o', out]
        subprocess.run(cmd, check=True)
        return out
    return subprocess.run(cmd, capture_output=True, text=True, check=True).stdout


def search():
    cand = {}
    for cat, qs in QUERIES.items():
        for q in qs:
            h = get('https://mixkit.co/free-stock-video/discover/%s/' % q)
            time.sleep(1.2)
            items = re.findall(r'href="/free-stock-video/([a-z0-9-]+)-(\d+)/"', h)
            for slug, vid in items[:14]:
                if vid not in cand:
                    cand[vid] = dict(id=vid, slug=slug, cat=cat, query=q,
                                     page='https://mixkit.co/free-stock-video/%s-%s/' % (slug, vid))
    os.makedirs(os.path.join(RUSH, 'apercus'), exist_ok=True)
    for vid, c in cand.items():
        p = os.path.join(RUSH, 'apercus', '%s.mp4' % vid)
        if not os.path.exists(p):
            subprocess.run(['curl', '-s', '-A', UA, '-o', p, '--max-time', '60',
                            'https://assets.mixkit.co/videos/%s/%s-360.mp4' % (vid, vid)])
        ok = os.path.exists(p) and os.path.getsize(p) > 10000
        c['preview_ok'] = ok
    with open(os.path.join(RUSH, 'candidates.json'), 'w') as fh:
        json.dump(cand, fh, indent=1)
    print(len(cand), 'candidates')


def fetch(ids):
    lic_path = os.path.join(RUSH, 'LICENCES.json')
    lic = json.load(open(lic_path)) if os.path.exists(lic_path) else {}
    cand = json.load(open(os.path.join(RUSH, 'candidates.json')))
    for vid in ids:
        c = cand[vid]
        h = get(c['page'])
        time.sleep(1.2)
        m = re.search(r'"license":"([^"]+)"', h)
        license_url = m.group(1) if m else ''
        title = re.search(r'<title>([^<]+)</title>', h)
        c['title'] = title.group(1).replace(' - Free Stock Video', '').strip() if title else c['slug']
        c['license'] = license_url
        if not license_url.endswith('#videoFree'):
            print(vid, 'SKIPPED — license is', license_url or 'unknown')
            continue
        best = None
        for res in ('2160', '1080', '720'):
            url = 'https://assets.mixkit.co/videos/%s/%s-%s.mp4' % (vid, vid, res)
            code = subprocess.run(['curl', '-s', '-o', '/dev/null', '-I', '-w', '%{http_code}', '-A', UA, url],
                                  capture_output=True, text=True).stdout
            if code == '200':
                best = (res, url)
                break
        if not best:
            print(vid, 'no downloadable file'); continue
        out = os.path.join(RUSH, 'originaux', 'mixkit_%s_%s_%s.mp4' % (vid, c['slug'][:40], best[0]))
        if not os.path.exists(out):
            get(best[1], out, accept='video/mp4')
        pr = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries',
                                        'stream=width,height,r_frame_rate,avg_frame_rate,nb_frames,codec_name,pix_fmt:format=duration,size',
                                        '-of', 'json', out], capture_output=True, text=True).stdout)
        st, fm = pr['streams'][0], pr['format']
        num, den = map(int, st['avg_frame_rate'].split('/'))
        c.update(file=os.path.relpath(out, ROOT), download_url=best[1], width=st['width'], height=st['height'],
                 fps=round(num / den, 3), duration=float(fm['duration']), codec=st['codec_name'], bytes=int(fm['size']),
                 license_name='Mixkit Stock Video Free License', license_terms='https://mixkit.co/license/#videoFree',
                 downloaded=time.strftime('%Y-%m-%d'))
        lic[vid] = c
        print(vid, c['title'], '%dx%d' % (st['width'], st['height']), c['fps'], 'fps', '%.1fs' % c['duration'])
        json.dump(lic, open(lic_path, 'w'), indent=1, ensure_ascii=False)


if __name__ == '__main__':
    if sys.argv[1] == 'search':
        search()
    elif sys.argv[1] == 'fetch':
        fetch(sys.argv[2:])
