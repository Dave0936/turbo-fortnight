"""NYC chase, scene 14B - procedural Blender/Cycles short (15 s, 450 frames).

    python chase.py build                       # model the city + cars, bake choreography -> .cache/chase.blend
    python chase.py render --frames 0-449       # path-trace linear EXR + depth plates
    python chase.py fx --frames 0-449           # smoke / steam / sparks / haze / grade -> PNG
    python chase.py encode                      # H.264 yuv420p MP4
"""
CONFIG = {
    # --- choreography
    'CHASE_SPEED': 1.0,          # multiplier on every hero-car speed profile (1.0 = 24-26 m/s, ~55 mph)
    'DRIFT_ANGLE': 38.0,         # peak slip angle of the lead car in the Elizabeth St drift, degrees
    'JUMP_SCALE': 1.0,           # multiplier on launch velocity off the steel plate
    'BODY_ROLL': 4.6,            # degrees of roll per g of cornering
    'NOSE_DIVE': 3.4,            # degrees of pitch per g of braking / squat
    'CAM_CUTS': [0.0, 3.5, 7.0, 11.0, 15.0],   # shot boundaries, seconds
    'CAM_SHAKE': 1.0,            # handheld amplitude
    # --- particles
    'SPARK_COUNT': 1.0,          # multiplier on every spark burst
    'SMOKE_DENSITY': 1.0,        # tire smoke optical density
    'STEAM_DENSITY': 1.0,        # manhole steam optical density
    # --- light
    'SUN_ENERGY': 13.0, 'SUN_COLOR': [1.0, 0.60, 0.30], 'SKY_STRENGTH': 1.15,
    'HAZE': 0.0024,              # atmospheric extinction per metre at street level
    'EXPOSURE': 1.12,
    # --- output
    'FPS': 30, 'FRAMES': 450, 'WIDTH': 1920, 'HEIGHT': 1080,
    'SAMPLES': 5, 'SHUTTER': 0.5,
    'KEYFRAMES': [2.0, 5.5, 9.0, 13.5],
}

import argparse
import math
import os
import subprocess
import sys
import time

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
CACHE = os.environ.setdefault('CHASE_CACHE', os.path.join(HERE, '.cache'))
import choreo as C


def police_flash(t):
    """Alternating double-pulse red / blue."""
    p = (t % .46) / .46
    on = lambda a: 1. if (a <= p < a + .15 or a + .22 <= p < a + .37) else 0.
    return on(0.), on(.5)


def frames_arg(s):
    out = []
    for p in s.split(','):
        a, _, b = p.partition('-')
        out += list(range(int(a), int(b or a) + 1))
    return out


# ------------------------------------------------------------------ animation helpers
def key(ob, path, frames, vals, idx_prefix=None):
    """Bulk-write linear F-curves. vals: (n, k)."""
    import bpy
    from bpy_extras import anim_utils
    ad = ob.animation_data or ob.animation_data_create()
    if ad.action is None:
        ad.action = bpy.data.actions.new(ob.name)
    if ad.action_slot is None:
        ad.action_slot = ad.action.slots.new(id_type=ob.id_type, name=ob.name) if not len(ad.action.slots) else ad.action.slots[0]
    bag = anim_utils.action_ensure_channelbag_for_slot(ad.action, ad.action_slot)
    vals = np.asarray(vals, float)
    vals = vals[:, None] if vals.ndim == 1 else vals
    for k in range(vals.shape[1]):
        v = vals[:, k]
        i = k if idx_prefix is None else idx_prefix
        if np.ptp(v) < 1e-9:
            fr, v = frames[:1], v[:1]
        else:
            fr = frames
        fc = bag.fcurves.new(path, index=i) if vals.shape[1] > 1 or idx_prefix is not None else bag.fcurves.new(path)
        fc.keyframe_points.add(len(fr))
        fc.keyframe_points.foreach_set('co', np.column_stack([fr, v]).ravel())
        fc.keyframe_points.foreach_set('interpolation', [1] * len(fr))                     # 1 = LINEAR
        fc.update()


def key_xf(ob, frames, Rs, ts):
    from scipy.spatial.transform import Rotation
    q = Rotation.from_matrix(np.asarray(Rs)).as_quat()[:, [3, 0, 1, 2]]
    for i in range(1, len(q)):
        if q[i] @ q[i - 1] < 0:
            q[i] = -q[i]
    ob.rotation_mode = 'QUATERNION'
    key(ob, 'rotation_quaternion', frames, q)
    key(ob, 'location', frames, np.asarray(ts))


def timeline():
    """Two keys per frame (shutter open / close), both evaluated in that frame's own shot, so cuts never smear."""
    F, T, S = [], [], []
    for f in range(CONFIG['FRAMES']):
        t = f / CONFIG['FPS']
        s = C.shot_at(CONFIG, t)
        for u in (0., CONFIG['SHUTTER'] / 2, CONFIG['SHUTTER']):
            F.append(f + u); T.append(t + u / CONFIG['FPS']); S.append(s)
    return np.array(F), np.array(T), S


# ------------------------------------------------------------------ build
def build():
    import bpy
    from dims import SPECS
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    import cars
    import city
    from meshkit import N, link
    sc = bpy.context.scene
    lib = cars.build_all()
    foot, train = city.build()
    print('models', round(time.time() - t0, 1), 's', flush=True)
    A, B, traffic = C.build(CONFIG, SPECS)
    F, T, S = timeline()
    coll = bpy.data.collections.new('vehicles'); sc.collection.children.link(coll)
    HID = np.array([0, 0, -60.])

    def rig(kind, name, color=None):
        d = lib[kind]
        body = link(name, d['body'], coll=coll, color=color or d['color'])
        wh = [link(f'{name}_w{i}', d['wheel'], coll=coll) for i in range(4)]
        for w in wh:
            w.cycles.motion_steps = 3
        return body, wh

    # hero cars
    for car, kind in ((A, 'muscle'), (B, 'interceptor')):
        body, wh = rig(kind, 'car_' + kind)
        M = [C.car_matrices(car.sp, car.pose(s, t)) for t, s in zip(T, S)]
        key_xf(body, F, [m[0][0] for m in M], [m[0][1] for m in M])
        for i, w in enumerate(wh):
            key_xf(w, F, [m[1][i][0] for m in M], [m[1][i][1] for m in M])
        Rb, tb = np.array([m[0][0] for m in M]), np.array([m[0][1] for m in M])
        yn = car.sp['ends'][1]
        for sx in (-1, 1):                                                         # headlamp beams
            ld = bpy.data.lights.new(f'beam_{kind}{sx}', 'SPOT')
            ld.energy, ld.spot_size, ld.spot_blend, ld.shadow_soft_size = 420, math.radians(58), .8, .06
            ld.color = (1., .80, .55) if kind == 'muscle' else (.90, .94, 1.)
            lo = bpy.data.objects.new(ld.name, ld); coll.objects.link(lo)
            off = np.array([sx * .64, yn + .10, .64])
            # spot shines along local -Z: map -Z -> car forward, tipped 4.5 deg down
            a = math.radians(90 - 4.5)
            Rl = C.Rx(a)
            key_xf(lo, F, Rb @ Rl, tb + Rb @ off)
        if kind == 'interceptor':
            fl = np.array([police_flash(t) for t in T])
            for k, (nm, col) in enumerate((('red', (1., .04, .02)), ('blue', (.04, .14, 1.)))):
                o = link('flash_' + nm, lib[kind]['flash'][nm], coll=coll, color=(1, 1, 1, 0))
                key_xf(o, F, Rb, tb); key(o, 'color', F, fl[:, k], idx_prefix=3)
                for off, e in (((-.35 + .7 * k, yn + .45, .55), 75.), ((-.4 + .8 * k, car.sp['ends'][0] - .5, .75), 30.)):
                    ld = bpy.data.lights.new('pl_' + nm, 'POINT'); ld.color = col; ld.shadow_soft_size = .15
                    lo = bpy.data.objects.new('pl_' + nm, ld); coll.objects.link(lo)
                    key(lo, 'location', F, tb + Rb @ np.array(off)); key(ld, 'energy', F, fl[:, k] * e)
    # traffic
    for i, m in enumerate(traffic):
        body, wh = rig(m.kind, f'tr{i}_{m.kind}', m.color)
        sp = SPECS[m.kind]
        act = np.array([s == m.shot for s in S])
        M = [C.car_matrices(sp, m.pose(t)) if a else None for t, a in zip(T, act)]
        ref = next(q for q in M if q is not None)
        key_xf(body, F, [(q or ref)[0][0] for q in M], [q[0][1] if q else HID for q in M])
        for k, w in enumerate(wh):
            key_xf(w, F, [(q or ref)[1][k][0] for q in M], [q[1][k][1] if q else HID for q in M])
    for i, (kind, x, y, h, col) in enumerate(C.parked()):
        body, wh = rig(kind, f'pk{i}_{kind}', col)
        (R, t), W = C.car_matrices(SPECS[kind], dict(x=x, y=y, yaw=h, zf=0., zr=0., hF=0., hR=0., roll=0., pit=0., steer=.12 * ((i * 37) % 5 - 2) / 2, spinF=i * 1.7, spinR=i * 2.3))
        for o, (R_, t_) in zip([body] + wh, [(R, t)] + W):
            from mathutils import Matrix
            o.matrix_world = Matrix.Translation(t_) @ Matrix(R_.tolist()).to_4x4()
    # cones
    cm = city.cone_mesh()
    for i, c in enumerate(C.cones(A, B, SPECS)):
        o = link(f'cone{i}', cm, c.p0, coll=coll)
        hid = C.cone_hidden(c, A, B, CONFIG, traffic)
        if c.t_hit is None and not hid:
            continue
        P = [c.pose(t) for t in T]
        ps = np.array([p for _, p in P])
        ps[np.isin(S, list(hid))] = HID
        key_xf(o, F, [R for R, _ in P], ps)
    # trains
    for i, o in enumerate(train):
        P = [city.train_pose(i, t) for t in T]
        key(o, 'location', F, [p for p, _ in P]); key(o, 'rotation_euler', F, np.unwrap([a for _, a in P]), idx_prefix=2)
    skid_marks(coll, A, B, F, T)
    # spark glow: one keyed light per car
    import fx_sim
    glow = fx_sim.spark_glow(A, B, CONFIG, T, S)
    for i, (p, e) in enumerate(glow):
        ld = bpy.data.lights.new(f'sparkglow{i}', 'POINT'); ld.color = (1., .48, .12); ld.shadow_soft_size = .25
        lo = bpy.data.objects.new(ld.name, ld); coll.objects.link(lo); key(lo, 'location', F, p); key(ld, 'energy', F, e)
    # camera
    cd = bpy.data.cameras.new('cam'); cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam); sc.camera = cam
    K = [C.camera(A, B, CONFIG, t, s) for t, s in zip(T, S)]
    key_xf(cam, F, [C.cam_matrix(p, q, r) for p, q, r, _ in K], [p for p, *_ in K])
    key(cd, 'lens', F, [f for *_, f in K])
    cd.sensor_width = 36; cd.clip_start, cd.clip_end = .05, 3000
    cd.dof.use_dof = True; cd.dof.aperture_fstop = 5.6
    key(cd.dof.id_data, 'dof.focus_distance', F, [np.linalg.norm(q - p) if s != 4 else 9. for (p, q, *_), s in zip(K, S)])
    # light
    sl = bpy.data.lights.new('sun', 'SUN'); sl.energy = CONFIG['SUN_ENERGY']; sl.color = CONFIG['SUN_COLOR']; sl.angle = math.radians(1.1)
    so = bpy.data.objects.new('sun', sl); sc.collection.objects.link(so)
    from mathutils import Vector
    so.rotation_mode = 'QUATERNION'; so.rotation_quaternion = Vector(C.SUN).to_track_quat('Z', 'Y')
    import textures
    p = f'{CACHE}/sky.exr'
    if not os.path.exists(p):
        import cv2
        os.environ['OPENCV_IO_ENABLE_OPENEXR'] = '1'
        import OpenEXR
        OpenEXR.File({'type': OpenEXR.scanlineimage}, {'RGB': textures.sky()}).write(p)
    w = bpy.data.worlds.new('sky'); sc.world = w; w.use_nodes = True; nt = w.node_tree
    et = nt.nodes.new('ShaderNodeTexEnvironment'); et.image = bpy.data.images.load(p)
    nt.links.new(et.outputs[0], nt.nodes['Background'].inputs[0]); nt.nodes['Background'].inputs[1].default_value = CONFIG['SKY_STRENGTH']
    np.save(f'{CACHE}/foot.npy', np.array([np.r_[e.ravel(), h] for e, h in foot]))
    sc.frame_start, sc.frame_end = 0, CONFIG['FRAMES'] - 1
    bpy.ops.wm.save_as_mainfile(filepath=f'{CACHE}/chase.blend', compress=False)
    print('built in', round(time.time() - t0, 1), 's; objects', len(bpy.data.objects), flush=True)


def skid_marks(coll, A, B, F, T):
    """Rubber laid as ribbons; each vertex stores when it was laid so marks appear as the tyre passes."""
    import bpy
    from meshkit import N
    g = N('skid')
    at = g.new('Attribute', attribute_name='tlay'); al = g.new('Attribute', attribute_name='alpha')
    tv = g.new('Value'); tv.name = 'time'
    on = g.math('LESS_THAN', at.outputs['Fac'], tv.outputs[0])
    no = g.new('TexNoise'); no.inputs['Scale'].default_value = 9.; geo = g.new('NewGeometry'); g.link(geo.outputs['Position'], no.inputs['Vector'])
    f = g.math('MULTIPLY', g.math('MULTIPLY', on, al.outputs['Fac']), g.math('ADD', no.outputs[0], .25), clamp=True)
    b = g.bsdf(Base_Color=(.006, .006, .006, 1), Roughness=.36)
    tr = g.new('BsdfTransparent'); m = g.new('MixShader'); g.link(f, m.inputs[0]); g.link(tr.outputs[0], m.inputs[1]); g.link(b.outputs[0], m.inputs[2])
    mat = g.done(m.outputs[0])
    key(mat.node_tree, 'nodes["time"].outputs[0].default_value', F, T)
    V, Fc, tl, a = [], [], [], []
    for car in (A, B):
        for shot, d in car.tr.items():
            t0, t1 = CONFIG['CAM_CUTS'][shot - 1], CONFIG['CAM_CUTS'][shot]
            ts = np.arange(t0 - .3, t1, .02)
            P = [car.pose(shot, t) for t in ts]
            for wi, half in ((2, .115), (3, .115), (0, .09), (1, .09)):
                k0 = len(V)
                for i, (t, g_) in enumerate(zip(ts, P)):
                    (_, _), W = C.car_matrices(car.sp, g_)
                    c = W[wi][1]
                    n = np.array([-math.sin(g_['yaw'] - g_['beta']), math.cos(g_['yaw'] - g_['beta'])])
                    w = half * (1 + 1.1 * abs(math.sin(g_['beta'])))
                    s = np.clip((abs(g_['beta']) - .10) / .28, 0, 1) if wi > 1 else np.clip((abs(g_['beta']) - .30) / .4, 0, 1) * .6
                    s = max(s, .8 * np.clip((-g_['a_lon'] - 4.0) / 4, 0, 1))
                    if car.tr[shot]['T'][0] and shot == 4:
                        dt = t - car.t_land_r
                        s = max(s, float(0 <= dt < .28))
                    if g_['air']:
                        s = 0
                    z = .004 + (C.ramp_z(c[1]) if c[1] > 262 else 0)
                    V += [(c[0] + n[0] * w, c[1] + n[1] * w, z), (c[0] - n[0] * w, c[1] - n[1] * w, z)]
                    tl += [t, t]; a += [s * .9, s * .9]
                    if i and (s > .01 or a[-3] > .01):
                        q = k0 + 2 * i; Fc.append((q - 2, q - 1, q + 1, q))
    me = bpy.data.meshes.new('skids'); me.from_pydata([tuple(map(float, v)) for v in V], [], Fc); me.materials.append(mat)
    for nm, v in (('tlay', tl), ('alpha', a)):
        me.attributes.new(nm, 'FLOAT', 'POINT').data.foreach_set('value', np.array(v, np.float32))
    o = bpy.data.objects.new('skids', me); coll.objects.link(o)


# ------------------------------------------------------------------ render
def setup_render(scale, samples, out):
    import bpy
    sc = bpy.context.scene
    r, c = sc.render, sc.cycles
    r.engine = 'CYCLES'
    r.resolution_x, r.resolution_y = CONFIG['WIDTH'], CONFIG['HEIGHT']; r.resolution_percentage = int(round(scale * 100))
    r.fps = CONFIG['FPS']
    r.use_motion_blur = True; r.motion_blur_shutter = CONFIG['SHUTTER']; r.motion_blur_position = 'START'
    r.use_persistent_data = True
    c.samples = samples; c.use_adaptive_sampling = samples > 4; c.adaptive_min_samples = 3; c.adaptive_threshold = .07
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces = 4, 1, 3
    c.use_fast_gi = True; c.fast_gi_method = 'REPLACE'; c.ao_bounces = c.ao_bounces_render = 1   # sky-lit AO after the first bounce
    c.light_sampling_threshold = .04
    c.transmission_bounces, c.transparent_max_bounces, c.volume_bounces = 2, 8, 0
    c.caustics_reflective = c.caustics_refractive = False
    c.sample_clamp_indirect, c.sample_clamp_direct = 4., 0.
    c.blur_glossy = .6
    c.use_light_tree = False
    c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    c.denoising_prefilter = 'FAST'; c.denoising_quality = 'BALANCED'
    c.film_exposure = 1.
    r.film_transparent = False
    vl = sc.view_layers[0]; vl.use_pass_z = True
    im = r.image_settings
    im.media_type = 'MULTI_LAYER_IMAGE'; im.file_format = 'OPEN_EXR_MULTILAYER'; im.color_depth = '16'; im.exr_codec = 'ZIP'
    os.makedirs(out, exist_ok=True)


def render(frames, scale, samples, out):
    import bpy
    bpy.ops.wm.open_mainfile(filepath=f'{CACHE}/chase.blend')
    setup_render(scale, samples, out)
    sc = bpy.context.scene
    for f in frames:
        p = f'{out}/{f:04d}.exr'
        if os.path.exists(p):
            continue
        t = time.time()
        sc.cycles.seed = f
        sc.frame_set(f)
        sc.render.filepath = p + '.part'
        sc.render.use_file_extension = False
        bpy.ops.render.render(write_still=True)
        os.replace(p + '.part', p)
        print(f'frame {f} {time.time() - t:.1f}s', flush=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('cmd', choices=['build', 'render', 'fx', 'encode', 'keyframes'])
    ap.add_argument('--frames', default=f'0-{CONFIG["FRAMES"] - 1}')
    ap.add_argument('--scale', type=float, default=1.)
    ap.add_argument('--samples', type=int, default=CONFIG['SAMPLES'])
    ap.add_argument('--plates', default=f'{CACHE}/plates')
    ap.add_argument('--out', default=f'{CACHE}/frames')
    ap.add_argument('--movie', default=os.path.join(HERE, 'nyc_chase_scene14B.mp4'))
    a = ap.parse_args()
    os.makedirs(CACHE, exist_ok=True)
    if a.cmd == 'build':
        build()
    elif a.cmd == 'render':
        render(frames_arg(a.frames), a.scale, a.samples, a.plates)
    elif a.cmd == 'fx':
        import fx
        fx.run(CONFIG, frames_arg(a.frames), a.plates, a.out)
    elif a.cmd == 'keyframes':
        fr = [int(round(t * CONFIG['FPS'])) for t in CONFIG['KEYFRAMES']]
        render(fr, a.scale, a.samples, a.plates)
        import fx
        fx.run(CONFIG, fr, a.plates, a.out)
    elif a.cmd == 'encode':
        subprocess.check_call(['ffmpeg', '-y', '-v', 'error', '-framerate', str(CONFIG['FPS']), '-i', f'{a.out}/%04d.png', '-frames:v', str(CONFIG['FRAMES']),
                               '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-color_primaries', 'bt709',
                               '-color_trc', 'bt709', '-colorspace', 'bt709', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-movflags', '+faststart', a.movie])


if __name__ == '__main__':
    main()
