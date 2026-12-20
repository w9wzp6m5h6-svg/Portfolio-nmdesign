"""
Étape 2 de la chaîne Blender : précalcul Cycles de l'éclairage du sol et du cyclo NM Agency.

    blender -b --python tools/agency-3d/bake.py -- tools/agency-3d/build [échantillons] [taille]

Entrée : build/plateau.glb et build/lumieres.json (étape 1, export-set.mjs).
Sortie (build/) : sol-ombres.png, sol-occlusion.png, cyclo-ombres.png, cyclo-occlusion.png, rapport.json.

Pour chaque surface (sol, cyclo), Cycles calcule la lumière directe reçue, lumière par lumière, avec puis sans
les ombres portées. Le rapport des deux donne la part de lumière qui arrive vraiment (1 = pleine lumière,
0 = ombre complète), indépendamment de l'intensité réglée sur le site :
  *-ombres.png     R : diffuseur du plafond, décor seul    G : diffuseur, logo compris
                   B : lavis du fond, décor seul            A : lavis du fond, logo compris
  *-occlusion.png  R : occlusion ambiante, décor seul       G : occlusion ambiante, logo compris
Les deux calculs (avec / sans ombres) utilisent les mêmes tirages aléatoires : là où rien ne fait obstacle,
le rapport vaut exactement 1, sans bruit.
"""
import bpy, json, math, os, sys, time
import numpy as np
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
BUILD = os.path.abspath(argv[0] if argv else os.path.join(os.path.dirname(__file__), 'build'))
SAMPLES = int(argv[1]) if len(argv) > 1 else 96
SIZE = int(argv[2]) if len(argv) > 2 else 1024
AO_DIST = 0.8  # mètres : portée de l'occlusion ambiante (contact des pieds, des caisses, du logo)

t0 = time.time()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(BUILD, 'plateau.glb'))
lights_in = json.load(open(os.path.join(BUILD, 'lumieres.json')))

sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = SAMPLES
sc.cycles.seed = 0
sc.cycles.use_denoising = False
sc.render.threads_mode = 'AUTO'
sc.world = bpy.data.worlds.new('noir')
sc.world.use_nodes = True
sc.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.0
sc.world.light_settings.distance = AO_DIST

# repère three.js (y vers le haut) → Blender (z vers le haut), comme l'importeur glTF
def b(v):
    return Vector((v[0], -v[2], v[1]))

def orient(obj, direction, x_axis=None):
    """Oriente l'objet pour que son axe -Z (sens d'émission des lumières Blender) suive direction."""
    z = (-direction).normalized()
    x = (x_axis or Vector((1, 0, 0)))
    x = (x - z * x.dot(z)).normalized()
    y = z.cross(x)
    obj.matrix_world = Matrix((
        (x.x, y.x, z.x, obj.location.x), (x.y, y.y, z.y, obj.location.y),
        (x.z, y.z, z.z, obj.location.z), (0, 0, 0, 1)))

# ---- objets : décor (porte ombre), logo, récepteurs ----
receivers = {o.name: o for o in sc.objects if o.name.startswith('recepteur')}
def under(o, prefix):
    p = o
    while p is not None:
        if p.name.startswith(prefix): return True
        p = p.parent
    return False
is_logo = lambda o: under(o, 'logo')
# la toile du diffuseur EST la source de lumière (et laisse passer le lavis placé au-dessus) : elle ne fait pas d'ombre
emitters = [o for o in sc.objects if o.type == 'MESH' and under(o, 'diffuseur')]
meshes = [o for o in sc.objects if o.type == 'MESH']
logo_meshes = [o for o in meshes if is_logo(o)]
print('[bake] objets', len(meshes), 'dont logo', len(logo_meshes), 'récepteurs', list(receivers))

# un seul matériau mat pour tout ce qui porte ombre : aucune surface importée ne doit émettre de lumière
matte = bpy.data.materials.new('mat'); matte.use_nodes = True
matte.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.2, 0.2, 0.2, 1)
for o in meshes:
    if o.name in receivers: continue
    o.data.materials.clear(); o.data.materials.append(matte)

# ---- lumières : seulement celles dont three.js ne sait pas calculer les ombres ----
def make_area(L):
    d = bpy.data.lights.new('diffuseur', 'AREA'); d.shape = 'RECTANGLE'; d.size = L['width']; d.size_y = L['height']; d.energy = 2000
    o = bpy.data.objects.new('diffuseur', d); sc.collection.objects.link(o)
    o.location = b(L['position']); orient(o, b(L['direction']))
    return o
def make_spot(L, name):
    d = bpy.data.lights.new(name, 'SPOT'); d.spot_size = 2 * L['angle']; d.spot_blend = min(1.0, L['penumbra']); d.shadow_soft_size = 0.2; d.energy = 4000
    o = bpy.data.objects.new(name, d); sc.collection.objects.link(o)
    o.location = b(L['position']); orient(o, b(L['target']) - b(L['position']))
    return o
area = make_area(next(L for L in lights_in if L['type'] == 'RectAreaLight'))
# le lavis du fond : le projecteur orienté vers le cyclo (le plus ouvert, sans ombre sur le site)
spots = [L for L in lights_in if L['type'] == 'SpotLight']
wash_L = max((L for L in spots if not L.get('castShadow')), key=lambda L: L['angle'])
wash = make_spot(wash_L, 'lavis')
LIGHTS = {'diffuseur': area, 'lavis': wash}

# ---- images cibles ----
def target(rec, w, h):
    img = bpy.data.images.new(rec.name + '-cible', w, h, alpha=False, float_buffer=True)
    m = bpy.data.materials.new(rec.name + '-mat'); m.use_nodes = True
    nt = m.node_tree; n = nt.nodes.new('ShaderNodeTexImage'); n.image = img
    nt.nodes.active = n
    nt.nodes['Principled BSDF'].inputs['Base Color'].default_value = (1, 1, 1, 1)
    rec.data.materials.clear(); rec.data.materials.append(m)
    return img

def set_shadows(on, with_logo):
    for o in meshes:
        o.visible_shadow = on and o.name not in receivers and o not in emitters and (with_logo or o not in logo_meshes)
        o.hide_render = (o in logo_meshes) and not with_logo
    for o in receivers.values():  # les surfaces se font de l'ombre entre elles (gorge du cyclo sur le sol)
        o.visible_shadow = on

def bake(rec, img, kind):
    bpy.ops.object.select_all(action='DESELECT')
    rec.select_set(True); bpy.context.view_layer.objects.active = rec
    t = time.time()
    if kind == 'AO':
        bpy.ops.object.bake(type='AO', use_clear=True, margin=6)
    else:
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT'}, use_clear=True, margin=6)
    px = np.empty(img.size[0] * img.size[1] * 4, dtype=np.float32); img.pixels.foreach_get(px)
    print(f'[bake] {rec.name} {kind} {time.time() - t:.1f} s')
    return px.reshape(img.size[1], img.size[0], 4)[..., 0].copy()

def only(light_name):
    for n, o in LIGHTS.items(): o.hide_render = n != light_name

def blur(a, r=1):
    """Lissage léger (3 × 3) : retire le grain résiduel sans adoucir les contacts au-delà de 2 cm."""
    k = np.array([1, 2, 1], np.float32) / 4
    for _ in range(r):
        a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, 1, mode='edge'), k, 'valid'), 0, a)
        a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, 1, mode='edge'), k, 'valid'), 1, a)
    return a

def ratio(lit, free):
    r = np.where(free > 1e-4, lit / np.maximum(free, 1e-4), 1.0)
    return np.clip(r, 0, 1)

def save(name, chans, w, h):
    img = bpy.data.images.new(name, w, h, alpha=True)
    rgba = np.ones((h, w, 4), np.float32)
    for i, c in enumerate(chans): rgba[..., i] = c
    img.pixels.foreach_set(rgba.ravel())
    img.filepath_raw = os.path.join(BUILD, name + '.png'); img.file_format = 'PNG'
    img.save()

report = {'echantillons': SAMPLES, 'taille': SIZE, 'occlusion_m': AO_DIST}
SIZES = {'recepteur-sol': (SIZE, round(SIZE * 15 / 22)), 'recepteur-cyclo': (SIZE, SIZE // 2)}
for rname, rec in receivers.items():
    w, h = SIZES[rname]
    img = target(rec, w, h)
    ch = []
    for lname in ('diffuseur', 'lavis'):
        only(lname)
        set_shadows(False, True); free = bake(rec, img, 'DIRECT')
        set_shadows(True, False); a = ratio(bake(rec, img, 'DIRECT'), free)
        set_shadows(True, True); bl = ratio(bake(rec, img, 'DIRECT'), free)
        ch += [blur(a), blur(bl)]
    for o in LIGHTS.values(): o.hide_render = True
    set_shadows(True, False); ao = blur(bake(rec, img, 'AO'))
    set_shadows(True, True); aol = blur(bake(rec, img, 'AO'))
    short = 'sol' if rname.endswith('sol') else 'cyclo'
    save(short + '-ombres', ch, w, h)
    save(short + '-occlusion', [ao, aol, np.zeros_like(ao)], w, h)
    report[short] = {'taille': [w, h], 'moyennes': {k: float(np.mean(v)) for k, v in zip(['diffuseur', 'diffuseur+logo', 'lavis', 'lavis+logo'], ch)}, 'occlusion_moyenne': [float(ao.mean()), float(aol.mean())]}
report['duree_s'] = round(time.time() - t0, 1)
json.dump(report, open(os.path.join(BUILD, 'rapport.json'), 'w'), indent=1)
print('[bake] terminé', report)
