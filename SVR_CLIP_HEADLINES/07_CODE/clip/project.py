"""Editable project exports for an NLE (Premiere Pro, DaVinci Resolve, Final Cut via XML import).

    python3 -m clip.project

04_PROJET_MONTAGE/
  edit.json                      the source of truth (re-rendered by clip.render)
  SVR_EDIT_V1_rushes.edl         CMX3600, 24 fps: every stock shot with its source in/out (reel = Mixkit id)
  SVR_EDIT_V2_master_ref.edl     CMX3600: the rendered master as a single reference clip
  SVR_EDIT_markers_24fps.edl     DaVinci Resolve timeline markers (blocks, cuts, accents)
  SVR_EDIT.otio.json             OpenTimelineIO-style JSON (tracks V1 rushes + V2 artworks/graphics + A1 music + A2–A6 stems)
02_RUSHES/LICENCES.csv           one line per stock clip: source URL, licence, specs, where it is used
"""
import csv
import json
import os

from . import timeline as TL

FPS = 24


def tc(sec, fps=FPS):
    f = int(round(sec * fps))
    return '%02d:%02d:%02d:%02d' % (f // (3600 * fps), (f // (60 * fps)) % 60, (f // fps) % 60, f % fps)


def main():
    ed = json.load(open(os.path.join(TL.PROJ, 'edit.json')))
    R = TL.rushes()
    P = TL.PROJ
    # V1: rushes, source timecode = seconds in the original file
    lines = ['TITLE: SVR_ART_x_NM_DESIGN_V1_RUSHES', 'FCM: NON-DROP FRAME', '']
    ev = 0
    for s in ed['shots']:
        if s['kind'] != 'rush':
            continue
        ev += 1
        r = R[s['id']]
        src_in = s['src']
        src_out = s['src'] + (s['f1'] - s['f0']) / s['src_fps']
        reel = ('MX' + s['id'])[:8]
        lines.append('%03d  %-8s V     C        %s %s %s %s' % (ev, reel, tc(src_in, round(s['src_fps'])), tc(src_out, round(s['src_fps'])),
                                                           tc(s['f0'] / FPS), tc(s['f1'] / FPS)))
        if s.get('speed', 1) != 1:
            lines.append('M2   %-8s       %06.1f                %s' % (reel, round(s['src_fps'], 1), tc(src_in, round(s['src_fps']))))
        lines.append('* FROM CLIP NAME: %s' % os.path.basename(r['file']))
        lines.append('* COMMENT: block %02d — %s — conform %.3fx (native frames, no interpolation)' % (s['block'], s.get('note', ''), s.get('speed', 1)))
        lines.append('')
    open(os.path.join(P, 'SVR_EDIT_V1_rushes.edl'), 'w').write('\n'.join(lines) + '\n')
    lines = ['TITLE: SVR_ART_x_NM_DESIGN_V2_MASTER_REF', 'FCM: NON-DROP FRAME', '',
             '001  SVRMAST  V     C        00:00:00:00 %s 00:00:00:00 %s' % (tc(ed['duration']), tc(ed['duration'])),
             '* FROM CLIP NAME: SVR_ART_x_NM_DESIGN_MASTER_2160x3840_24p_Rec709.mov', '']
    open(os.path.join(P, 'SVR_EDIT_V2_master_ref.edl'), 'w').write('\n'.join(lines) + '\n')
    # markers
    out = ['TITLE: SVR_ART_x_NM_DESIGN_MARKERS', 'FCM: NON-DROP FRAME', '']
    i = 0
    marks = [(b['t0'], 'ResolveColorRed', '%02d %s' % (b['n'], b['name'])) for b in ed['blocks']]
    marks += [(s['t0'], 'ResolveColorBlue', 'CUT %s' % (s.get('id') or s.get('fn'))) for s in ed['shots']]
    marks += [(f['t'], 'ResolveColorYellow', 'FLASH %s' % f['why']) for f in ed['flashes']]
    for t, col, name in sorted(marks):
        i += 1
        out.append('%03d  001      V     C        %s %s %s %s  ' % (i, tc(t), tc(t + 1 / FPS), tc(t), tc(t + 1 / FPS)))
        out.append(' |C:%s |M:%s |D:1' % (col, name))
        out.append('')
    open(os.path.join(P, 'SVR_EDIT_markers_24fps.edl'), 'w').write('\n'.join(out) + '\n')
    # OTIO-like JSON
    def clip(name, url, a, b, src_in=None, src_out=None, meta=None):
        return dict(name=name, media=url, record=[round(a, 4), round(b, 4)], source=[src_in, src_out], metadata=meta or {})
    v1 = [clip(s['id'], s['file'], s['t0'], s['t1'], s['src'], s.get('src_out'),
               dict(block=s['block'], crop=dict(c0=s.get('c0'), c1=s.get('c1'), z0=s.get('z0'), z1=s.get('z1'), layout=s.get('layout', 'full')),
                    grade=s.get('grade'), speed=s.get('speed'))) for s in ed['shots'] if s['kind'] == 'rush']
    v2 = [clip(s['fn'], 'rendered (clip.art.%s)' % s['fn'], s['t0'], s['t1'], meta=dict(block=s['block'], params={k: v for k, v in s.items()
          if k in ('which', 'key', 'numeral', 'title', 'word', 'bg', 'cx', 'cy', 'h')})) for s in ed['shots'] if s['kind'] == 'art']
    stems = ['STEM_music_TEMP.wav' if ed['music_is_temp'] else 'STEM_music.wav', 'STEM_impacts.wav', 'STEM_flashes.wav', 'STEM_paint.wav',
             'STEM_ambience.wav', 'STEM_transitions.wav']
    audio = [dict(name=s, media='01_MUSIQUE/stems/' + s, record=[0, ed['duration']]) for s in stems]
    otio = dict(name='SVR ART x NM DESIGN', rate=FPS, duration=ed['duration'], tracks=dict(V1_rushes=v1, V2_artworks_graphics=v2, audio=audio),
                markers=[dict(t=t, color=c, name=n) for t, c, n in sorted(marks)])
    json.dump(otio, open(os.path.join(P, 'SVR_EDIT.otio.json'), 'w'), indent=1, ensure_ascii=False)
    # licences
    used = {}
    for s in ed['shots']:
        if s['kind'] == 'rush':
            used.setdefault(s['id'], []).append('%02d' % s['block'])
    with open(os.path.join(TL.ROOT, '02_RUSHES', 'LICENCES.csv'), 'w', newline='') as fh:
        w = csv.writer(fh)
        w.writerow(['mixkit_id', 'title', 'used_in_blocks', 'file', 'source_page', 'download_url', 'licence', 'licence_terms', 'width',
                    'height', 'fps', 'duration_s', 'downloaded'])
        for vid, r in sorted(R.items(), key=lambda kv: (kv[0] not in used, kv[0])):
            w.writerow([vid, r['title'], ' '.join(sorted(set(used.get(vid, [])))) or 'not used (kept as alternative)', r['file'], r['page'],
                        r['download_url'], r['license_name'], r['license_terms'], r['width'], r['height'], r['fps'], round(r['duration'], 2),
                        r['downloaded']])
    print('project files written; rushes used: %d / %d downloaded' % (len(used), len(R)))


if __name__ == '__main__':
    main()
