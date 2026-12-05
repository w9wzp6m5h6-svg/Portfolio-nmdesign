"""One command for the whole clip.

    python3 -m clip.build all          # analyse music → timeline → sound → preview → project files → master + Instagram
    python3 -m clip.build preview      # everything except the 4K master

With Headlines: put the licensed file in 01_MUSIQUE/, set "music" in 04_PROJET_MONTAGE/project.json
(and "music_is_temp": false), run `all`. Every cut, accent, flash and sound is re-placed on the
detected beats of that track.
"""
import os
import sys

from . import audio, project, render
from . import timeline as TL


def main(argv):
    mode = argv[0] if argv else 'preview'
    c = TL.cfg()
    e = TL.build(c)
    TL.conducteur(e, os.path.join(TL.ROOT, '06_DOCUMENTATION'))
    print('timeline: %.3f s, %d shots, %.2f BPM, window %.2f–%.2f s' % (e['duration'], len(e['shots']), e['bpm'],
                                                                        e['window']['start'], e['window']['end']))
    audio.main()
    project.main()
    render.main(['preview'])
    if mode == 'all':
        render.main(['master'])


if __name__ == '__main__':
    main(sys.argv[1:])
