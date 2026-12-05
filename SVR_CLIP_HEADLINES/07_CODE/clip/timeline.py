"""Builds the timed edit (seconds, frames) from the plan and the DETECTED music grid.

    python3 -m clip.timeline        # analyse the track, write 04_PROJET_MONTAGE/edit.json + conducteur

Every shot boundary is a detected beat; block boundaries are detected downbeats (ends of bars);
block 11 is cut on the detected kicks / snares inside it.
"""
import json
import os
import shutil

import numpy as np

from . import music, plan

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
PROJ = os.path.join(ROOT, '04_PROJET_MONTAGE')


def cfg():
    with open(os.path.join(PROJ, 'project.json')) as fh:
        return json.load(fh)


def rushes():
    with open(os.path.join(ROOT, '02_RUSHES', 'LICENCES.json')) as fh:
        return json.load(fh)


def analyse(c):
    path = os.path.join(ROOT, c['music'])
    name = os.path.splitext(os.path.basename(path))[0]
    res, out = music.analyze(path, bpm_hint=c.get('bpm_hint'), name=name)
    nbars = c['blocks'] * c['bars_per_block']
    bars = res['all_bars_absolute']
    if c.get('window_start', 'auto') == 'auto':
        # put the biggest energy jump (the drop) on the first downbeat of block `drop_on_block`
        off = (c.get('drop_on_block', 3) - 1) * c['bars_per_block']
        audible = [i for i, x in enumerate(bars) if x['energy'] > 0.12]
        last = audible[-1] if audible else len(bars) - 1
        ok = lambda i: i - off >= 0 and i - off + nbars <= last + 1
        # a drop = the first bar above 0.6 energy after at least two quiet bars (< 0.45)
        drops = [i for i in range(2, len(bars)) if ok(i) and bars[i]['energy'] >= 0.6
                 and bars[i - 1]['energy'] < 0.45 and bars[i - 2]['energy'] < 0.45]
        if not drops:                                                # fallback: the biggest energy jump
            jumps = [(bars[i]['energy'] - bars[i - 1]['energy'], i) for i in range(1, len(bars)) if ok(i)]
            drops = [max(jumps)[1]]
        drop = drops[0]
        start_bar = drop - off
        start = bars[start_bar]['t']
    else:
        start = float(c['window_start'])
    res, out = music.analyze(path, start=start, bpm_hint=c.get('bpm_hint'), name=name,
                             target=nbars * float(res['bar_seconds']))
    return res, out


class Grid:
    """Maps musical positions (global beat index, fractional) to seconds using the detected beats."""

    def __init__(self, res, nbeats):
        b = np.array(res['beats'], float)
        b = b[b >= -1e-3]
        per = float(np.median(np.diff(b))) if len(b) > 2 else res['beat_seconds']
        # snap the grid so beat 0 is the window's first downbeat
        b = b - b[0]
        while len(b) < nbeats + 2:
            b = np.append(b, b[-1] + per)
        self.b = b
        self.per = per

    def t(self, beat):
        i = int(np.floor(beat))
        f = beat - i
        if i + 1 < len(self.b):
            return float(self.b[i] + (self.b[i + 1] - self.b[i]) * f)
        return float(self.b[-1] + (beat - (len(self.b) - 1)) * self.per)


def build(c=None, res=None):
    c = c or cfg()
    if res is None:
        res, _ = analyse(c)
    fps = c['fps']
    bpb = 4 * c['bars_per_block']
    nbeats = c['blocks'] * bpb
    g = Grid(res, nbeats)
    R = rushes()
    fr = lambda s: int(round(s * fps))
    shots = []
    blocks = []
    for blk in plan.BLOCKS:
        base = (blk['n'] - 1) * bpb
        bt0, bt1 = g.t(base), g.t(base + bpb)
        blocks.append(dict(n=blk['n'], name=blk['name'], label=blk['label'], t0=round(bt0, 4), t1=round(bt1, 4),
                           f0=fr(bt0), f1=fr(bt1)))
        if blk['shots'] == 'montage':
            # cut points = detected accents inside the block (kicks + snares), at least half a beat apart
            acc = sorted(set([round(x, 4) for x in res['kicks'] + res['snares'] if bt0 + 0.05 < x < bt1 - 0.15]))
            pts = [bt0]
            for a in acc:
                if a - pts[-1] >= g.per * 0.45:
                    pts.append(a)
            # fill gaps longer than a beat with half-beat cuts (the build-up accelerates)
            filled = [pts[0]]
            for a, b in zip(pts, pts[1:] + [bt1]):
                n = int((b - a) / (g.per * 0.98))
                for k in range(1, n):
                    filled.append(a + (b - a) * k / n)
                if b < bt1:
                    filled.append(b)
            pts = sorted(set(round(x, 4) for x in filled))
            items = plan.MONTAGE
            # if there are more cut points than shots, keep the strongest pattern: drop the closest ones
            while len(pts) > len(items):
                gaps = [(pts[i + 1] - pts[i], i + 1) for i in range(len(pts) - 1)]
                pts.pop(min(gaps)[1])
            for i, it in enumerate(items[:len(pts)]):
                a = pts[i]
                b = pts[i + 1] if i + 1 < len(pts) else bt1
                s = dict(it, block=blk['n'], t0=round(a, 4), t1=round(b, 4), accent=i > 0,
                         beat0=round((a - bt0) / g.per, 3), beat1=round((b - bt0) / g.per, 3))
                shots.append(s)
            continue
        for sh in blk['shots']:
            a, b = g.t(base + sh['b0']), g.t(base + sh['b1'])
            shots.append(dict(sh, block=blk['n'], t0=round(a, 4), t1=round(b, 4), beat0=sh['b0'], beat1=sh['b1']))
    # frames
    for s in shots:
        s['f0'], s['f1'] = fr(s['t0']), fr(s['t1'])
        if s['kind'] == 'rush':
            r = R[s['id']]
            s.update(file=r['file'], src_w=r['width'], src_h=r['height'], src_fps=r['fps'], src_dur=r['duration'],
                     title=r['title'], source_url=r['page'])
            n = s['f1'] - s['f0']
            need = n / r['fps']                      # conform: one native source frame per output frame
            if s['src'] + need > r['duration'] - 0.05:
                s['src'] = round(max(0.0, r['duration'] - 0.05 - need), 3)
            s['src_out'] = round(s['src'] + need, 4)
            s['speed'] = round(r['fps'] / fps, 4)    # >1 = real slow motion (higher-rate source)
    total = blocks[-1]['t1']
    flashes = [dict(t=blocks[c.get('drop_on_block', 3) - 1]['t0'], k=0.6, why='drop')]
    flashes += [dict(t=s['t0'], k=0.45, why='accent') for s in shots if s['block'] == 11 and s.get('fn') == 'word']
    flashes += [dict(t=blocks[8]['t0'] + (blocks[8]['t1'] - blocks[8]['t0']) / 2, k=0.5, why='spotlights')]
    edit = dict(fps=fps, duration=round(total, 4), frames=fr(total), music=c['music'], music_is_temp=c.get('music_is_temp', False),
                window=res['window'], bpm=res['bpm'], beat_seconds=g.per, bar_seconds=res['bar_seconds'],
                blocks=blocks, shots=shots, flashes=flashes,
                accents=dict(kicks=res['kicks'], snares=res['snares'], hits=res['hits'], downbeats=res['downbeats']))
    os.makedirs(PROJ, exist_ok=True)
    with open(os.path.join(PROJ, 'edit.json'), 'w') as fh:
        json.dump(edit, fh, indent=1, ensure_ascii=False)
    return edit


def conducteur(edit, out_dir):
    """Music cue sheet with timestamps (markdown + CSV)."""
    import csv
    tc = lambda s: '%02d:%02d.%03d' % (int(s // 60), int(s % 60), int(round((s - int(s)) * 1000)) % 1000)
    md = ['# Conducteur musical — SVR ART × NM DESIGN', '',
          'Piste : `%s`%s — %.2f BPM détectés, fenêtre %.3f → %.3f s du morceau (%d mesures). '
          'Mesure = %.4f s, temps = %.4f s. Timecodes relatifs au début du clip.'
          % (edit['music'], ' (**TEMPORAIRE**)' if edit['music_is_temp'] else '', edit['bpm'], edit['window']['start'],
             edit['window']['end'], edit['window']['bars'], edit['bar_seconds'], edit['beat_seconds']), '',
          '| Bloc | Début | Fin | Mesures | Plans (début → fin, temps du bloc) |', '|---|---|---|---|---|']
    for b in edit['blocks']:
        sh = [s for s in edit['shots'] if s['block'] == b['n']]
        desc = '<br>'.join('%s → %s · %s · %s' % (tc(s['t0']), tc(s['t1']),
                                                   ('%s@%.2fs' % (s['id'], s['src'])) if s['kind'] == 'rush' else s.get('fn'),
                                                   s.get('note', s.get('word', ''))) for s in sh)
        md.append('| %02d %s | %s | %s | %d–%d | %s |' % (b['n'], b['name'], tc(b['t0']), tc(b['t1']), (b['n'] - 1) * 2 + 1,
                                                           b['n'] * 2, desc))
    md += ['', '## Accents détectés dans la fenêtre', '',
           '- Premiers temps (downbeats) : ' + ', '.join(tc(x) for x in edit['accents']['downbeats']),
           '- Kicks : ' + ', '.join(tc(x) for x in edit['accents']['kicks']),
           '- Snares / claps : ' + ', '.join(tc(x) for x in edit['accents']['snares']),
           '- Flashs : ' + ', '.join('%s (%s)' % (tc(f['t']), f['why']) for f in edit['flashes'])]
    with open(os.path.join(out_dir, 'CONDUCTEUR_MUSICAL.md'), 'w') as fh:
        fh.write('\n'.join(md) + '\n')
    with open(os.path.join(out_dir, 'CONDUCTEUR_MUSICAL.csv'), 'w', newline='') as fh:
        w = csv.writer(fh)
        w.writerow(['block', 'block_name', 'shot', 'kind', 'source', 'src_in', 'src_out', 't_in', 't_out', 'frame_in', 'frame_out',
                    'beat_in_block', 'beat_out_block', 'speed', 'note'])
        for i, s in enumerate(edit['shots'], 1):
            w.writerow([s['block'], next(b['name'] for b in edit['blocks'] if b['n'] == s['block']), i, s['kind'],
                        s.get('id', s.get('fn')), s.get('src', ''), s.get('src_out', ''), s['t0'], s['t1'], s['f0'], s['f1'],
                        s['beat0'], s['beat1'], s.get('speed', ''), s.get('note', s.get('word', ''))])


if __name__ == '__main__':
    c = cfg()
    e = build(c)
    conducteur(e, os.path.join(ROOT, '06_DOCUMENTATION'))
    print('edit: %.3f s, %d frames, %d shots, %.2f BPM, window %.2f–%.2f s'
          % (e['duration'], e['frames'], len(e['shots']), e['bpm'], e['window']['start'], e['window']['end']))
    for b in e['blocks']:
        print('  %02d %-15s %7.3f → %7.3f  (%d shots)' % (b['n'], b['name'], b['t0'], b['t1'],
                                                         len([s for s in e['shots'] if s['block'] == b['n']])))
