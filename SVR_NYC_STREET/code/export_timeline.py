"""Exports the edit of SVR ART — A STREET OF ART (V3) as an editable timeline for DaVinci Resolve / Premiere:
docs/TIMELINE_V3.edl (CMX 3600, 30 fps non-drop) and docs/TIMELINE_V3.csv (same events, readable).

    python3 code/export_timeline.py

Reels: NY clips = Pexels ids (footage/pexels_4k/<id>.mp4, licence in docs/LICENCES_NY_4K.md); SH1 / SH2 =
EEVEE image sequences (renders4k/SH1/fNNNNN.png: file frame number = film frame); SITE = site capture
(compositing/site4k/); SIGN = signature (compose.py). Overlays (titles, words, grain, grade) live in compose.py.
The first three New York shots are stacked in three bands (tri): they are listed as V1, V2, V3.
"""
import csv
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import plan  # noqa: E402

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
FPS = plan.FPS


def tc(t):
    f = int(round(t * FPS))
    return '%02d:%02d:%02d:%02d' % (f // (3600 * FPS), f // (60 * FPS) % 60, f // FPS % 60, f % FPS)


def events():
    ev = []
    ny = plan.NY4K
    starts = [e['t'] for e in ny if 'band' not in e] + [plan.MATCH_CUT]
    for e in ny:
        if 'band' in e:
            end = ny[3]['t']
            ev.append(('V%d' % (e['band'] + 1), e['clip'], e['inp'], e['t'], end, 'New York (band %d)' % (e['band'] + 1)))
    k = 0
    for e in ny:
        if 'band' in e:
            continue
        end = starts[k + 1]
        k += 1
        ev.append(('V', e['clip'], e['inp'], e['t'], end, 'New York' + (' (photo freeze)' if e.get('freeze_flash') else '')
                   + (' (whip tilt)' if e.get('whip') else '')))
    ev.append(('V', 'SH1', plan.MATCH_CUT, plan.MATCH_CUT, plan.WHIP_OUT, '3D: street, FPV into the store, Sasuke AF1 overflight'))
    ev.append(('V', 'SH2', plan.WHIP_OUT, plan.WHIP_OUT, plan.SCREEN_IN + 0.033, '3D: street, gallery, paintings, Paint-Boards, screen'))
    ev.append(('V', 'SITE', 0.0, plan.SCREEN_IN + 0.033, plan.SIGN_IN, 'site capture (svr-art)'))
    ev.append(('V', 'SIGN', 0.0, plan.SIGN_IN, plan.DURATION, 'signature'))
    ev.append(('A', 'MUSIC', 0.0, 0.0, plan.DURATION, 'original New York soundtrack (Jules Tinet), bit-identical to V1'))
    return ev


def main():
    ev = events()
    lines = ['TITLE: SVR ART - A STREET OF ART V3', 'FCM: NON-DROP FRAME', '']
    for i, (track, reel, sin, rin, rout, note) in enumerate(ev, 1):
        dur = rout - rin
        lines.append('%03d  %-8s %-4s C        %s %s %s %s' % (i, reel[:8], 'A' if track == 'A' else 'V', tc(sin), tc(sin + dur), tc(rin), tc(rout)))
        lines.append('* FROM CLIP NAME: %s' % (reel + ('.mp4' if reel.isdigit() else '')))
        lines.append('* COMMENT: %s%s' % (note, (' [track %s]' % track) if track not in ('V', 'A') else ''))
        lines.append('')
    open(os.path.join(ROOT, 'docs', 'TIMELINE_V3.edl'), 'w').write('\n'.join(lines))
    with open(os.path.join(ROOT, 'docs', 'TIMELINE_V3.csv'), 'w', newline='') as fh:
        w = csv.writer(fh)
        w.writerow(['#', 'track', 'source', 'source_in_s', 'record_in_s', 'record_out_s', 'note'])
        for i, (track, reel, sin, rin, rout, note) in enumerate(ev, 1):
            w.writerow([i, track, reel, round(sin, 3), round(rin, 3), round(rout, 3), note])
    print(len(ev), 'events')


def events_v4():
    """V4: New York (as V3) -> real 4K Pexels shots, gallery plate, packshots (compose_v4.SHOTS) -> site -> signature."""
    import subprocess
    import compose_v4 as V
    ev = [e for e in events() if e[1] not in ('SH1', 'SH2', 'SITE', 'SIGN', 'MUSIC')]
    for key, a, b, pid, inp, look, opt in V.SHOTS:
        if pid.isdigit():
            clip = V.clip_path(pid)
            num, den = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=r_frame_rate',
                                       '-of', 'csv=p=0', clip], capture_output=True, text=True).stdout.strip().split('/')
            fps = float(num) / float(den)
            if opt.get('step'):
                fps /= opt['step']
            if opt.get('dedup'):
                fps = 25.0
            speed = fps and min(1.0, round(fps / FPS, 3))
            note = '%s, %s look, one source frame per film frame (speed %.3f)' % (key, look, 1.0 if fps > 29 else speed)
            ev.append(('V', pid, inp, a, b, note))
        else:
            src = {'GAL': ('39807324', 20 / 24.0, 'gallery plate: Pexels 39807324 with the five works composited '
                                                   '(compositing/v4/gal/g020-g147.jpg, gallery_v4.py)'),
                   'WORKS': ('WORKS', 0.0, 'three works on a lit wall (compose_v4.set_works)'),
                   'SNEAKERS': ('SNEAKERS', 0.0, 'Sasuke AF1 then cartoon AF1 packshots (compose_v4.set_sneakers)'),
                   'BOARDS': ('BOARDS', 0.0, 'the five Paint-Boards (compose_v4.set_boards)'),
                   'POUCH': ('POUCH', 0.0, 'Scarface pouch packshot (compose_v4.set_pouch)')}[pid]
            ev.append(('V', src[0], src[1], a, b, src[2]))
    ev.append(('V', 'SITE', 0.0, V.SITE_IN, plan.SIGN_IN, 'site capture (svr-art), push-in'))
    ev.append(('V', 'SIGN', 0.0, plan.SIGN_IN, plan.DURATION, 'signature'))
    ev.append(('A', 'MIX_V4', 0.0, 0.0, plan.DURATION, 'original NY soundtrack (Jules Tinet, unchanged) + sound of the images '
                                                       '(compositing/v4/mix_v4.wav, code/mix_v4.py)'))
    return ev


def write(ev, name, title):
    lines = ['TITLE: ' + title, 'FCM: NON-DROP FRAME', '']
    for i, (track, reel, sin, rin, rout, note) in enumerate(ev, 1):
        dur = rout - rin
        lines.append('%03d  %-8s %-4s C        %s %s %s %s' % (i, reel[:8], 'A' if track == 'A' else 'V', tc(sin), tc(sin + dur), tc(rin), tc(rout)))
        lines.append('* FROM CLIP NAME: %s' % (reel + ('.mp4' if reel.isdigit() else '')))
        lines.append('* COMMENT: %s%s' % (note, (' [track %s]' % track) if track not in ('V', 'A') else ''))
        lines.append('')
    open(os.path.join(ROOT, 'docs', name + '.edl'), 'w').write('\n'.join(lines))
    with open(os.path.join(ROOT, 'docs', name + '.csv'), 'w', newline='') as fh:
        w = csv.writer(fh)
        w.writerow(['#', 'track', 'source', 'source_in_s', 'record_in_s', 'record_out_s', 'note'])
        for i, (track, reel, sin, rin, rout, note) in enumerate(ev, 1):
            w.writerow([i, track, reel, round(sin, 3), round(rin, 3), round(rout, 3), note])
    print(name, len(ev), 'events')


if __name__ == '__main__':
    if sys.argv[1:] == ['v4']:
        write(events_v4(), 'TIMELINE_V4', 'SVR ART - A STREET OF ART V4')
    else:
        main()
