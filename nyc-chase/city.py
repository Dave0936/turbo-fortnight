"""The set: Chinatown / Lower Manhattan street grid following the route blueprint."""
import math
import os
import cv2
import numpy as np
import bpy
import choreo as C
import textures as X
from meshkit import MB, N, REG, image, link, simple, rot_x, rot_y, rot_z

FL, G0 = 3.3, 4.4            # storey height, ground-floor height
CACHE = os.environ.get('CHASE_CACHE', os.path.join(os.path.dirname(os.path.abspath(__file__)), '.cache'))


def cached(name, fn):
    """Memoise a texture (or tuple of textures) as .npz so rebuilds are quick."""
    os.makedirs(CACHE, exist_ok=True)
    p = f'{CACHE}/{name}.npz'
    if not os.path.exists(p):
        r = fn()
        r = r if isinstance(r, (tuple, list)) else (r,)
        r = [np.stack(q) if isinstance(q, list) else np.asarray(q) for q in r]
        r = [q if q.dtype == np.uint8 or q.max() > 1.001 else (q * 255 + .5).astype(np.uint8) for q in r]
        np.savez(p, *r)
    z = np.load(p)
    r = [z[k] for k in z.files]
    return r if len(r) > 1 else r[0]


# ---------------------------------------------------------------- materials
def materials():
    M = REG
    tints = [((.235, .070, .040), (.21, .185, .16)), ((.155, .050, .034), (.13, .115, .10)), ((.30, .125, .062), (.27, .24, .20)),
             ((.33, .235, .145), (.27, .235, .19)), ((.37, .32, .26), (.33, .29, .25))]
    maps, nrm = cached('brick', lambda: X.brick(tints))
    soot = cached('grime', X.grime)
    ni = image('brick_n', nrm, srgb=False)
    si = image('grime', soot, srgb=False)
    for i in range(len(tints)):
        g = N(f'brick{i}')
        uv = g.new('UVMap', uv_map='UVMap').outputs[0]
        mp = g.new('VectorMath', operation='SCALE'); g.link(uv, mp.inputs[0]); mp.inputs['Scale'].default_value = 1 / 3.25
        geo = g.new('NewGeometry'); sp = g.new('SeparateXYZ'); g.link(geo.outputs['Position'], sp.inputs[0])
        cb = g.new('CombineXYZ')
        g.link(g.math('MULTIPLY', g.math('ADD', sp.outputs[0], sp.outputs[1]), .071), cb.inputs[0]); g.link(g.math('MULTIPLY', sp.outputs[2], .043), cb.inputs[1])
        t, s, n = g.tex(image(f'brick{i}', maps[i]), mp.outputs[0]), g.tex(si, cb.outputs[0]), g.tex(ni, mp.outputs[0])
        nm = g.new('NormalMap'); g.link(n.outputs[0], nm.inputs[1]); nm.inputs[0].default_value = .8
        b = g.bsdf(Base_Color=g.mix(1., t.outputs[0], s.outputs[0], 'MULTIPLY'), Roughness=.82, Normal=nm.outputs[0])
        M[f'brick{i}'] = g.done(b.outputs[0])
    M['stone'] = simple('stone', (.27, .235, .19), .8)
    M['stone_d'] = simple('stone_d', (.12, .085, .065), .8)
    M['iron'] = simple('iron', (.012, .012, .013), .5)
    M['green'] = simple('cornice_green', (.030, .062, .045), .6)
    M['brown'] = simple('cornice_brown', (.075, .038, .026), .6)
    M['cream'] = simple('cornice_cream', (.36, .32, .24), .6)
    M['frame_w'] = simple('frame_w', (.40, .38, .34), .5)
    M['frame_d'] = simple('frame_d', (.035, .03, .028), .5)
    M['ac'] = simple('ac', (.40, .39, .36), .5)
    M['ac_d'] = simple('ac_d', (.06, .06, .06), .6)
    M['roof'] = simple('roof', (.045, .043, .042), .9)
    M['wood'] = simple('tank_wood', (.13, .080, .050), .85)
    M['steel'] = simple('street_steel', (.20, .20, .20), .45, .7)
    M['galv'] = simple('galv', (.42, .43, .44), .38, .9)
    M['curb'] = simple('curb', (.17, .165, .155), .7)
    M['orange'] = simple('cone_orange', (.86, .115, .010), .42)
    M['white'] = simple('refl_white', (.72, .72, .70), .35)
    M['yellow'] = simple('sig_yellow', (.70, .36, .015), .4)
    M['black'] = simple('blk', (.01, .01, .01), .5)
    M['sig_g'] = simple('sig_green', (.05, 1., .45), .3, emit=16.)
    M['sig_r'] = simple('sig_red', (1., .05, .02), .3, emit=16.)
    M['sig_off'] = simple('sig_off', (.03, .02, .01), .3)
    M['lamp'] = simple('street_lamp', (1., .66, .32), .3, emit=18.)
    M['amberflash'] = simple('amber_flash', (1., .42, .04), .3, emit=30.)
    M['card'] = simple('cardboard', (.30, .19, .10), .85)
    M['bag'] = simple('trash_bag', (.012, .012, .014), .28)
    M['ply'] = simple('plywood', (.36, .22, .11), .75)
    M['dirt'] = simple('dirt', (.070, .048, .032), .95)
    M['plate'] = plate_mat()
    M['conc'] = simple('barrier_conc', (.26, .25, .23), .8)
    M['tower'] = simple('bridge_steel', (.085, .13, .175), .55, .2)
    M['skin1'] = simple('skin1', (.44, .28, .19), .6); M['skin2'] = simple('skin2', (.20, .11, .07), .6)
    M['hair'] = simple('hair', (.012, .010, .009), .5)
    # window glass: curtain picture under a sharp reflection
    a = cached('windows', X.window_atlas)
    g = N('win'); t = g.tex(image('win_atlas', a))
    b = g.bsdf(Base_Color=t.outputs[0], Roughness=.04, Emission_Color=t.outputs[0])
    b.inputs['IOR'].default_value = 1.75
    g.link(g.math('MULTIPLY', t.outputs[1], 1.0), b.inputs['Emission Strength'])
    M['win'] = g.done(b.outputs[0])
    a = cached('shops', X.shop_atlas)
    g = N('shop'); t = g.tex(image('shop_atlas', a, srgb=False))
    b = g.bsdf(Base_Color=(.01, .01, .01, 1), Roughness=.05, Emission_Color=t.outputs[0], Emission_Strength=3.4)
    M['shop'] = g.done(b.outputs[0])
    g = N('sign'); t = g.tex(image('sign_atlas', cached('signs', X.sign_atlas)))
    M['sign'] = g.done(g.bsdf(Base_Color=t.outputs[0], Roughness=.4, Emission_Color=t.outputs[0], Emission_Strength=.42).outputs[0])
    g = N('blade'); t = g.tex(image('blade_atlas', cached('blades', X.blade_atlas)))
    M['blade'] = g.done(g.bsdf(Base_Color=t.outputs[0], Roughness=.35, Emission_Color=t.outputs[0], Emission_Strength=.85).outputs[0])
    a, n = cached('shutter', X.shutter)
    g = N('shutter'); t = g.tex(image('shutter', a)); nn = g.tex(image('shutter_n', n, srgb=False)); nm = g.new('NormalMap'); g.link(nn.outputs[0], nm.inputs[1])
    M['shutter'] = g.done(g.bsdf(Base_Color=t.outputs[0], Roughness=.42, Metallic=.35, Normal=nm.outputs[0]).outputs[0])
    for i, col in enumerate([(.36, .022, .020), (.018, .13, .075), (.40, .035, .025), (.05, .09, .21), (.44, .25, .035), (.20, .018, .030)]):
        g = N(f'awn{i}')
        uv = g.new('UVMap', uv_map='UVMap'); sp = g.new('SeparateXYZ'); g.link(uv.outputs[0], sp.inputs[0])
        stripe = g.math('GREATER_THAN', g.math('FRACT', g.math('MULTIPLY', sp.outputs[0], 1.6)), .5) if i in (2, 3) else 0.
        b = g.bsdf(Base_Color=g.mix(stripe, (*col, 1), (.55, .50, .42, 1)), Roughness=.75)
        b.inputs['Subsurface Weight'].default_value = 0.
        M[f'awn{i}'] = g.done(b.outputs[0])
    a = cached('towers', X.tower_atlas)
    g = N('tower_far'); t = g.tex(image('tower_atlas', a))
    b = g.bsdf(Base_Color=t.outputs[0], Roughness=.35, Emission_Color=t.outputs[0]); g.link(g.math('MULTIPLY', t.outputs[1], .35), b.inputs['Emission Strength'])
    M['far'] = g.done(b.outputs[0])
    M['stripe'] = stripe_mat()
    M['road'] = road_mat(); M['walk'] = walk_mat()
    for m in bpy.data.materials:                      # tiny emitters: visible + reflected, but not light-sampled (keeps noise down)
        if m.name not in ('headlamp', 'headlamp_cool'):
            m.cycles.emission_sampling = 'NONE'
    return M


def plate_mat():
    g = N('steel_plate')
    co = g.new('TexCoord'); n = g.new('TexNoise'); g.link(co.outputs['Object'], n.inputs['Vector']); n.inputs['Scale'].default_value = 2.4; n.inputs['Detail'].default_value = 5
    f = g.math('SUBTRACT', g.math('MULTIPLY', n.outputs[0], 2.6), .8, clamp=True)
    b = g.bsdf(Base_Color=g.mix(f, (.10, .055, .035, 1), (.21, .19, .17, 1)), Metallic=.75)
    g.link(g.math('SUBTRACT', .62, g.math('MULTIPLY', f, .36)), b.inputs['Roughness'])
    return g.done(b.outputs[0])


def stripe_mat():
    """Orange / white 45-degree barricade sheeting, driven by UV metres."""
    g = N('stripe')
    uv = g.new('UVMap', uv_map='UVMap'); sp = g.new('SeparateXYZ'); g.link(uv.outputs[0], sp.inputs[0])
    f = g.math('GREATER_THAN', g.math('FRACT', g.math('MULTIPLY', g.math('ADD', sp.outputs[0], sp.outputs[1]), 3.3)), .5)
    return g.done(g.bsdf(Base_Color=g.mix(f, (.88, .13, .012, 1), (.75, .75, .72, 1)), Roughness=.35).outputs[0])


def road_mat():
    d, n = cached('asphalt', X.asphalt)
    p = f'{CACHE}/ground.png'
    if not os.path.exists(p):
        g_ = X.ground_map()
        cv2.imwrite(p, g_[..., [2, 1, 0, 3]], [cv2.IMWRITE_PNG_COMPRESSION, 1])
        np.save(f'{CACHE}/wet.npy', cv2.resize(g_[..., 3], None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA))
    gi = bpy.data.images.load(p); gi.alpha_mode = 'CHANNEL_PACKED'
    g = N('road')
    geo = g.new('NewGeometry')
    mp = g.new('Mapping'); g.link(geo.outputs['Position'], mp.inputs[0])
    mp.inputs['Location'].default_value = (-X.GX0 / (X.GX1 - X.GX0), -X.GY0 / (X.GY1 - X.GY0), 0)
    mp.inputs['Scale'].default_value = (1 / (X.GX1 - X.GX0), 1 / (X.GY1 - X.GY0), 0)
    m = g.tex(gi, mp.outputs[0], ext='EXTEND')
    sc = g.new('VectorMath', operation='SCALE'); g.link(geo.outputs['Position'], sc.inputs[0]); sc.inputs['Scale'].default_value = .25
    det = g.tex(image('asph', d, srgb=False), sc.outputs[0]); nn = g.tex(image('asph_n', n, srgb=False), sc.outputs[0])
    wet = m.outputs[1]
    dd = g.new('VectorMath', operation='SCALE'); g.link(det.outputs[0], dd.inputs[0]); dd.inputs['Scale'].default_value = 2.
    col = g.new('VectorMath', operation='MULTIPLY'); g.link(m.outputs[0], col.inputs[0]); g.link(dd.outputs[0], col.inputs[1])
    nm = g.new('NormalMap'); g.link(nn.outputs[0], nm.inputs[1])
    g.link(g.math('MULTIPLY', g.math('SUBTRACT', 1., g.math('MULTIPLY', wet, 1.25), clamp=True), .85), nm.inputs[0])
    # roughness: dry .62 -> damp .24 -> puddle .02
    r = g.new('ValToRGB'); g.link(wet, r.inputs[0])
    e = r.color_ramp.elements; e[0].color = (.60,) * 3 + (1,); e[1].color = (.015,) * 3 + (1,); e[1].position = .85
    for p_, v in ((.18, .36), (.34, .20)):
        q = e.new(p_); q.color = (v,) * 3 + (1,)
    b = g.bsdf(Base_Color=col.outputs[0], Roughness=r.outputs[0], Normal=nm.outputs[0])
    b.inputs['Specular IOR Level'].default_value = .62
    return g.done(b.outputs[0])


def walk_mat():
    a, n = cached('concrete', X.concrete)
    g = N('walk')
    geo = g.new('NewGeometry'); sc = g.new('VectorMath', operation='SCALE'); g.link(geo.outputs['Position'], sc.inputs[0]); sc.inputs['Scale'].default_value = 1 / 6.
    t = g.tex(image('conc', a), sc.outputs[0]); nn = g.tex(image('conc_n', n, srgb=False), sc.outputs[0]); nm = g.new('NormalMap'); g.link(nn.outputs[0], nm.inputs[1])
    nm.inputs[0].default_value = .6
    return g.done(g.bsdf(Base_Color=t.outputs[0], Roughness=t.outputs[1], Normal=nm.outputs[0]).outputs[0])


# ---------------------------------------------------------------- tenements
def facade(w, floors, style, seed):
    """Street wall in the plane y = 0 facing -y, x in 0..w, body extends to y = +11."""
    r = np.random.default_rng(seed)
    b = MB()
    br = f'brick{style["brick"]}'
    trim, corn, fr = style['trim'], style['corn'], style['frame']
    H = G0 + floors * FL
    n = max(3, int(round(w / 1.95)))
    ww, wh = 1.02, 1.82
    xs = [(i + .5) * w / n for i in range(n)]
    X_ = [0.]
    for x in xs:
        X_ += [x - ww / 2, x + ww / 2]
    X_.append(w)

    def wall(x0, x1, z0, z1):
        b.quad((x0, 0, z0), (x1, 0, z0), (x1, 0, z1), (x0, 0, z1), br, [(x0, z0), (x1, z0), (x1, z1), (x0, z1)])
    for f in range(floors):
        z0 = G0 + f * FL
        zs, zh = z0 + .78, z0 + .78 + wh
        wall(0, w, z0, zs); wall(0, w, zh, z0 + FL)
        for i in range(n + 1):
            wall(X_[2 * i], X_[2 * i + 1], zs, zh)
        for i, x in enumerate(xs):
            a, c, d = x - ww / 2, x + ww / 2, .17
            b.quad((a, 0, zs), (a, d, zs), (a, d, zh), (a, 0, zh), br, [(0, zs), (d, zs), (d, zh), (0, zh)])
            b.quad((c, d, zs), (c, 0, zs), (c, 0, zh), (c, d, zh), br, [(0, zs), (d, zs), (d, zh), (0, zh)])
            b.quad((a, 0, zh), (a, d, zh), (c, d, zh), (c, 0, zh), br, [(0, 0), (0, d), (ww, d), (ww, 0)])
            b.box((a - .10, -.09, zs - .13), (c + .10, d, zs), trim)                       # sill
            b.box((a - .13, -.05, zh), (c + .13, .02, zh + .27), trim)                     # lintel
            if style['hood']:
                b.box((a - .19, -.14, zh + .27), (c + .19, .02, zh + .35), trim)
                b.box((x - .10, -.09, zh - .02), (x + .10, .0, zh + .30), trim)
            for q0, q1 in ((a, a + .06), (c - .06, c)):
                b.box((q0, .10, zs), (q1, d, zh), fr)
            zm = zs + wh * .5
            b.box((a, .09, zm - .03), (c, d, zm + .03), fr); b.box((a, .10, zh - .06), (c, d, zh), fr); b.box((a, .10, zs), (c, d, zs + .06), fr)
            k = int(r.integers(0, 11)) if r.random() > .27 else int(r.integers(11, 16))
            u, v = (k % 4) / 4, 1 - (k // 4 + 1) / 4
            uv = lambda u0, v0, u1, v1: [(u + u0 / 4, v + v0 / 4), (u + u1 / 4, v + v0 / 4), (u + u1 / 4, v + v1 / 4), (u + u0 / 4, v + v1 / 4)]
            t = r.normal(0, .010)                                                           # old glass is never coplanar
            b.quad((a, .145 + t, zs), (c, .145 - t, zs), (c, .145 - t, zm), (a, .145 + t, zm), 'win', uv(.02, .02, .98, .5))
            b.quad((a, .115 - t, zm), (c, .115 + t, zm), (c, .115 + t, zh), (a, .115 - t, zh), 'win', uv(.02, .5, .98, .98))
            if r.random() < .20 and f < floors:                                             # window A/C
                b.box((x - .30, -.36, zs + .02), (x + .30, .12, zs + .42), 'ac')
                b.box((x - .26, -.366, zs + .06), (x + .26, -.36, zs + .38), 'ac_d')
        if style['band']:
            b.box((0, -.05, z0 - .02), (w, .02, z0 + .14), trim)
    # cornice
    top = H + .55
    wall(0, w, H, top)
    b.box((-.02, -.16, top - .35), (w + .02, .02, top - .22), corn)
    b.box((-.05, -.62, top + .02), (w + .05, .05, top + .16), corn); b.box((-.08, -.74, top + .16), (w + .08, .05, top + .30), corn)
    b.box((0, -.10, top - .22), (w, .02, top + .02), corn)
    m = int(w / .62)
    for i in range(m + 1):
        x = i * w / m
        b.box((x - .06, -.55, top - .20), (x + .06, 0, top + .02), corn)
    # body
    D = 11.
    for x0, s in ((0, 1), (w, -1)):
        q = [(x0, D, 0), (x0, 0, 0), (x0, 0, top), (x0, D, top)]
        uv = [(D, 0), (0, 0), (0, top), (D, top)]
        if s < 0:
            q, uv = q[::-1], uv[::-1]
        b.quad(*q, br, uv)
    b.quad((w, D, 0), (0, D, 0), (0, D, top), (w, D, top), br, [(0, 0), (w, 0), (w, top), (0, top)])
    b.quad((0, 0, top - .02), (w, 0, top - .02), (w, D, top - .02), (0, D, top - .02), 'roof')
    b.box((0, -.02, top + .29), (w, .22, top + .75), br, uvs=1.)
    # --- ground floor: one or two shops
    shops = [(0, w)] if w < 6.6 else [(0, w * .5), (w * .5, w)]
    b.box((-.01, -.10, G0 - .22), (w + .01, .02, G0), corn)
    for (x0, x1) in shops:
        sc = ['frame_d', 'green', 'brown', 'awn0', 'awn1', 'black'][r.integers(6)]
        zf0, zf1 = 3.18, 4.12
        b.quad((x0, .02, zf0), (x1, .02, zf0), (x1, .02, G0), (x0, .02, G0), sc)
        for q in (x0 + .16, x1 - .16):
            b.box((q - .16, -.10, 0), (q + .16, .35, G0 - .2), sc)
        k = int(r.integers(16))
        v0, v1 = 1 - (k + 1) / 16, 1 - k / 16
        b.box((x0 + .36, -.12, zf0 + .08), (x1 - .36, .02, zf1 - .04), sc)
        b.quad((x0 + .38, -.125, zf0 + .10), (x1 - .38, -.125, zf0 + .10), (x1 - .38, -.125, zf1 - .06), (x0 + .38, -.125, zf1 - .06), 'sign', [(0, v0), (1, v0), (1, v1), (0, v1)])
        a, c = x0 + .32, x1 - .32
        if r.random() < .30:                                                              # gate down
            u = .5 * r.integers(2)
            b.quad((a, .10, 0), (c, .10, 0), (c, .10, zf0), (a, .10, zf0), 'shutter', [(u, 0), (u + .5, 0), (u + .5, 1), (u, 1)])
            b.box((a, -.02, zf0 - .30), (c, .30, zf0), 'galv')
        else:
            dw = 1.0
            dx = c - dw if r.random() < .5 else a
            wx0, wx1 = (a, dx - .06) if dx > a else (a + dw + .06, c)
            k = int(r.integers(16)); u, v = (k % 4) / 4, 1 - (k // 4 + 1) / 4
            b.box((wx0, -.02, 0), (wx1, .30, .52), sc)
            b.quad((wx0, .09, .52), (wx1, .09, .52), (wx1, .09, zf0), (wx0, .09, zf0), 'shop', [(u + .002, v + .004), (u + .248, v + .004), (u + .248, v + .246), (u + .002, v + .246)])
            for q in (wx0, (wx0 + wx1) / 2, wx1 - .05):
                b.box((q, .04, .52), (q + .05, .10, zf0), fr)
            b.quad((dx, .75, 0), (dx + dw, .75, 0), (dx + dw, .75, 2.5), (dx, .75, 2.5), 'shop', [(u + .02, v + .02), (u + .10, v + .02), (u + .10, v + .22), (u + .02, v + .22)])
            for q in (dx, dx + dw):
                b.quad((q, .0, 0), (q, .75, 0), (q, .75, zf0), (q, 0, zf0), sc)
            b.box((dx, .2, 2.5), (dx + dw, .75, zf0), sc)
        if r.random() < .55:
            aw = f'awn{r.integers(6)}'
            zt, zb, dp = zf0 + .05, 2.50, 1.35
            b.add([(a, -.13, zt), (c, -.13, zt), (c, -dp, zb), (a, -dp, zb)], [(3, 2, 1, 0)], aw, [[(a, 0), (c, 0), (c, 1), (a, 1)]])
            b.add([(a, -dp, zb), (c, -dp, zb), (c, -dp, zb - .28), (a, -dp, zb - .28)], [(3, 2, 1, 0)], aw, [[(a, 0), (c, 0), (c, .2), (a, .2)]])
            for q in (a, c):
                b.add([(q, -.13, zt), (q, -dp, zb), (q, -.13, zb)], [(0, 1, 2)], aw)
        if r.random() < .50:                                                              # blade sign
            q = x0 + .30 if r.random() < .5 else x1 - .30
            k = int(r.integers(8)); zz = G0 + r.uniform(.3, 1.0); hh, dd = 2.9, .80
            b.box((q - .09, -1.05, zz), (q + .09, -1.05 + dd, zz + hh), 'frame_d')
            for s in (-1, 1):
                P = [(q + s * .095, -1.03, zz + .03), (q + s * .095, -1.05 + dd - .02, zz + .03), (q + s * .095, -1.05 + dd - .02, zz + hh - .03), (q + s * .095, -1.03, zz + hh - .03)]
                U = [(k / 8, 0), ((k + 1) / 8, 0), ((k + 1) / 8, 1), (k / 8, 1)]
                b.add(P, [(0, 1, 2, 3)], 'blade', [U if s > 0 else [U[1], U[0], U[3], U[2]]])
            for zq in (zz + .3, zz + hh - .3):
                b.beam((q, -.3, zq), (q, .05, zq), .05, 'iron')
    return b.mesh(f'ten_{seed}'), top


def fire_escape(floors, seed=0, wd=3.5):
    """Zig-zag iron fire escape, centred on x = 0, facade plane y = 0, projecting to -y."""
    b = MB(); I = 'iron'
    dp = 1.08
    for f in range(floors):
        z = G0 + f * FL + .52
        x0, x1 = -wd / 2, wd / 2
        for y in (-dp, -.06):
            b.beam((x0, y, z), (x1, y, z), .06, I, .09)
        for x in (x0, x1):
            b.beam((x, -dp, z), (x, 0, z), .06, I, .09)
            b.beam((x * .92, -dp * .92, z - .04), (x * .92, 0, z - .85), .04, I)
        hole = (-wd / 2 + .2, -wd / 2 + 1.5) if f % 2 else (wd / 2 - 1.5, wd / 2 - .2)
        y = -dp + .06
        while y < -.05:                                                                   # floor bars
            for a, c in ((x0, x1),) if y < -.56 or f == 0 else ((x0, hole[0]), (hole[1], x1)):
                b.beam((a, y, z + .03), (c, y, z + .03), .028, I, .02)
            y += .085
        rail = [(x0, -.02), (x0, -dp), (x1, -dp), (x1, -.02)]
        for (xa, ya), (xb, yb) in zip(rail[:-1], rail[1:]):
            for h, th in ((.98, .035), (.52, .022), (.10, .022)):
                b.beam((xa, ya, z + h), (xb, yb, z + h), th, I)
            n = int(np.hypot(xb - xa, yb - ya) / .135)
            for i in range(n + 1):
                t = i / n
                b.beam((xa + (xb - xa) * t, ya + (yb - ya) * t, z + .02), (xa + (xb - xa) * t, ya + (yb - ya) * t, z + .98), .016, I)
        if f < floors - 1:                                                                # stair flight
            s = 1 if f % 2 == 0 else -1
            xa, xb = -s * (wd / 2 - .55), s * (wd / 2 - .75)
            for y in (-.12, -.50):
                b.beam((xa, y, z), (xb, y, z + FL), .05, I, .12)
                b.beam((xa, y, z + .75), (xb, y, z + FL + .75), .025, I)
            for i in range(13):
                t = (i + .5) / 13
                c = (xa + (xb - xa) * t, z + FL * t)
                b.box((c[0] - .10, -.50, c[1] - .012), (c[0] + .10, -.12, c[1] + .012), I)
    z = G0 + .52                                                                          # drop ladder
    for x in (.35, .75):
        b.beam((x - wd / 2, -dp + .05, z - 1.9), (x - wd / 2, -dp + .05, z + .9), .035, I)
    for i in range(8):
        b.beam((.35 - wd / 2, -dp + .05, z - 1.8 + i * .3), (.75 - wd / 2, -dp + .05, z - 1.8 + i * .3), .022, I)
    return b.mesh(f'fire_{floors}')


def water_tower():
    b = MB()
    for x in (-1.2, 1.2):
        for y in (-1.2, 1.2):
            b.beam((x, y, 0), (x * .9, y * .9, 3.2), .14, 'iron')
    for z in (1.1, 3.1):
        for s in (-1, 1):
            b.beam((-1.2, s * 1.2, z), (1.2, s * 1.2, z), .09, 'iron'); b.beam((s * 1.2, -1.2, z), (s * 1.2, 1.2, z), .09, 'iron')
    b.cyl((0, 0, 3.2), (0, 0, 6.6), 1.75, 'wood', 28); b.cyl((0, 0, 6.6), (0, 0, 7.9), 1.95, 'roof', 28, r2=.05)
    for z in (3.6, 4.4, 5.2, 6.0):
        b.lathe_x([(-.02, 1.77), (.02, 1.77)], 'iron', 28) if False else b.cyl((0, 0, z), (0, 0, z + .05), 1.775, 'iron', 28, caps=False)
    return b.mesh('water_tower')


STYLES = [dict(brick=0, trim='stone', corn='green', frame='frame_d', hood=True, band=False), dict(brick=1, trim='stone_d', corn='brown', frame='frame_w', hood=False, band=True),
          dict(brick=2, trim='stone', corn='brown', frame='frame_d', hood=True, band=False), dict(brick=3, trim='stone', corn='cream', frame='frame_d', hood=False, band=True),
          dict(brick=0, trim='stone_d', corn='green', frame='frame_w', hood=False, band=False), dict(brick=4, trim='stone', corn='cream', frame='frame_d', hood=True, band=True),
          dict(brick=1, trim='stone', corn='green', frame='frame_d', hood=True, band=False)]


def canal_y(x, side):
    return C.CANAL + C.CANAL_SLOPE * x + side * 12.6


def buildings(coll):
    """Fill every street wall. Returns footprint boxes (x0, x1, y0, y1, top) for the FX sun-shadow map."""
    r = np.random.default_rng(2)
    lib = []
    for i in range(16):
        st = STYLES[i % len(STYLES)]
        w, fl = [7.4, 8.2, 7.8, 9.4][i % 4], [5, 4, 5, 5, 4, 6][i % 6]
        me, top = facade(w, fl, st, 100 + i)
        lib.append((me, w, fl, top))
    fe = {f: fire_escape(f) for f in (4, 5, 6)}
    wt = water_tower()
    foot = []

    def strip(p0, p1, fires=.62, seq=None, depth=11.):
        """Buildings from p0 to p1 with the street on the right-hand side of travel (local -y)."""
        p0, p1 = np.array(p0, float), np.array(p1, float)
        L = np.linalg.norm(p1 - p0); d = (p1 - p0) / L
        rz = math.atan2(d[1], d[0]); nrm = np.array([-d[1], d[0]])
        s, k, last = 0., 0, -1
        while s < L - 1.:
            i = seq[k] if seq and k < len(seq) else int(r.integers(len(lib)))
            if i == last:
                i = (i + 5) % len(lib)
            me, w, fl, top = lib[i]; last = i; k += 1
            sx = 1.
            if s + w > L - 3.5:
                sx = (L - s) / w
            q = p0 + d * s
            o = link('bld', me, (q[0], q[1], 0), rz, coll); o.scale = (sx, 1, 1)
            if r.random() < fires and not (q[0] > 12 and q[0] < 13 and 108 < q[1] < 127):
                c = p0 + d * (s + w * sx / 2)
                n = max(3, int(round(w / 1.95)))
                if n % 2 == 1:
                    c = c + d * (w * sx / n) * .5 * r.choice([-1, 1])
                link('fire', fe[fl], (c[0], c[1], 0), rz, coll)
            if r.random() < .22:
                c = q + d * w * .5 + nrm * 5.5
                link('tank', wt, (c[0], c[1], top), r.uniform(0, 3), coll)
            e = np.stack([q, q + d * w * sx, q + d * w * sx + nrm * depth, q + nrm * depth])
            foot.append((e, top + .7))
            s += w * sx
    B = C.BLD
    # bodies sit on the left of the direction of travel: west side runs north, east side runs south
    strip((-B, -250), (-B, -11)); strip((-B, 11), (-B, 89)); strip((-B, 111), (-B, canal_y(-B, -1))); strip((-B, canal_y(-B, 1)), (-B, 345))
    strip((B, -11), (B, -250)); strip((B, 89), (B, 11)); strip((B, canal_y(B, -1)), (B, 111)); strip((B, 345), (B, canal_y(B, 1)))
    link('fire', fe[5], (B - 1.10, 114.1, 0), -math.pi / 2, coll)                            # CAM 2's fire escape
    # cross streets (inset 4 cm so corner side walls never z-fight)
    e = .04
    for yc in (C.BROOME, C.ELIZ):
        strip((-52, yc + 11 - e), (-B - .02, yc + 11 - e)); strip((-B - .02, yc - 11 + e), (-52, yc - 11 + e))
        strip((B + .02, yc + 11 - e), (74, yc + 11 - e)); strip((74, yc - 11 + e), (B + .02, yc - 11 + e))
        strip((-130, yc + 11 - e), (-73, yc + 11 - e), fires=.4); strip((-73, yc - 11 + e), (-130, yc - 11 + e), fires=.4)
        strip((96, yc + 11 - e), (150, yc + 11 - e), fires=.4); strip((150, yc - 11 + e), (96, yc - 11 + e), fires=.4)
    for x0, x1 in ((-49, -B - .02), (B + .02, 74), (-125, -68), (96, 150)):
        strip((x0, canal_y(x0, 1) - e), (x1, canal_y(x1, 1) - e)); strip((x1, canal_y(x1, -1) + e), (x0, canal_y(x0, -1) + e))
    # back street under the elevated line and Mott St
    for y0, y1 in ((-11, -120), (89, 11), (205, 111)):
        strip((-73, y1), (-73, y0), fires=.4); strip((-52, y0), (-52, y1), fires=.4)
    return foot


# ---------------------------------------------------------------- street hardware
def cone_mesh():
    b = MB()
    b.box((-.19, -.19, 0), (.19, .19, .035), 'black')
    z = [(.03, .145), (.26, .098), (.42, .066), (.52, .046), (.60, .032), (.71, .022)]
    for (a, ra), (c, rc), m in zip(z[:-1], z[1:], ['orange', 'white', 'orange', 'white', 'orange']):
        b.cyl((0, 0, a), (0, 0, c), ra, m, 20, r2=rc, caps=m == 'orange' and c > .7)
    return b.mesh('cone')


def barrel_mesh():
    b = MB()
    b.cyl((0, 0, 0), (0, 0, .08), .33, 'black', 22)
    for i, m in enumerate(['orange', 'white', 'orange', 'white', 'orange']):
        b.cyl((0, 0, .08 + i * .18), (0, 0, .26 + i * .18), .27 - i * .012, m, 22, r2=.262 - i * .012)
    b.cyl((0, 0, .98), (0, 0, 1.10), .05, 'black', 10); b.cyl((0, 0, 1.10), (0, 0, 1.24), .085, 'amberflash', 14)
    return b.mesh('barrel')


def barricade_mesh():
    b = MB()
    for s in (-1, 1):
        for y in (-.32, .32):
            b.beam((s * .85, y, 0), (s * .85, y * .15, 1.12), .06, 'white')
    for z, y in ((.98, .08), (.66, .15), (.34, .22)):
        for q in (-1, 1):
            b.box((-1.0, q * y - .014, z - .10), (1.0, q * y + .014, z + .10), 'stripe')
    b.cyl((-.8, 0, 1.10), (-.8, 0, 1.26), .075, 'amberflash', 12)
    return b.mesh('barricade')


def crowd_barrier():
    """Interlocking 'French' steel barricade, 2.3 m."""
    b = MB()
    for z in (.18, 1.08):
        b.beam((-1.15, 0, z), (1.15, 0, z), .038, 'galv')
    for i in range(19):
        b.beam((-1.15 + i * .1278, 0, .18), (-1.15 + i * .1278, 0, 1.08), .038 if i in (0, 18) else .016, 'galv')
    for s in (-1, 1):
        b.beam((s * .85, -.30, .02), (s * .85, .30, .02), .04, 'galv'); b.beam((s * .85, 0, .02), (s * .85, 0, .2), .04, 'galv')
    return b.mesh('crowd_barrier')


def street_lamp():
    b = MB()
    b.cyl((0, 0, 0), (0, 0, .7), .16, 'steel', 12); b.cyl((0, 0, .7), (0, 0, 8.2), .095, 'steel', 12, r2=.06)
    P = [(0, 0, 8.0), (.25, 0, 8.7), (.9, 0, 9.05), (1.9, 0, 9.15), (2.6, 0, 9.12)]
    b.sweep(P, [(.04 * math.cos(t), .04 * math.sin(t)) for t in np.linspace(0, 6.283, 9)[:-1]], 'steel')
    b.box((2.5, -.16, 9.02), (3.2, .16, 9.18), 'steel'); b.box((2.58, -.12, 8.98), (3.1, .12, 9.02), 'lamp')
    return b.mesh('lamp')


def signal_head(b, at, face, on):
    """3-lamp head; `face` = unit xy the lenses look toward."""
    f = np.array([face[0], face[1], 0.]); s = np.array([-face[1], face[0], 0.])
    a = np.asarray(at, float)
    R = np.stack([s, f, [0, 0, 1.]], 1)
    b.box((-.17, -.12, -.52), (.17, .12, .52), 'yellow', R=R, at=a)
    for i, z in enumerate((.33, 0, -.33)):
        c = a + f * .125 + np.array([0, 0, z])
        m = ('sig_r' if i == 0 and on == 'r' else 'sig_g' if i == 2 and on == 'g' else 'sig_off')
        b.cyl(c, c + f * .02, .105, m, 16)
        for q in np.linspace(.15, math.pi - .15, 8):
            p = c + s * .12 * math.cos(q) + np.array([0, 0, .12 * math.sin(q)])
            b.beam(p, p + f * .16, .05, 'yellow', .012)


def signal_pole(arm=6.2, main=(0, -1), on='g', name='sig'):
    """Mast-arm signal: pole at origin, arm along +x, heads facing `main`."""
    b = MB()
    b.cyl((0, 0, 0), (0, 0, .5), .17, 'steel', 12); b.cyl((0, 0, .5), (0, 0, 6.0), .10, 'steel', 12)
    b.sweep([(0, 0, 5.6), (.5, 0, 6.05), (2, 0, 6.3), (arm, 0, 6.45)], [(.055 * math.cos(t), .055 * math.sin(t)) for t in np.linspace(0, 6.283, 9)[:-1]], 'steel')
    for x in (arm, arm * .52):
        signal_head(b, (x, main[1] * .16, 5.80), main, on)
    signal_head(b, (0, main[1] * .26, 3.2), main, on)
    signal_head(b, (.26, 0, 3.2), (1, 0), 'r' if on == 'g' else 'g')
    b.box((-.02, -.62, 4.4), (.02, .62, 4.66), 'green'); b.box((-.62, -.02, 4.7), (.62, .02, 4.96), 'green')
    b.box((.18, main[1] * .12 - .15, 2.35), (.30, main[1] * .12 + .15, 2.7), 'black')
    return b.mesh(name)


def hydrant():
    b = MB(); m = simple('hyd', (.42, .035, .020), .4)
    b.cyl((0, 0, 0), (0, 0, .08), .17, m, 14); b.cyl((0, 0, .08), (0, 0, .58), .105, m, 14); b.ball((0, 0, .60), (.13, .13, .13), m)
    b.cyl((-.20, 0, .42), (.20, 0, .42), .06, m, 10); b.cyl((0, -.18, .40), (0, 0, .40), .075, m, 10)
    return b.mesh('hydrant')


def mailbox():
    b = MB(); m = simple('usps', (.018, .035, .12), .35)
    b.box((-.26, -.25, .15), (.26, .25, .95), m); b.cyl((-.26, 0, .95), (.26, 0, .95), .25, m, 24)
    for x in (-.2, .2):
        for y in (-.2, .2):
            b.box((x - .03, y - .03, 0), (x + .03, y + .03, .16), m)
    return b.mesh('mailbox')


def trash():
    b = MB(); r = np.random.default_rng(1)
    for i in range(9):
        c = r.normal(0, .38, 2)
        b.ball((c[0], c[1] * .7, .24 + .28 * (i > 5)), (r.uniform(.26, .38), r.uniform(.24, .34), r.uniform(.24, .33)), 'bag', 12, 8)
    b.box((-.3, -.22, 0), (.3, .22, .42), 'card', R=rot_z(.4), at=(1.05, .1, 0)); b.box((-.24, -.2, 0), (.24, .2, .32), 'card', R=rot_z(-.5), at=(1.0, -.55, 0))
    b.quad((.6, -.8, .33), (1.2, -.8, .33), (1.25, -1.0, .42), (.62, -1.0, .45), 'card')
    return b.mesh('trash')


def litter_bin():
    b = MB()
    for i in range(24):
        t = i * math.pi / 12
        b.beam((.24 * math.cos(t), .24 * math.sin(t), .04), (.31 * math.cos(t), .31 * math.sin(t), .92), .022, 'iron')
    for z, q in ((.05, .245), (.5, .275), (.92, .315)):
        b.cyl((0, 0, z), (0, 0, z + .035), q, 'iron', 24, caps=False)
    b.cyl((0, 0, .06), (0, 0, .62), .22, 'bag', 16, r2=.26)
    return b.mesh('bin')


def person(seed):
    r = np.random.default_rng(seed)
    b = MB()
    pal = [(.02, .02, .025), (.10, .06, .04), (.05, .07, .12), (.16, .15, .14), (.17, .025, .025), (.06, .08, .05), (.24, .20, .15)]
    coat = simple(f'coat{seed}', pal[r.integers(7)], .85); leg = simple(f'leg{seed}', [(.02, .022, .03), (.045, .055, .09), (.05, .045, .04)][r.integers(3)], .85)
    skin = ['skin1', 'skin2', 'skin1'][r.integers(3)]
    st = r.uniform(.04, .28)
    for s in (-1, 1):
        hip, kn, ft = np.array([s * .095, 0, .90]), np.array([s * .10, s * st * .55 + .03, .48]), np.array([s * .11, s * st, .07])
        b.cyl(hip, kn, .085, leg, 10, r2=.062); b.cyl(kn, ft, .062, leg, 10, r2=.045); b.ball(ft + [0, .06, -.02], (.045, .13, .05), 'black', 8, 6)
        sh, el = np.array([s * .20, 0, 1.40]), np.array([s * .25, -s * st * .35, 1.12]); hd = el + np.array([-s * .02, .12 + .1 * r.random(), -.22 + .22 * r.random()])
        b.cyl(sh, el, .058, coat, 9, r2=.05); b.cyl(el, hd, .05, coat, 9, r2=.036); b.ball(hd, .045, skin, 8, 6)
    b.cyl((0, 0, .72 if r.random() < .5 else .86), (0, 0, 1.12), .175, coat, 14, r2=.165); b.cyl((0, 0, 1.12), (0, 0, 1.42), .165, coat, 14, r2=.185)
    b.ball((0, 0, 1.42), (.195, .115, .075), coat, 12, 8); b.cyl((0, 0, 1.44), (0, .01, 1.56), .05, skin, 10)
    b.ball((0, .015, 1.645), (.078, .092, .112), skin, 14, 10); b.ball((0, -.010, 1.675), (.086, .096, .100), 'hair' if r.random() < .75 else coat, 14, 10)
    if r.random() < .4:
        b.box((.24, -.12, .72), (.36, .12, 1.02), ['card', 'white', 'black'][r.integers(3)])
    return b.mesh(f'person{seed}')


def tree(seed):
    r = np.random.default_rng(seed); b = MB()
    g = N(f'leaf{seed}')
    d = g.bsdf(Base_Color=(.085, .115, .022, 1) if seed % 2 else (.20, .12, .02, 1), Roughness=.6); tl = g.new('BsdfTranslucent'); tl.inputs[0].default_value = (.24, .22, .03, 1)
    m = g.new('MixShader'); m.inputs[0].default_value = .4; g.link(d.outputs[0], m.inputs[1]); g.link(tl.outputs[0], m.inputs[2]); leaf = g.done(m.outputs[0])
    b.cyl((0, 0, 0), (.05, 0, 2.6), .10, 'wood', 9, r2=.07)
    tips = []
    for i in range(9):
        a = r.uniform(0, 6.28); q = np.array([math.cos(a) * r.uniform(.5, 1.6), math.sin(a) * r.uniform(.5, 1.6), r.uniform(3.4, 5.8)])
        b.cyl((.05, 0, r.uniform(2.0, 2.6)), q, .05, 'wood', 6, r2=.015); tips.append(q)
    P, F = [], []
    for i in range(1500):
        c = tips[r.integers(9)] + r.normal(0, .48, 3); u = r.normal(size=3); u /= np.linalg.norm(u); v = np.cross(u, r.normal(size=3)); v /= np.linalg.norm(v)
        s = r.uniform(.06, .11); k = len(P)
        P += [c - u * s, c + v * s * .6, c + u * s, c - v * s * .6]; F.append((k, k + 1, k + 2, k + 3))
    b.add(P, F, leaf)
    return b.mesh(f'tree{seed}')


def manhole():
    b = MB(); m = simple('castiron', (.050, .046, .042), .38, .8)
    b.cyl((0, 0, .0), (0, 0, .012), .42, m, 40)
    k = len(b.v)
    for q in (.10, .20, .30, .385):
        b.lathe_x([(0, q), (.006, q + .008), (.006, q + .03), (0, q + .038)], m, 40)
    v = np.array(b.v)
    v[k:] = v[k:][:, [2, 1, 0]] + [0, 0, .012]
    b.v = v.tolist()
    for i in range(16):
        t = i * math.pi / 8
        b.box((-.015, .23, .012), (.015, .29, .019), m, R=rot_z(t))
    return b.mesh('manhole')


# ---------------------------------------------------------------- big structures
def el_path(n=90):
    from scipy.interpolate import CubicSpline
    P = np.array([(-62, -170), (-62, -90), (-62, 0), (-62, 90), (-61.6, 150), (-58.5, 190), (-52, 225), (-43.5, 260), (-33, 300), (-22, 340), (-10, 380)], float)
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
    return CubicSpline(d, P), d[-1]


def elevated(coll):
    f, L = el_path()
    b = MB(); I = simple('el_steel', (.055, .075, .070), .6, .2); t_ = simple('ties', (.045, .033, .026), .9); rl = simple('rail', (.30, .28, .26), .3, 1.)
    s = np.arange(0, L, 4.)
    P = f(s); D = f(s, 1); D /= np.linalg.norm(D, axis=1)[:, None]; Nn = np.stack([D[:, 1], -D[:, 0]], 1)
    def line(off, z, w, h, m, k=1):
        Q = np.column_stack([P + Nn * off, np.full(len(P), z)])
        for i in range(0, len(Q) - 1, k):
            b.beam(Q[i], Q[i + 1], w, m, h)
    for o in (-4.1, -1.5, 1.5, 4.1):
        line(o, 7.35, .22, 1.15, I)
    for o in (-3.5, -2.05, 2.05, 3.5):
        line(o, 8.22, .07, .14, rl)
    for o in (-4.7, 4.7):
        for z in (8.7, 9.2):
            line(o, z, .05, .05, I)
    for q in np.arange(0, L, .62):
        c, d = f(q), f(q, 1); d = d / np.linalg.norm(d); n = np.array([d[1], -d[0]])
        b.beam((*(c - n * 4.7), 8.05), (*(c + n * 4.7), 8.05), .24, t_, .16)
    for q in np.arange(4, L, 15.):
        c, d = f(q), f(q, 1); d = d / np.linalg.norm(d); n = np.array([d[1], -d[0]])
        if abs(c[1]) < 9 or abs(c[1] - 100) < 9 or abs(c[1] - 252) < 9:
            q += 0
            continue
        for o in (-4.4, 4.4):
            p = c + n * o
            b.box((-.24, -.24, 0), (.24, .24, 6.8), I, at=(*p, 0)); b.box((-.42, -.42, 0), (.42, .42, .5), I, at=(*p, 0))
            b.beam((*(c + n * o), 5.4), (*(c + n * o * .55), 6.7), .2, I)
        b.beam((*(c - n * 4.8), 6.5), (*(c + n * 4.8), 6.5), .36, I, .75)
    link('elevated', b.mesh('elevated'), coll=coll)
    # train car
    b = MB(); st = simple('train_steel', (.50, .50, .50), .26, .9); wn = simple('train_win', (1., .86, .62), .1, emit=2.6)
    b.box((-1.45, -8.8, .85), (1.45, 8.8, 3.4), st); b.sweep([(0, -8.8, 3.3), (0, 8.8, 3.3)], [(1.45 * math.cos(t), .42 * max(math.sin(t), -.2)) for t in np.linspace(0, 6.283, 17)[:-1]], st)
    b.box((-1.3, -8.4, .1), (1.3, 8.4, .85), 'black')
    for sd in (-1, 1):
        for i in range(8):
            y = -8.0 + i * 2.05
            b.box((sd * 1.46 - .01, y, 1.85), (sd * 1.46 + .01, y + 1.35, 2.75), wn)
        b.box((sd * 1.46 - .012, -8.8, 1.45), (sd * 1.46 + .012, 8.8, 1.60), simple('train_band', (.02, .06, .25), .4))
    b.box((-.9, 8.79, 1.8), (.9, 8.82, 2.8), wn); b.box((-.9, -8.82, 1.8), (.9, -8.79, 2.8), wn)
    me = b.mesh('train')
    return [link(f'train{i}', me, coll=coll) for i in range(5)]


def train_pose(i, t):
    """Northbound set rolling over Elizabeth St during shot 2 and Canal St during shot 4."""
    f, L = el_path()
    s0 = 170 + 58 + (t - 3.5) * 11 if t < 7 else (330 + (t - 11) * 13 if t >= 11 else 120 + (t - 7) * 12)
    s = s0 - i * 18.2
    c, d = f(s), f(s, 1)
    n = np.array([d[1], -d[0]]) / np.hypot(*d)
    return (*(c + n * 2.78), 8.2), math.atan2(d[1], d[0]) - math.pi / 2


def ramp_and_bridge(coll):
    b = MB(); cc = 'conc'
    ys = np.r_[np.arange(262, 300, 2.), np.arange(300, 620, 10.)]
    z = C.ramp_z(ys)
    xl, xr = -5.6, 6.6
    for i in range(len(ys) - 1):
        a, c, za, zc = ys[i], ys[i + 1], z[i], z[i + 1]
        b.quad((xl, a, za + .005), (xr, a, za + .005), (xr, c, zc + .005), (xl, c, zc + .005), 'ramp_road', [(xl / 4, a / 4), (xr / 4, a / 4), (xr / 4, c / 4), (xl / 4, c / 4)])
        for x in (xl, xr):
            b.beam((x, a, za + .42), (x, c, zc + .42), .32, cc, .84)
            b.beam((x, a, za / 2 - .1), (x, c, zc / 2 - .1), .30, cc, max(za, .2)) if za > .1 else None
        for q in (.46, .62):
            b.box((q - .05, a, max(za, 0) + .008), (q + .05, a + .01, za + .009), 'white') if False else None
    for y in np.arange(268, 520, 6.):                                                 # dashes, posts, fence
        za, zc = C.ramp_z(y), C.ramp_z(y + 2.6)
        b.quad((.44, y, za + .014), (.58, y, za + .014), (.58, y + 2.6, zc + .014), (.44, y + 2.6, zc + .014), 'white')
        for x in (xl, xr):
            b.beam((x, y, za + .8), (x, y, za + 2.3), .06, 'steel')
    for x in (xl, xr):
        for h in (1.3, 1.8, 2.3):
            b.beam((x, 268, C.ramp_z(268) + h), (x, 520, C.ramp_z(520) + h), .045, 'steel')
    # portal tower
    y, T = 402., 'tower'
    base = float(C.ramp_z(y))
    for s in (-1, 1):
        x = .5 + s * 10.2
        b.box((x - 1.1, y - 1.5, 0), (x + 1.1, y + 1.5, base + 52), T); b.box((x - 1.7, y - 2.1, 0), (x + 1.7, y + 2.1, base - 1), cc)
        b.box((x - 1.4, y - 1.8, base + 52), (x + 1.4, y + 1.8, base + 53), T); b.ball((x, y, base + 54.4), 1.5, T, 14, 10)
        for q in (-.75, 0, .75):
            b.box((x - 1.16, y - 1.56 + 0, base + 2), (x + 1.16, y - 1.5, base + 50), T) if q == 0 else None
    for zz in (9, 22, 35, 48):
        b.box((-9, y - .8, base + zz), (10, y + .8, base + zz + 1.5), T)
    for z0 in (10.5, 23.5, 36.5):
        for s in (-1, 1):
            b.beam((.5 - s * 9.1, y, base + z0), (.5 + s * 9.1, y, base + z0 + 11.5), .7, T, .7)
    for s in (-1, 1):                                                                  # main cables and suspenders
        x = .5 + s * 10.2
        P = [(x, yy, base + 53.4 - 47 * (1 - ((yy - 292) / 110.) ** 1.8)) for yy in np.linspace(300, 402, 24)]
        P += [(x, yy, base + 53.4 - 44 * (1 - ((yy - 560) / 158.) ** 2)) for yy in np.linspace(408, 620, 24)]
        b.sweep(P, [(.24 * math.cos(t), .24 * math.sin(t)) for t in np.linspace(0, 6.283, 9)[:-1]], T)
        for p in P[2::1]:
            b.beam(p, (p[0], p[1], C.ramp_z(p[1]) + 1), .08, T)
    for y in np.arange(312, 400, 22.):                                                 # ramp bents
        zz = float(C.ramp_z(y))
        for x in (-4.4, 5.4):
            b.box((x - .6, y - .6, 0), (x + .6, y + .6, zz - .3), cc)
    g = N('ramp_road'); uv = g.new('UVMap', uv_map='UVMap')
    t = g.tex(bpy.data.images['asph'], uv.outputs[0]); nn = g.tex(bpy.data.images['asph_n'], uv.outputs[0]); nm = g.new('NormalMap'); g.link(nn.outputs[0], nm.inputs[1])
    g.done(g.bsdf(Base_Color=g.mix(1., t.outputs[0], (.145, .14, .135, 1), 'MULTIPLY'), Roughness=.27, Normal=nm.outputs[0]).outputs[0])
    link('bridge', b.mesh('bridge'), coll=coll)


def gantry():
    """Overhead 'BRIDGE' sign at the ramp mouth."""
    from PIL import Image, ImageDraw, ImageFont
    im = Image.new('RGB', (1600, 420), (8, 82, 52)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((14, 14, 1586, 406), 34, outline=(235, 240, 236), width=10)
    d.text((720, 145), 'Manhattan Bridge', font=ImageFont.truetype(X.BOLD, 150), fill=(240, 244, 240), anchor='mm')
    d.text((720, 305), 'Brooklyn  ·  ALL LANES', font=ImageFont.truetype(X.BOLD, 92), fill=(240, 244, 240), anchor='mm')
    d.polygon([(1470, 90), (1545, 190), (1500, 190), (1500, 330), (1440, 330), (1440, 190), (1395, 190)], fill=(240, 244, 240))
    g = N('bridge_sign'); t = g.tex(image('bridge_sign', np.array(im)))
    m = g.done(g.bsdf(Base_Color=t.outputs[0], Roughness=.4, Emission_Color=t.outputs[0], Emission_Strength=.5).outputs[0])
    b = MB(); y = 272.
    for x in (-7.0, 7.9):
        b.cyl((x, y, 0), (x, y, 7.8), .17, 'steel', 12)
    for z in (6.4, 7.5):
        b.beam((-7.0, y, z), (7.9, y, z), .14, 'steel')
    for i in range(12):
        b.beam((-7.0 + i * 1.24, y, 6.4 if i % 2 else 7.5), (-5.76 + i * 1.24, y, 7.5 if i % 2 else 6.4), .06, 'steel')
    b.box((-3.2, y - .16, 5.85), (4.2, y - .10, 7.85), 'steel')
    b.quad((-3.15, y - .17, 5.9), (4.15, y - .17, 5.9), (4.15, y - .17, 7.8), (-3.15, y - .17, 7.8), m)
    return b.mesh('gantry')


def skyline(coll):
    r = np.random.default_rng(31)
    b = MB()
    for i in range(230):
        a = r.uniform(0, 2 * math.pi); d = r.uniform(230, 620)
        c = np.array([d * math.sin(a), 60 + d * math.cos(a) * 1.15])
        if abs(c[0]) < 26 and c[1] > 0:                                               # keep the bridge axis readable
            continue
        if abs(c[0]) < 16 and c[1] < 0 and c[1] > -420:
            continue
        w, dp = r.uniform(16, 38), r.uniform(16, 38)
        h = r.uniform(26, 60) if r.random() < .62 else r.uniform(60, 170)
        k = r.integers(4); s = r.uniform(-.1, .1)
        off = abs((math.degrees(math.atan2(c[1] - 110, -c[0])) - math.degrees(C.SUN_AZ) + 180) % 360 - 180)
        if c[0] < 0 and off < 26:                                                     # leave the low sun a clear corridor
            h = min(h, math.hypot(c[0], c[1] - 110) * .17)
        u0, su, sv = k / 4, w / 32., h / 64.
        for f in range(4):
            R = rot_z(s + f * math.pi / 2)
            ww = (w if f % 2 == 0 else dp); dd = (dp if f % 2 == 0 else w)
            P = np.array([(-ww / 2, -dd / 2, 0), (ww / 2, -dd / 2, 0), (ww / 2, -dd / 2, h), (-ww / 2, -dd / 2, h)]) @ R.T + [c[0], c[1], 0]
            m = max(1, round(h / 64)); 
            for q in range(m):
                Q = P.copy(); Q[:2, 2] = h * q / m; Q[2:, 2] = h * (q + 1) / m
                b.add(Q, [(0, 1, 2, 3)], 'far', [[(u0 + .001, 0), (u0 + .249, 0), (u0 + .249, 1), (u0 + .001, 1)]])
        P = np.array([(-w / 2, -dp / 2, h), (w / 2, -dp / 2, h), (w / 2, dp / 2, h), (-w / 2, dp / 2, h)]) @ rot_z(s).T + [c[0], c[1], 0]
        b.add(P, [(0, 1, 2, 3)], 'roof')
    link('skyline', b.mesh('skyline'), coll=coll)


HOLE = (.75, 4.25, 218.4, 222.6)
MANHOLES = [(2.9, 63.), (-1.3, -9.), (3.1, -31.), (-.5, 113.6), (-4.6, 96.), (2.9, 140.5), (-2.6, 163.), (.9, 176.), (-.6, 229.6), (4.6, 236.), (-4.0, 205.), (1.2, 21.), (2.0, 262.)]


def ground(coll):
    b = MB()
    x0, x1, y0, y1 = HOLE
    for a, c, d, e in ((-400, x0, -400, 700), (x1, 400, -400, 700), (x0, x1, -400, y0), (x0, x1, y1, 700)):
        b.quad((a, d, 0), (c, d, 0), (c, e, 0), (a, e, 0), 'road')
    link('road', b.mesh('road'), coll=coll)
    b = MB()                                                                           # open trench
    D = 1.3
    b.quad((x0, y0, -D), (x1, y0, -D), (x1, y1, -D), (x0, y1, -D), 'dirt')
    for P in (((x0, y1), (x0, y0)), ((x1, y0), (x1, y1)), ((x0, y0), (x1, y0)), ((x1, y1), (x0, y1))):
        (a, c), (d, e) = P
        b.quad((a, c, -D), (d, e, -D), (d, e, 0), (a, c, 0), 'dirt')
    b.cyl((x0, 220.2, -.8), (x1, 220.2, -.8), .22, 'galv', 16)
    link('trench', b.mesh('trench'), coll=coll)
    # sidewalks (15 cm) with granite curbs and rounded returns
    b = MB(); H, W0 = .15, 8.
    can = lambda x, s: C.CANAL + C.CANAL_SLOPE * x + s * 8.0

    def slab(poly):
        n = len(poly); P = [(x, y, H) for x, y in poly] + [(x, y, 0) for x, y in poly]
        b.add(P, [tuple(range(n))], 'walk')
        b.add(P, [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)], 'curb')

    def blk(ax, bx, ay_, by_, r=3.6):
        """Block outline from curb to curb; ay_/by_ are functions of x (for the skewed Canal edge)."""
        P = []
        for cx, cy, a0, fy in ((bx, by_, 0, -1), (ax, by_, 90, -1), (ax, ay_, 180, 1), (bx, ay_, 270, 1)):
            sx = -1 if cx == bx else 1
            for t in np.radians(np.linspace(a0, a0 + 90, 8)):
                x = cx + sx * r + r * math.cos(t)
                P.append((x, cy(cx) + fy * r + r * math.sin(t)))
        slab(P)
    k = lambda v: (lambda x: v)
    S = 6.5
    for ax, bx in ((-55.5, -W0), (W0, 78)):
        blk(ax, bx, k(-300), k(-S)); blk(ax, bx, k(S), k(100 - S)); blk(ax, bx, k(100 + S), lambda x: can(x, -1))
        blk(ax, bx, lambda x: can(x, 1), k(420))
    for ax, bx in ((-200, -68.5), (92, 200)):
        blk(ax, bx, k(-300), k(-S)); blk(ax, bx, k(S), k(100 - S)); blk(ax, bx, k(100 + S), lambda x: can(x, -1))
    link('sidewalks', b.mesh('sidewalks'), coll=coll)


def construction(coll):
    b = MB()                                                                           # kicker plate on timber cribbing
    P = C.PLATE; th = math.atan2(P['h'], P['y1'] - P['y0']); L = math.hypot(P['h'], P['y1'] - P['y0'])
    b.box((-P['w'], 0, -.03), (P['w'], L + .10, 0), 'plate', R=rot_x(th), at=(P['x'], P['y0'], .02))
    for f in (.35, .62, .90):
        y = P['y0'] + f * (P['y1'] - P['y0']); h = f * P['h'] - .03
        for z in np.arange(0, h - .01, .14):
            b.box((P['x'] - 1.45, y - .10, z), (P['x'] + 1.45, y + .10, min(z + .135, h)), 'ply')
    for x in (-1.35, 1.35):
        for q in (.3, L - .3):
            c = np.array([P['x'] + x, P['y0'], .02]) + rot_x(th) @ np.array([0, q, 0]); b.cyl(c, c + [0, 0, .02], .04, 'black', 8)
    # spoil heap, crates, compressor, plywood
    r = np.random.default_rng(6)
    for i in range(26):
        q = r.normal(0, 1, 2) * [.8, 1.7]; h = max(.15, .95 - .5 * np.hypot(q[0] / .9, q[1] / 1.9))
        b.ball((-5.9 + q[0], 212. + q[1], 0), (r.uniform(.4, .8), r.uniform(.5, .9), h), 'dirt', 10, 7)
    for (x, y, w, d, h, a) in ((-6.6, 218.2, .7, .8, 1.1, .2), (-5.3, 219.2, .6, .6, .8, -.3), (-6.5, 220.4, .8, .7, .7, .1), (-6.5, 218.3, .5, .5, 1.7, .6)):
        b.box((-w, -d, 0), (w, d, h), 'ply', R=rot_z(a), at=(x, y, 0))
    y0 = 203.2
    cm = simple('compressor', (.62, .27, .015), .4, coat=.5)
    b.box((-1.0, -1.7, .55), (1.0, 1.7, 1.75), cm, at=(-5.6, y0, 0)); b.box((-.8, -1.2, 1.75), (.8, 1.2, 1.9), 'black', at=(-5.6, y0, 0))
    for s in (-1, 1):
        b.cyl((-5.6 + s * .85, y0, .34), (-5.6 + s * 1.1, y0, .34), .34, 'black', 24)
    for i in range(8):
        b.box((-1.01, -1.5 + i * .2, .9), (-.99, -1.38 + i * .2, 1.5), 'black', at=(-5.6, y0, 0)); b.box((.99, -1.5 + i * .2, .9), (1.01, -1.38 + i * .2, 1.5), 'black', at=(-5.6, y0, 0))
    link('works', b.mesh('works'), coll=coll)
    bc, br = barricade_mesh(), barrel_mesh()
    # taper + zone edge along x = -1.5 .. and around the plate
    for x, y, a in ((-6.4, 193.6, .12), (-4.2, 194.6, .15), (-2.0, 196.2, .3), (-1.4, 199.6, 1.45), (-1.7, 203.6, 1.52), (-1.9, 207.8, 1.6), (5.9, 214.2, 1.5), (5.9, 219.4, 1.62), (6.4, 209.6, 1.2), (-6.9, 222.6, .9)):
        link('barricade', bc, (x, y, 0), a, coll)
    for x, y in ((-1.45, 201.6), (-1.7, 205.7), (-1.95, 210.4), (5.6, 211.8), (5.7, 216.8), (5.7, 222.4)):
        link('barrel', br, (x, y, 0), 0, coll)
    b = MB()                                                                           # diamond warning sign
    from PIL import Image, ImageDraw, ImageFont
    im = Image.new('RGB', (512, 512), (238, 108, 12)); d = ImageDraw.Draw(im); d.rounded_rectangle((12, 12, 500, 500), 40, outline=(10, 10, 10), width=10)
    im2 = Image.new('RGB', (724, 724), (238, 108, 12)); d = ImageDraw.Draw(im2)
    for i, s in enumerate(('ROAD', 'WORK', 'AHEAD')):
        d.text((362, 252 + i * 110), s, font=ImageFont.truetype(X.BOLD, 112), fill=(10, 10, 10), anchor='mm')
    im = im2.rotate(-45, resample=Image.BICUBIC).crop((106, 106, 618, 618)); d = ImageDraw.Draw(im); d.rounded_rectangle((12, 12, 500, 500), 40, outline=(10, 10, 10), width=10)
    g = N('roadwork_sign'); t = g.tex(image('roadwork_sign', np.array(im))); m = g.done(g.bsdf(Base_Color=t.outputs[0], Roughness=.35, Emission_Color=t.outputs[0], Emission_Strength=.25).outputs[0])
    for x, y in ((-6.6, 187.), (6.9, 203.)):
        s = .62; c = np.array([x, y, 1.75])
        b.quad(c + [0, 0, -s * 1.414], c + [s * 1.414, 0, 0], c + [0, 0, s * 1.414], c + [-s * 1.414, 0, 0], m)
        b.beam((x, y + .03, 0), (x, y + .03, 2.4), .05, 'galv')
        for q in (-.5, .5):
            b.beam((x + q, y - .4 * 0, 0), (x, y + .03, .9), .04, 'galv')
    link('worksigns', b.mesh('worksigns'), coll=coll)


def props(coll):
    r = np.random.default_rng(77)
    lamp, hyd, mb, tr, bn, cb = street_lamp(), hydrant(), mailbox(), trash(), litter_bin(), crowd_barrier()
    H = .15
    for y in np.arange(-220, 345, 29.):
        if min(abs(y - 0), abs(y - 100), abs(y - 240)) < 14:
            continue
        link('lamp', lamp, (-8.6, y, H), 0, coll); link('lamp', lamp, (8.6, y + 13, H), math.pi, coll)
    sigN, sigS = signal_pole(6.2, (0, -1), 'g', 'sigN'), signal_pole(6.2, (0, 1), 'g', 'sigS')
    for y, o in ((0, 7.6), (100, 7.6), (240, 9.6)):
        if y != 100:
            link('sig', sigN, (8.9, y + o + 1.2 - (2. if y == 240 else 0), H), math.pi, coll).scale = (1, -1, 1)       # far-side head seen by northbound traffic
        link('sig', sigS, (-8.9 if y != 100 else -9.4, y - o - 1.2 + (2. if y == 240 else 0), H), 0, coll)
    for x, y, m, a in ((-9.0, 109.2, mb, .1), (-9.2, 112., hyd, 0), (9.1, 86., hyd, 0), (9.2, -16, mb, 1.5), (-9.1, 60, hyd, 0), (9.2, 171., hyd, 0), (-9.2, 88., bn, 0), (9.2, 113.4, bn, 0), (-9.3, 12.5, bn, 0), (9.3, 14, bn, 0), (9.2, 222, bn, 0), (-9.3, 114.2, bn, 0)):
        link('p', m, (x, y, H), a, coll)
    for i in range(26):
        s = r.choice([-1, 1]); y = r.uniform(-120, 255)
        if min(abs(y), abs(y - 100), abs(y - 240)) > 13:
            link('trash', tr, (s * r.uniform(8.9, 9.6), y, H), r.uniform(0, 6.3), coll)
    for s, a, c in ((-1, 14, 40), (1, 22, 52), (-1, 120, 142), (1, 128, 150), (-1, -50, -18), (1, 224.6, 226), (1, 178, 196)):
        for y in np.arange(a, c, 2.42):
            link('cb', cb, (s * 8.75, y, H), math.pi / 2 + r.normal(0, .03), coll)
    ppl = [person(i) for i in range(12)]
    n = 0
    for i in range(400):
        if n > 105:
            break
        s = r.choice([-1, 1]); y = r.uniform(-140, 262)
        if min(abs(y), abs(y - 100)) < 12 or abs(y - 240) < 14 or (s > 0 and 108 < y < 119):
            continue
        link('person', ppl[r.integers(12)], (s * r.uniform(9.5, 11.6), y, H), r.choice([0, math.pi, s * math.pi / 2]) + r.normal(0, .5), coll); n += 1
    for x, y, a in ((-9.8, 115.6, -2.2), (-10.6, 116.4, -1.9), (-10.0, 87., -.4), (-11., 86.2, -.2), (10.2, 86.6, .5), (9.9, 226.4, 1.5), (10.6, 227.0, 1.9), (-16, 87.6, 0), (-24., 113., 3.1)):
        link('person', ppl[r.integers(12)], (x, y, H), a, coll)
    trees = [tree(i) for i in range(3)]
    for x, y in ((-9.6, 31.), (9.7, 58.), (9.7, 134.), (-9.7, 166.), (9.7, -40), (-9.6, -62), (-9.7, 74.), (9.6, 188.), (-9.6, -100), (9.7, 300), (-9.7, 285.)):
        link('tree', trees[r.integers(3)], (x, y, H), r.uniform(0, 6), coll)
    mh = manhole()
    for x, y in MANHOLES:
        link('manhole', mh, (x, y, .001), r.uniform(0, 6), coll)
    link('gantry', gantry(), coll=coll)
    # litter
    b = MB()
    for i in range(320):
        s = r.choice([-1, 1]); x = s * (8.0 - abs(r.normal(0, .35)) - .1); y = r.uniform(-100, 262); q = r.uniform(.05, .15); a = r.uniform(0, 6.28)
        P = np.array([(-q, -q * .7, .006), (q, -q * .7, .02), (q, q * .7, .008), (-q, q * .7, .035)]) @ rot_z(a).T + [x, y, 0]
        b.add(P, [(0, 1, 2, 3)], ['white', 'card', 'cream', 'white'][i % 4])
    link('litter', b.mesh('litter'), coll=coll)


def build():
    sc = bpy.context.scene
    coll = bpy.data.collections.new('city'); sc.collection.children.link(coll)
    materials()
    ground(coll)
    foot = buildings(coll)
    train = elevated(coll)
    ramp_and_bridge(coll); skyline(coll); construction(coll); props(coll)
    return foot, train
