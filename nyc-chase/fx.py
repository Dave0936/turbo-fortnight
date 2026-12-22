"""FX + finishing: reads linear EXR plates, adds volumetrics and sparks (fx.cpp), then lens, grade and grain -> PNG."""
import ctypes
import math
import os
import subprocess
import time
from concurrent.futures import ThreadPoolExecutor
import cv2
import numpy as np
import OpenEXR
import choreo as C
import fx_sim
from dims import SPECS

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.environ.get('CHASE_CACHE', os.path.join(HERE, '.cache'))
fp = np.ctypeslib.ndpointer(np.float32, flags='C')
HM = (-135., 150., -125., 345., .5)
SUNC = np.array([2.35, 1.38, .66], np.float32)          # in-scatter radiance, matched to the Cycles sun / sky
SKYC = np.array([.265, .285, .345], np.float32)
WX0, WY1, WRES = -60., 272., .06


def lib():
    so = f'{CACHE}/libfx.so'
    src = f'{HERE}/fx.cpp'
    if not os.path.exists(so) or os.path.getmtime(so) < os.path.getmtime(src):
        subprocess.check_call(['g++', '-O3', '-march=native', '-ffast-math', '-fopenmp', '-shared', '-fPIC', '-o', so, src])
    L = ctypes.CDLL(so)
    i, f, u = ctypes.c_int, ctypes.c_float, ctypes.c_uint32
    L.fx_init.argtypes = [fp, i, i, f, f, f, fp]
    L.fx_frame.argtypes = [i, i, fp, fp, i, fp, f, fp, i, fp, i, fp, fp, fp, fp, i, i, f, f, f, u, fp]
    L.fx_sparks.argtypes = [i, i, fp, fp, fp, fp, fp, f, fp, i, f, fp, i, i, f, f, f]
    return L


def heightmap():
    x0, x1, y0, y1, r = HM
    nx, ny = int((x1 - x0) / r), int((y1 - y0) / r)
    h = np.zeros((ny, nx), np.float32)
    for q in np.load(f'{CACHE}/foot.npy'):
        P = np.round((q[:8].reshape(4, 2) - [x0, y0]) / r * 16).astype(np.int32)
        m = np.zeros_like(h, np.uint8); cv2.fillPoly(m, [P], 1, cv2.LINE_8, 4)
        h[m > 0] = np.maximum(h[m > 0], q[8])
    return h, nx, ny


def read_plate(p):
    ch = {}
    for part in OpenEXR.File(p, separate_channels=True).parts:                             # one part per pass
        ch.update({k: v.pixels for k, v in part.channels.items()})
    g = lambda s: ch[next(c for c in ch if s in c)].astype(np.float32)
    rgb = np.dstack([g('Combined.R'), g('Combined.G'), g('Combined.B')])
    z = np.minimum(g('Depth'), 4000.)
    return np.ascontiguousarray(np.maximum(rgb, 0)), np.ascontiguousarray(cv2.medianBlur(z, 3))


def cam12(A, B, cfg, t, s):
    p, q, r, f = C.camera(A, B, cfg, t, s)
    R = C.cam_matrix(p, q, r)
    return np.r_[p, R[:, 0], R[:, 1], R[:, 2]].astype(np.float32), 18. / f


def lights(A, B, cfg, t, s):
    """Lights that tint the smoke: x y z r g b dx dy dz cosCone."""
    from chase import police_flash
    out = []
    for car, col in ((A, (1., .80, .55)), (B, (.9, .94, 1.))):
        (R, p), _ = C.car_matrices(car.sp, car.pose(s, t))
        yn, yb = car.sp['ends'][1], car.sp['ends'][0]
        d = R @ np.array([0, math.cos(.06), -math.sin(.06)])
        for sx in (-.64, .64):
            out.append([*(p + R @ np.array([sx, yn + .05, .64])), *(np.array(col) * (.8 if s == 2 else 1.4)), *d, .86])
        out.append([*(p + R @ np.array([0, yb - .18, .75])),   .30, .015, .01, 0, 0, 0, -2])
    r, b = police_flash(t)
    (R, p), _ = C.car_matrices(B.sp, B.pose(s, t))
    for k, (v, c) in enumerate(((r, (1., .05, .03)), (b, (.05, .16, 1.)))):
        if v:
            for off in ((-.3 + .6 * k, B.sp['ends'][1] + .25, .6), (-.3 + .6 * k, B.sp['ends'][0] - .3, .9)):
                out.append([*(p + R @ np.array(off)), *(np.array(c) * (.36 if s == 3 else .55)), 0, 0, 0, -2])
    for (P, E) in fx_sim.spark_glow(A, B, cfg, [t], [s]):
        if E[0] > 1:
            out.append([*P[0], *(np.array([1., .5, .14]) * E[0] * (.012 if s == 4 else .030)), 0, 0, 0, -2])
    return np.array(out, np.float32)


# ------------------------------------------------------------------ finishing
def filmic(x):
    """Hable-ish shoulder with a soft toe, per channel."""
    a, b, c, d, e = 2.51, .03, 2.43, .59, .14
    return np.clip((x * (a * x + b)) / (x * (c * x + d) + e), 0, 1)


def finish(rgb, f, sun_uv, expo=1.0):
    H, W = rgb.shape[:2]
    x = np.minimum(rgb * expo, 60.)
    # bloom + anamorphic streak from the hot pixels
    hot = np.maximum(x - 1.15, 0); hot = hot / (1 + hot * .045)
    small = cv2.resize(hot, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    k = W / 1920
    bl = .055 * cv2.GaussianBlur(small, (0, 0), 1.6 * k) + .030 * cv2.GaussianBlur(small, (0, 0), 6 * k) + .016 * cv2.GaussianBlur(small, (0, 0), 24 * k)
    st = cv2.GaussianBlur(small, (0, 0), sigmaX=34 * k, sigmaY=.8) * np.array([.35, .55, 1.0], np.float32) * .020
    x = x + cv2.resize(bl + st, (W, H), interpolation=cv2.INTER_LINEAR)
    veil = cv2.resize(cv2.GaussianBlur(cv2.resize(np.minimum(x, 6), (W // 16, H // 16), interpolation=cv2.INTER_AREA), (0, 0), 14 * k), (W, H))
    x = x * .965 + veil * .035
    # lens: lateral CA + vignette
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    u, v = (xx / W - .5) * 2, (yy / H - .5) * 2 * H / W
    r2 = u * u + v * v
    for c, s in ((0, 1.0011), (2, .9989)):
        x[..., c] = cv2.warpAffine(x[..., c], np.array([[s, 0, W * (1 - s) / 2], [0, s, H * (1 - s) / 2]], np.float32), (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    x *= (1 - .27 * np.clip(r2, 0, 1.4))[..., None]
    # grade: warm highlights, teal-leaning shadows, gentle saturation
    lum = (x @ np.array([.2126, .7152, .0722], np.float32))[..., None]
    t = np.clip(lum / (lum + .30), 0, 1)
    x = x * (np.array([.93, .99, 1.09], np.float32) * (1 - t) + np.array([1.085, 1.0, .90], np.float32) * t)
    y = filmic(x * .92)
    l2 = (y @ np.array([.2126, .7152, .0722], np.float32))[..., None]
    y = np.clip(l2 + (y - l2) * 1.10, 0, 1)
    y = np.where(y <= .0031308, y * 12.92, 1.055 * np.maximum(y, 1e-8) ** (1 / 2.4) - .055)
    y = y + .018 * np.clip(1 - y * 2.2, 0, 1)                                              # lifted print blacks
    g = np.random.default_rng(1000 + f).normal(0, 1, (H, W, 1)).astype(np.float32)
    g = .75 * g + .9 * cv2.GaussianBlur(g, (0, 0), .8)[..., None]
    y = y + g * .0085 * (1 - .55 * l2)
    return (np.clip(y, 0, 1) * 255 + .5).astype(np.uint8)


def run(cfg, frames, plates, out, workers=3):
    os.makedirs(out, exist_ok=True)
    A, B, _ = C.build(cfg, SPECS)
    sm, sp = fx_sim.Smoke(A, B, cfg), fx_sim.Sparks(A, B, cfg)
    L = lib()
    hm, nx, ny = heightmap()
    L.fx_init(hm, nx, ny, HM[0], HM[2], HM[4], (C.SUN / np.linalg.norm(C.SUN)).astype(np.float32))
    wet = np.ascontiguousarray(np.load(f'{CACHE}/wet.npy').astype(np.float32) / 255)
    wh, ww = wet.shape
    ex = ThreadPoolExecutor(workers); jobs = []
    sh = cfg['SHUTTER'] / cfg['FPS']
    expo = cfg.get('EXPOSURE', 1.)
    for f in frames:
        t0 = time.time()
        rgb, z = read_plate(f'{plates}/{f:04d}.exr')
        H, W = z.shape
        z = cv2.medianBlur(np.ascontiguousarray(z, np.float32), 5 if W > 1200 else 3)            # one-sample depth: coherent silhouettes
        t = f / cfg['FPS']; s = C.shot_at(cfg, t)
        cams = [cam12(A, B, cfg, t + sh * u, s) for u in (0., .5, 1.)]
        cm = np.ascontiguousarray(np.stack([c for c, _ in cams])); tanx = cams[1][1]
        P = np.ascontiguousarray(sm.frame(s, t + sh / 2, cm[1, :3])); Lt = lights(A, B, cfg, t + sh / 2, s)
        T = np.ones((H, W), np.float32)
        par = np.array([cfg['HAZE'] * (.62 if s == 1 else 1.), 42., .13, 3.4], np.float32)
        L.fx_frame(W, H, rgb, z, 3, cm, tanx, P, len(P), Lt, len(Lt), SUNC, SKYC, par, wet, ww, wh, WX0, WY1, WRES, f, T)
        S = sp.frame(s, t, sh)
        if len(S):
            L.fx_sparks(W, H, rgb, z, T, cm[0].copy(), cm[2].copy(), tanx, S, len(S), 1.0, wet, ww, wh, WX0, WY1, WRES)
        t1 = time.time()

        def post(rgb=rgb, f=f):
            cv2.imwrite(f'{out}/{f:04d}.png', finish(rgb, f, None, expo)[..., ::-1], [cv2.IMWRITE_PNG_COMPRESSION, 2])
        jobs.append(ex.submit(post))
        if len(jobs) > workers + 1:
            jobs.pop(0).result()
        print(f'fx {f}: puffs {len(P)} sparks {len(S)} {t1 - t0:.1f}s', flush=True)
    for j in jobs:
        j.result()
