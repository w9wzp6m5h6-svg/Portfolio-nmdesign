"""SVR ART — A STREET OF ART. The New York street, the sneaker store and the gallery, built in Blender.

Run inside Blender 4.2 (EEVEE):
    blender -b --factory-startup -P scenes/street.py -- save                  # writes scenes/street.blend
    blender -b --factory-startup -P scenes/street.py -- render SH1 [f0 f1] [--spp N] [--scale S]
    blender -b --factory-startup -P scenes/street.py -- stills 240,300,420 [--spp N] [--scale S]

Everything is modelled here, procedurally, in metres: brownstones (brick / brownstone facades,
recessed windows, lintels, cornices with brackets, stoops, areaway railings), a brick tenement with
a fire escape holding the sneaker store, a contemporary gallery building, sidewalks, curbs, wet
asphalt, street trees, lamp posts. The artist's works are placed as they are: the paintings are
image textures on stretched canvases in thin frames (pixels untouched, proportions from the image),
the Paint-Boards, sneakers and pouch are the cut-out photographs on their relief meshes
(code/make_reliefs.py). The far end of the street is a frame of the real New York footage.
Cameras are keyed from code/plan.py, i.e. on the bars of the original soundtrack.
"""
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Euler, Quaternion, Vector

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.path.insert(0, os.path.join(ROOT, 'code'))
import plan  # noqa: E402

A = os.path.join(ROOT, 'assets', 'prepared')
FONTS = os.path.join(ROOT, 'assets', 'fonts')
FPS = plan.FPS
B = plan.B
rng = np.random.default_rng(7)

# ----------------------------------------------------------------------------------- materials ---
MATS = {}


def node(nt, kind, **inputs):
    n = nt.nodes.new(kind)
    for k, v in inputs.items():
        if k.startswith('_'):
            setattr(n, k[1:], v)
        elif isinstance(v, bpy.types.NodeSocket):
            nt.links.new(v, n.inputs[k])
        else:
            n.inputs[k].default_value = v
    return n


def new_mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    nt.links.new(b.outputs[0], out.inputs[0])
    MATS[name] = m
    return m, nt, b, out


def rgba(c):
    return (c[0], c[1], c[2], 1.0)


def mat_plain(name, color, rough=0.6, metal=0.0, coat=0.0, emit=None, estr=0.0, spec=0.5):
    m, nt, b, _ = new_mat(name)
    b.inputs['Base Color'].default_value = rgba(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Specular IOR Level'].default_value = spec
    if emit:
        b.inputs['Emission Color'].default_value = rgba(emit)
        b.inputs['Emission Strength'].default_value = estr
    return m


def facade_uv(nt):
    """(u, v) on vertical walls whatever their orientation: u = y on walls facing ±x, x on walls facing ±y."""
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    p = node(nt, 'ShaderNodeSeparateXYZ', Vector=geo.outputs['Position'])
    n = node(nt, 'ShaderNodeSeparateXYZ', Vector=geo.outputs['Normal'])
    ax = node(nt, 'ShaderNodeMath', _operation='ABSOLUTE', Value=n.outputs['X'])
    ay = node(nt, 'ShaderNodeMath', _operation='ABSOLUTE', Value=n.outputs['Y'])
    a = node(nt, 'ShaderNodeMath', _operation='MULTIPLY')
    nt.links.new(p.outputs['Y'], a.inputs[0]); nt.links.new(ax.outputs[0], a.inputs[1])
    b = node(nt, 'ShaderNodeMath', _operation='MULTIPLY')
    nt.links.new(p.outputs['X'], b.inputs[0]); nt.links.new(ay.outputs[0], b.inputs[1])
    u = node(nt, 'ShaderNodeMath', _operation='ADD')
    nt.links.new(a.outputs[0], u.inputs[0]); nt.links.new(b.outputs[0], u.inputs[1])
    c = node(nt, 'ShaderNodeCombineXYZ', X=u.outputs[0], Y=p.outputs['Z'])
    return c.outputs[0], geo


def mat_brick(name, c1, c2, mortar, rough=0.88):
    m, nt, b, _ = new_mat(name)
    uv, geo = facade_uv(nt)
    br = node(nt, 'ShaderNodeTexBrick', Vector=uv, Color1=rgba(c1), Color2=rgba(c2), Mortar=rgba(mortar),
              Scale=1.0, **{'Mortar Size': 0.009, 'Brick Width': 0.215, 'Row Height': 0.072, 'Bias': 0.0})
    br.offset = 0.5
    noi = node(nt, 'ShaderNodeTexNoise', Vector=geo.outputs['Position'], Scale=0.9, Detail=4.0)
    mix = node(nt, 'ShaderNodeMix', _data_type='RGBA', _blend_type='MULTIPLY', Factor=0.55, A=br.outputs['Color'], B=noi.outputs['Color'])
    nt.links.new(mix.outputs[2], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    bump = node(nt, 'ShaderNodeBump', Strength=0.35, Distance=0.004, Height=br.outputs['Fac'])
    bump.invert = True
    nt.links.new(bump.outputs[0], b.inputs['Normal'])
    return m


def mat_noise(name, c1, c2, scale=3.0, rough=(0.8, 0.8), bump=0.2, coord='Position', detail=6.0):
    m, nt, b, _ = new_mat(name)
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    noi = node(nt, 'ShaderNodeTexNoise', Vector=geo.outputs[coord], Scale=scale, Detail=detail)
    ramp = node(nt, 'ShaderNodeMix', _data_type='RGBA', Factor=noi.outputs['Fac'], A=rgba(c1), B=rgba(c2))
    nt.links.new(ramp.outputs[2], b.inputs['Base Color'])
    if rough[0] != rough[1]:
        big = node(nt, 'ShaderNodeTexNoise', Vector=geo.outputs[coord], Scale=0.35, Detail=2.0)
        mr = node(nt, 'ShaderNodeMapRange', Value=big.outputs['Fac'], **{'From Min': 0.42, 'From Max': 0.58, 'To Min': rough[0], 'To Max': rough[1]})
        nt.links.new(mr.outputs[0], b.inputs['Roughness'])
    else:
        b.inputs['Roughness'].default_value = rough[0]
    if bump:
        fine = node(nt, 'ShaderNodeTexNoise', Vector=geo.outputs[coord], Scale=scale * 12, Detail=3.0)
        bp = node(nt, 'ShaderNodeBump', Strength=bump, Distance=0.002, Height=fine.outputs['Fac'])
        nt.links.new(bp.outputs[0], b.inputs['Normal'])
    return m


def mat_slabs(name, c1, c2, joint, size=1.5, rough=0.82):
    m, nt, b, _ = new_mat(name)
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    br = node(nt, 'ShaderNodeTexBrick', Vector=geo.outputs['Position'], Color1=rgba(c1), Color2=rgba(c2), Mortar=rgba(joint),
              Scale=1.0, **{'Mortar Size': 0.012, 'Brick Width': size, 'Row Height': size})
    br.offset = 0.0
    noi = node(nt, 'ShaderNodeTexNoise', Vector=geo.outputs['Position'], Scale=1.7, Detail=8.0)
    mix = node(nt, 'ShaderNodeMix', _data_type='RGBA', _blend_type='MULTIPLY', Factor=0.45, A=br.outputs['Color'], B=noi.outputs['Color'])
    nt.links.new(mix.outputs[2], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    bp = node(nt, 'ShaderNodeBump', Strength=0.3, Distance=0.003, Height=br.outputs['Fac'])
    bp.invert = True
    nt.links.new(bp.outputs[0], b.inputs['Normal'])
    return m


def mat_image(name, path, rough=0.6, spec=0.35, alpha=False, emit=0.0, interp='Cubic', coat=0.0):
    m, nt, b, _ = new_mat(name)
    img = bpy.data.images.load(path, check_existing=True)
    tex = node(nt, 'ShaderNodeTexImage', _image=img, _interpolation=interp)
    tex.extension = 'EXTEND'
    nt.links.new(tex.outputs['Color'], b.inputs['Base Color'])
    if alpha:
        nt.links.new(tex.outputs['Alpha'], b.inputs['Alpha'])
    if emit:
        nt.links.new(tex.outputs['Color'], b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value = emit
    b.inputs['Roughness'].default_value = rough
    b.inputs['Specular IOR Level'].default_value = spec
    if coat:
        b.inputs['Coat Weight'].default_value = coat
        b.inputs['Coat Roughness'].default_value = 0.28
    return m


def mat_concrete_floor(name):
    """Polished concrete: two-scale mottling, saw-cut joints every 3 m, roughness varying 0.12-0.32."""
    m, nt, b, _ = new_mat(name)
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    big = node(nt, 'ShaderNodeTexNoise', Vector=geo.outputs['Position'], Scale=0.45, Detail=3.0)
    small = node(nt, 'ShaderNodeTexNoise', Vector=geo.outputs['Position'], Scale=7.0, Detail=8.0, Roughness=0.62)
    mot = node(nt, 'ShaderNodeMix', _data_type='RGBA', Factor=big.outputs['Fac'], A=rgba((0.36, 0.352, 0.338)), B=rgba((0.47, 0.462, 0.445)))
    fine = node(nt, 'ShaderNodeMix', _data_type='RGBA', _blend_type='OVERLAY', Factor=0.35, A=mot.outputs[2], B=small.outputs['Fac'])
    jt = node(nt, 'ShaderNodeTexBrick', Vector=geo.outputs['Position'], Color1=(1, 1, 1, 1), Color2=(1, 1, 1, 1), Mortar=(0.55, 0.55, 0.55, 1),
              Scale=1.0, **{'Mortar Size': 0.004, 'Brick Width': 3.0, 'Row Height': 3.0, 'Mortar Smooth': 0.3})
    jt.offset = 0.0
    col = node(nt, 'ShaderNodeMix', _data_type='RGBA', _blend_type='MULTIPLY', Factor=1.0, A=fine.outputs[2], B=jt.outputs['Color'])
    nt.links.new(col.outputs[2], b.inputs['Base Color'])
    rr = node(nt, 'ShaderNodeMapRange', Value=big.outputs['Fac'], **{'From Min': 0.35, 'From Max': 0.65, 'To Min': 0.12, 'To Max': 0.32})
    nt.links.new(rr.outputs[0], b.inputs['Roughness'])
    bp = node(nt, 'ShaderNodeBump', Strength=0.25, Distance=0.002, Height=jt.outputs['Fac'])
    bp.invert = True
    nt.links.new(bp.outputs[0], b.inputs['Normal'])
    b.inputs['Specular IOR Level'].default_value = 0.5
    return m


def mat_glass_shop(name, tint=(0.9, 0.93, 0.95)):
    """Shop window: transparent with a Fresnel reflection (no refraction needed for a thin pane)."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    lw = node(nt, 'ShaderNodeLayerWeight', Blend=0.12)
    f = node(nt, 'ShaderNodeMapRange', Value=lw.outputs['Fresnel'], **{'To Min': 0.035, 'To Max': 0.55})
    tr = node(nt, 'ShaderNodeBsdfTransparent', Color=rgba(tint))
    gl = node(nt, 'ShaderNodeBsdfGlossy', Roughness=0.015, Color=(1, 1, 1, 1))
    mix = node(nt, 'ShaderNodeMixShader', Fac=f.outputs[0])
    nt.links.new(tr.outputs[0], mix.inputs[1]); nt.links.new(gl.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs[0])
    m.surface_render_method = 'BLENDED'
    m.use_transparency_overlap = False
    MATS[name] = m
    return m


def mat_leaves(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    at = node(nt, 'ShaderNodeAttribute', _attribute_name='col')
    b = node(nt, 'ShaderNodeBsdfPrincipled', Roughness=0.55)
    nt.links.new(at.outputs['Color'], b.inputs['Base Color'])
    br = node(nt, 'ShaderNodeMix', _data_type='RGBA', _blend_type='MULTIPLY', Factor=1.0, A=at.outputs['Color'], B=(1.3, 1.5, 0.6, 1))
    tl = node(nt, 'ShaderNodeBsdfTranslucent', Color=br.outputs[2])
    mix = node(nt, 'ShaderNodeMixShader', Fac=0.42)
    nt.links.new(b.outputs[0], mix.inputs[1]); nt.links.new(tl.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs[0])
    MATS[name] = m
    return m


def mat_volume(name, density, color=(1, 1, 1), aniso=0.55):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    v = node(nt, 'ShaderNodeVolumePrincipled', Density=density, Anisotropy=aniso, Color=rgba(color))
    nt.links.new(v.outputs[0], out.inputs['Volume'])
    MATS[name] = m
    return m


def build_materials():
    mat_brick('brick_red', (0.33, 0.11, 0.06), (0.26, 0.085, 0.05), (0.42, 0.39, 0.35))
    mat_brick('brick_dark', (0.17, 0.07, 0.045), (0.13, 0.055, 0.04), (0.30, 0.28, 0.25))
    mat_brick('brick_black', (0.028, 0.027, 0.026), (0.022, 0.021, 0.021), (0.05, 0.05, 0.048), rough=0.7)
    mat_noise('brownstone', (0.16, 0.085, 0.055), (0.22, 0.12, 0.075), scale=2.5, rough=(0.8, 0.8), bump=0.25)
    mat_noise('limestone', (0.55, 0.50, 0.42), (0.62, 0.57, 0.48), scale=3, bump=0.15)
    mat_plain('paint_black', (0.012, 0.012, 0.012), rough=0.35)
    mat_plain('paint_white', (0.70, 0.68, 0.63), rough=0.45)
    mat_plain('paint_green', (0.03, 0.06, 0.045), rough=0.4)
    mat_plain('wood_door', (0.10, 0.045, 0.02), rough=0.35, coat=0.6)
    mat_plain('window_glass', (0.006, 0.007, 0.009), rough=0.03, spec=0.6)
    mat_plain('iron', (0.018, 0.018, 0.018), rough=0.45, metal=0.7)
    mat_noise('asphalt', (0.030, 0.030, 0.032), (0.060, 0.058, 0.056), scale=6, rough=(0.16, 0.7), bump=0.12)
    mat_slabs('sidewalk', (0.40, 0.385, 0.36), (0.36, 0.35, 0.33), (0.2, 0.19, 0.18))
    mat_noise('granite', (0.30, 0.30, 0.29), (0.40, 0.39, 0.37), scale=8, rough=(0.65, 0.65))
    mat_plain('paint_line', (0.75, 0.74, 0.70), rough=0.6)
    mat_noise('bark', (0.014, 0.013, 0.012), (0.034, 0.031, 0.027), scale=14, bump=0.6)
    mat_noise('soil', (0.05, 0.035, 0.025), (0.09, 0.06, 0.04), scale=20)
    mat_leaves('leaves')
    mat_glass_shop('shop_glass')
    mat_plain('lamp_glow', (1, 1, 1), emit=(1.0, 0.78, 0.5), estr=6.0)
    # concrete / white panels of the gallery building
    mat_noise('concrete_panel', (0.56, 0.55, 0.52), (0.64, 0.63, 0.60), scale=1.5, bump=0.05)
    # sneaker store interior
    mat_noise('store_wall', (0.018, 0.017, 0.016), (0.03, 0.028, 0.026), scale=2, rough=(0.75, 0.75), bump=0.1)
    mat_noise('store_floor', (0.010, 0.010, 0.011), (0.022, 0.021, 0.022), scale=1.2, rough=(0.08, 0.22), bump=0.02)
    mat_plain('lacquer', (0.012, 0.012, 0.012), rough=0.08, coat=1.0)
    mat_plain('led_warm', (1, 1, 1), emit=(1.0, 0.86, 0.7), estr=10.0)
    mat_plain('led_red', (1, 1, 1), emit=(1.0, 0.23, 0.11), estr=9.0)
    mat_plain('led_panel', (0.9, 0.9, 0.9), rough=0.6, emit=(1.0, 0.93, 0.85), estr=0.13)
    mat_plain('shelf_glass', (0.8, 0.85, 0.85), rough=0.05, spec=0.8)
    # gallery interior
    mat_noise('gallery_wall', (0.805, 0.795, 0.765), (0.835, 0.825, 0.795), scale=0.7, rough=(0.86, 0.93), bump=0.012, detail=3.0)
    mat_concrete_floor('gallery_floor')
    mat_plain('ceiling', (0.75, 0.75, 0.73), rough=0.9)
    mat_plain('frame_black', (0.015, 0.015, 0.015), rough=0.35, metal=0.4)
    mat_plain('canvas_side', (0.62, 0.57, 0.48), rough=0.9)
    mat_plain('plinth_white', (0.80, 0.79, 0.76), rough=0.6, spec=0.4)
    mat_plain('steel', (0.62, 0.62, 0.61), rough=0.28, metal=1.0)
    mat_plain('screen_bezel', (0.01, 0.01, 0.01), rough=0.25)
    mat_plain('sign_white', (0.9, 0.9, 0.88), rough=0.4, emit=(1, 0.97, 0.92), estr=1.6)
    mat_plain('sign_grey', (0.085, 0.085, 0.085), rough=0.5)
    mat_volume('haze_store', 0.012)
    mat_volume('haze_gallery', 0.003)


# --------------------------------------------------------------------------------- mesh builder ---
class MB:
    """Accumulates boxes / quads per material, then makes ONE object (fast to build, fast to render)."""

    def __init__(self, name):
        self.name, self.v, self.f, self.mi, self.mats = name, [], [], [], []

    def _m(self, mat):
        if mat not in self.mats:
            self.mats.append(mat)
        return self.mats.index(mat)

    def box(self, x0, x1, y0, y1, z0, z1, mat):
        x0, x1 = min(x0, x1), max(x0, x1)
        y0, y1 = min(y0, y1), max(y0, y1)
        z0, z1 = min(z0, z1), max(z0, z1)
        i = len(self.v)
        self.v += [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
        q = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        k = self._m(mat)
        for a in q:
            self.f.append(tuple(i + j for j in a))
            self.mi.append(k)

    def quad(self, pts, mat):
        i = len(self.v)
        self.v += list(pts)
        self.f.append((i, i + 1, i + 2, i + 3))
        self.mi.append(self._m(mat))

    def cyl(self, x, y, z0, z1, r0, r1=None, mat='iron', n=12, axis='z'):
        r1 = r0 if r1 is None else r1
        i = len(self.v)
        for z, r in ((z0, r0), (z1, r1)):
            for k in range(n):
                a = 2 * math.pi * k / n
                if axis == 'z':
                    self.v.append((x + r * math.cos(a), y + r * math.sin(a), z))
                elif axis == 'y':    # (x, z) given as (x, y) here; axis along y from z0 to z1
                    self.v.append((x + r * math.cos(a), z, y + r * math.sin(a)))
                else:                # along x
                    self.v.append((z, x + r * math.cos(a), y + r * math.sin(a)))
        k = self._m(mat)
        for j in range(n):
            a, b = i + j, i + (j + 1) % n
            self.f.append((a, b, b + n, a + n)); self.mi.append(k)
        self.f.append(tuple(i + j for j in range(n))[::-1]); self.mi.append(k)
        self.f.append(tuple(i + n + j for j in range(n))); self.mi.append(k)

    def tube(self, p0, p1, r0, r1, mat, n=7):
        """Tapered tube between two 3D points (branches)."""
        p0, p1 = np.asarray(p0, float), np.asarray(p1, float)
        d = p1 - p0
        d /= np.linalg.norm(d)
        a = np.cross(d, (0, 0, 1) if abs(d[2]) < 0.9 else (1, 0, 0))
        a /= np.linalg.norm(a)
        b = np.cross(d, a)
        i = len(self.v)
        for p, r in ((p0, r0), (p1, r1)):
            for k in range(n):
                ang = 2 * math.pi * k / n
                self.v.append(tuple(p + r * (math.cos(ang) * a + math.sin(ang) * b)))
        k = self._m(mat)
        for j in range(n):
            q, w = i + j, i + (j + 1) % n
            self.f.append((q, w, w + n, q + n)); self.mi.append(k)

    def build(self, smooth=False, coll=None):
        me = bpy.data.meshes.new(self.name)
        me.from_pydata(self.v, [], self.f)
        me.polygons.foreach_set('material_index', self.mi)
        for mname in self.mats:
            me.materials.append(MATS[mname])
        if smooth:
            me.shade_smooth()
        ob = bpy.data.objects.new(self.name, me)
        (coll or bpy.context.scene.collection).objects.link(ob)
        return ob


def bevel(ob, width=0.004):
    mod = ob.modifiers.new('bevel', 'BEVEL')
    mod.width = width
    mod.segments = 2
    mod.limit_method = 'ANGLE'
    mod.use_clamp_overlap = True
    return ob


def link(ob, coll=None):
    (coll or bpy.context.scene.collection).objects.link(ob)
    return ob


def image_plane(name, path, w, h, loc, rot, rough=0.6, alpha=False, emit=0.0, spec=0.35):
    me = bpy.data.meshes.new(name)
    me.from_pydata([(-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name='UVMap')
    uv.data.foreach_set('uv', [0, 0, 1, 0, 1, 1, 0, 1])
    me.materials.append(mat_image('m_' + name, path, rough=rough, spec=spec, alpha=alpha, emit=emit))
    ob = bpy.data.objects.new(name, me)
    ob.location, ob.rotation_euler = loc, rot
    return link(ob)


def relief(name, mat, scale=1.0):
    d = np.load(os.path.join(ROOT, 'models', 'relief_%s.npz' % name))
    v, t, uv = d['v'] * scale, d['t'], d['uv']
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(v))
    me.vertices.foreach_set('co', v.ravel())
    me.loops.add(len(t) * 3)
    me.loops.foreach_set('vertex_index', t.ravel())
    me.polygons.add(len(t))
    me.polygons.foreach_set('loop_start', np.arange(0, len(t) * 3, 3))
    me.polygons.foreach_set('loop_total', np.full(len(t), 3))
    me.update()
    lay = me.uv_layers.new(name='UVMap')
    lay.data.foreach_set('uv', uv[t.ravel()].ravel())
    me.materials.append(mat)
    me.shade_smooth()
    return link(bpy.data.objects.new(name, me))


def text(body, font, size, loc, rot, mat, extrude=0.0, align='CENTER', spacing=1.0):
    cu = bpy.data.curves.new('t_' + body[:12], 'FONT')
    cu.body = body
    cu.font = bpy.data.fonts.load(os.path.join(FONTS, font), check_existing=True)
    cu.size = size
    cu.extrude = extrude
    cu.align_x = align
    cu.align_y = 'CENTER'
    cu.space_character = spacing
    ob = bpy.data.objects.new('t_' + body[:12], cu)
    ob.data.materials.append(MATS[mat])
    ob.location, ob.rotation_euler = loc, rot
    return link(ob)


# ------------------------------------------------------------------------------------- the city ---
# Street along +y. Road x in [-5, 5] (z = -0.15), sidewalks [-9, -5] and [5, 9] (z = 0).
# Left side (the stores, sunlit): brownstones set back at x = -12 behind areaways, commercial fronts at x = -9.
# Right side (in shade): brownstones at x = +12.
ROAD, WALK, LINE = 5.0, 9.0, 12.0

# left block: (type, y0, y1, material)
LEFT = [('bs', -60, -52, 'brick_red'), ('bs', -52, -44, 'brownstone'), ('bs', -44, -37, 'brick_dark'),
        ('bs', -37, -30, 'brownstone'), ('bs', -30, -23, 'brick_red'), ('bs', -23, -16, 'brownstone'),
        ('bs', -16, -9, 'brick_red'), ('bs', -9, -2, 'brownstone'), ('bs', -2, 5, 'brick_red'),
        ('store', 5, 17, 'brick_red'), ('bs', 17, 24, 'brownstone'), ('bs', 24, 31, 'brick_dark'),
        ('bs', 31, 38, 'brownstone'), ('gallery', 38, 54, 'concrete_panel'), ('bs', 54, 62, 'brick_red'),
        ('bs', 62, 70, 'brownstone'), ('bs', 70, 78, 'brick_dark'), ('bs', 78, 86, 'brick_red'),
        ('bs', 86, 94, 'brownstone'), ('bs', 94, 102, 'brick_red'), ('tall', 102, 130, 'brick_dark')]
RIGHT_MATS = ['brick_red', 'brownstone', 'brick_dark', 'brick_red', 'brownstone', 'brick_red', 'brick_dark', 'brownstone']

STORE = dict(y0=5.6, y1=16.4, z0=0.0, z1=4.2, depth=11.0)          # interior of the sneaker store
GALLERY = dict(y0=38.4, y1=53.6, z0=0.0, z1=5.2, depth=17.0)       # interior of the gallery


def windows_row(mb, side, fx, y0, y1, z0, z1, n, wz0, wz1, wall_mat, frame='paint_white', lintel='limestone',
                recess=0.22, thick=0.45, w=1.1):
    """One floor of facade between z0 and z1, with n windows from wz0 to wz1. side=+1: facade faces +x."""
    s = side
    fb = fx - s * thick                       # back of the wall
    gaps = (y1 - y0 - n * w) / n
    ys = [y0 + gaps / 2 + k * (w + gaps) for k in range(n)]
    mb.box(fx, fb, y0, y1, z0, wz0, wall_mat)
    mb.box(fx, fb, y0, y1, wz1, z1, wall_mat)
    edges = [y0] + sum([[a, a + w] for a in ys], []) + [y1]
    for a, b in zip(edges[0::2], edges[1::2]):
        mb.box(fx, fb, a, b, wz0, wz1, wall_mat)
    for a in ys:
        b = a + w
        gx = fx - s * recess
        mb.box(gx, gx - s * 0.04, a, b, wz0, wz1, 'window_glass')
        # sash frame + meeting rail
        for (p, q, r, t) in ((a, a + 0.07, wz0, wz1), (b - 0.07, b, wz0, wz1), (a, b, wz0, wz0 + 0.08), (a, b, wz1 - 0.07, wz1),
                             (a, b, (wz0 + wz1) / 2 - 0.035, (wz0 + wz1) / 2 + 0.035)):
            mb.box(gx + s * 0.05, gx - s * 0.01, p, q, r, t, frame)
        # reveal sides (inside the opening)
        mb.box(fx, gx, a - 0.001, a + 0.001, wz0, wz1, wall_mat)
        # sill and lintel
        mb.box(fx + s * 0.07, fx - s * 0.05, a - 0.08, b + 0.08, wz0 - 0.09, wz0, lintel)
        mb.box(fx + s * 0.06, fx - s * 0.02, a - 0.1, b + 0.1, wz1, wz1 + 0.32, lintel)
        mb.box(fx + s * 0.10, fx - s * 0.02, a - 0.14, b + 0.14, wz1 + 0.32, wz1 + 0.38, lintel)
    return ys


def cornice(mb, side, fx, y0, y1, z, mat='paint_black', depth=0.75):
    s = side
    mb.box(fx, fx + s * 0.18, y0, y1, z, z + 0.55, mat)                  # frieze
    mb.box(fx, fx + s * depth, y0, y1, z + 0.55, z + 0.75, mat)         # crown
    mb.box(fx, fx + s * (depth - 0.08), y0, y1, z + 0.75, z + 0.82, mat)
    y = y0 + 0.25
    while y < y1 - 0.2:                                                  # brackets
        mb.box(fx, fx + s * (depth - 0.12), y, y + 0.14, z + 0.2, z + 0.55, mat)
        y += 0.85
    y = y0 + 0.08
    while y < y1 - 0.08:                                                 # dentils
        mb.box(fx + s * 0.18, fx + s * 0.27, y, y + 0.07, z + 0.42, z + 0.52, mat)
        y += 0.16


def brownstone(mb, side, y0, y1, mat, floors=4, line=LINE, fence_x=WALK):
    """A row house: garden level, parlor floor reached by a stoop, upper floors, cornice."""
    s = side
    fx = -line if s > 0 else line            # facade plane (left side faces +x)
    dep = 14.0
    back = fx - s * dep
    w = y1 - y0
    stone = 'brownstone' if mat != 'brownstone' else 'limestone'
    frame = 'paint_white' if rng.random() < 0.5 else 'paint_black'
    n = 3 if w >= 6.5 else 2
    # stoop at one side
    door_left = rng.random() < 0.5
    dy0, dy1 = (y0 + 0.5, y0 + 2.1) if door_left else (y1 - 2.1, y1 - 0.5)
    zp = 1.9                                                             # parlor floor height
    # garden level (front wall, windows under the stoop side)
    mb.box(fx, back, y0, y1, -0.6, -0.15, stone)
    windows_row(mb, s, fx, y0 if not door_left else dy1 + 0.2, y1 if door_left else dy0 - 0.2, -0.15, zp, max(1, n - 1), 0.35, 1.55, stone,
                frame=frame, lintel=stone)
    if door_left:
        mb.box(fx, fx - s * 0.45, y0, dy1 + 0.2, -0.15, zp, stone)
    else:
        mb.box(fx, fx - s * 0.45, dy0 - 0.2, y1, -0.15, zp, stone)
    # parlor floor: door + tall windows
    z0, z1 = zp, zp + 3.6
    wy0, wy1 = (dy1 + 0.25, y1) if door_left else (y0, dy0 - 0.25)
    windows_row(mb, s, fx, wy0, wy1, z0, z1, max(1, n - 1), z0 + 0.45, z0 + 2.75, mat, frame=frame, w=1.15)
    dA, dB = (y0, dy1 + 0.25) if door_left else (dy0 - 0.25, y1)
    mb.box(fx, fx - s * 0.45, dA, dB, z0 + 2.95, z1, mat)
    mb.box(fx, fx - s * 0.45, dA, dy0, z0, z0 + 2.95, mat) if door_left else mb.box(fx, fx - s * 0.45, dy1, dB, z0, z0 + 2.95, mat)
    mb.box(fx, fx - s * 0.45, dy1, dB, z0, z0 + 2.95, mat) if door_left else mb.box(fx, fx - s * 0.45, dA, dy0, z0, z0 + 2.95, mat)
    mb.box(fx - s * 0.30, fx - s * 0.38, dy0, dy1, z0, z0 + 2.55, 'wood_door')
    mb.box(fx - s * 0.28, fx - s * 0.36, dy0, dy1, z0 + 2.6, z0 + 2.9, 'window_glass')
    mb.box(fx + s * 0.25, fx - s * 0.02, dy0 - 0.35, dy1 + 0.35, z0 + 2.95, z0 + 3.25, stone)     # door hood
    mb.box(fx + s * 0.30, fx - s * 0.02, dy0 - 0.45, dy1 + 0.45, z0 + 3.25, z0 + 3.35, stone)
    # stoop: 9 steps down to the sidewalk, cheek walls, iron rails
    run = 2.75
    for k in range(9):
        zt = zp - k * (zp / 9)
        mb.box(fx, fx + s * (0.3 + (k + 1) * run / 9), dy0, dy1, -0.15, zt, stone)
    for yy in (dy0 - 0.22, dy1):
        mb.box(fx, fx + s * (run + 0.3), yy, yy + 0.22, -0.15, 0.45, stone)
        for k in range(10):
            xx = fx + s * (0.4 + k * run / 9.5)
            zz = zp - k * zp / 9.5 + 0.9
            mb.box(xx - 0.012, xx + 0.012, yy + 0.1, yy + 0.124, 0.3, zz, 'iron')
        mb.quad([(fx + s * 0.3, yy + 0.09, zp + 0.95), (fx + s * (run + 0.4), yy + 0.09, 0.95),
                 (fx + s * (run + 0.4), yy + 0.14, 0.95), (fx + s * 0.3, yy + 0.14, zp + 0.95)], 'iron')
    # upper floors
    z = z1
    for k in range(floors - 2):
        windows_row(mb, s, fx, y0, y1, z, z + 3.1, n, z + 0.75, z + 2.55, mat, frame=frame)
        z += 3.1
    cornice(mb, s, fx, y0, y1, z, mat='paint_black' if rng.random() < 0.6 else 'paint_green')
    mb.box(fx, back, y0, y1, z, z + 0.4, mat)
    mb.box(back, back + s * 0.3, y0, y1, -0.6, z, mat)
    for yy in (y0, y1):
        mb.box(fx, back, yy - 0.15, yy + 0.15, -0.6, z + 0.3, mat)        # party walls
    # areaway: paving + iron fence on the sidewalk line, gap at the stoop
    fxw = -fence_x if s > 0 else fence_x
    mb.box(fx, fxw, y0, y1, -0.15, -0.02, 'granite')
    mb.box(fxw, fxw - s * 0.25, y0, y1, -0.15, 0.06, 'granite')
    for a, b in ((y0, dy0 - 0.25), (dy1 + 0.25, y1)):
        if b - a < 0.4:
            continue
        mb.box(fxw - s * 0.10, fxw - s * 0.14, a, b, 0.9, 0.95, 'iron')
        mb.box(fxw - s * 0.10, fxw - s * 0.14, a, b, 0.12, 0.16, 'iron')
        yy = a + 0.06
        while yy < b - 0.03:
            mb.box(fxw - s * 0.105, fxw - s * 0.135, yy, yy + 0.022, 0.06, 1.02, 'iron')
            yy += 0.13
    return z


def fire_escape(mb, fx, y0, y1, zs):
    """Black iron fire escape on a facade facing +x: balconies at each floor, railings, ladders."""
    for k, z in enumerate(zs):
        mb.box(fx, fx + 1.05, y0, y1, z - 0.04, z, 'iron')                      # platform
        for (a, b, c, d) in ((fx + 1.0, fx + 1.05, y0, y1), (fx, fx + 1.05, y0, y0 + 0.05), (fx, fx + 1.05, y1 - 0.05, y1)):
            mb.box(a, b, c, d, z + 0.95, z + 1.0, 'iron')                         # top rail
            mb.box(a, b, c, d, z + 0.45, z + 0.48, 'iron')
        yy = y0
        while yy <= y1:
            mb.box(fx + 1.0, fx + 1.04, yy, yy + 0.025, z, z + 1.0, 'iron')
            yy += 0.25
        for yy in (y0 + 0.3, y1 - 0.5):                                         # brackets
            mb.quad([(fx, yy, z - 0.04), (fx + 1.0, yy, z - 0.04), (fx, yy, z - 0.9), (fx, yy, z - 0.85)], 'iron')
        if k < len(zs) - 1:                                                       # stair to the next level
            zn = zs[k + 1]
            ya, yb = (y0 + 0.4, y0 + 2.6) if k % 2 == 0 else (y1 - 2.6, y1 - 0.4)
            for xx in (fx + 0.35, fx + 0.85):
                mb.quad([(xx, ya, z), (xx, yb, zn), (xx + 0.04, yb, zn), (xx + 0.04, ya, z)], 'iron')
            for st in range(12):
                f = st / 12
                y = ya + (yb - ya) * f
                zz = z + (zn - z) * f
                mb.box(fx + 0.35, fx + 0.89, y, y + 0.05, zz, zz + 0.02, 'iron')


def store_building(mb, y0, y1, mat):
    """5-storey brick tenement. Ground floor: the sneaker store, flush with the sidewalk."""
    fx = -WALK
    dep = 14.0
    back = fx - dep
    S = STORE
    # ground floor storefront frame
    mb.box(fx, fx - 0.5, y0, S['y0'], 0, 4.9, 'brick_black')
    mb.box(fx, fx - 0.5, S['y1'], y1, 0, 4.9, 'brick_black')
    mb.box(fx + 0.02, fx - 0.5, S['y0'], S['y1'], 0, 0.35, 'brick_black')         # stall riser
    mb.box(fx + 0.04, fx - 0.5, S['y0'], S['y1'], 3.75, 4.9, 'paint_black')        # sign band
    for yy in np.linspace(S['y0'], S['y1'] - 0.12, 4):                              # mullions
        mb.box(fx + 0.03, fx - 0.12, yy, yy + 0.12, 0.35, 3.75, 'paint_black')
    mb.box(fx + 0.03, fx - 0.12, S['y0'], S['y1'], 3.62, 3.75, 'paint_black')
    mb.box(fx + 0.03, fx - 0.12, S['y0'], S['y1'], 0.35, 0.42, 'paint_black')
    # upper floors: brick with 4 windows each, fire escape
    z = 4.9
    zs = []
    for k in range(4):
        windows_row(mb, 1, fx, y0, y1, z, z + 3.0, 4, z + 0.7, z + 2.45, mat, frame='paint_black', lintel='limestone', w=1.0)
        zs.append(z + 0.05)
        z += 3.0
    cornice(mb, 1, fx, y0, y1, z, mat='paint_black', depth=0.85)
    mb.box(fx, back, y0, y1, z, z + 0.4, mat)
    for yy in (y0, y1):
        mb.box(fx, back, yy - 0.15, yy + 0.15, 0, z + 0.3, mat)
    fire_escape(mb, fx, y0 + 2.0, y1 - 2.0, zs)
    # interior shell
    ix = fx - 0.5
    bx = fx - S['depth']
    mb.box(ix, bx, S['y0'], S['y1'], -0.05, 0.0, 'store_floor')
    mb.box(ix, bx, S['y0'], S['y1'], S['z1'], S['z1'] + 0.1, 'store_wall')
    mb.box(bx, bx - 0.1, S['y0'], S['y1'], 0, S['z1'], 'store_wall')
    for yy in (S['y0'] - 0.1, S['y1']):
        mb.box(ix, bx, yy, yy + 0.1, 0, S['z1'], 'store_wall')
    mb.box(fx - 0.5, bx, y0, y1, 4.2, 4.9, 'paint_black')
    return z


def gallery_building(mb, y0, y1):
    """Contemporary gallery: concrete panels, a full-height glass ground floor, ribbon windows."""
    fx = -WALK
    G = GALLERY
    dep = G['depth'] + 1
    back = fx - dep
    top = 15.0
    # ground floor: glass wall from y0+0.4 to y1-0.4 between concrete piers
    mb.box(fx + 0.02, fx - 0.6, y0, G['y0'], 0, top, 'concrete_panel')
    mb.box(fx + 0.02, fx - 0.6, G['y1'], y1, 0, top, 'concrete_panel')
    mb.box(fx + 0.05, fx - 0.6, G['y0'], G['y1'], 5.5, 6.8, 'concrete_panel')      # sign band
    for yy in np.linspace(G['y0'], G['y1'] - 0.06, 6):
        mb.box(fx + 0.02, fx - 0.06, yy, yy + 0.06, 0, 5.5, 'paint_black')
    mb.box(fx + 0.02, fx - 0.06, G['y0'], G['y1'], 5.42, 5.5, 'paint_black')
    # upper floors: ribbon windows
    for z in (6.8, 10.9):
        mb.box(fx + 0.02, fx - 0.6, G['y0'], G['y1'], z, z + 0.9, 'concrete_panel')
        mb.box(fx - 0.25, fx - 0.3, G['y0'], G['y1'], z + 0.9, z + 3.2, 'window_glass')
        for yy in np.linspace(G['y0'], G['y1'] - 0.05, 9):
            mb.box(fx - 0.2, fx - 0.25, yy, yy + 0.05, z + 0.9, z + 3.2, 'paint_black')
        mb.box(fx + 0.02, fx - 0.6, G['y0'], G['y1'], z + 3.2, z + 4.1, 'concrete_panel')
    mb.box(fx + 0.02, back, y0, y1, top, top + 0.3, 'concrete_panel')
    # interior
    ix, bx = fx - 0.1, fx - G['depth']
    mb.box(ix, bx, G['y0'], G['y1'], -0.05, 0.0, 'gallery_floor')
    mb.box(ix, bx, G['y0'], G['y1'], G['z1'], G['z1'] + 0.1, 'ceiling')
    mb.box(bx, bx - 0.15, G['y0'], G['y1'], 0, G['z1'], 'gallery_wall')
    for yy in (G['y0'] - 0.15, G['y1']):
        mb.box(ix, bx, yy, yy + 0.15, 0, G['z1'], 'gallery_wall')
    mb.box(fx - 0.6, bx, y0, y1, 5.2, 5.5, 'ceiling')
    return top


def tall_building(mb, y0, y1, mat):
    fx = -WALK
    z = 0
    mb.box(fx, fx - 20, y0, y1, 0, 4.5, 'paint_black')
    z = 4.5
    for k in range(12):
        windows_row(mb, 1, fx, y0, y1, z, z + 3.0, int((y1 - y0) / 2.2), z + 0.6, z + 2.5, mat, frame='paint_black', w=1.2)
        z += 3.0
    mb.box(fx, fx - 20, y0, y1, z, z + 0.5, mat)


def street(mb):
    y0, y1 = -80, 140
    mb.box(-ROAD, ROAD, y0, y1, -0.35, -0.15, 'asphalt')
    for s in (-1, 1):
        mb.box(s * ROAD, s * (ROAD + 0.25), y0, y1, -0.35, 0.0, 'granite')           # curb
        mb.box(s * (ROAD + 0.25), s * WALK, y0, y1, -0.3, 0.0, 'sidewalk')
    # lane markings: double yellow is not typical of a one-way street: white dashes + a crosswalk far away
    y = y0
    while y < y1:
        mb.box(-0.06, 0.06, y, y + 3.0, -0.15, -0.148, 'paint_line')
        y += 9.0
    for k in range(14):
        x = -ROAD + 0.4 + k * 0.7
        mb.box(x, x + 0.45, 118, 122, -0.15, -0.148, 'paint_line')
    # cross street beyond y = 130: nothing but asphalt and the far plate
    mb.box(-60, 60, 130, 160, -0.35, -0.15, 'asphalt')


def tree(name, x, y, h=7.5, crown=3.2, seed=0):
    r = np.random.default_rng(seed)
    mb = MB(name + '_trunk')
    mb.box(x - 0.6, x + 0.6, y - 0.6, y + 0.6, -0.05, 0.02, 'soil')
    for a, b in ((x - 0.62, x - 0.58), (x + 0.58, x + 0.62)):
        mb.box(a, b, y - 0.62, y + 0.62, 0, 0.12, 'iron')
    mb.box(x - 0.62, x + 0.62, y - 0.62, y - 0.58, 0, 0.12, 'iron')
    mb.box(x - 0.62, x + 0.62, y + 0.58, y + 0.62, 0, 0.12, 'iron')
    mb.cyl(x, y, 0, h * 0.55, 0.12, 0.08, 'bark', n=10)
    tips = []
    for k in range(5):
        a = r.uniform(0, 2 * math.pi)
        z0 = h * r.uniform(0.38, 0.55)
        dx, dy = math.cos(a) * crown * 0.55, math.sin(a) * crown * 0.55
        mid = (x + dx * 0.45, y + dy * 0.45, z0 + (h * 0.75 - z0) * 0.6)
        mb.tube((x, y, z0 - 0.3), mid, 0.07, 0.045, 'bark')
        mb.tube(mid, (x + dx, y + dy, h * 0.75), 0.045, 0.015, 'bark')
        tips.append((x + dx, y + dy, h * 0.75))
    trunk = mb.build()
    # crown: clusters of leaf quads
    V, F, C = [], [], []
    clusters = [(x + r.normal(0, crown * 0.35), y + r.normal(0, crown * 0.35), h * r.uniform(0.62, 0.95)) for _ in range(16)] + tips
    for cx, cy, cz in clusters:
        rad = crown * r.uniform(0.3, 0.5)
        n = 850
        p = r.normal(0, 1, (n, 3))
        p /= np.linalg.norm(p, axis=1)[:, None]
        p *= rad * r.uniform(0.55, 1.0, (n, 1)) ** 0.5
        p[:, 2] *= 0.75
        p += (cx, cy, cz)
        for q in p:
            sz = r.uniform(0.05, 0.085)
            ax = r.normal(0, 1, 3); ax /= np.linalg.norm(ax)
            bx = np.cross(ax, r.normal(0, 1, 3)); bx /= np.linalg.norm(bx)
            i = len(V)
            V += [tuple(q - ax * sz), tuple(q + bx * sz * 0.55), tuple(q + ax * sz), tuple(q - bx * sz * 0.55)]
            F.append((i, i + 1, i + 2, i + 3))
            g = r.uniform(0, 1)
            C.append((0.045 + 0.06 * g, 0.10 + 0.10 * g, 0.02 + 0.025 * g, 1))
    me = bpy.data.meshes.new(name + '_leaves')
    me.from_pydata(V, [], F)
    ca = me.color_attributes.new('col', 'FLOAT_COLOR', 'CORNER')
    ca.data.foreach_set('color', np.repeat(np.array(C), 4, axis=0).ravel())
    me.materials.append(MATS['leaves'])
    leaves = link(bpy.data.objects.new(name + '_leaves', me))
    return trunk, leaves


def lamp_post(mb, x, y, side):
    mb.cyl(x, y, 0, 0.5, 0.12, 0.1, 'iron', n=10)
    mb.cyl(x, y, 0.5, 6.5, 0.07, 0.055, 'iron', n=10)
    mb.box(x, x - side * 1.6, y - 0.03, y + 0.03, 6.4, 6.48, 'iron')
    mb.box(x - side * 1.4, x - side * 1.75, y - 0.12, y + 0.12, 6.15, 6.4, 'iron')
    mb.box(x - side * 1.42, x - side * 1.73, y - 0.1, y + 0.1, 6.1, 6.15, 'lamp_glow')


def hydrant(mb, x, y):
    mb.cyl(x, y, 0, 0.55, 0.11, 0.1, 'paint_green', n=12)
    mb.cyl(x, y, 0.55, 0.68, 0.08, 0.03, 'paint_green', n=12)
    mb.box(x - 0.17, x + 0.17, y - 0.04, y + 0.04, 0.32, 0.4, 'paint_green')


def far_plate():
    """End of the street: a frame of the real New York footage (sunset skyline), far away, as a backdrop."""
    path = os.path.join(ROOT, 'compositing', 'plates', 'far_skyline.png')
    if not os.path.exists(path):
        return None
    w = 170.0
    h = w * 512 / 790
    ob = image_plane('far_plate', path, w, h, (0, 600, h / 2 - 3.0), (math.radians(90), 0, 0), emit=1.0, rough=1.0, alpha=True)
    m = ob.data.materials[0]
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0, 0, 0, 1)
    for l in list(m.node_tree.links):
        if l.to_socket == b.inputs['Base Color']:
            m.node_tree.links.remove(l)
    ob.visible_shadow = False
    return ob


def build_city():
    city = MB('city')
    street(city)
    for kind, y0, y1, mat in LEFT:
        if kind == 'bs':
            brownstone(city, 1, y0, y1, mat, floors=4 + int(rng.random() < 0.4))
        elif kind == 'store':
            store_building(city, y0, y1, mat)
        elif kind == 'gallery':
            gallery_building(city, y0, y1)
        else:
            tall_building(city, y0, y1, mat)
    y = -60.0
    k = 0
    while y < 130:
        w = 7.0 + (k % 3)
        brownstone(city, -1, y, y + w, RIGHT_MATS[k % len(RIGHT_MATS)], floors=4 + (k % 2))
        y += w
        k += 1
    for yy in (-48, -22, 3, 28, 60, 86, 112):
        lamp_post(city, -(ROAD + 0.55), yy, -1)
    for yy in (-35, -8, 18, 46, 74, 100):
        lamp_post(city, ROAD + 0.55, yy, 1)
    hydrant(city, -(ROAD + 0.7), 20.2)
    # NYC bins / bollards in front of the gallery
    for yy in (40.0, 52.0):
        city.cyl(-(ROAD + 0.8), yy, 0, 0.9, 0.11, 0.11, 'iron', n=10)
    city.build()
    trees = []
    for k, yy in enumerate((-42, -27, -13, -4.5, 25.5, 34.5, 58, 66, 82, 97)):
        trees += tree('treeL%d' % k, -(ROAD + 1.1), yy, h=rng.uniform(7.5, 9.5), crown=rng.uniform(2.6, 3.4), seed=k)
    for k, yy in enumerate((-50, -36, -20, -6, 8, 22, 37, 52, 68, 84, 99, 115)):
        trees += tree('treeR%d' % k, ROAD + 1.1, yy, h=rng.uniform(7.5, 9.5), crown=rng.uniform(2.6, 3.4), seed=50 + k)
    far_plate()


# ------------------------------------------------------------------------------- sneaker store ---
def build_store():
    S = STORE
    fx = -WALK
    # shop window
    me = bpy.data.meshes.new('store_window')
    gx = fx - 0.05
    me.from_pydata([(gx, S['y0'], 0.42), (gx, S['y1'], 0.42), (gx, S['y1'], 3.62), (gx, S['y0'], 3.62)], [], [(0, 1, 2, 3)])
    me.materials.append(MATS['shop_glass'])
    link(bpy.data.objects.new('store_window', me))
    # sign: SVR letters (the artist's own logo file) + CUSTOM in Archivo
    logo = os.path.join(ROOT, 'assets', 'originals', 'svr-logo-letters.webp')
    image_plane('sign_logo', logo, 1.55, 1.55 * 1334 / 2162, (fx + 0.06, (S['y0'] + S['y1']) / 2 - 1.2, 4.32),
                (math.radians(90), 0, math.radians(90)), alpha=True, emit=2.2, rough=0.4)
    text('CUSTOM SNEAKERS', 'Archivo-Condensed62-W850.ttf', 0.34, (fx + 0.06, (S['y0'] + S['y1']) / 2 + 1.25, 4.32),
         (math.radians(90), 0, math.radians(90)), 'sign_white', spacing=1.15)
    mb = MB('store_fit')
    cx = fx - 4.6
    cy = (S['y0'] + S['y1']) / 2
    # central plinth (gold AF1 floats above it)
    mb.box(cx - 0.5, cx + 0.5, cy - 0.5, cy + 0.5, 0, 0.95, 'lacquer')
    for (a, b, c, d) in ((cx - 0.5, cx + 0.5, cy - 0.51, cy - 0.5), (cx - 0.5, cx + 0.5, cy + 0.5, cy + 0.51),
                         (cx - 0.51, cx - 0.5, cy - 0.5, cy + 0.5), (cx + 0.5, cx + 0.51, cy - 0.5, cy + 0.5)):
        mb.box(a, b, c, d, 0.935, 0.95, 'led_warm')
    # left wall (y0 side) niche with backlit glass shelves: cartoon AF1 + pouch
    wy = S['y0']
    mb.box(fx - 3.0, fx - 7.4, wy, wy + 0.45, 0, 4.2, 'store_wall')
    for zz in (1.05, 1.75):
        mb.box(fx - 3.3, fx - 7.1, wy + 0.45, wy + 0.9, zz - 0.02, zz, 'shelf_glass')
    mb.box(fx - 3.3, fx - 7.1, wy + 0.44, wy + 0.46, 0.6, 2.6, 'led_panel')      # backlight panel
    # ceiling light slots + a red line (the signal red of the identity), back wall
    for xx in (fx - 2.0, fx - 4.6, fx - 7.2):
        mb.box(xx - 0.03, xx + 0.03, S['y0'] + 0.8, S['y1'] - 0.8, S['z1'] - 0.02, S['z1'], 'led_warm')
    bx = fx - S['depth']
    mb.box(bx + 0.02, bx + 0.05, S['y0'] + 1.0, S['y1'] - 1.0, 2.35, 2.38, 'led_red')
    bevel(mb.build(), 0.003)
    # haze inside the store (light beams)
    vol = MB('store_haze')
    vol.box(fx - 0.2, fx - S['depth'] + 0.1, S['y0'] + 0.1, S['y1'] - 0.1, 0.02, S['z1'] - 0.05, 'haze_store')
    vol.build()
    text('SVR', 'Archivo-Condensed62-W850.ttf', 0.62, (bx + 0.06, cy, 3.0), (math.radians(90), 0, math.radians(90)), 'sign_white', spacing=1.1)
    # the objects (photo reliefs)
    gold = relief('sneaker_af1_gold', mat_image('m_af1_gold', os.path.join(A, 'sneaker_af1_gold_edge.png'), rough=0.42, coat=0.22))
    gold.location = (cx, cy, 1.45)
    gold.rotation_euler = (math.radians(90), 0, math.radians(90))
    cart = relief('sneaker_af1_cartoon', mat_image('m_af1_cartoon', os.path.join(A, 'sneaker_af1_cartoon_edge.png'), rough=0.45, coat=0.18))
    cart.location = (fx - 4.6, wy + 0.68, 1.05 + 0.135)
    cart.rotation_euler = (math.radians(90), 0, math.radians(180))
    pouch = relief('pouch_scarface', mat_image('m_pouch', os.path.join(A, 'pouch_scarface_edge.png'), rough=0.5))
    pouch.location = (fx - 4.6, wy + 0.66, 1.75 + 0.087)
    pouch.rotation_euler = (math.radians(90), 0, math.radians(180))
    # lights
    spot('spot_gold', (cx + 0.15, cy, S['z1'] - 0.1), (cx, cy, 1.4), 900, 16, 0.45, (1.0, 0.9, 0.78), radius=0.05)
    spot('spot_gold_rim', (cx - 1.6, cy - 1.2, 3.4), (cx, cy, 1.45), 380, 20, 0.6, (1.0, 0.86, 0.7), radius=0.08)
    sb = (cx + 0.75, cy + 0.45, 2.15)
    area('gold_softbox', sb, (Vector((cx, cy, 1.45)) - Vector(sb)).to_track_quat('-Z', 'Y').to_euler(), 55, 0.7, (1.0, 0.95, 0.88))
    spot('spot_niche', (fx - 4.6, wy + 2.2, 3.9), (fx - 4.6, wy + 0.7, 1.3), 320, 34, 0.55, (1.0, 0.9, 0.8), radius=0.1)
    spot('spot_pouch', (fx - 4.6, wy + 1.8, 3.4), (fx - 4.6, wy + 0.66, 1.84), 260, 20, 0.5, (1.0, 0.9, 0.8), radius=0.06)
    area('store_fill', (fx - 4.6, cy, S['z1'] - 0.15), (0, 0, 0), 140, 6.0, (1.0, 0.85, 0.7))
    return gold


# ------------------------------------------------------------------------------------- gallery ---
HERO = (-18.0, 45.5)            # the plinth with Paint-Board 01
SCREEN_X = -17.5                 # the screen (site) on the street-side wall
PAINTINGS = [  # (file, wall x-centre) on the wall y = GALLERY y1, facing -y ; height of the canvas (m)
    ('painting_braids.png', -12.6, 1.30),
    ('painting_hand_gloves.png', -16.0, 1.30),
    ('painting_sheet_music_bandana.png', -19.4, 1.30),
    ('painting_smoking_profile.png', -22.8, 1.30),
]


def build_gallery():
    G = GALLERY
    fx = -WALK
    me = bpy.data.meshes.new('gallery_glass')
    gx = fx - 0.02
    me.from_pydata([(gx, G['y0'], 0), (gx, G['y1'], 0), (gx, G['y1'], 5.42), (gx, G['y0'], 5.42)], [], [(0, 1, 2, 3)])
    me.materials.append(MATS['shop_glass'])
    link(bpy.data.objects.new('gallery_glass', me))
    # sign: the artist's logo (grey oval + letters) and the name, on the concrete band
    cy = (G['y0'] + G['y1']) / 2
    mb = MB('gallery_fit')
    oval_w, oval_h = 2.1, 2.1 * 768 / 1627
    n = 48
    pts = [(fx + 0.07, cy - 3.2 + oval_w / 2 * math.cos(2 * math.pi * k / n), 6.15 + oval_h / 2 * math.sin(2 * math.pi * k / n)) for k in range(n)]
    mb.v += pts
    mb.f.append(tuple(range(n)))
    mb.mi.append(mb._m('sign_grey'))
    image_plane('gallery_logo', os.path.join(ROOT, 'assets', 'originals', 'svr-logo-letters.webp'), oval_w * 0.78, oval_w * 0.78 * 1334 / 2162,
                (fx + 0.08, cy - 3.2, 6.15), (math.radians(90), 0, math.radians(90)), alpha=True, rough=0.4)
    text('SVR ART', 'Archivo-Condensed62-W850.ttf', 0.85, (fx + 0.07, cy + 0.9, 6.15), (math.radians(90), 0, math.radians(90)), 'paint_black', extrude=0.02, spacing=1.08)
    text('A STREET OF ART — NEW YORK', 'GeistMono-W500.ttf', 0.16, (fx + 0.01, cy + 2.6, 4.75), (math.radians(90), 0, math.radians(90)), 'paint_white', spacing=1.2)
    # paintings
    wall_y = G['y1']
    for k, (f, cxp, h) in enumerate(PAINTINGS):
        img = bpy.data.images.load(os.path.join(A, f), check_existing=True)
        w = h * img.size[0] / img.size[1]
        cz = 1.62
        yv = wall_y - 0.045
        image_plane('painting_%d' % k, os.path.join(A, f), w, h, (cxp, yv, cz), (math.radians(90), 0, 0), rough=0.74, spec=0.2)
        mb.box(cxp - w / 2, cxp + w / 2, yv + 0.0005, wall_y, cz - h / 2, cz + h / 2, 'canvas_side')
        g, p, d = 0.008, 0.012, 0.055                                             # gap, profile, depth
        for (a, b, c, e) in ((cxp - w / 2 - g - p, cxp - w / 2 - g, cz - h / 2 - g - p, cz + h / 2 + g + p),
                             (cxp + w / 2 + g, cxp + w / 2 + g + p, cz - h / 2 - g - p, cz + h / 2 + g + p),
                             (cxp - w / 2 - g, cxp + w / 2 + g, cz - h / 2 - g - p, cz - h / 2 - g),
                             (cxp - w / 2 - g, cxp + w / 2 + g, cz + h / 2 + g, cz + h / 2 + g + p)):
            mb.box(a, b, wall_y - d, wall_y, c, e, 'frame_black')
        mb.box(cxp - w / 2 - g, cxp + w / 2 + g, wall_y - 0.004, wall_y, cz - h / 2 - g, cz + h / 2 + g, 'frame_black')
        spot('spot_p%d' % k, (cxp, wall_y - 2.6, 4.75), (cxp, wall_y, cz), PAINT_SPOT_W, 29, 0.55, (1.0, 0.96, 0.9), radius=0.06)
        # wall label
        mb.box(cxp + w / 2 + 0.25, cxp + w / 2 + 0.37, wall_y - 0.006, wall_y, 1.3, 1.38, 'plinth_white')
    # Paint-Boards: 4 on the back wall (stacked, as in the artist's post), 1 on a plinth
    bx = fx - G['depth']
    for k in range(2, 6):
        d = relief('board_%02d' % k, mat_image('m_board_%02d' % k, os.path.join(A, 'board_%02d_edge.png' % k), rough=0.45))
        d.location = (bx + 0.07, cy - 2.6, 2.55 - (k - 2) * 0.36)
        d.rotation_euler = (math.radians(90), 0, math.radians(90))
        mb.box(bx, bx + 0.04, cy - 2.65, cy - 2.55, d.location.z - 0.02, d.location.z + 0.02, 'iron')
    spot('spot_rack', (bx + 3.2, cy - 2.6, 4.7), (bx, cy - 2.6, 2.0), 520, 30, 0.3, (1.0, 0.96, 0.9), radius=0.04)
    px, py = HERO
    mb.box(px - 0.45, px + 0.45, py - 0.45, py + 0.45, 0, 1.0, 'plinth_white')
    mb.box(px - 0.012, px + 0.012, py - 0.012, py + 0.012, 1.0, 1.32, 'steel')
    hero = relief('board_01', mat_image('m_board_01', os.path.join(A, 'board_01_edge.png'), rough=0.45))
    hero.location = (px, py, 1.45)
    hero.rotation_euler = (math.radians(90), 0, 0)
    spot('spot_hero', (px + 0.6, py - 1.6, G['z1'] - 0.15), (px, py, 1.4), 420, 24, 0.5, (1.0, 0.95, 0.88), radius=0.05)
    spot('spot_hero_back', (px - 1.5, py + 1.2, 3.8), (px, py, 1.4), 160, 26, 0.6, (1.0, 0.9, 0.8), radius=0.05)
    # the screen (the site) on the left wall (y = G y0, facing +y)
    sw, sh = 2.0, 2.0 * 16 / 9 * 0.62
    sx = SCREEN_X
    mb.box(sx - 0.55, sx + 0.55, G['y0'], G['y0'] + 0.04, 0.6, 0.6 + 1.95, 'screen_bezel')
    screen = image_plane('site_screen', os.path.join(ROOT, 'compositing', 'plates', 'site_screen.png'), 1.04, 1.85,
                         (sx, G['y0'] + 0.045, 0.6 + 0.975), (math.radians(90), 0, math.radians(180)), emit=1.4, rough=0.25) \
        if os.path.exists(os.path.join(ROOT, 'compositing', 'plates', 'site_screen.png')) else None
    # track lights (visible fixtures)
    for xx in np.arange(fx - 1.5, bx, -1.7):
        mb.box(xx - 0.02, xx + 0.02, G['y0'] + 1.0, G['y1'] - 1.0, G['z1'] - 0.06, G['z1'], 'iron')
    bevel(mb.build(), 0.003)
    vol = MB('gallery_haze')
    vol.box(fx - 0.2, bx + 0.1, G['y0'] + 0.1, G['y1'] - 0.1, 0.02, G['z1'] - 0.05, 'haze_gallery')
    vol.build()
    for k, xx in enumerate(np.arange(fx - 2.5, bx + 1, -4.0)):
        area('gal_fill%d' % k, (xx, cy, G['z1'] - 0.1), (0, 0, 0), 240, 3.0, (1.0, 0.96, 0.9))
        wl = (xx, G['y1'] - 1.2, G['z1'] - 0.1)
        area('gal_wash%d' % k, wl, (Vector((xx, G['y1'], 2.0)) - Vector(wl)).to_track_quat('-Z', 'Y').to_euler(), 170, 2.4, (1.0, 0.96, 0.9))
    return hero, screen


# -------------------------------------------------------------------------------------- lights ---
SHADOW_LIGHTS = ('spot_gold', 'spot_niche', 'spot_hero', 'spot_p0', 'spot_p1', 'spot_p2', 'spot_p3', 'spot_rack')
PAINT_SPOT_W = 560
SHOT_EXPOSURE = {'SH2': float(os.environ.get('SVR_EXP2', -0.8))}   # gallery: paintings at their scanned tones


def probe(name, loc, radius):
    """Reflection probe inside an interior, so glossy floors / lacquer reflect the room, not the sky."""
    pr = bpy.data.lightprobes.new(name, 'SPHERE')
    pr.influence_distance = radius
    pr.falloff = 0.3
    ob = link(bpy.data.objects.new(name, pr))
    ob.location = loc
    return ob


def spot(name, loc, target, power, angle, blend, color, radius=0.05):
    L = bpy.data.lights.new(name, 'SPOT')
    L.use_shadow = name in SHADOW_LIGHTS
    L.energy = power
    L.spot_size = math.radians(angle)
    L.spot_blend = blend
    L.color = color
    L.shadow_soft_size = radius
    ob = link(bpy.data.objects.new(name, L))
    ob.location = loc
    d = Vector(target) - Vector(loc)
    ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    return ob


def area(name, loc, rot, power, size, color):
    L = bpy.data.lights.new(name, 'AREA')
    L.use_shadow = False
    L.energy = power
    L.size = size
    L.color = color
    ob = link(bpy.data.objects.new(name, L))
    ob.location, ob.rotation_euler = loc, rot
    return ob


SUN_AZ, SUN_EL = math.radians(38), math.radians(24)   # azimuth from +y towards +x


def build_light():
    L = bpy.data.lights.new('sun', 'SUN')
    L.energy = 4.2
    L.angle = math.radians(1.2)
    L.color = (1.0, 0.80, 0.58)
    sun = link(bpy.data.objects.new('sun', L))
    d = Vector((math.cos(SUN_EL) * math.sin(SUN_AZ), math.cos(SUN_EL) * math.cos(SUN_AZ), math.sin(SUN_EL)))
    sun.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    # sky: warm at the horizon towards the sun, blue above, plus a sun disc glow
    w = bpy.data.worlds.new('sky')
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputWorld')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = node(nt, 'ShaderNodeSeparateXYZ', Vector=tc.outputs['Generated'])
    norm = node(nt, 'ShaderNodeVectorMath', _operation='NORMALIZE', Vector=tc.outputs['Generated'])
    sepn = node(nt, 'ShaderNodeSeparateXYZ', Vector=norm.outputs[0])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    nt.links.new(sepn.outputs['Z'], ramp.inputs[0])
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (0.98, 0.80, 0.60, 1)
    ramp.color_ramp.elements[1].position = 0.55
    ramp.color_ramp.elements[1].color = (0.32, 0.50, 0.82, 1)
    e = ramp.color_ramp.elements.new(0.12)
    e.color = (0.88, 0.80, 0.70, 1)
    dot = node(nt, 'ShaderNodeVectorMath', _operation='DOT_PRODUCT', Vector=norm.outputs[0])
    dot.inputs[1].default_value = d
    glow = node(nt, 'ShaderNodeMath', _operation='POWER', Value=dot.outputs['Value'])
    glow.inputs[1].default_value = 60.0
    gc = node(nt, 'ShaderNodeMix', _data_type='RGBA', _blend_type='ADD', Factor=glow.outputs[0], A=ramp.outputs[0], B=(6.0, 4.2, 2.4, 1))
    # inside the store / gallery, the world (what glossy surfaces reflect when the ray leaves the screen,
    # and the ambient light) becomes the room's own tone: keyed per frame (sphere probes would be
    # re-captured every frame: x8 render time here)
    room = node(nt, 'ShaderNodeMix', _data_type='RGBA', Factor=0.0, A=gc.outputs[2], B=(0.03, 0.028, 0.026, 1))
    room.name = 'room'
    bg = node(nt, 'ShaderNodeBackground', Color=room.outputs[2], Strength=0.9)
    nt.links.new(bg.outputs[0], out.inputs[0])
    fac, col = room.inputs['Factor'], room.inputs[7]
    for t, f, c in ((0, 0, None), (B(4, 3.45), 0, None), (B(4, 3.75), 1, (0.03, 0.028, 0.026, 1)), (B(7) - 0.2, 1, None),
                    (B(7) - 0.15, 0, None), (B(7, 2.85), 0, None), (B(7, 3.25), 1, (0.52, 0.50, 0.47, 1))):
        fac.default_value = f
        fac.keyframe_insert('default_value', frame=round(t * FPS))
        if c:
            col.default_value = c
            col.keyframe_insert('default_value', frame=round(t * FPS) - 12)
    return sun


# -------------------------------------------------------------------------------------- camera ---
def smoothstep(x):
    x = min(1.0, max(0.0, x))
    return x * x * (3 - 2 * x)


def ease(x, kind):
    x = min(1.0, max(0.0, x))
    if kind == 'lin':
        return x
    if kind == 'in':
        return x * x * x
    if kind == 'out':
        return 1 - (1 - x) ** 3
    if kind == 'whip':          # fast in the middle
        return x ** 3 * (x * (6 * x - 15) + 10)
    return smoothstep(x)


def catmull(p0, p1, p2, p3, u):
    p0, p1, p2, p3 = map(np.asarray, (p0, p1, p2, p3))
    return 0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u ** 3)


def sample(keys, t, field):
    """keys: list of dicts with t, pos, aim, lens, roll, ease (ease applies to the segment ending at that key)."""
    if t <= keys[0]['t']:
        return np.asarray(keys[0][field], float)
    if t >= keys[-1]['t']:
        return np.asarray(keys[-1][field], float)
    i = max(k for k in range(len(keys) - 1) if keys[k]['t'] <= t)
    a, b = keys[i], keys[i + 1]
    u = ease((t - a['t']) / (b['t'] - a['t']), b.get('ease', 'smooth'))
    if field in ('pos', 'aim'):
        p0 = keys[max(i - 1, 0)][field]
        p3 = keys[min(i + 2, len(keys) - 1)][field]
        return catmull(p0, a[field], b[field], p3, u)
    return np.asarray(a.get(field, 0.0), float) * (1 - u) + np.asarray(b.get(field, 0.0), float) * u


def K(t, pos, aim, lens=24, roll=0.0, ease_='smooth', fstop=4.0):
    focus = float(np.linalg.norm(np.asarray(aim, float) - np.asarray(pos, float)))
    return dict(t=t, pos=pos, aim=aim, lens=lens, roll=roll, ease=ease_, fstop=fstop, focus=focus)


def H(pos, heading_deg, z=None, r=3.0):
    """Aim point from a heading (degrees, 0 = +x, 90 = +y) — used for whip pans."""
    h = math.radians(heading_deg)
    return (pos[0] + r * math.cos(h), pos[1] + r * math.sin(h), pos[2] if z is None else z)


def camera_keys():
    S, G = STORE, GALLERY
    sx, scy = -WALK - 4.6, (S['y0'] + S['y1']) / 2
    gold = (sx, scy, 1.45)
    shoe = (sx, S['y0'] + 0.68, 1.19)
    pouch = (sx, S['y0'] + 0.66, 1.84)
    wall = G['y1']
    bx = -WALK - G['depth']
    rack = (bx, (G['y0'] + G['y1']) / 2 - 2.6)
    P = [(x, wall) for _, x, _ in PAINTINGS]
    hero = (HERO[0], HERO[1], 1.45)
    w0, w1 = (-13.2, 8.2, 1.75), (-13.25, 8.3, 1.75)
    sh1 = [
        # the real shot ends looking up at a brownstone, sun in the trees: same framing, then the tilt down
        K(7.70, (-7.9, -14.0, 0.7), (-10.0, -6.0, 9.0), 22, 2.0),
        K(7.92, (-7.6, -12.9, 1.1), (-9.4, -3.0, 4.2), 22, 1.0, 'in'),
        K(B(3), (-7.2, -11.2, 1.55), (-8.2, 2.0, 1.6), 24, 0.0, 'out'),
        K(B(3, 3), (-6.9, -4.0, 1.6), (-8.6, 9.0, 1.7), 24, 0.0, 'lin'),
        K(B(4), (-6.8, -1.5, 1.6), (-9.3, 9.5, 1.8), 26, 0.0, 'lin'),
        K(B(4, 2.5), (-6.7, 5.4, 1.5), (-11.0, 9.4, 1.5), 28, 0.0),
        K(B(4, 3.5), (-8.3, 9.22, 1.45), (-14.0, 9.6, 1.42), 30, 0.0, 'in'),     # through the mullion
        K(B(5), (-10.4, 9.6, 1.42), gold, 32, 0.0, 'out'),
        K(B(5, 2), (-11.6, 11.8, 1.38), gold, 40, 0.0),                          # gold AF1, slow orbit
        K(B(6), (-12.55, 10.1, 1.52), gold, 50, 0.0),
        K(B(6, 1.5), (-12.9, 10.75, 1.47), gold, 70, 0.0),                       # detail
        K(B(6, 2.5), (-12.5, 8.4, 1.3), shoe, 40, 0.0),                          # the wall niche: cartoon AF1
        K(B(6, 3.5), (-13.05, 7.9, 1.45), (sx, S['y0'] + 0.66, 1.5), 45, 0.0),
        K(B(7), w0, pouch, 45, 0.0, 'lin'),                                      # ... and the Scarface pouch
        K(B(7, 0.17), w1, H(w1, -171), 42, -3.0, 'in'),                          # whip pan (clockwise)
        K(B(7, 0.35), (-13.3, 8.4, 1.75), H(w1, -226), 40, -5.0, 'lin'),
    ]
    st = (-6.9, 30.0, 1.7)
    sh2 = [
        K(B(7) - 0.15, st, H(st, 215), 28, 5.0),                                 # end of the whip, on the street
        K(B(7, 0.15), (-6.88, 30.3, 1.7), H(st, 150), 27, 2.0, 'lin'),
        K(B(7, 0.7), (-6.85, 31.4, 1.7), (-8.6, 44.0, 2.3), 26, 0.0, 'out'),
        K(B(7, 2.2), (-7.2, 42.0, 1.65), (-12.0, 46.5, 1.7), 26, 0.0),
        K(B(7, 3), (-9.0, 45.6, 1.62), (-14.0, 48.5, 1.65), 26, 0.0, 'lin'),     # threshold (glass)
        K(B(8), (-11.4, 49.4, 1.62), (P[0][0], wall, 1.62), 26, 0.0, 'out'),     # first painting
        K(B(8, 2), (-12.45, 51.3, 1.62), (P[0][0], wall, 1.64), 38, 0.0),
        K(B(9), (-15.4, 51.0, 1.62), (P[1][0] + 0.3, wall, 1.62), 34, 0.0),
        K(B(9, 2), (-16.0, 51.35, 1.62), (P[1][0], wall, 1.65), 40, 0.0),
        K(B(10), (-18.8, 51.0, 1.62), (P[2][0] + 0.3, wall, 1.62), 34, 0.0),
        K(B(10, 2), (-19.4, 51.35, 1.62), (P[2][0], wall, 1.65), 40, 0.0),
        K(B(11), (-22.2, 51.0, 1.62), (P[3][0] + 0.3, wall, 1.62), 34, 0.0),
        K(B(11, 2), (-22.8, 51.4, 1.62), (P[3][0], wall, 1.66), 42, 0.0),
        K(B(11, 3.5), (-22.75, 52.45, 1.86), (P[3][0] - 0.05, wall, 1.88), 50, 0.0),   # face detail
        K(B(12), (-20.0, 47.6, 1.75), (bx, 44.0, 1.8), 22, 0.0),                 # the room, boards at the back
        K(B(12, 2.5), (-20.5, 44.2, 1.75), (bx, rack[1], 1.95), 26, 0.0),
        K(B(13), (-23.9, rack[1], 2.0), (bx, rack[1], 2.0), 34, 0.0),            # the stacked boards
        K(B(13, 2), (-24.55, rack[1] - 0.05, 2.55), (bx, rack[1], 2.55), 45, 0.0),
        K(B(14), (-24.55, rack[1] - 0.3, 1.47), (bx, rack[1] + 0.1, 1.47), 45, 0.0),
        K(B(14, 2), (-20.5, 42.2, 1.55), hero, 30, 0.0),                         # Paint-Board 01 on its plinth
        K(B(15), (-17.0, 43.3, 1.5), hero, 40, 0.0),
        K(B(15, 2), (-17.8, 44.4, 1.47), hero, 60, 0.0),                         # detail
        K(B(16) - 0.25, (-17.6, 43.6, 1.6), (SCREEN_X, G['y0'], 1.57), 30, 0.0, 'in'),   # turn to the screen
        # lands where the screen exactly fills the frame (height 1.85 m, 30 mm on a 36 mm sensor) on the
        # beat where the site capture takes over: the hand-off is a continuous move, not a jump in scale
        K(B(16, 1.0), (SCREEN_X, G['y0'] + 0.045 + 1.85 * 30 / 36, 1.575), (SCREEN_X, G['y0'] - 1, 1.575), 30, 0.0, 'out'),
    ]
    return dict(SH1=sh1, SH2=sh2)


def make_camera(name, keys, t0, t1):
    cd = bpy.data.cameras.new(name)
    cd.sensor_fit = 'VERTICAL'
    cd.sensor_height = 36.0
    cd.dof.use_dof = True
    cd.clip_start = 0.05
    cd.clip_end = 1500
    cam = link(bpy.data.objects.new(name, cd))
    prev = None
    for f in range(int(math.floor(t0 * FPS)) - 2, int(math.ceil(t1 * FPS)) + 3):
        t = f / FPS
        p = sample(keys, t, 'pos')
        a = sample(keys, t, 'aim')
        d = Vector(a) - Vector(p)
        e = d.to_track_quat('-Z', 'Y').to_euler('XYZ', prev) if prev else d.to_track_quat('-Z', 'Y').to_euler()
        q = e.to_quaternion()
        roll = math.radians(float(sample(keys, t, 'roll')))
        q = q @ Quaternion((0, 0, 1), roll)
        e = q.to_euler('XYZ', e)
        prev = e
        cam.location = p
        cam.rotation_euler = e
        cd.lens = float(sample(keys, t, 'lens'))
        cd.dof.focus_distance = max(0.3, float(sample(keys, t, 'focus')))   # pulled key to key
        cd.dof.aperture_fstop = 2.8 if cd.lens >= 45 else 5.6
        cam.keyframe_insert('location', frame=f)
        cam.keyframe_insert('rotation_euler', frame=f)
        cd.keyframe_insert('lens', frame=f)
        cd.dof.keyframe_insert('focus_distance', frame=f)
        cd.dof.keyframe_insert('aperture_fstop', frame=f)
    for ad in (cam.animation_data, cd.animation_data):
        for fc in ad.action.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = 'LINEAR'
    return cam


def animate_objects(gold, hero):
    """Gold AF1: floats and turns (±32°) in its light. Hero board: turns ±40° on its stand."""
    for f in range(int(7.5 * FPS), int(17.5 * FPS)):
        t = f / FPS
        u = t - B(5)
        gold.location.z = 1.45 + 0.025 * math.sin(2 * math.pi * u / (2 * plan.BAR))
        gold.rotation_euler.z = math.radians(90 - 32 * math.sin(2 * math.pi * u / (4 * plan.BAR)))
        gold.keyframe_insert('location', index=2, frame=f)
        gold.keyframe_insert('rotation_euler', index=2, frame=f)
    for f in range(int(B(12) * FPS), int(B(16, 2) * FPS)):
        t = f / FPS
        u = (t - B(14)) / (2 * plan.BAR)
        hero.rotation_euler.z = math.radians(40 * math.sin(2 * math.pi * u * 0.5))
        hero.keyframe_insert('rotation_euler', index=2, frame=f)


# ------------------------------------------------------------------------------------- render ---
def setup_render(spp=1, scale=1.25):
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_EEVEE_NEXT'
    sc.render.fps = FPS
    sc.render.resolution_x, sc.render.resolution_y = 1080, 1920
    sc.render.resolution_percentage = int(100 * scale)
    sc.render.film_transparent = False
    sc.render.use_motion_blur = True
    sc.render.motion_blur_shutter = 0.5
    e = sc.eevee
    e.taa_render_samples = spp
    e.use_raytracing = True
    e.ray_tracing_method = 'SCREEN'
    e.ray_tracing_options.resolution_scale = '2'
    e.ray_tracing_options.use_denoise = True
    e.use_shadows = True
    e.shadow_ray_count = 1
    e.shadow_step_count = 6
    e.use_volumetric_shadows = True
    e.volumetric_tile_size = '8'
    e.volumetric_samples = 48
    e.volumetric_end = 40
    e.use_gtao = True
    e.gtao_distance = 0.6
    e.fast_gi_method = 'GLOBAL_ILLUMINATION'
    e.motion_blur_steps = 1
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    sc.view_settings.exposure = 0.0
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGB'
    sc.render.image_settings.color_depth = '8'
    sc.render.image_settings.compression = 15
    # look-dev overrides: SVR_EEVEE="fast_gi_ray_count=4;ray_tracing_options.resolution_scale='1'"
    for kv in filter(None, os.environ.get('SVR_EEVEE', '').split(';')):
        k, v = kv.split('=', 1)
        path = k.split('.')
        tgt = sc.render if path[0] == 'render' else e
        for part in path[(1 if path[0] == 'render' else 0):-1]:
            tgt = getattr(tgt, part)
        setattr(tgt, k.split('.')[-1], eval(v))
    if os.environ.get('SVR_BORDER'):       # x0,y0,x1,y1 fractions, for crop tests only
        x0, y0, x1, y1 = map(float, os.environ['SVR_BORDER'].split(','))
        sc.render.use_border = True
        sc.render.use_crop_to_border = True
        sc.render.border_min_x, sc.render.border_min_y, sc.render.border_max_x, sc.render.border_max_y = x0, y0, x1, y1


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    build_materials()
    build_city()
    gold = build_store()
    hero, screen = build_gallery()
    build_light()
    animate_objects(gold, hero)
    cams = {}
    for name, keys in camera_keys().items():
        t0, t1 = plan.SHOTS[name]
        cams[name] = make_camera(name, keys, t0, t1)
    # the gold AF1 exists as one photograph: it keeps facing the lens (the photo's own viewpoint), so its
    # relief is never seen from an angle that would show it is not a full 3D shoe; 8 % of the sway is kept
    tr = gold.constraints.new('LOCKED_TRACK')
    tr.target, tr.track_axis, tr.lock_axis, tr.influence = cams['SH1'], 'TRACK_Z', 'LOCK_Y', 0.92
    return cams


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['save']
    opts = {'--spp': 1, '--scale': 1.25, '--out': os.path.join(ROOT, 'renders'), '--mod': 1, '--rem': 0, '--rev': 0}
    pos = []
    i = 0
    while i < len(argv):
        if argv[i] in opts:
            opts[argv[i]] = type(opts[argv[i]])(argv[i + 1]); i += 2
        else:
            pos.append(argv[i]); i += 1
    mode = pos[0]
    if mode == 'render':          # render SHOT [f0 f1] [--mod m --rem r --rev 1]: frames f % m == r first
        shot = pos[1]
        t0, t1 = plan.SHOTS[shot]
        f0 = int(pos[2]) if len(pos) > 2 else int(round(t0 * FPS))
        f1 = int(pos[3]) if len(pos) > 3 else int(round(t1 * FPS))
        frames = [f for f in range(f0, f1 + 1) if f in (f0, f1) or f % opts['--mod'] == opts['--rem']]
        if opts['--rev']:
            frames.reverse()
        out = os.path.join(opts['--out'], shot)
        if all(os.path.exists(os.path.join(out, 'f%05d.png' % f)) for f in frames):
            print('NOTHING TO RENDER', shot, opts['--mod'], opts['--rem'], flush=True)
            return
    cams = build()
    setup_render(opts['--spp'], opts['--scale'])
    sc = bpy.context.scene
    if mode == 'save':
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'scenes', 'street.blend'), compress=True)
        return
    if mode == 'motion':        # per-frame image motion -> which frames get motion blur
        for name, (t0, t1) in plan.SHOTS.items():
            for f in range(int(round(t0 * FPS)), int(round(t1 * FPS)) + 1):
                print('MOTION %s %d %.4f' % (name, f, screen_motion(sc, cams[name], f)), flush=True)
        from bpy_extras.object_utils import world_to_camera_view
        g = bpy.data.objects['sneaker_af1_gold']
        for f in range(int(round(plan.SHOTS['SH1'][0] * FPS)), int(round(plan.SHOTS['SH1'][1] * FPS)) + 1):
            sc.frame_set(f)
            c = cams['SH1'].matrix_world.translation
            p = world_to_camera_view(sc, cams['SH1'], g.matrix_world.translation)
            fwd = g.matrix_world.to_3x3() @ Vector((0, 0, 1))
            to = (c - g.matrix_world.translation).normalized()
            print('GOLD %d %.3f %.3f %.2f %.1f' % (f, p.x, 1 - p.y, p.z, math.degrees(fwd.angle(to))), flush=True)
        # corners of the site screen in the image (x right, y down, fractions), image corners
        # top-left, top-right, bottom-right, bottom-left -> compose.py pins the 4K capture on them
        from bpy_extras.object_utils import world_to_camera_view
        scr = bpy.data.objects.get('site_screen')
        t1 = plan.SHOTS['SH2'][1]
        if scr is not None:
            me = scr.data
            uv = me.uv_layers[0].data
            vuv = {}
            for poly in me.polygons:
                for li in poly.loop_indices:
                    vuv[me.loops[li].vertex_index] = tuple(uv[li].uv)
            order = sorted(vuv, key=lambda v: (-round(vuv[v][1]), round(vuv[v][0])))   # tl, tr, bl, br
            order = [order[0], order[1], order[3], order[2]]
            for f in range(int(round((t1 - 2.0) * FPS)), int(round(t1 * FPS)) + 1):
                sc.frame_set(f)
                pts = [world_to_camera_view(sc, cams['SH2'], scr.matrix_world @ me.vertices[v].co) for v in order]
                print('SCREEN %d %s' % (f, ' '.join('%.5f %.5f' % (p.x, 1 - p.y) for p in pts)), flush=True)
        return
    if mode == 'stills':        # stills f1,f2,... (film frames) -> camera chosen by time
        if pos[1].startswith('@'):     # @list: lines 'SHOT:frame' -> renders into OUT/SHOT/ (shared locks)
            frames = [(x.split(':')[0], int(x.split(':')[1])) for x in open(pos[1][1:]).read().split()]
        else:
            frames = [int(x) for x in pos[1].split(',')]
        out = os.path.join(opts['--out'], 'stills')
    os.makedirs(out, exist_ok=True)
    import time
    for item in frames:
        given, f = item if isinstance(item, tuple) else (None, item)
        path = os.path.join(opts['--out'], given, 'f%05d.png' % f) if given else os.path.join(out, 'f%05d.png' % f)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        if os.path.exists(path) or not claim(path):     # several renderers share a shot
            continue
        t = f / FPS
        shot = given or (pos[1] if mode == 'render' else ('SH1' if t < plan.WHIP_OUT else 'SH2'))
        sc.camera = cams[shot]
        for o in sc.objects:          # lights of the other interior are behind walls: off (render time)
            if o.type == 'LIGHT':
                gal = o.name.startswith(('spot_p', 'spot_rack', 'spot_hero', 'gal_fill', 'gal_wash'))
                sto = o.name.startswith(('spot_gold', 'spot_niche', 'spot_pouch', 'store_fill', 'gold_softbox'))
                o.hide_render = (gal and shot == 'SH1') or (sto and shot == 'SH2')
        # EEVEE's velocity blur leaves a hatched fringe on silhouettes at 4 samples: it is kept only
        # where the image moves fast (whips), where it is needed and the fringe is lost in the blur
        mv = screen_motion(sc, cams[shot], f)
        sc.render.use_motion_blur = mv > MB_MIN and os.environ.get('SVR_MB', '1') == '1'
        sc.view_settings.exposure = SHOT_EXPOSURE.get(shot, 0.0)
        sc.frame_set(f)
        sc.render.filepath = path
        t_0 = time.time()
        try:
            bpy.ops.render.render(write_still=True)
        finally:
            try:
                os.remove(path + '.lock')
            except OSError:
                pass
        print('RENDERED %s %d %.1fs motion %.4f blur %d' % (shot, f, time.time() - t_0, mv, sc.render.use_motion_blur), flush=True)


MB_MIN = 0.08      # image motion per frame (fraction of width) above which EEVEE motion blur is on (whips);
                   # slower moves get a smooth vector blur in compositing (code/compose.py)


def screen_motion(sc, cam, f):
    """Largest image displacement between f and f+1 (fraction of the width) of points at the focus
    distance and of the corners of the animated objects."""
    from bpy_extras.object_utils import world_to_camera_view
    d = cam.data.dof.focus_distance if cam.data.dof.use_dof else 4.0
    movers = [o for o in sc.objects if o.animation_data and o.type == 'MESH']
    sc.frame_set(f)
    mw = cam.matrix_world.copy()
    pts = [mw @ Vector((x * d * 0.4, y * d * 0.7, -d)) for x in (-1, 0, 1) for y in (-1, 0, 1)]
    obj0 = [[o.matrix_world @ Vector(c) for c in o.bound_box] for o in movers]
    p0 = [world_to_camera_view(sc, cam, q) for q in pts] + [world_to_camera_view(sc, cam, q) for qs in obj0 for q in qs]
    sc.frame_set(f + 1)
    obj1 = [[o.matrix_world @ Vector(c) for c in o.bound_box] for o in movers]
    p1 = [world_to_camera_view(sc, cam, q) for q in pts] + [world_to_camera_view(sc, cam, q) for qs in obj1 for q in qs]
    best = 0.0
    names = ['cam'] * len(pts) + [o.name for o in movers for _ in range(8)]
    who = ''
    for a, b, nm in zip(p0, p1, names):
        if a.z > 0 and b.z > 0 and -0.2 < a.x < 1.2 and -0.2 < a.y < 1.2:
            v = ((a.x - b.x) ** 2 + ((a.y - b.y) * 16 / 9) ** 2) ** 0.5
            if v > best:
                best, who = v, nm
    if os.environ.get('SVR_MDBG'):
        print('MDBG', f, who, '%.4f' % best, 'focus %.2f' % d, flush=True)
    return best


def claim(path):
    """Lock file holding the renderer's pid; a lock whose process is gone is taken over."""
    lk = path + '.lock'
    for _ in range(2):
        try:
            fd = os.open(lk, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
            os.write(fd, str(os.getpid()).encode())
            os.close(fd)
            return True
        except FileExistsError:
            try:
                txt = open(lk).read().strip()
            except OSError:
                continue
            if not txt or os.path.exists('/proc/' + txt):
                return False
            try:
                os.remove(lk)
            except OSError:
                pass
    return False


if __name__ == "__main__":
    main()
