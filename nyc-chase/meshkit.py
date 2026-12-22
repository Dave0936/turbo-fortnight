"""Tiny polygon builder: accumulate primitives with material slots + UVs, emit one Blender mesh."""
import math
import numpy as np
import bpy


def rot_z(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.0]])


def rot_x(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[1.0, 0, 0], [0, c, -s], [0, s, c]])


def rot_y(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, 0, s], [0, 1.0, 0], [-s, 0, c]])


REG = {}      # short material key -> datablock


class MB:
    def __init__(self):
        self.v, self.f, self.m, self.uv, self.s = [], [], [], [], []
        self.mats = []
        self.xf = None  # optional (R, t) applied to everything added

    def slot(self, mat):
        if mat not in self.mats:
            self.mats.append(mat)
        return self.mats.index(mat)

    def add(self, verts, faces, mat, uv=None, smooth=False):
        verts = np.asarray(verts, float)
        if self.xf is not None:
            R, t = self.xf
            verts = verts @ np.asarray(R).T + np.asarray(t)
        o = len(self.v)
        self.v.extend(verts.tolist())
        k = self.slot(mat)
        for i, f in enumerate(faces):
            self.f.append([o + j for j in f])
            self.m.append(k)
            self.s.append(smooth)
            self.uv.append(uv[i] if uv is not None else [(0, 0)] * len(f))

    def quad(self, a, b, c, d, mat, uv=((0, 0), (1, 0), (1, 1), (0, 1))):
        self.add([a, b, c, d], [(0, 1, 2, 3)], mat, [list(uv)])

    def box(self, lo, hi, mat, R=None, at=None, uvs=1.0):
        """Axis aligned box lo..hi (then rotated by R about origin, moved to `at`). UV = metres * uvs."""
        x0, y0, z0 = lo
        x1, y1, z1 = hi
        p = np.array([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
                      [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], float)
        F = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6), (1, 2, 6, 5), (3, 0, 4, 7)]
        ax = [(0, 1), (0, 1), (0, 2), (0, 2), (1, 2), (1, 2)]
        uv = [[(p[i][a] * uvs, p[i][b] * uvs) for i in f] for f, (a, b) in zip(F, ax)]
        if R is not None:
            p = p @ np.asarray(R).T
        if at is not None:
            p = p + np.asarray(at, float)
        self.add(p, F, mat, uv)

    def beam(self, a, b, w, mat, h=None):
        """Square bar from a to b."""
        a, b = np.asarray(a, float), np.asarray(b, float)
        d = b - a
        L = np.linalg.norm(d)
        if L < 1e-6:
            return
        d /= L
        up = np.array([0, 0, 1.0]) if abs(d[2]) < .95 else np.array([1.0, 0, 0])
        s = np.cross(d, up); s /= np.linalg.norm(s)
        u = np.cross(s, d)
        h = h or w
        o = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
        p = [a + s * i * w / 2 + u * j * h / 2 for i, j in o] + [b + s * i * w / 2 + u * j * h / 2 for i, j in o]
        self.add(p, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (3, 2, 1, 0), (4, 5, 6, 7)], mat)

    def cyl(self, a, b, r, mat, n=12, r2=None, caps=True, smooth=True):
        a, b = np.asarray(a, float), np.asarray(b, float)
        r2 = r if r2 is None else r2
        d = b - a
        d = d / np.linalg.norm(d)
        up = np.array([0, 0, 1.0]) if abs(d[2]) < .95 else np.array([1.0, 0, 0])
        s = np.cross(d, up); s /= np.linalg.norm(s)
        u = np.cross(s, d)
        t = np.arange(n) * 2 * math.pi / n
        ring = np.outer(np.cos(t), s) + np.outer(np.sin(t), u)
        p = np.vstack([a + ring * r, b + ring * r2])
        F = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        uv = [[(i / n, 0), ((i + 1) / n, 0), ((i + 1) / n, 1), (i / n, 1)] for i in range(n)]
        self.add(p, F, mat, uv, smooth)
        if caps:
            uvc = [(.5 + .5 * math.cos(x), .5 + .5 * math.sin(x)) for x in t]
            if r > 1e-5:
                self.add(p[:n], [tuple(range(n))[::-1]], mat, [uvc[::-1]])
            if r2 > 1e-5:
                self.add(p[n:], [tuple(range(n))], mat, [uvc])

    def lathe_x(self, prof, mat, n=48, c=(0, 0, 0), smooth=True):
        """Revolve profile [(x, r), ...] about the X axis."""
        t = np.arange(n) * 2 * math.pi / n
        P = [[c[0] + x, c[1] + r * math.cos(a), c[2] + r * math.sin(a)] for x, r in prof for a in t]
        m = len(prof)
        F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j)
             for i in range(m - 1) for j in range(n)]
        uv = [[(j / n, i / m), ((j + 1) / n, i / m), ((j + 1) / n, (i + 1) / m), (j / n, (i + 1) / m)]
              for i in range(m - 1) for j in range(n)]
        self.add(P, F, mat, uv, smooth)

    def sweep(self, path, prof, mat, closed=False, up=(0, 0, 1), smooth=True, caps=True):
        """Sweep closed 2D profile [(side, up)] along a polyline."""
        path = np.asarray(path, float)
        n, k = len(path), len(prof)
        P = []
        for i in range(n):
            if closed:
                d = path[(i + 1) % n] - path[i - 1]
            else:
                d = path[min(i + 1, n - 1)] - path[max(i - 1, 0)]
            d = d / np.linalg.norm(d)
            s = np.cross(d, up); s /= np.linalg.norm(s)
            u = np.cross(s, d)
            P += [path[i] + s * a + u * b for a, b in prof]
        F = []
        for i in range(n if closed else n - 1):
            j = (i + 1) % n
            F += [(i * k + q, i * k + (q + 1) % k, j * k + (q + 1) % k, j * k + q) for q in range(k)]
        if caps and not closed:
            F += [tuple(range(k))[::-1], tuple((n - 1) * k + q for q in range(k))]
        self.add(P, F, mat, smooth=smooth)

    def ball(self, c, r, mat, n=16, m=10):
        r = np.broadcast_to(np.asarray(r, float), 3)
        P, F = [], []
        for i in range(m + 1):
            th = math.pi * i / m
            for j in range(n):
                a = 2 * math.pi * j / n
                P.append([c[0] + r[0] * math.sin(th) * math.cos(a), c[1] + r[1] * math.sin(th) * math.sin(a),
                          c[2] + r[2] * math.cos(th)])
        for i in range(m):
            for j in range(n):
                F.append((i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n))
        self.add(P, F, mat, smooth=True)

    def mesh(self, name):
        me = bpy.data.meshes.new(name)
        me.from_pydata(self.v, [], self.f)
        for m in self.mats:
            me.materials.append((REG.get(m) or bpy.data.materials[m]) if isinstance(m, str) else m)
        me.polygons.foreach_set('material_index', self.m)
        me.polygons.foreach_set('use_smooth', self.s)
        u = me.uv_layers.new(name='UVMap')
        u.data.foreach_set('uv', np.array([c for f in self.uv for p in f for c in p], dtype=np.float32))
        me.update()
        return me


def link(name, me, loc=(0, 0, 0), rz=0.0, coll=None, color=None):
    o = bpy.data.objects.new(name, me)
    o.location = loc
    o.rotation_euler = (0, 0, rz)
    if color is not None:
        o.color = color
    (coll or bpy.context.scene.collection).objects.link(o)
    return o


# ---------------------------------------------------------------- materials
def image(name, arr, srgb=True):
    """numpy HxWx{3,4} float 0..1 or uint8 (top row first) -> packed Blender image."""
    if name in bpy.data.images:
        return bpy.data.images[name]
    a = np.asarray(arr)
    if a.dtype == np.uint8:
        a = a.astype(np.float32) / 255
    a = a.astype(np.float32)
    if a.ndim == 2:
        a = np.repeat(a[..., None], 3, 2)
    if a.shape[2] == 3:
        a = np.dstack([a, np.ones(a.shape[:2], np.float32)])
    h, w = a.shape[:2]
    im = bpy.data.images.new(name, w, h, alpha=True, float_buffer=False)
    im.alpha_mode = 'CHANNEL_PACKED'
    im.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'
    im.pixels.foreach_set(a[::-1].ravel())
    im.update()
    im.pack()
    return im


class N:
    """Node graph shorthand."""

    def __init__(self, name):
        self.mat = bpy.data.materials.new(name)
        self.mat.use_nodes = True
        self.t = self.mat.node_tree
        self.t.nodes.clear()
        self.out = self.t.nodes.new('ShaderNodeOutputMaterial')

    def new(self, kind, **kw):
        n = self.t.nodes.new('ShaderNode' + kind)
        for k, v in kw.items():
            setattr(n, k, v)
        return n

    def link(self, a, b):
        self.t.links.new(a, b)

    def set(self, sock, v):
        if hasattr(v, 'is_output') or isinstance(v, bpy.types.NodeSocket):
            self.link(v, sock)
        elif v is not None:
            sock.default_value = v

    def tex(self, im, uv=None, interp='Linear', ext='REPEAT'):
        n = self.new('TexImage', image=im, interpolation=interp, extension=ext)
        if uv is not None:
            self.link(uv, n.inputs[0])
        return n

    def math(self, op, a, b=None, c=None, clamp=False):
        n = self.new('Math', operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b, c)):
            if v is not None:
                self.set(n.inputs[i], v)
        return n.outputs[0]

    def mix(self, f, a, b, mode='MIX'):
        n = self.new('Mix', data_type='RGBA', blend_type=mode)
        self.set(n.inputs[0], f)
        self.set(n.inputs[6], a)
        self.set(n.inputs[7], b)
        return n.outputs[2]

    def bsdf(self, **kw):
        n = self.new('BsdfPrincipled')
        for k, v in kw.items():
            self.set(n.inputs[k.replace('_', ' ')], v)
        return n

    def done(self, sh):
        self.link(sh, self.out.inputs[0])
        return self.mat


def simple(name, col, rough=.5, metal=0., emit=0., coat=0., spec=.5):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    g = N(name)
    b = g.bsdf(Base_Color=(*col, 1), Roughness=rough, Metallic=metal)
    b.inputs['Specular IOR Level'].default_value = spec
    if coat:
        b.inputs['Coat Weight'].default_value = coat
    if emit:
        b.inputs['Emission Color'].default_value = (*col, 1)
        b.inputs['Emission Strength'].default_value = emit
    return g.done(b.outputs[0])
