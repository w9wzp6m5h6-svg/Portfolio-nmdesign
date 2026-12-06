"""Visual storyboard sheet -> docs/STORYBOARD_SVR_A_STREET_OF_ART.png

    python3 code/storyboard.py [previz_dir]

Panels = real frames of the film's compositor (compositing/check, `compose.py frame ...`) for the
New York footage, the site and the signature, and previz renders of the Blender scene for the 3D.
"""
import os
import sys

from PIL import Image, ImageDraw, ImageFont

R = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
PV = os.path.join(sys.argv[1] if len(sys.argv) > 1 else os.path.join(R, 'renders', 'previz'), 'f%05d.png')
CK = os.path.join(R, 'compositing', 'check', 'c%05d.png')


def F(n, s):
    return ImageFont.truetype(os.path.join(R, 'assets', 'fonts', n), s)


PANELS = [
    ('0:00 – 0:01.5', 'NEW YORK — TRIPTYQUE', [CK % 40], "3 plans réels (vidéo NY) en bandeaux 16:9,\nun par temps du levé, flash à l'entrée."),
    ('0:01.5 – 0:03.7', 'A STREET OF ART.', [CK % 60], 'Plans réels verticaux coupés sur les temps,\n1 mot par temps (Archivo, ligne rouge).'),
    ('0:03.7 – 0:06.4', 'LA VILLE', [CK % 115], 'Manhattan Bridge, drapeau, taxi, Times Sq.,\nvue aérienne. Flash sur les 1ers temps.'),
    ('0:06.4 – 0:07.7', 'FREEZE → BROWNSTONE', [CK % 205, CK % 225], 'Arrêt sur image + flash, puis contre-\nplongée sur une façade (plan réel).'),
    ('0:07.7 – 0:08.0', 'RACCORD RÉEL → 3D', [PV % 231, PV % 236], 'Même cadre en 3D, bascule rapide\n+ flou de bougé : coupe invisible.'),
    ('0:08.0 – 0:10.2', 'LA RUE (BLENDER)', [PV % 290], 'Brownstones, perrons, grilles, arbres,\nsoleil rasant. Fond : un plan réel de NY.'),
    ('0:10.2 – 0:12.4', 'LA VITRINE', [PV % 350, PV % 363], 'Le sneaker store (escalier de secours).\nOn traverse la vitrine au meneau.'),
    ('0:12.4 – 0:14.6', 'AF1 OR — LÉVITATION', [PV % 372, PV % 440], 'Socle laqué, spot, brume : orbite lente,\nrotation ±32°, puis détail.'),
    ('0:14.6 – 0:16.8', 'NICHE + WHIP PAN', [PV % 480, PV % 506], 'AF1 cartoon + pochette Scarface,\nverre rétroéclairé. Whip pan sur le temps.'),
    ('0:16.8 – 0:19.0', 'VERS LA GALERIE', [PV % 515, PV % 545], 'Façade béton « SVR ART », on passe\nla vitre (musique étouffée 1 temps).'),
    ('0:19.0 – 0:29.9', 'LES TOILES', [PV % 600, PV % 700, PV % 770], '4 toiles, cadres noirs fins, un spot\nchacune : 1 toile par mesure.'),
    ('0:29.9 – 0:36.4', 'PAINT—BOARDS', [PV % 880, PV % 960, PV % 1010], '4 boards au mur (comme le post), grue,\nle board 01 tourne sur son socle.'),
    ('0:36.4 – 0:40.8', "L'ÉCRAN → LE SITE", [PV % 1100, CK % 1150], "Poussée dans l'écran de la galerie,\nrelais par la capture réelle du site."),
    ('0:40.8 – 0:44.0', 'SIGNATURE', [CK % 1300], 'Logo SVR, A STREET OF ART,\n« Direction artistique et réalisation :\nNM DESIGN ».'),
]


def main():
    pw, ph, cols = 270, 480, 7
    sheet = Image.new('RGB', (cols * (pw + 20) + 40, 150 + 2 * (ph + 190)), (237, 232, 222))
    d = ImageDraw.Draw(sheet)
    d.text((40, 40), 'SVR ART — A STREET OF ART', font=F('Archivo-Condensed62-W850.ttf', 64), fill=(20, 19, 16))
    d.rectangle((40, 100, 240, 104), fill=(255, 59, 29))
    d.text((40, 112), 'STORYBOARD — 44 s, 9:16, 30 i/s — musique : bande-son originale de la vidéo New York, prolongée sur sa '
                      'propre grille (110 BPM). 3D = prévisualisations du décor Blender réel.', font=F('GeistMono-W500.ttf', 16), fill=(90, 88, 84))
    for k, (tcode, title, imgs, txt) in enumerate(PANELS):
        x = 40 + (k % cols) * (pw + 20)
        y = 150 + (k // cols) * (ph + 190)
        n = len(imgs)
        wj = pw // n
        for j, p in enumerate(imgs):
            im = Image.open(p).convert('RGB').resize((pw, ph))
            sheet.paste(im.crop(((pw - wj) // 2, 0, (pw - wj) // 2 + wj, ph)) if n > 1 else im, (x + j * wj, y))
            if j:
                d.line((x + j * wj, y, x + j * wj, y + ph), fill=(237, 232, 222), width=2)
        d.text((x, y + ph + 10), tcode, font=F('GeistMono-W500.ttf', 17), fill=(255, 59, 29))
        d.text((x, y + ph + 34), title, font=F('Archivo-Condensed62-W850.ttf', 26), fill=(20, 19, 16))
        d.multiline_text((x, y + ph + 72), txt, font=F('Archivo-W500.ttf', 14), fill=(60, 58, 54), spacing=5)
    out = os.path.join(R, 'docs', 'STORYBOARD_SVR_A_STREET_OF_ART.png')
    sheet.save(out)
    print(out, sheet.size)


if __name__ == '__main__':
    main()
