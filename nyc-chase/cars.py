"""Procedural vehicles. Local frame: +Y forward, +X right, Z up, origin on the ground between the axles.

Bodies are lofted from filleted cross-sections, wheel wells and grille recesses are cut with booleans and every
painted detail (glass, shut lines, trim, livery) lives in a per-car projection atlas."""
import math
import cv2
import numpy as np
import bpy
from PIL import Image, ImageDraw, ImageFont
from scipy.interpolate import PchipInterpolator
from meshkit import MB, N, image, simple, rot_x, rot_y, rot_z

A = 4096
S_SIDE, S_TOP, S_END = 700., 500., 640.
YMAX = 2.8            # atlas spans y in [-2.8, 2.8]
CJK = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'
BOLD = '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'


# ------------------------------------------------------------------ atlas
class Atlas:
    """colour RGBA (A = opacity over the object's paint colour) + props (metal, rough, emission, glass)."""

    def __init__(self, paint_metal, paint_rough):
        self.c = np.zeros((A, A, 4), np.uint8)
        self.p = np.zeros((A, A, 4), np.uint8)
        self.p[..., 0] = int(paint_metal * 255)
        self.p[..., 1] = int(paint_rough * 255)

    @staticmethod
    def px(proj, a, b):
        a, b = np.asarray(a, float), np.asarray(b, float)
        if proj == 'R':
            return (a + YMAX) * S_SIDE, 1050 - b * S_SIDE
        if proj == 'L':
            return (YMAX - a) * S_SIDE, 2100 - b * S_SIDE
        if proj == 'T':                                      # a = y, b = x
            return (a + YMAX) * S_TOP, 2600 - b * S_TOP
        if proj == 'F':                                      # a = x, b = z  (seen from the front)
            return 640 - a * S_END, 4060 - b * S_END
        if proj == 'B':
            return 1960 + a * S_END, 4060 - b * S_END

    def poly(self, proj, pts, col, metal=0., rough=.4, emit=0., glass=0., alpha=1.):
        for pr in ('L', 'R') if proj == 'S' else (proj,):
            pts_ = np.asarray(pts, float)
            x, y = self.px(pr, pts_[:, 0], pts_[:, 1])
            q = np.round(np.stack([x, y], 1) * 16).astype(np.int32)
            rgb = [int(255 * v) for v in col]
            cv2.fillPoly(self.c, [q], (*rgb, int(255 * alpha)), cv2.LINE_AA, 4)
            cv2.fillPoly(self.p, [q], tuple(int(255 * v) for v in (metal, rough, emit, glass)), cv2.LINE_AA, 4)

    def line(self, proj, pts, w, col, metal=0., rough=.6, emit=0., glass=0.):
        s = {'S': S_SIDE, 'L': S_SIDE, 'R': S_SIDE, 'T': S_TOP}.get(proj, S_END)
        for pr in ('L', 'R') if proj == 'S' else (proj,):
            pts_ = np.asarray(pts, float)
            x, y = self.px(pr, pts_[:, 0], pts_[:, 1])
            q = np.round(np.stack([x, y], 1) * 16).astype(np.int32)
            t = max(1, int(round(w * s)))
            cv2.polylines(self.c, [q], False, (*[int(255 * v) for v in col], 255), t, cv2.LINE_AA, 4)
            cv2.polylines(self.p, [q], False, tuple(int(255 * v) for v in (metal, rough, emit, glass)), t,
                          cv2.LINE_AA, 4)

    def disc(self, proj, a, b, r, col, sq=1., **k):
        t = np.linspace(0, 2 * math.pi, 40)
        self.poly(proj, np.stack([a + r * np.cos(t), b + r * sq * np.sin(t)], 1), col, **k)

    def text(self, proj, a, b, h, s, col, font=BOLD, **k):
        """Centre text at (a, b), cap height ~h metres."""
        sc = {'L': S_SIDE, 'R': S_SIDE, 'T': S_TOP}.get(proj, S_END)
        f = ImageFont.truetype(font, int(h * sc * 1.35))
        x, y = self.px(proj, a, b)
        im = Image.fromarray(self.c); d = ImageDraw.Draw(im)
        d.text((float(x), float(y)), s, font=f, fill=(*[int(255 * v) for v in col], 255), anchor='mm')
        self.c = np.array(im)

    def uv(self, p, n):
        """Pick a projection from face normals n, return atlas uv for vertices p (nf, k, 3)."""
        out = np.zeros(p.shape[:2] + (2,))
        side = np.abs(n[:, 0]) > np.maximum(.6, np.abs(n[:, 1]) * 1.05)
        front = (n[:, 1] > .60) & (np.abs(n[:, 2]) < .62) & ~side
        back = (n[:, 1] < -.60) & (np.abs(n[:, 2]) < .62) & ~side
        top = ~(side | front | back)
        for sel, proj, i, j in ((side & (n[:, 0] > 0), 'R', 1, 2), (side & (n[:, 0] < 0), 'L', 1, 2),
                                (front, 'F', 0, 2), (back, 'B', 0, 2), (top, 'T', 1, 0)):
            if sel.any():
                x, y = self.px(proj, p[sel][..., i], p[sel][..., j])
                out[sel] = np.stack([x / A, 1 - y / A], -1)
        return out


def body_material(name, atlas, coat=1., flake=0., tint=(.10, .115, .12)):
    g = N(name)
    ci, pi = image(name + '_col', atlas.c), image(name + '_prp', atlas.p, srgb=False)
    uv = g.new('UVMap', uv_map='UVMap').outputs[0]
    c, p = g.tex(ci, uv), g.tex(pi, uv)
    sep = g.new('SeparateColor'); g.link(p.outputs[0], sep.inputs[0])
    obj = g.new('ObjectInfo')
    base = g.mix(c.outputs[1], obj.outputs['Color'], c.outputs[0])
    b = g.bsdf(Base_Color=base, Metallic=sep.outputs[0], Roughness=sep.outputs[1])
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = .035
    g.link(c.outputs[0], b.inputs['Emission Color'])
    g.link(g.math('MULTIPLY', sep.outputs[2], 14.), b.inputs['Emission Strength'])
    # glass: tinted transparency under a sharp fresnel reflection
    tr = g.new('BsdfTransparent'); tr.inputs[0].default_value = (*[v * 3.2 for v in tint], 1)
    gl = g.new('BsdfGlossy'); gl.inputs['Roughness'].default_value = .03
    fr = g.new('Fresnel'); fr.inputs[0].default_value = 1.62
    m1 = g.new('MixShader'); g.link(fr.outputs[0], m1.inputs[0]); g.link(tr.outputs[0], m1.inputs[1])
    g.link(gl.outputs[0], m1.inputs[2])
    m2 = g.new('MixShader'); g.link(p.outputs[1], m2.inputs[0]); g.link(b.outputs[0], m2.inputs[1])
    g.link(m1.outputs[0], m2.inputs[2])
    return g.done(m2.outputs[0])


# ------------------------------------------------------------------ lofting
def curve(tab):
    tab = sorted(tab)
    y = [t[0] for t in tab]
    v = [t[1] for t in tab]
    f = PchipInterpolator(y, v, extrapolate=False)
    return lambda q: f(np.clip(q, y[0], y[-1]))


def fillet_poly(P, R, n=5, ns=3):
    """Polyline P (k,2) with corner radii R -> fixed-count smooth section."""
    k = len(P)
    ent, exi = [None] * k, [None] * k
    for i in range(1, k - 1):
        a, b = P[i - 1] - P[i], P[i + 1] - P[i]
        la, lb = np.linalg.norm(a) + 1e-9, np.linalg.norm(b) + 1e-9
        r = min(R[i], .48 * la, .48 * lb)
        ent[i], exi[i] = P[i] + a / la * r, P[i] + b / lb * r
    out = []
    prev = P[0]
    for i in range(1, k):
        tgt = ent[i] if i < k - 1 else P[i]
        for q in range(ns):
            out.append(prev + (tgt - prev) * q / ns)
        if i < k - 1:
            for q in range(n):
                t = q / n
                out.append((1 - t) ** 2 * ent[i] + 2 * t * (1 - t) * P[i] + t * t * exi[i])
            prev = exi[i]
    out.append(P[-1])
    return np.array(out)


def loft(section, ys, end_r=.05, warp=None):
    """section(y) -> (P, R) half section, top centre -> bottom centre. Returns closed verts/faces."""
    rows, yy = [], []
    y0, y1 = ys[0], ys[-1]
    st = [(y, 0.) for y in ys if y0 + end_r <= y <= y1 - end_r]
    a = np.radians(np.linspace(0, 90, 6))
    st = [(y0 + end_r - end_r * math.sin(t), end_r * (1 - math.cos(t))) for t in a[::-1]] + st[0:] + \
         [(y1 - end_r + end_r * math.sin(t), end_r * (1 - math.cos(t))) for t in a]
    for y, ins in st:
        P, R = section(min(max(y, y0), y1))
        s = fillet_poly(np.asarray(P, float), R)
        if ins:
            w, zc = s[:, 0].max(), (s[:, 1].max() + s[:, 1].min()) / 2
            hh = max((s[:, 1].max() - s[:, 1].min()) / 2, .02)
            s = np.stack([s[:, 0] * (1 - ins / w), zc + (s[:, 1] - zc) * (1 - min(ins / hh, .9))], 1)
        ring = np.vstack([s, np.stack([-s[-2:0:-1, 0], s[-2:0:-1, 1]], 1)])
        rows.append(ring); yy.append(y)
    n = len(rows[0])
    V = np.zeros((len(rows), n, 3))
    for i, (r, y) in enumerate(zip(rows, yy)):
        V[i, :, 0], V[i, :, 1], V[i, :, 2] = r[:, 0], y, r[:, 1]
    V = V.reshape(-1, 3)
    if warp is not None:
        V = warp(V)
    F = []
    for i in range(len(rows) - 1):
        for j in range(n):
            k = (j + 1) % n
            F.append((i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j))
    F.append(tuple(range(n))[::-1])
    F.append(tuple((len(rows) - 1) * n + j for j in range(n)))
    return V, F


def to_mesh(name, V, F, mats):
    me = bpy.data.meshes.new(name)
    me.from_pydata(np.asarray(V).tolist(), [], F)
    for m in mats:
        me.materials.append(m)
    me.update()
    return me


def boolean_cut(me, cutters):
    """Difference `me` by a list of (mesh) cutters, keeping cutter materials on the new faces."""
    sc = bpy.context.scene.collection
    o = bpy.data.objects.new('_b', me); sc.objects.link(o)
    cs = []
    for c in cutters:
        q = bpy.data.objects.new('_c', c); sc.objects.link(q); cs.append(q)
        m = o.modifiers.new('b', 'BOOLEAN')
        m.operation, m.object, m.solver = 'DIFFERENCE', q, 'EXACT'
        m.material_mode = 'TRANSFER'
    dg = bpy.context.evaluated_depsgraph_get()
    out = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
    for q in cs + [o]:
        bpy.data.objects.remove(q)
    return out


def project_uv(me, atlas, slot=0):
    nl = len(me.loops)
    lv = np.zeros(nl, np.int32); me.loops.foreach_get('vertex_index', lv)
    co = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    if 'UVMap' not in me.uv_layers:
        me.uv_layers.new(name='UVMap')
    uv = np.zeros((nl, 2))
    for p in me.polygons:
        if p.material_index == slot:
            li = np.arange(p.loop_start, p.loop_start + p.loop_total)
            uv[li] = atlas.uv(co[lv[li]][None], np.array(p.normal)[None])[0]
    me.uv_layers['UVMap'].data.foreach_set('uv', uv.astype(np.float32).ravel())


def join(name, meshes):
    """Join meshes (sharing local space) into one object data-block."""
    sc = bpy.context.scene.collection
    obs = [bpy.data.objects.new('_j', m) for m in meshes]
    for o in obs:
        sc.objects.link(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    me = o.data
    me.name = name
    bpy.data.objects.remove(o)
    return me


# ------------------------------------------------------------------ specs
MUSCLE = dict(
    ends=(-2.80, 2.42), axles=(1.485, -1.485), wheel_r=.345, arch=.405, track=.785, end_r=.045,
    W=[(-2.8, .885), (-2.4, .935), (-1.5, .978), (-.9, .962), (-.2, .940), (.6, .948), (1.5, .968), (2.1, .950), (2.42, .93)],
    S=[(-2.8, .865), (-2.3, .915), (-1.6, .965), (-1.1, .955), (-.6, .905), (0, .890), (.7, .892), (1.5, .872), (2.1, .820), (2.42, .790)],
    H=[(-2.8, .880), (-2.3, .925), (-1.6, .955), (-.6, .900), (.7, .915), (1.0, .915), (1.5, .892), (2.1, .840), (2.42, .805)],
    zw=.66, rocker=.235, rx=.055, bottom=.20, sh_in=.055, hx=.60, r=(.05, .045, .16, .06),
    belt=.895, xb=.835, tumble=.46,
    G=[(-2.45, .90), (-2.2, .955), (-1.8, 1.075), (-1.3, 1.225), (-.85, 1.325), (-.4, 1.350), (-.02, 1.325), (.12, 1.285), (.74, .90)],
    Gc=[(-2.45, .88), (-1.86, .90), (-1.72, .955), (-.98, 1.285), (-.8, 1.328), (-.4, 1.352), (-.02, 1.327), (.12, 1.287), (.74, .90)],
    xin=.52, gr=.06, ws=(.69, .115), rg=(-1.70, -1.02), dlo_rear=-1.12, dlo_slope=.35, bow=.13, pillars=[(-.42, .012)],
)
SEDAN = dict(   # interceptor: compact sport sedan
    ends=(-2.30, 2.28), axles=(1.36, -1.36), wheel_r=.335, arch=.385, track=.775, end_r=.06,
    W=[(-2.3, .80), (-2.0, .86), (-1.36, .905), (-.6, .885), (.4, .885), (1.36, .905), (1.9, .875), (2.28, .80)],
    S=[(-2.3, .985), (-1.9, 1.015), (-1.36, 1.005), (-.6, .960), (.4, .935), (1.0, .920), (1.36, .900), (1.9, .835), (2.28, .765)],
    H=[(-2.3, 1.035), (-1.9, 1.065), (-1.5, 1.060), (-.6, .97), (.85, .985), (1.0, .985), (1.5, .945), (2.0, .860), (2.28, .785)],
    zw=.62, rocker=.215, rx=.05, bottom=.18, sh_in=.060, hx=.62, r=(.035, .028, .12, .05),
    belt=.945, xb=.800, tumble=.44,
    G=[(-1.98, .95), (-1.80, 1.055), (-1.4, 1.235), (-1.0, 1.375), (-.6, 1.445), (-.2, 1.460), (.10, 1.435), (.24, 1.395), (1.02, .95)],
    Gc=None, xin=.45, gr=.075, ws=(.96, .22), rg=(-1.76, -1.04), dlo_rear=-1.33, dlo_slope=.5, bow=.17,
    pillars=[(-.28, .05)],
    nose=dict(y0=1.75, z=[(.18, -.08), (.27, .0), (.50, .0), (.56, -.03), (.70, -.07), (.80, -.12), (.9, -.14)], sweep=.27),
    tail=dict(y0=-1.9, z=[(.18, .10), (.30, .03), (.55, .0), (.75, .03), (1.04, .05), (1.1, .05)], sweep=.22),
)
TAXI = dict(    # Crown Vic-ish body-on-frame sedan
    ends=(-2.72, 2.58), axles=(1.46, -1.46), wheel_r=.335, arch=.385, track=.80, end_r=.06,
    W=[(-2.72, .88), (-2.4, .945), (-1.46, .975), (0, .965), (1.46, .975), (2.2, .945), (2.58, .87)],
    S=[(-2.72, .905), (-2.2, .945), (-1.46, .955), (0, .945), (.9, .930), (1.46, .900), (2.2, .825), (2.58, .765)],
    H=[(-2.72, .945), (-2.2, .985), (-1.6, .990), (0, .95), (.9, .985), (1.1, .980), (1.6, .940), (2.2, .855), (2.58, .785)],
    zw=.60, rocker=.235, rx=.055, bottom=.20, sh_in=.07, hx=.66, r=(.08, .06, .2, .07),
    belt=.945, xb=.850, tumble=.44,
    G=[(-1.86, .95), (-1.70, 1.03), (-1.35, 1.250), (-1.05, 1.395), (-.7, 1.440), (-.25, 1.455), (.12, 1.430), (.26, 1.385), (.99, .95)],
    Gc=None, xin=.48, gr=.085, ws=(.94, .25), rg=(-1.68, -1.10), dlo_rear=-1.36, dlo_slope=.55, bow=.17,
    pillars=[(-.36, .06)],
    nose=dict(y0=2.05, z=[(.18, -.08), (.30, .0), (.52, .0), (.60, -.05), (.78, -.13), (.9, -.15)], sweep=.26),
    tail=dict(y0=-2.3, z=[(.18, .08), (.30, .0), (.52, .0), (.60, .05), (.95, .06), (1.1, .06)], sweep=.16),
)
SUV = dict(
    ends=(-2.30, 2.28), axles=(1.38, -1.38), wheel_r=.365, arch=.42, track=.80, end_r=.07,
    W=[(-2.3, .84), (-2.0, .90), (-1.38, .945), (0, .93), (1.38, .945), (1.95, .91), (2.28, .84)],
    S=[(-2.3, 1.07), (-1.4, 1.08), (0, 1.05), (.9, 1.03), (1.4, 1.00), (1.9, .94), (2.28, .87)],
    H=[(-2.3, 1.10), (-1.4, 1.11), (0, 1.08), (.9, 1.10), (1.4, 1.07), (1.9, 1.00), (2.28, .90)],
    zw=.70, rocker=.31, rx=.05, bottom=.26, sh_in=.07, hx=.62, r=(.08, .06, .2, .07),
    belt=1.06, xb=.84, tumble=.34,
    G=[(-2.27, 1.06), (-2.18, 1.30), (-2.02, 1.60), (-1.7, 1.675), (-.6, 1.71), (0., 1.69), (.18, 1.64), (.95, 1.06)],
    Gc=None, xin=.48, gr=.09, ws=(.90, .22), rg=(-2.24, -2.05), dlo_rear=-1.95, dlo_slope=.3, bow=.15,
    pillars=[(-.30, .06), (-1.22, .06)],
    nose=dict(y0=1.8, z=[(.2, -.08), (.35, .0), (.60, .0), (.90, -.10), (1.0, -.12)], sweep=.30),
    tail=dict(y0=-2.0, z=[(.2, .08), (.35, .0), (.60, .0), (.8, .05), (1.1, .05)], sweep=.15),
)


def arc(cx, cz, r, a0, a1, n=20):
    t = np.radians(np.linspace(a0, a1, n))
    return np.stack([cx + r * np.cos(t), cz + r * np.sin(t)], 1)


def paint_common(at, sp, G, S):
    """Glass, shut lines and trims shared by all bodies."""
    belt, xb, tb = sp['belt'], sp['xb'], sp['tumble']
    xs = lambda z: xb - tb * (z - belt)
    # side glass
    y = np.linspace(sp['dlo_rear'], sp['ws'][0], 80)
    lo, hi = np.full_like(y, belt + .03), G(y + .055) - .075
    k = hi > lo + .015
    y, lo, hi = y[k], lo[k], hi[k]
    ys = y.copy()
    rear = np.clip((y - sp['dlo_rear']) / .25, 0, 1)
    top = np.stack([ys, hi], 1)
    bot = np.stack([ys, lo], 1)
    top = top[top[:, 0] > sp['dlo_rear'] + sp['dlo_slope'] * .45]
    P = np.vstack([bot, top[::-1]])
    at.line('S', np.vstack([P, P[:1]]), .035, (.55, .55, .56) if sp is MUSCLE or sp is TAXI else (.02, .02, .02),
            metal=1. if sp is MUSCLE or sp is TAXI else 0., rough=.18)
    at.poly('S', P, (.01, .01, .012), glass=1., rough=.05)
    for yb, w in sp['pillars']:
        at.poly('S', [(yb - w / 2, belt), (yb + w / 2, belt), (yb + w / 2, G(yb) - .06), (yb - w / 2, G(yb) - .06)],
                (.015, .015, .015), rough=.3)
    # windshield and rear glass (top projection: y, x)
    bow = sp['bow']
    for (y0, y1), pil in ((sp['ws'], .055), (sp['rg'], .07)):
        fr = y0 > 0
        q = np.linspace(y0, y1, 20)
        if sp is MUSCLE and not fr:
            hw = np.full_like(q, sp['xin'] - .015)
        else:
            hw = np.array([xs(min(max(G(v), belt), 2)) for v in q]) - pil
        wy = lambda v, x: v - (bow * (x / xb) ** 2 if fr else -bow * .6 * (x / xb) ** 2 * (sp is not MUSCLE))
        L = [(wy(v, w), w) for v, w in zip(q, hw)]
        cap = [(wy(q[-1], w), w) for w in np.linspace(hw[-1], -hw[-1], 12)]
        Rr = [(wy(v, w), -w) for v, w in zip(q[::-1], hw[::-1])]
        base = [(wy(q[0], w), w) for w in np.linspace(-hw[0], hw[0], 12)]
        P = L + cap + Rr + base
        at.line('T', P + P[:1], .03, (.5, .5, .5) if sp is MUSCLE else (.01, .01, .01), metal=float(sp is MUSCLE), rough=.2)
        at.poly('T', P, (.01, .01, .012), glass=1., rough=.05)


def shut(at, pts, w=.009):
    at.line('S', np.asarray(pts, float) + np.array([.004, .004]), w * .7, (.35, .35, .36), rough=.3) if False else None
    at.line('S', pts, w, (.004, .004, .004), rough=.9)


def paint_muscle(at, sp, G, S):
    paint_common(at, sp, G, S)
    f, r = sp['axles']
    # door, hood and trunk gaps
    d0, d1 = .70, -.62
    shut(at, [(d0 - .02, .90), (d0, .80), (d0 + .02, .55), (d0 - .02, .30), (d1 + .16, .28), (d1 + .04, .34), (d1, .52), (d1, .91)])
    at.line('S', [(-1.05, .395), (1.02, .395)], .006, (.02, .02, .02))
    for ax in (f, r):                                              # bright wheel-lip mouldings
        at.line('S', arc(ax, .345, sp['arch'] + .012, -20, 200, 40), .016, (.62, .62, .63), metal=1., rough=.15)
    at.line('S', [(-1.03, .262), (1.02, .262)], .028, (.55, .55, .56), metal=1., rough=.2)
    at.poly('S', [(2.05, .56), (2.19, .56), (2.19, .61), (2.05, .61)], (1., .35, .02), rough=.2, emit=.10)
    at.poly('S', [(-2.52, .60), (-2.40, .60), (-2.40, .65), (-2.52, .65)], (.8, .02, .01), rough=.2, emit=.10)
    at.poly('S', [(-.52, .765), (-.36, .765), (-.36, .79), (-.52, .79)], (.7, .7, .7), metal=1., rough=.1)
    x = .72                                                        # hood
    at.line('T', [(.84, x), (2.36, x - .02), (2.36, -x + .02), (.84, -x), (.84, x)], .009, (.003, .003, .003), rough=.9)
    at.line('T', [(-1.95, x), (-2.72, x), (-2.72, -x), (-1.95, -x), (-1.95, x)], .009, (.003, .003, .003), rough=.9)
    for s in (-1, 1):                                              # hood scallops / vents
        at.poly('T', [(1.15, s * .30), (1.75, s * .34), (1.75, s * .39), (1.15, s * .37)], (.004, .004, .004), rough=.6)
    at.poly('T', [(.72, -.7), (.84, -.7), (.84, .7), (.72, .7)], (.006, .006, .006), rough=.7)


def paint_modern(at, sp, G, S, police=True):
    paint_common(at, sp, G, S)
    f, r = sp['axles']
    b = sp['belt']
    lo = sp['rocker'] + .12
    shut(at, [(.93, .89), (.93, .70), (.88, .45), (.80, lo), (-.22, lo), (-.26, .5), (-.26, b)])
    shut(at, [(-.26, lo), (-.85, lo), (-.98, .55), (-1.12, .74), (-1.10, b)])
    shut(at, [(-1.0, lo - .04), (.95, lo - .04)], .008)
    at.poly('S', [(-1., .215), (1., .215), (.97, .285), (-.97, .285)], (.01, .01, .01), rough=.6)
    for yh in (-.12, -.93):
        at.line('S', [(yh, .845), (yh + .17, .85)], .028, (.02, .02, .02), rough=.4)
        at.line('S', [(yh, .852), (yh + .17, .857)], .016, (.6, .6, .6), metal=.8, rough=.3)
    at.line('T', [(1.00, .74), (1.70, .69), (2.02, .56)], .008, (.003, .003, .003), rough=.9)
    at.line('T', [(1.00, -.74), (1.70, -.69), (2.02, -.56)], .008, (.003, .003, .003), rough=.9)
    at.poly('T', [(.90, -.74), (1.03, -.74), (1.03, .74), (.90, .74)], (.006, .006, .006), rough=.7)
    at.line('T', [(-1.80, .70), (-2.2, .68)], .008, (.003, .003, .003)); at.line('T', [(-1.80, -.70), (-2.2, -.68)], .008, (.003, .003, .003))


def paint_traffic(at, sp, G, S, taxi):
    paint_common(at, sp, G, S)
    b, ht = sp['belt'], sp['H'][-1][1]
    lo = sp['rocker'] + .10
    fd = .90
    shut(at, [(fd, b - .03), (fd, .7), (fd - .06, lo), (-.30, lo), (-.34, .5), (-.34, b)])
    shut(at, [(-.34, lo), (-.92, lo), (-1.06, .55), (-1.18, .76), (-1.16, b)])
    for yh in (-.20, -.98):
        at.line('S', [(yh, b - .10), (yh + .16, b - .095)], .03, (.02, .02, .02), rough=.4)
    at.poly('S', [(-1.03, sp['rocker']), (1.03, sp['rocker']), (1.0, sp['rocker'] + .06), (-1.0, sp['rocker'] + .06)], (.012, .012, .012), rough=.6)
    at.line('S', [(-1.05, .47), (1.05, .47)], .035, (.012, .012, .012), rough=.6)
    yb = sp['ends'][0]
    # front: lamps, grille, bumper, plate
    zt = ht - .055
    at.poly('F', [(-.40, zt - .15), (.40, zt - .15), (.43, zt), (-.43, zt)], (.008, .008, .008), rough=.35)
    for i in range(5):
        at.line('F', [(-.41, zt - .02 - i * .028), (.41, zt - .02 - i * .028)], .006, (.5, .5, .5), metal=1., rough=.2)
    for s in (-1, 1):
        at.poly('F', [(s * .47, zt - .145), (s * .84, zt - .11), (s * .84, zt + .02), (s * .47, zt)], (.30, .30, .31), metal=.6, rough=.12)
        at.disc('F', s * .58, zt - .065, .05, (1., .86, .62), rough=.1, emit=.8)
        at.poly('F', [(s * .76, zt - .11), (s * .84, zt - .10), (s * .84, zt + .01), (s * .76, zt)], (1., .35, .03), rough=.2, emit=.1)
    at.poly('F', [(-.5, .27), (.5, .27), (.55, .38), (-.55, .38)], (.01, .01, .01), rough=.5)
    at.line('F', [(-.86, .50), (.86, .50)], .03, (.012, .012, .012), rough=.6)
    # rear
    zr = sp['H'][0][1] - .10
    for s in (-1, 1):
        at.poly('B', [(s * .50, zr - .15), (s * .87, zr - .15), (s * .87, zr), (s * .50, zr)], (.72, .02, .012), rough=.12, emit=.17)
        at.poly('B', [(s * .53, zr - .13), (s * .64, zr - .13), (s * .64, zr - .05), (s * .53, zr - .05)], (.8, .75, .7), rough=.12, emit=.05)
        at.poly('S', [(yb + .02, zr - .15), (yb + .14, zr - .15), (yb + .12, zr), (yb + .02, zr)], (.72, .02, .012), rough=.12, emit=.12)
        at.poly('S', [(sp['ends'][1] - .22, zt - .11), (sp['ends'][1], zt - .11), (sp['ends'][1], zt - .01), (sp['ends'][1] - .30, zt)], (1., .4, .05), rough=.12, emit=.07)
    at.poly('B', [(-.40, zr - .16), (.40, zr - .16), (.40, zr - .02), (-.40, zr - .02)], (.012, .012, .012), rough=.4)
    at.poly('B', [(-.16, zr - .15), (.16, zr - .15), (.16, zr - .03), (-.16, zr - .03)], (.85, .72, .25) if taxi else (.85, .82, .7), rough=.4)
    at.text('B', 0, zr - .09, .075, '4N26B' if taxi else 'KDR-2281', (.05, .06, .25))
    at.line('B', [(-.9, .50), (.9, .50)], .03, (.012, .012, .012), rough=.6)
    if taxi:
        for p in 'LR':
            at.text(p, .30, .70, .17, 'NYC', (.01, .01, .01)); at.text(p, -.12, .70, .17, 'TAXI', (.01, .01, .01))
            at.text(p, -.70, .72, .085, '4N26', (.01, .01, .01))
            at.disc(p, .585, .70, .085, (.01, .01, .01)); at.text(p, .585, .70, .11, 'T', (.95, .62, .02))
        n = 26                                                  # checker stripe
        for i in range(n):
            y = -1.0 + i * .075
            for j in range(2):
                if (i + j) % 2:
                    at.poly('S', [(y, .545 + j * .025), (y + .075, .545 + j * .025), (y + .075, .57 + j * .025), (y, .57 + j * .025)], (.01, .01, .01))


# ------------------------------------------------------------------ body assembly
def build_shell(name, sp, mat, dark, cut_extra=(), atlas=None):
    W, S, H, G = curve(sp['W']), curve(sp['S']), curve(sp['H']), curve(sp['G'])
    Gc = curve(sp['Gc']) if sp['Gc'] else G
    y0, y1 = sp['ends']
    nose, tail = sp.get('nose'), sp.get('tail')

    def sec(y):
        w, s, h = float(W(y)), float(S(y)), float(H(y))
        hx = min(sp['hx'], w - .2)
        P = [(0, h + .012), (hx, h), (w - sp['sh_in'], s), (w, sp['zw']), (w - sp['rx'], sp['rocker']), (0, sp['bottom'])]
        return P, (0, sp['r'][0], sp['r'][1], sp['r'][2], sp['r'][3], 0)

    def warp(V):
        V = V.copy()
        for e, sg in ((nose, 1), (tail, -1)):
            if not e:
                continue
            ye = y1 if sg > 0 else y0
            t = np.clip((V[:, 1] - e['y0']) / (ye - e['y0']), 0, 1)
            z = curve(e['z'])(V[:, 2])
            V[:, 1] += t ** 1.6 * z - sg * t ** 1.6 * e['sweep'] * np.abs(V[:, 0] / .9) ** 2.6
        return V
    ys = np.arange(y0, y1 + 1e-6, .035)
    V, F = loft(sec, ys, sp['end_r'], warp)
    shell = to_mesh(name + '_shell', V, F, [mat, dark])
    cutters = []
    for ax in sp['axles']:
        for s in (-1, 1):
            b = MB()
            b.lathe_x([(s * .50, 0.001), (s * .50, sp['arch']), (s * 1.2, sp['arch']), (s * 1.2, .001)], dark, 56,
                      c=(0, ax, sp['wheel_r'] + .01), smooth=True)
            if s < 0:
                b.f = [f[::-1] for f in b.f]
            cutters.append(b.mesh('_w'))
    shell = boolean_cut(shell, cutters + list(cut_extra))
    # greenhouse
    g0, g1 = sp['G'][0][0], sp['G'][-1][0]
    belt, xb, tb = sp['belt'], sp['xb'], sp['tumble']

    def gsec(y):
        g, gc = float(G(y)), float(Gc(y))
        g = max(g, belt + .001); gc = max(min(gc, g), belt - .02)
        xe = xb - tb * (g - belt)
        xi = sp['xin'] if sp['Gc'] else sp['xin'] - .02
        crown = .025 * min(1, (g - belt) / .3)
        P = [(0, gc + crown), (xi, gc + crown * .3), (xi + .03, g + (crown * .25 if not sp['Gc'] else .004)), (xe, g - .004), (xb, belt), (xb - .03, belt - .10), (0, belt - .10)]
        return P, (0, .02, .02, sp['gr'] * min(1, (g - belt) / .2 + .05), .01, .01, 0)

    def gwarp(V):
        V = V.copy()
        k = (V[:, 0] / xb) ** 2 * sp['bow']
        mid = .1
        V[:, 1] -= k * np.clip((V[:, 1] - mid + .25) / .45, 0, 1)
        if sp is not MUSCLE:
            V[:, 1] += k * .6 * np.clip((-1.0 - V[:, 1]) / .35, 0, 1)
        return V
    V, F = loft(gsec, np.arange(g0, g1 + 1e-6, .03), .008, gwarp)
    gh = to_mesh(name + '_gh', V, F, [mat])
    for me in (shell, gh):
        project_uv(me, atlas)
        for p in me.polygons:
            p.use_smooth = True
        me.set_sharp_from_angle(angle=math.radians(32))
    return shell, gh, (W, S, H, G)


def surface_y(me, sign):
    """(x, z) -> y of the outermost front (+1) / rear (-1) skin, by raycast."""
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    t = BVHTree.FromPolygons([v.co for v in me.vertices], [tuple(p.vertices) for p in me.polygons])

    def f(x, z):
        h = t.ray_cast(Vector((x, 5. * sign, z)), Vector((0, -sign, 0)))
        return h[0].y if h[0] is not None else 2.2 * sign
    return f


def std_mats():
    m = {}
    m['chrome'] = simple('chrome', (.78, .78, .80), .09, 1.)
    m['dark'] = simple('dark_plastic', (.012, .012, .012), .6)
    m['black'] = simple('gloss_black', (.006, .006, .006), .18)
    m['rubber'] = simple('rubber', (.018, .018, .018), .72)
    m['alloy'] = simple('alloy', (.52, .52, .54), .24, 1.)
    m['gun'] = simple('gunmetal', (.10, .10, .11), .28, 1.)
    m['disc'] = simple('brake_disc', (.35, .33, .32), .3, 1.)
    m['seat'] = simple('seat', (.025, .022, .02), .7)
    m['skin'] = simple('skin', (.42, .26, .18), .55)
    m['coat'] = simple('driver_coat', (.03, .03, .04), .8)
    m['head'] = simple('headlamp', (1., .80, .52), .1, emit=55.)
    m['head_cool'] = simple('headlamp_cool', (.92, .95, 1.), .1, emit=55.)
    m['drl'] = simple('drl', (1., .97, .92), .1, emit=9.)
    m['lens'] = simple('lamp_lens', (.55, .55, .56), .06, .6)
    m['amber'] = simple('amber', (1., .32, .02), .15, emit=2.5)
    m['tail'] = simple('tail_red', (1., .035, .015), .15, emit=5.)
    m['tail_dim'] = simple('tail_dim', (.45, .012, .006), .12, emit=.7)
    m['plate'] = simple('plate', (.72, .70, .62), .45)
    m['taxisign'] = simple('taxi_sign', (1., .93, .74), .4, emit=2.2)
    return m


def police_mat(name, col):
    """Emission scaled by the object's alpha channel -> keyed per frame through object colour."""
    g = N(name)
    o = g.new('ObjectInfo')
    b = g.bsdf(Base_Color=(*[c * .3 for c in col], 1), Roughness=.15, Emission_Color=(*col, 1))
    g.link(g.math('MULTIPLY', o.outputs['Alpha'], 120.), b.inputs['Emission Strength'])
    return g.done(b.outputs[0])


def wheel_mesh(name, r, w, rim_r, style, M):
    """Wheel about X axis, outer face at +X."""
    b = MB()
    h = w / 2
    b.lathe_x([(-h * .80, rim_r), (-h, rim_r + .02), (-h * 1.04, (r + rim_r) / 2), (-h * .93, r - .018), (-h * .72, r - .003),
               (0, r), (h * .72, r - .003), (h * .93, r - .018), (h * 1.04, (r + rim_r) / 2), (h, rim_r + .02), (h * .80, rim_r)], M['rubber'], 64)
    for x in (-.45, -.15, .15, .45):
        b.lathe_x([(h * x - .004, r + .0008), (h * x + .004, r + .0008)], M['black'], 64)
    rim = M['alloy'] if style != 'steel' else M['gun']
    b.lathe_x([(h * .86, rim_r + .006), (h * .92, rim_r - .004), (h * .84, rim_r - .018), (h * .3, rim_r - .035), (-h * .8, rim_r - .03), (-h * .8, rim_r)], M['chrome'] if style == 'muscle' else rim, 64)
    b.cyl((h * .05, 0, 0), (h * .12, 0, 0), rim_r * .78, M['disc'], 40)
    b.cyl((-h * .7, 0, 0), (-h * .66, 0, 0), rim_r * .97, M['dark'], 32)
    b.box((-.03, rim_r * .45, -.09), (.05, rim_r * .80, .09), M['dark'])
    if style == 'steel':
        b.lathe_x([(h * .45, rim_r * .98), (h * .62, rim_r * .80), (h * .50, rim_r * .62), (h * .82, rim_r * .42), (h * .90, .001)], M['alloy'], 40)
        for i in range(12):
            t = i * math.pi / 6
            b.cyl((h * .5, rim_r * .72 * math.cos(t), rim_r * .72 * math.sin(t)), (h * .605, rim_r * .72 * math.cos(t), rim_r * .72 * math.sin(t)), .015, M['black'], 8)
        return b.mesh(name)
    n = 5 if style == 'muscle' else 10
    for i in range(n):
        a = 2 * math.pi * i / n
        ca, sa = math.cos(a), math.sin(a)
        wi, wo = (.036, .052) if style == 'muscle' else (.020, .013)
        x_i, x_o = h * .78, h * (.62 if style == 'muscle' else .74)
        d = np.array([0, ca, sa]); s = np.array([0, -sa, ca])
        P = []
        for rr, ww, x in ((.045, wi, x_i), (rim_r * .60, (wi + wo) / 2, (x_i + x_o) / 2 - .008), (rim_r * .985, wo, x_o)):
            c = d * rr
            P += [c + s * ww + np.array([x - .018, 0, 0]), c + s * ww * .55 + np.array([x, 0, 0]), c - s * ww * .55 + np.array([x, 0, 0]),
                  c - s * ww + np.array([x - .018, 0, 0]), c - s * ww * .8 + np.array([x - .05, 0, 0]), c + s * ww * .8 + np.array([x - .05, 0, 0])]
        F = [(k * 6 + j, k * 6 + (j + 1) % 6, k * 6 + 6 + (j + 1) % 6, k * 6 + 6 + j) for k in range(2) for j in range(6)]
        b.add(P, F, M['alloy'] if style == 'muscle' or i % 1 == 0 else M['gun'])
    b.lathe_x([(h * .55, .075), (h * .80, .070), (h * .90, .045), (h * .93, .001)], M['chrome'] if style == 'muscle' else M['gun'], 28)
    for i in range(5):
        t = 2 * math.pi * (i + .5) / 5
        b.cyl((h * .7, .055 * math.cos(t), .055 * math.sin(t)), (h * .86, .055 * math.cos(t), .055 * math.sin(t)), .008, M['chrome'], 6)
    return b.mesh(name)


def interior(b, sp, M, driver=True):
    z = sp['belt']
    for x in (-.37, .37):
        b.box((x - .23, -.62, .5), (x + .23, -.48, z + .13), M['seat'], R=rot_x(math.radians(10)), at=(0, .05, .03))
        b.box((x - .12, -.66, z + .14), (x + .12, -.56, z + .27), M['seat'])
    b.box((-.6, -1.28, .5), (.6, -1.12, z + .10), M['seat'])
    b.box((-.72, .46, z - .1), (.72, .82, z + .035), M['dark'])
    t = np.linspace(0, 2 * math.pi, 25)[:-1]
    ring = np.stack([-.37 + .175 * np.cos(t), .36 + .06 * np.sin(t), z + .03 + .165 * np.sin(t)], 1)
    b.sweep(ring, [(.013 * math.cos(q), .013 * math.sin(q)) for q in np.linspace(0, 2 * math.pi, 7)[:-1]], M['dark'], closed=True, up=(0, 1, .3))
    if driver:
        b.ball((-.37, -.34, z + .245), (.085, .10, .125), M['skin'])
        b.ball((-.37, -.365, z + .28), (.092, .105, .11), M['dark'])
        b.ball((-.37, -.38, z - .02), (.24, .14, .20), M['coat'])
        for s in (-1, 1):
            b.cyl((-.37 + s * .20, -.34, z + .02), (-.37 + s * .15, .33, z + .06), .045, M['coat'], 8)


def mirrors(b, sp, M, mat, y, chrome=False):
    for s in (-1, 1):
        x = s * (sp['xb'] + .10); z = sp['belt'] + .055
        if chrome:
            if s > 0:
                continue
            b.cyl((s * (sp['xb'] - .02), y, z - .08), (x, y, z - .01), .012, M['chrome'], 8)
            b.lathe_x([(0, 0.001), (.0, .06)], M['chrome'], 4) if False else None
            b.cyl((x, y - .035, z), (x, y + .02, z), .062, M['chrome'], 20)
            b.ball((x, y + .02, z), (.062, .035, .062), M['chrome'])
            b.cyl((x, y - .037, z), (x, y - .035, z), .056, M['black'], 20)
        else:
            b.ball((x + s * .02, y, z), (.105, .065, .07), mat)
            b.box((x + s * .02 - .085, y - .055, z - .045), (x + s * .02 + .085, y - .048, z + .045), M['black'])
            b.beam((s * (sp['xb'] - .03), y + .02, z - .05), (x, y + .01, z - .02), .035, M['dark'])


def rr_path(w, h, r, y, z, n=6):
    """Rounded rectangle loop in the XZ plane at depth y."""
    P = []
    for cx, cz, a0 in ((w - r, h - r, 0), (-w + r, h - r, 90), (-w + r, -h + r, 180), (w - r, -h + r, 270)):
        for t in np.radians(np.linspace(a0, a0 + 90, n)):
            P.append((cx + r * math.cos(t), y, z + cz + r * math.sin(t)))
    return P


def round_prof(a, b, n=10, p=3.):
    t = np.linspace(0, 2 * math.pi, n + 1)[:-1]
    return [(a * np.sign(math.cos(q)) * abs(math.cos(q)) ** (2 / p), b * np.sign(math.sin(q)) * abs(math.sin(q)) ** (2 / p)) for q in t]


def muscle_car(M):
    sp = MUSCLE
    at = Atlas(0., .16)
    W, S, H, G = (curve(sp[k]) for k in 'WSHG')
    paint_muscle(at, sp, G, S)
    # vinyl-look roof
    mat = body_material('paint_muscle', at)
    y1, y0 = sp['ends'][1], sp['ends'][0]
    c1, c2 = MB(), MB()
    pts = np.array(rr_path(.845, .108, .05, 0, .635))
    n = len(pts)
    P = np.vstack([pts + [0, y1 - .13, 0], pts + [0, y1 + .2, 0]])
    F = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
    c1.add(P, [f[::-1] for f in F], M['dark'])
    pts = np.array(rr_path(.80, .085, .04, 0, .745))
    P = np.vstack([pts + [0, y0 - .2, 0], pts + [0, y0 + .07, 0]])
    c2.add(P, [f[::-1] for f in F], M['black'])
    shell, gh, _ = build_shell('muscle', sp, mat, M['dark'], [c1.mesh('_g'), c2.mesh('_r')], at)
    b = MB()
    # --- front: chrome surround, slatted grille, centre divider, quad lamps
    b.sweep(rr_path(.852, .114, .055, y1 + .003, .635, 8), round_prof(.016, .014), M['chrome'], closed=True, up=(0, 1, 0))
    yg = y1 - .085
    for i in range(11):
        z = .545 + i * .018
        b.box((-.80, yg - .012, z - .003), (.80, yg + .01, z + .003), M['gun'])
    for i in range(33):
        x = -.79 + i * .0494
        b.box((x - .002, yg - .012, .535), (x + .002, yg + .004, .735), M['dark'])
    for x in (-.055, .055):
        b.sweep([(x, yg + .02, .537), (x, yg + .035, .635), (x, yg + .02, .733)], round_prof(.022, .03), M['chrome'], up=(0, 1, 0))
    b.box((-.05, yg - .01, .54), (.05, yg + .015, .73), M['black'])
    for s in (-1, 1):
        for x in (.735, .555):
            c = np.array([s * x, yg, .635])
            b.cyl(c + [0, -.01, 0], c + [0, .055, 0], .088, M['chrome'], 32)
            b.cyl(c + [0, .05, 0], c + [0, .060, 0], .076, M['lens'], 32)
            b.cyl(c + [0, .058, 0], c + [0, .063, 0], .058, M['head'], 28)
    # --- bumpers wrap round the corners
    def bumper(ye, sg, z, hh, wrap, half):
        q = []
        for x in np.linspace(-half, half, 25):
            q.append((x, ye + sg * (.055 - .05 * (x / half) ** 4), z))
        L = [(-half - .035, ye - sg * .03, z)]
        side = [(sgx * (half + .045), ye - sg * d, z) for sgx in (1,) for d in (.06, .16, wrap)]
        left = [(-(half + .045), ye - sg * d, z) for d in (wrap, .16, .06)]
        path = left + L + q + [(half + .035, ye - sg * .03, z)] + side
        if sg < 0:
            path = path[::-1]
        b.sweep(path, round_prof(.030, hh, 14, 3.2), M['chrome'])
    bumper(y1, 1, .455, .058, .30, .895)
    bumper(y0, -1, .545, .062, .34, .875)
    b.box((-.80, y1 - .14, .27), (.80, y1 - .02, .40), M['dark'])           # valance
    b.box((-.62, y1 - .02, .29), (.62, y1 + .0, .375), M['black'])
    for s in (-1, 1):
        b.cyl((s * .66, y1 - .03, .34), (s * .66, y1 + .015, .34), .055, M['chrome'], 20)
        b.cyl((s * .66, y1 + .01, .34), (s * .66, y1 + .02, .34), .046, M['amber'], 20)
        b.box((s * .33 - .025, y1 + .03, .39), (s * .33 + .025, y1 + .085, .53), M['chrome'])
        # rear lamps
        for k in range(1):
            b.sweep(rr_path(.255, .058, .02, y0 + .012, .745), round_prof(.010, .010, 8), M['chrome'], closed=True, up=(0, 1, 0)) if s > 0 and False else None
        P = np.array(rr_path(.255, .056, .02, 0, 0)); P[:, 0] += s * .50; P[:, 2] += .745
        ring = P.copy(); ring[:, 1] = y0 + .01
        b.sweep(ring, round_prof(.010, .010, 8), M['chrome'], closed=True, up=(0, 1, 0))
        P[:, 1] = y0 + .022
        n = len(P)
        b.add(P, [tuple(range(n))], M['tail'])
        b.box((s * .50 - .255, y0 + .012, .742), (s * .50 + .255, y0 + .02, .748), M['black'])
        # twin exhaust
        for dx in (0, .075):
            b.cyl((s * (.50 + dx), y0 + .35, .245), (s * (.50 + dx), y0 - .035, .235), .030, M['chrome'], 16, caps=False)
            b.cyl((s * (.50 + dx), y0 + .02, .24), (s * (.50 + dx), y0 + .025, .24), .029, M['dark'], 16)
        b.beam((s * .62, .72, .955), (s * .10, .55, 1.005), .012, M['dark'])           # wipers
    b.box((-.16, y0 - .062, .32), (.16, y0 - .050, .47), M['plate'])
    b.box((-.60, y0 + .02, .24), (.60, y0 + .20, .48), M['dark'])
    b.box((-.70, -2.2, .16), (.70, 2.1, .22), M['dark'])
    # hood scoop
    sx, sy = .17, 1.30
    b.add([(-sx, sy - .38, .905), (sx, sy - .38, .905), (sx, sy + .22, .90), (-sx, sy + .22, .90),
           (-sx * .9, sy - .2, .955), (sx * .9, sy - .2, .955), (sx * .92, sy + .22, .962), (-sx * .92, sy + .22, .962)],
          [(0, 1, 5, 4), (4, 5, 6, 7), (1, 2, 6, 5), (3, 0, 4, 7)], M['black'], smooth=False)
    b.quad((-sx * .9, sy + .21, .90), (sx * .9, sy + .21, .90), (sx * .9, sy + .21, .955), (-sx * .9, sy + .21, .955), M['dark'])
    mirrors(b, sp, M, mat, .50, chrome=True)
    b.cyl((.70, 1.02, .90), (.70, .96, 1.62), .003, M['chrome'], 5)
    b.cyl((-.93, -1.72, .80), (-.955, -1.72, .80), .06, M['chrome'], 20)
    interior(b, sp, M)
    me = join('muscle', [shell, gh, b.mesh('_d')])
    return dict(body=me, wheel=wheel_mesh('w_muscle', sp['wheel_r'], .255, .205, 'muscle', M), spec=sp, color=(.0035, .0035, .004, 1))


def interceptor(M):
    sp = SEDAN
    at = Atlas(.75, .30)
    W, S, H, G = (curve(sp[k]) for k in 'WSHG')
    paint_modern(at, sp, G, S)
    y0, y1 = sp['ends']
    # fascia graphics, front projection
    hexa = [(-.36, .500), (.36, .500), (.47, .605), (.41, .705), (-.41, .705), (-.47, .605)]
    at.poly('F', hexa, (.006, .006, .006), rough=.35)
    at.line('F', hexa + hexa[:1], .018, (.6, .6, .6), metal=1., rough=.15)
    for i in range(8):
        at.line('F', [(-.42, .515 + .025 * i), (.42, .515 + .025 * i)], .006, (.10, .10, .10), rough=.3)
    at.poly('F', [(-.58, .235), (.58, .235), (.68, .415), (-.68, .415)], (.006, .006, .006), rough=.5)
    for i in range(6):
        at.line('F', [(-.62, .255 + i * .030), (.62, .255 + i * .030)], .006, (.04, .04, .04))
    LAMP = [(.485, .615), (.60, .590), (.80, .640), (.90, .735), (.72, .742), (.50, .705)]
    for s in (-1, 1):
        at.poly('F', [(s * x, z) for x, z in LAMP], (.018, .018, .020), metal=.2, rough=.08)
        at.line('F', [(s * x, z) for x, z in LAMP[-3:] + LAMP[:1]], .010, (.02, .02, .02))
        at.poly('F', [(s * .70, .27), (s * .84, .31), (s * .83, .43), (s * .72, .42)], (.008, .008, .008), rough=.4)
    # tail
    for s in (-1, 1):
        at.poly('B', [(s * .42, .84), (s * .80, .80), (s * .82, .94), (s * .46, .945)], (.50, .012, .008), rough=.1, emit=.05)
        at.poly('S', [(y0, .80), (y0 + .30, .83), (y0 + .24, .93), (y0, .94)], (.50, .012, .008), rough=.1, emit=.05)
        at.poly('S', [(y1 - .62, .745), (y1 - .16, .640), (y1 - .10, .735), (y1 - .40, .775)], (.018, .018, .02), metal=.2, rough=.08)
    at.poly('B', [(-.62, .22), (.62, .22), (.58, .36), (-.58, .36)], (.01, .01, .01), rough=.5)
    at.poly('B', [(-.17, .66), (.17, .66), (.17, .81), (-.17, .81)], (.78, .76, .66), rough=.4)
    at.text('B', 0, .735, .085, 'NYX-7714', (.05, .06, .25))
    at.line('B', [(-.40, .86), (.40, .86)], .02, (.6, .6, .6), metal=1., rough=.2)
    mat = body_material('paint_silver', at)
    mat.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .9
    # lower intake and upper grille recesses
    cs = []
    for wd, hh, zc, dp in ((.56, .076, .325, .16), (.37, .080, .605, .10)):
        c = MB()
        pts = np.array(rr_path(wd, hh, .03, 0, zc)); n = len(pts)
        P = np.vstack([pts + [0, y1 - dp - .06, 0], pts + [0, y1 + .2, 0]])
        F = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
        c.add(P, [f[::-1] for f in F], M['dark']); cs.append(c.mesh('_g'))
    shell, gh, _ = build_shell('interceptor', sp, mat, M['dark'], cs, at)
    b = MB()
    for i in range(5):
        b.box((-.56, y1 - .16, .262 + i * .031), (.56, y1 - .14, .268 + i * .031), M['gun'])
    for i in range(6):
        b.box((-.37, y1 - .15, .540 + i * .026), (.37, y1 - .125, .546 + i * .026), M['gun'])
    fy, by = surface_y(shell, 1), surface_y(shell, -1)
    b.box((-.17, fy(0, .46) - .01, .43), (.17, fy(0, .46) + .012, .485), M['plate'])
    for s in (-1, 1):
        for x, z, r in ((.585, .655, .034), (.695, .672, .034)):
            y = fy(s * x, z)
            b.cyl((s * x, y - .04, z), (s * x, y + .006, z), r + .008, M['chrome'], 24)
            b.cyl((s * x, y + .004, z), (s * x, y + .010, z), r, M['head_cool'], 24)
        P = [(s * x, fy(s * x, z) + .004, z) for x, z in ((.50, .622), (.60, .600), (.70, .622), (.79, .648), (.86, .705))]
        b.sweep(P, round_prof(.008, .008, 8), M['drl'])
        y = fy(s * .77, .36)
        b.cyl((s * .77, y - .05, .36), (s * .77, y + .006, .36), .036, M['lens'], 20)
        # rear lamp inner elements
        P = [(s * x, by(s * x, z) - .004, z) for x, z in ((.47, .925), (.60, .922), (.72, .918), (.79, .90), (.785, .85), (.70, .838), (.58, .845), (.47, .86))]
        b.sweep(P, round_prof(.011, .011, 8), M['tail'], closed=True)
        for dx in (0, .085):
            b.cyl((s * (.45 + dx), y0 + .3, .27), (s * (.45 + dx), y0 - .015, .265), .038, M['chrome'], 18, caps=False)
            b.cyl((s * (.45 + dx), y0 + .03, .268), (s * (.45 + dx), y0 + .035, .268), .037, M['dark'], 18)
        b.beam((s * .55, 1.0, 1.0), (s * .02, .82, 1.06), .013, M['dark'])
        b.box((s * .63 - .02, y0 + .10, 1.03), (s * .63 + .02, y0 + .22, 1.12), mat)
    # bonnet scoop
    sx = .27; sy = 1.36
    b.add([(-sx, sy - .30, .965), (sx, sy - .30, .965), (sx * .94, sy + .20, .915), (-sx * .94, sy + .20, .915),
           (-sx * .86, sy - .22, 1.012), (sx * .86, sy - .22, 1.012), (sx * .88, sy + .17, 1.000), (-sx * .88, sy + .17, 1.000)],
          [(0, 1, 5, 4), (4, 5, 6, 7), (1, 2, 6, 5), (3, 0, 4, 7)], mat)
    b.quad((-sx * .84, sy + .165, .925), (sx * .84, sy + .165, .925), (sx * .84, sy + .165, .992), (-sx * .84, sy + .165, .992), M['dark'])
    # boot spoiler
    b.sweep([(x, y0 + .14 + .05 * (x / .75) ** 2, 1.125 - .012 * (x / .75) ** 2) for x in np.linspace(-.76, .76, 15)], round_prof(.075, .014, 12, 2.4), mat)
    b.box((-.60, -2.0, .15), (.60, 1.9, .20), M['dark'])
    mirrors(b, sp, M, mat, .66)
    b.cyl((0, -1.1, 1.42), (0, -1.25, 1.62), .004, M['dark'], 5)
    interior(b, sp, M)
    me = join('interceptor', [shell, gh, b.mesh('_d')])
    # paint UV for bits added with body paint
    # flashing units as separate meshes (red / blue) so each can be keyed
    fl = {}
    for key, col, s in (('red', (1., .02, .01), -1), ('blue', (.02, .10, 1.), 1)):
        pm = police_mat('police_' + key, col)
        q = MB()
        q.box((s * .22 - .11, y1 - .125, .600), (s * .22 + .11, y1 - .085, .640), pm)      # grille
        q.box((s * .36 - .12, y1 - .13, .31), (s * .36 + .12, y1 - .09, .345), pm)        # lower intake
        q.box((s * .20 - .16, .60, 1.055), (s * .20 + .16, .64, 1.095), pm)              # dash bar
        q.box((s * .24 - .18, -1.36, 1.150), (s * .24 + .18, -1.32, 1.185), pm)          # rear window bar
        q.box((s * .30 - .07, y0 - .012, .605), (s * .30 + .07, y0 + .03, .635), pm)     # above rear bumper
        fl[key] = q.mesh('flash_' + key)
    return dict(body=me, wheel=wheel_mesh('w_interceptor', sp['wheel_r'], .235, .238, 'sport', M), spec=sp, flash=fl, color=(.55, .56, .58, 1))


def traffic_car(M, name, sp, taxi, color):
    at = Atlas(0. if taxi else .5, .22 if taxi else .32)
    W, S, H, G = (curve(sp[k]) for k in 'WSHG')
    paint_traffic(at, sp, G, S, taxi)
    mat = body_material('paint_' + name, at)
    shell, gh, _ = build_shell(name, sp, mat, M['dark'], (), at)
    b = MB()
    mirrors(b, sp, M, M['dark'], .66 if sp is not SUV else .60)
    interior(b, sp, M)
    b.box((-.62, sp['ends'][0] + .3, .17), (.62, sp['ends'][1] - .35, .23), M['dark'])
    parts = [shell, gh]
    if taxi:
        z = 1.475
        b.box((-.30, -.62, z - .04), (.30, -.02, z), M['dark'])
        # tent-shaped ad topper with lit panels, long axis fore-aft
        P = [(-.17, -.78, z), (.17, -.78, z), (.17, .12, z), (-.17, .12, z), (-.06, -.70, z + .33), (.06, -.70, z + .33), (.06, .04, z + .33), (-.06, .04, z + .33)]
        b.add(P, [(0, 1, 5, 4), (2, 3, 7, 6), (4, 5, 6, 7)], M['dark'])
        b.add(P, [(1, 2, 6, 5)], ad_mat(0), [[(0, 0), (1, 0), (.94, 1), (.06, 1)]])
        b.add(P, [(3, 0, 4, 7)], ad_mat(1), [[(0, 0), (1, 0), (.94, 1), (.06, 1)]])
        b.box((-.20, .16, z), (.20, .22, z + .11), M['taxisign'])
    me = join(name, parts + [b.mesh('_d')])
    return dict(body=me, wheel=wheel_mesh('w_' + name, sp['wheel_r'], .215, .205, 'steel' if taxi else 'sport', M), spec=sp, color=color)


def ad_mat(i):
    n = f'taxi_ad{i}'
    if n in bpy.data.materials:
        return bpy.data.materials[n]
    im = Image.new('RGB', (900, 330), [(196, 30, 34), (245, 240, 226)][i])
    d = ImageDraw.Draw(im)
    fc = [(255, 238, 190), (24, 60, 120)][i]
    d.text((450, 118), ['金龍大酒樓', 'EAST RIVER RADIO'][i], font=ImageFont.truetype(CJK if i == 0 else BOLD, 130 if i == 0 else 84), fill=fc, anchor='mm')
    d.text((450, 240), ['GOLDEN DRAGON · CANAL ST', '98.3 FM  ALL NIGHT LONG'][i], font=ImageFont.truetype(BOLD, 48), fill=fc, anchor='mm')
    g = N(n)
    t = g.tex(image(n, np.array(im)))
    b = g.bsdf(Base_Color=t.outputs[0], Roughness=.3, Emission_Color=t.outputs[0], Emission_Strength=1.3)
    return g.done(b.outputs[0])


def box_truck(M, name='truck', van=False):
    """Delivery truck (box body) or panel van. Same local frame, own wheels dict."""
    white = simple('truck_white', (.62, .61, .58), .35, coat=.4)
    glass = simple('truck_glass', (.012, .014, .016), .04, spec=.8)
    g = N('truck_side_' + name)
    im = Image.new('RGB', (2048, 1024), (205, 203, 196)); d = ImageDraw.Draw(im)
    rng = np.random.default_rng(4)
    if not van:
        d.rectangle((0, 610, 2048, 700), fill=(170, 34, 30))
        d.text((1024, 300), '大利食品批發', font=ImageFont.truetype(CJK, 230), fill=(170, 34, 30), anchor='mm')
        d.text((1024, 500), 'DAI LEE FOOD WHOLESALE', font=ImageFont.truetype(BOLD, 112), fill=(30, 34, 60), anchor='mm')
        d.text((1024, 655), '212-555-0148  ·  RICE  NOODLES  PRODUCE', font=ImageFont.truetype(BOLD, 52), fill=(240, 236, 220), anchor='mm')
    a = np.array(im).astype(np.float32) / 255
    gr = cv2.resize(rng.random((16, 32)).astype(np.float32), (2048, 1024), interpolation=cv2.INTER_CUBIC)
    st = cv2.resize(rng.random((6, 300)).astype(np.float32), (2048, 1024), interpolation=cv2.INTER_CUBIC)
    a *= (1 - .28 * np.clip(np.linspace(0, 1, 1024)[:, None] * 1.4 - .5, 0, 1) - .10 * gr - .08 * st)[..., None]
    for x in range(0, 2048, 128):
        a[:, x:x + 2] *= .82
    t = g.tex(image('truck_side_' + name, np.clip(a, 0, 1)))
    sm = g.done(g.bsdf(Base_Color=t.outputs[0], Roughness=.42).outputs[0])
    b = MB()
    if van:
        L0, L1, bw, z0, z1, cy = -2.7, 1.35, .98, .42, 2.45, 2.55
        axles, wr = (1.75, -1.75), .36
    else:
        L0, L1, bw, z0, z1, cy = -3.9, 1.35, 1.14, .92, 3.25, 3.05
        axles, wr = (2.15, -2.35), .42
    b.box((-bw + .01, L0, z0), (bw - .01, L1, z1), white)
    for s in (-1, 1):
        x = s * bw
        uv = [(0, 0), (1, 0), (1, 1), (0, 1)]
        q = [(x, L0, z0), (x, L1, z0), (x, L1, z1), (x, L0, z1)]
        if s < 0:
            q = [q[1], q[0], q[3], q[2]]
        b.quad(*q, sm, uv)
        for zz in (z0 + .04, z1 - .04):
            b.box((x - .02, L0 - .01, zz - .05), (x + .025 * s + .0, L1 + .01, zz + .05), M['alloy']) if s > 0 else b.box((x - .025, L0 - .01, zz - .05), (x + .02, L1 + .01, zz + .05), M['alloy'])
        for yy in (L0, L1):
            b.box((min(x, x + s * .02), yy - .04, z0), (max(x, x + s * .02), yy + .04, z1), M['alloy'])
    # roll-up rear door
    for i in range(12):
        z = z0 + .1 + i * (z1 - z0 - .25) / 12
        b.box((-bw + .12, L0 - .02, z), (bw - .12, L0, z + (z1 - z0 - .25) / 12 - .012), white)
    for s in (-1, 1):
        b.box((s * (bw - .12) - .10, L0 - .05, z0 - .16), (s * (bw - .12) + .10, L0 - .0, z0 - .05), M['tail'])
        b.box((s * (bw - .16) - .05, L0 - .03, z1 - .10), (s * (bw - .16) + .05, L0 - .0, z1 - .06), M['tail_dim'])
    b.box((-bw, L0 - .10, z0 - .34), (bw, L0 + .02, z0 - .20), M['dark'])
    b.box((-.16, L0 - .11, z0 - .32), (.16, L0 - .10, z0 - .20), M['plate'])
    b.box((-.45, L0 + .1, z0 - .30), (.45, cy - .4, z0), M['dark'])
    # cab: extruded side profile
    hz = 2.35 if not van else 2.30
    w = .98
    prof = [(L1 - .02, .55), (cy - .02, .55), (cy, .95), (cy - .10, 1.28), (cy - .55, 1.42), (cy - 1.10, hz - .08), (cy - 1.25, hz), (L1 - .02, hz)]
    n = len(prof)
    P = [(-w * (1 if z < 1.45 else 1 - .10 * (z - 1.42)), y, z) for y, z in prof] + [(w * (1 if z < 1.45 else 1 - .10 * (z - 1.42)), y, z) for y, z in prof]
    b.add(P, [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)] + [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))], white)
    y_a, y_b = cy - .58, cy - 1.07
    b.quad((-.86, y_a - .01 + .02, 1.46), (.86, y_a + .01, 1.46), (.80, y_b + .02, hz - .10), (-.80, y_b + .02, hz - .10), glass)
    for s in (-1, 1):
        x = s * (w + .004)
        q = [(x, cy - .72, 1.44), (x * .93, y_b - .05, hz - .16), (x * .93, L1 + .12, hz - .16), (x, L1 + .12, 1.44)]
        b.add(q, [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)], glass)
        b.box((s * .74 - .15, cy - .02, .98), (s * .74 + .15, cy + .02, 1.16), M['lens'])
        b.cyl((s * .74, cy, 1.07), (s * .74, cy + .03, 1.07), .07, M['head'], 20)
        b.box((s * (w + .16) - .07, cy - .75, 1.50), (s * (w + .16) + .07, cy - .70, 1.86), M['dark'])
        b.beam((s * (w - .02), cy - .72, 1.6), (s * (w + .16), cy - .72, 1.6), .03, M['dark'])
        for ax in axles:
            b.cyl((s * .55, ax, wr), (s * (w + .015), ax, wr), wr * 1.16, M['dark'], 32)
    b.box((-.52, cy - .01, .98), (.52, cy + .015, 1.18), M['dark'])
    for i in range(4):
        b.box((-.50, cy, 1.0 + i * .045), (.50, cy + .025, 1.015 + i * .045), M['alloy'])
    b.box((-w, cy - .12, .48), (w, cy + .10, .74), M['dark'])
    me = b.mesh(name)
    sp = dict(axles=axles, wheel_r=wr, track=w - .10, ends=(L0 - .1, cy + .1), W=[(0, bw)])
    return dict(body=me, wheel=wheel_mesh('w_' + name, wr, .24, .24, 'steel', M), spec=sp, color=(1, 1, 1, 1))


def build_all():
    M = std_mats()
    return dict(
        muscle=muscle_car(M), interceptor=interceptor(M),
        taxi=traffic_car(M, 'taxi', TAXI, True, (.86, .44, .012, 1)),
        sedan=traffic_car(M, 'sedan', dict(SEDAN), False, (.10, .11, .13, 1)),
        suv=traffic_car(M, 'suv', SUV, False, (.02, .022, .026, 1)),
        truck=box_truck(M), van=box_truck(M, 'van', True))
