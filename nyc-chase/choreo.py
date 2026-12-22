"""Choreography + vehicle dynamics. Pure numpy: every pose is a deterministic function of global time t (seconds).

World frame (blueprint): +X east, +Y north, Z up, metres. The chase avenue runs north on x = 0.
Broome St y = 0 · Elizabeth St y = 100 · Canal St y = 240 (skewed 13 deg) · Mott St x = 85 · elevated line x = -62.
"""
import math
import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator

HALF = 8.0              # avenue half roadway
BLD = 12.5              # building line
BROOME, ELIZ, CANAL = 0., 100., 240.
CROSS_HALF = 6.5        # Broome / Elizabeth half roadway
CANAL_SLOPE = -math.tan(math.radians(13))
SUN_AZ, SUN_EL = math.radians(5.0), math.radians(14.5)                       # degrees north of due west, elevation
SUN = np.array([-math.cos(SUN_AZ) * math.cos(SUN_EL), math.sin(SUN_AZ) * math.cos(SUN_EL), math.sin(SUN_EL)])
PLATE = dict(x=2.5, w=1.6, y0=213.6, y1=217.5, h=.56)
RAMP = dict(y0=268., grade=.065, blend=14.)
G = 9.81
SIM_HZ = 240


def smooth(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * t * (t * (6 * t - 15) + 10)


def ramp_z(y):
    d = np.maximum(np.asarray(y, float) - RAMP['y0'], 0)
    return RAMP['grade'] * np.where(d < RAMP['blend'], d * d / (2 * RAMP['blend']), d - RAMP['blend'] / 2)


def wrap(a):
    return (a + math.pi) % (2 * math.pi) - math.pi


class Car:
    """Hero car: path (spline through waypoints) + speed profile + slip profile -> pose track with suspension."""

    def __init__(self, kind, spec, shots, cfg):
        self.kind, self.sp, self.cfg = kind, spec, cfg
        self.wb = spec['axles'][0] - spec['axles'][1]
        self.tr = {}
        for i, s in shots.items():
            self.tr[i] = self.simulate(**s)

    def simulate(self, t0, t1, way, v, slip=None, jump=None, phase=0.):
        cfg = self.cfg
        dt = 1 / SIM_HZ
        T = np.arange(t0 - .5, t1 + .25, dt)
        way = np.array(way, float)
        ext = way[0] - (way[1] - way[0]) / np.hypot(*(way[1] - way[0])) * np.array([[24.], [12.]])   # run-in before t0
        way = np.vstack([ext, way])
        d = np.r_[0, np.cumsum(np.hypot(*np.diff(way, axis=0).T))]
        sx, sy = CubicSpline(d, way[:, 0]), CubicSpline(d, way[:, 1])
        q = np.linspace(0, d[-1], 6000)
        P = np.stack([sx(q), sy(q)], 1)
        L = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
        vt = PchipInterpolator([a for a, _ in v], [b * cfg['CHASE_SPEED'] for _, b in v])
        V = vt(np.clip(T, v[0][0], v[-1][0]))
        s = np.cumsum(V) * dt
        s -= np.interp(t0, T, s)
        s += np.interp(d[2], q, L)                                             # t0 sits on the first given waypoint
        x, y = np.interp(s, L, P[:, 0]), np.interp(s, L, P[:, 1])
        k = 25
        ker = np.hanning(2 * k + 1); ker /= ker.sum()
        sm = lambda a: np.convolve(np.pad(a, k, mode='edge'), ker, 'valid')
        psi = np.unwrap(np.arctan2(np.gradient(y), np.gradient(x)))
        psi = sm(psi)
        yaw_rate = np.gradient(psi, dt)
        a_lat, a_lon = V * yaw_rate, sm(np.gradient(V, dt))
        beta = np.zeros_like(T)
        if slip:
            beta = PchipInterpolator([a for a, _ in slip], [math.radians(b) for _, b in slip])(np.clip(T, slip[0][0], slip[-1][0]))
        beta = beta + np.clip(a_lat / G, -1.4, 1.4) * math.radians(4.0)      # natural tail-out under load
        beta = sm(beta)
        yaw = psi + beta
        # --- axle ground heights (ramps, plate, jump)
        ca, sa = np.cos(yaw), np.sin(yaw)
        zf, air_f = self.axle(T, x + ca * self.wb / 2, y + sa * self.wb / 2, V, jump, 'f')
        zr, air_r = self.axle(T, x - ca * self.wb / 2, y - sa * self.wb / 2, V, jump, 'r')
        # --- sprung mass: 2nd-order springs in heave (per axle), roll and pitch, driven by accelerations
        rng = np.random.default_rng(hash_kind(self.kind) + int(t0 * 10))
        n = len(T)
        rough = np.convolve(rng.normal(size=n + 40), np.hanning(41), 'valid')[:n] * .0012 * np.clip(V / 20, .3, 1.2)
        soft = 1.35 if self.kind == 'muscle' else .85
        rollT = np.clip(-a_lat / G, -1.7, 1.7) * math.radians(cfg['BODY_ROLL']) * soft
        pitT = np.clip(a_lon / G, -1.2, .8) * math.radians(cfg['NOSE_DIVE']) * soft
        hF, hR = np.zeros(n), np.zeros(n)
        roll, pit = np.zeros(n), np.zeros(n)
        w = 2 * math.pi * (1.7 if self.kind == 'muscle' else 2.1)
        sF = sR = vF = vR = r = vr = p = vp = 0.
        for i in range(n):
            for ax in (0, 1):
                air = (air_f, air_r)[ax][i]
                tgt = .105 if air else 0.
                st, ve = (sF, vF) if ax == 0 else (sR, vR)
                if i and (air_f, air_r)[ax][i - 1] and not air:
                    ve = -2.3 if ax == 0 else -1.9                          # landing impulse
                zeta = .30
                acc = -(w * (1.6 if air else 1)) ** 2 * (st - tgt) - 2 * zeta * w * ve
                ve += acc * dt; st += ve * dt
                if st < -.125:
                    st, ve = -.125, abs(ve) * .25                          # bump stop
                if ax == 0:
                    sF, vF = st, ve
                else:
                    sR, vR = st, ve
            vr += (-(w * 1.05) ** 2 * (r - rollT[i]) - 2 * .32 * w * vr) * dt; r += vr * dt
            vp += (-(w * 1.0) ** 2 * (p - pitT[i]) - 2 * .35 * w * vp) * dt; p += vp * dt
            hF[i], hR[i], roll[i], pit[i] = sF + rough[i], sR + rough[i - 25] if i > 25 else sR, r, p
        air = air_f & air_r
        # steering: curvature + counter-steer against the slide
        kappa = yaw_rate / np.maximum(V, 3)
        steer = sm(np.clip(np.arctan(kappa * self.wb) * 1.2 - (beta - np.clip(a_lat / G, -1.4, 1.4) * math.radians(4)) * .85, -.62, .62))
        spinF = np.cumsum(V * np.cos(beta)) * dt / self.sp['wheel_r']
        over = 1 + .9 * np.clip(np.abs(beta) / .5, 0, 1) + .35 * np.clip(a_lon / 6, 0, 1)
        spinR = np.cumsum(V * over) * dt / self.sp['wheel_r']
        return dict(T=T, x=x, y=y, yaw=yaw, beta=beta, V=V, a_lat=a_lat, a_lon=a_lon, zf=zf, zr=zr, hF=hF, hR=hR, roll=roll,
                    pit=pit, steer=steer, spinF=spinF, spinR=spinR, air=air, air_f=air_f, air_r=air_r)

    def axle(self, T, ax, ay, V, jump, which):
        z = ramp_z(ay)
        air = np.zeros(len(T), bool)
        if not jump:
            return z, air
        P = PLATE
        on = (ay > P['y0']) & (ay < P['y1'])
        z = z + np.where(on, (ay - P['y0']) / (P['y1'] - P['y0']) * P['h'], 0)
        i0 = int(np.argmax(ay >= P['y1']))
        vz = jump['vz_f' if which == 'f' else 'vz_r'] * self.cfg['JUMP_SCALE']
        tau = T[i0:] - T[i0]
        zb = P['h'] + vz * tau - .5 * G * tau ** 2
        g = ramp_z(ay[i0:])
        end = int(np.argmax((zb < g) & (tau > .1)))
        z[i0:i0 + end] = zb[:end]
        air[i0:i0 + end] = True
        # small second hop after landing
        t2 = T[i0 + end:] - T[i0 + end]
        hop = np.maximum(0, .85 * t2 - .5 * G * t2 ** 2) * (t2 < .2)
        z[i0 + end:] = z[i0 + end:] + hop * .5
        setattr(self, 't_launch_' + which, T[i0]); setattr(self, 't_land_' + which, T[i0 + end])
        return z, air

    def pose(self, shot, t):
        d = self.tr[shot]
        g = {k: float(np.interp(t, d['T'], d[k])) for k in ('x', 'y', 'yaw', 'zf', 'zr', 'hF', 'hR', 'roll', 'pit', 'steer', 'spinF', 'spinR', 'V', 'beta', 'a_lat', 'a_lon')}
        g['air'] = bool(np.interp(t, d['T'], d['air'].astype(float)) > .5)
        return g


def hash_kind(k):
    return sum(map(ord, k))


def Rz(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.]])


def Rx(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[1., 0, 0], [0, c, -s], [0, s, c]])


def Ry(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, 0, s], [0, 1., 0], [-s, 0, c]])


def car_matrices(sp, g):
    """Pose dict -> (body R, t), [(wheel R, t) x4: FR FL RR RL]."""
    wb = sp['axles'][0] - sp['axles'][1]
    R0 = Rz(g['yaw'] - math.pi / 2)
    pw = math.asin(np.clip((g['zf'] - g['zr']) / wb, -.5, .5))
    pb = pw + (g['hF'] - g['hR']) / wb + g['pit']
    c = np.array([g['x'], g['y'], (g['zf'] + g['zr']) / 2])
    Rb = R0 @ Rx(pb) @ Ry(g['roll'])
    tb = c + np.array([0, 0, (g['hF'] + g['hR']) / 2])
    Rw = R0 @ Rx(pw)
    W = []
    for ax, st, sn, h in ((sp['axles'][0], g['steer'], g['spinF'], g['hF']), (sp['axles'][1], 0., g['spinR'], g['hR'])):
        for sd in (1, -1):
            p = c + Rw @ np.array([sd * sp['track'], ax, sp['wheel_r']])
            W.append((Rw @ Rz(st) @ Rx(-sn) @ (np.eye(3) if sd > 0 else Rz(math.pi)), p))
    return (Rb, tb), W


REST = dict(zf=0., zr=0., hF=0., hR=0., roll=0., pit=0., steer=0., spinF=0., spinR=0.)


# ------------------------------------------------------------------ traffic
class Mover:
    """Traffic vehicle on a gentle path x(y) at a given speed; dirn +1 north, -1 south."""

    def __init__(self, kind, shot, t0, y0, v, xs, dirn=1, yaw_off=None, brake=None, color=None):
        self.kind, self.shot, self.t0, self.y0, self.v, self.dirn = kind, shot, t0, y0, v, dirn
        if np.isscalar(xs):
            self.fx = lambda t: xs
        else:
            f = PchipInterpolator([a for a, _ in xs], [b for _, b in xs])
            lo, hi = xs[0][0], xs[-1][0]
            self.fx = lambda t: float(f(np.clip(t, lo, hi)))
        self.color = color

    def pose(self, t):
        y = self.y0 + self.dirn * self.v * (t - self.t0)
        x, x2 = self.fx(t - .04), self.fx(t + .04)
        yaw = math.atan2(self.dirn * self.v * .08 + 1e-6 * self.dirn, (x2 - x))
        lat = (self.fx(t + .1) - 2 * self.fx(t) + self.fx(t - .1)) / .01
        roll = float(np.clip(lat / G * math.radians(4) * self.dirn, -.06, .06))
        return dict(x=self.fx(t), y=y, yaw=yaw, zf=0., zr=0., hF=0., hR=0., roll=roll, pit=0., steer=0.,
                    spinF=self.v * t / .335, spinR=self.v * t / .335, V=self.v)


def build(cfg, specs):
    """Everything that moves. specs: vehicle kind -> spec dict (dims only)."""
    cuts = cfg['CAM_CUTS']
    D = cfg['DRIFT_ANGLE']
    A = Car('muscle', specs['muscle'], {
        1: dict(t0=cuts[0], t1=cuts[1], v=[(-1, 21), (.2, 23.6), (1.0, 25.6), (1.25, 25.2), (1.7, 23.4), (2.2, 23.6), (3.1, 26.4), (3.7, 27.2)],
                way=[(1.5, -60), (1.4, -48), (1.35, -34), (1.6, -22), (3.4, -8), (4.7, 6), (4.4, 18), (2.9, 32), (2.2, 46), (2.2, 70)]),
        2: dict(t0=cuts[1], t1=cuts[2], v=[(3, 19), (3.9, 17.5), (4.7, 12.6), (5.5, 11.4), (6.1, 13.8), (7.2, 19.5)],
                way=[(-37, 97.4), (-26, 97.2), (-17.5, 97.3), (-11.5, 99.2), (-7.3, 103.0), (-4.7, 108.2), (-3.0, 114.5), (-1.2, 122), (.8, 134), (1.5, 150)],
                slip=[(3.0, 0), (4.05, 0), (4.5, .30 * D), (5.05, .92 * D), (5.5, D), (5.95, .72 * D), (6.4, .12 * D), (6.75, -.17 * D), (7.1, .02 * D)]),
        3: dict(t0=cuts[2], t1=cuts[3], v=[(6.5, 20), (7.3, 21), (8.0, 22.5), (8.35, 22), (8.85, 18.4), (9.3, 18.6), (10.0, 21.5), (11.2, 23)],
                way=[(1.5, 114), (1.5, 124), (.7, 136), (-.10, 148), (.35, 157), (2.4, 168), (3.95, 179), (3.7, 189), (2.7, 199), (2.45, 210), (2.5, 230)],
                slip=[(7, 0), (8.3, 3), (9.2, -9), (9.9, -4), (10.3, 9), (10.9, 3), (11.2, 0)]),
        4: dict(t0=cuts[3], t1=cuts[4], v=[(10.8, 24.5), (11.9, 26), (13.1, 26), (13.5, 24.5), (15.2, 29)],
                way=[(2.9, 191.4), (2.55, 200), (2.5, 212), (2.5, 230), (2.5, 250), (2.2, 275), (2.0, 320)],
                jump=dict(vz_f=4.75, vz_r=4.05)),
    }, cfg)
    B = Car('interceptor', specs['interceptor'], {
        1: dict(t0=cuts[0], t1=cuts[1], v=[(-1, 22), (.4, 25.4), (1.3, 26.0), (1.7, 25.2), (2.1, 23.2), (2.6, 23.8), (3.3, 26.6), (3.7, 27.)],
                way=[(2.3, -68.6), (2.0, -56), (1.5, -42), (1.5, -29), (2.7, -16), (4.6, -2), (4.6, 10), (2.9, 24), (.9, 37), (.6, 62)]),
        2: dict(t0=cuts[1], t1=cuts[2], v=[(3, 19), (4.2, 18.5), (5.2, 14), (6.0, 12.6), (6.6, 14), (7.3, 18)],
                way=[(-49, 97.0), (-36, 96.8), (-22, 96.3), (-13.5, 97.4), (-7.8, 100.4), (-3.6, 105.2), (-1.2, 111.5), (.2, 119), (1.2, 131), (1.6, 150)],
                slip=[(3, 0), (4.8, 0), (5.3, .35 * D), (5.9, .85 * D), (6.3, .80 * D), (6.8, .32 * D), (7.2, -.05 * D)]),
        3: dict(t0=cuts[2], t1=cuts[3], v=[(6.5, 20.3), (8.2, 22.), (8.6, 21.5), (9.1, 18.2), (9.6, 18.8), (10.3, 21.3), (11.2, 22.4)],
                way=[(3.3, 106.9), (3.3, 116), (2.6, 128), (1.45, 141), (1.35, 152), (2.5, 165), (3.95, 177), (4.05, 186), (3.2, 197), (2.7, 210), (2.6, 230)],
                slip=[(7, 0), (8.6, 2), (9.6, -8), (10.3, -3), (10.8, 8), (11.2, 4)]),
        4: dict(t0=cuts[3], t1=cuts[4], v=[(10.8, 23), (12.6, 25.2), (13.8, 25), (14.2, 23.8), (15.2, 28)],
                way=[(3.0, 170.6), (3.0, 182), (2.8, 192), (2.6, 205), (2.5, 217), (2.5, 230), (2.3, 250), (2.3, 280), (2.2, 320)],
                jump=dict(vz_f=4.35, vz_r=3.75)),
    }, cfg)
    T = [  # shot-local moving traffic
        Mover('taxi', 1, 0, -37.0, 7.5, 4.75), Mover('taxi', 1, 0, -13.5, 7.0, [(0, 1.5), (1.6, 1.5), (2.4, .95), (3.4, .9)]),
        Mover('taxi', 1, 0, 52, 9.0, -4.6, -1), Mover('sedan', 1, 0, 74, 9.5, -1.75, -1, color=(.16, .02, .02, 1)),
        Mover('taxi', 1, 0, -96, 8, -4.5, -1), Mover('taxi', 1, 0, -92, 13., 4.6), Mover('suv', 1, 0, -108, 11., 1.6),
        Mover('taxi', 1, 0, 70, 6.5, 4.7), Mover('van', 1, 0, -82, 9, -1.7, -1),
        Mover('taxi', 2, 3.5, 150, 3, -4.5, -1), Mover('taxi', 2, 3.5, 62, 5.0, 4.5), Mover('sedan', 2, 3.5, 71, 4.6, 1.6, color=(.30, .31, .33, 1)),
        Mover('suv', 2, 3.5, 74, 7, -1.7, -1), Mover('taxi', 2, 3.5, 46, 6, 1.6),
        Mover('taxi', 3, 7., 174, 7.5, [(7, -1.7), (7.9, -1.7), (8.7, -3.6), (9.6, -4.3)], -1),
        Mover('taxi', 3, 7., 164.5, 6.2, [(7, 1.4), (8.6, 1.4), (9.3, .75), (10.3, -.6), (11, -1.5)]),
        Mover('taxi', 3, 7., 141.2, .02, 4.2), Mover('sedan', 3, 7., 184, 6, -4.6, -1, color=(.05, .08, .16, 1)),
        Mover('taxi', 3, 7., 262, 6, -4.4, -1), Mover('taxi', 3, 7., 286, 8, -1.6, -1),
        Mover('taxi', 4, 11., 262, 1.4, -4.6, -1), Mover('suv', 4, 11., 330, 9, -2.2, -1), Mover('taxi', 4, 11., 158, 5, 4.7),
        Mover('taxi', 4, 11., 150, 6, -4.6, -1),
    ]
    for m in T:
        m.sp = specs[m.kind]
    return A, B, T


def parked(rng=None):
    """Curb-side vehicles along the avenue plus the stalled delivery truck: (kind, x, y, heading, colour)."""
    r = np.random.default_rng(11)
    cols = [(.012, .013, .016, 1), (.30, .31, .33, 1), (.45, .45, .44, 1), (.05, .07, .13, 1), (.13, .018, .016, 1), (.02, .05, .04, 1), (.10, .10, .11, 1)]
    out = []
    for sd in (-1, 1):
        y = -232.
        while y < 262:
            kind = r.choice(['sedan', 'taxi', 'suv', 'sedan', 'van', 'taxi', 'suv'])
            L = 6.6 if kind != 'van' else 7.2
            blocked = (abs(y - BROOME) < 15.5 or abs(y - ELIZ) < 16.5 or 224 < y < 256 or (sd < 0 and 190 < y < 230) or
                       (sd > 0 and 204 < y < 224) or r.random() < .10)
            if not blocked:
                h = math.pi / 2 if sd > 0 else -math.pi / 2
                out.append((str(kind), sd * 6.92 + r.normal(0, .05), y, h + r.normal(0, .012), cols[r.integers(len(cols))] if kind in ('sedan', 'suv') else None))
            y += L
    out.append(('truck', 4.05, 151.5, math.pi / 2 + .035, None))            # stalled, double parked
    for x, h in ((-38, 0.), (-45., 0.), (22, 0.), (30, 0.), (39, 0.)):   # Elizabeth St curbs
        out.append((str(r.choice(['sedan', 'taxi', 'suv'])), x, 94.6 + .0, h, cols[r.integers(len(cols))]))
        out.append((str(r.choice(['sedan', 'suv', 'sedan'])), x + (4 if x < 0 else -2), 105.4, math.pi, cols[r.integers(len(cols))]))
    for x in (24, 33, -30, -39):
        out.append((str(r.choice(['sedan', 'taxi', 'suv'])), x, 5.4, math.pi, cols[r.integers(len(cols))]))
    return out


# ------------------------------------------------------------------ cones
CONE_PTS = np.array([(x, y, 0.) for x in (-.19, 0, .19) for y in (-.19, 0, .19)] + [(.10 * a, .10 * b, .28) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))] +
                    [(.05 * a, .05 * b, .50) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))] + [(0, 0, .71)])


def cone_depth(sp, Rb, tb, P):
    """Deepest cone point inside a car body (profile = width, hood and greenhouse curves) -> depth, outward normal, point."""
    q = (P - tb) @ Rb
    e0, e1 = sp['ends']
    k = (q[:, 1] > e0) & (q[:, 1] < e1)
    if not k.any():
        return 0., None, None
    x, y, z = q.T
    w = np.interp(y, *zip(*sp['W']))
    if 'H' in sp:
        top = np.interp(y, *zip(*sp['H']))
        top = np.where(np.abs(x) < sp['xb'] - .08, np.maximum(top, np.interp(y, *zip(*sp['G']), left=0., right=0.)), top)
    else:
        top = np.full(len(y), 2.3 if sp['ends'][0] > -3 else 3.2)
    D = np.stack([top - z, w - np.abs(x), e1 - y, y - e0], 1)
    d = np.where(k & (D[:, 1] > 0) & (z > -.1), D.min(1), 0.)
    i = int(np.argmax(d))
    if d[i] <= 0:
        return 0., None, None
    n = [np.array([0, 0, 1.]), np.array([1. if x[i] > 0 else -1., 0, 0]), np.array([0, 1., 0]), np.array([0, -1., 0])][int(np.argmin(D[i]))]
    return float(d[i]), Rb @ n, P[i]


class Cone:
    """Struck cone: rests until a hero car's box reaches it, then tumbles (ballistic + bounces + rolling friction)."""

    def __init__(self, x, y, shot, movers, specs, rng, fixed=()):
        self.fixed = fixed
        self.shot, self.p0 = shot, np.array([x, y, 0.])
        self.t_hit, self.track = None, None
        for car in movers:
            if shot not in car.tr:
                continue
            d, sp = car.tr[shot], car.sp
            c, s = np.cos(d['yaw']), np.sin(d['yaw'])
            dx, dy = x - d['x'], y - d['y']
            fwd, lat = dx * c + dy * s, -dx * s + dy * c
            hit = (fwd < sp['ends'][1] + .12) & (fwd > sp['ends'][0]) & (np.abs(lat) < sp['W'][len(sp['W']) // 2][1] + .16) & ~d['air']
            if hit.any():
                i = int(np.argmax(hit))
                if self.t_hit is None or d['T'][i] < self.t_hit:
                    self.t_hit = d['T'][i]
                    side = -1 if lat[i] < 0 else 1
                    self.v = np.array([d['V'][i] * c[i], d['V'][i] * s[i], 0]) * rng.uniform(.55, .95) + \
                        np.array([-s[i], c[i], 0]) * side * rng.uniform(1.5, 5.5) + np.array([0, 0, rng.uniform(2.5, 6.5)])
                    self.w = rng.normal(size=3) * 9
        if self.t_hit is not None:
            self.run([m for m in movers if shot in m.tr])

    def run(self, movers):
        dt = 1 / 120
        p, v, w = self.p0.copy() + [0, 0, .02], self.v.copy(), self.w.copy()
        R = np.eye(3)
        out = []
        for i in range(int(5 / dt)):
            v[2] -= G * dt
            p = p + v * dt
            th = np.linalg.norm(w) * dt
            if th > 1e-7:
                a = w / np.linalg.norm(w)
                K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
                R = (np.eye(3) + math.sin(th) * K + (1 - math.cos(th)) * K @ K) @ R
            ext = np.array([.19, .19, 0]), .71
            low = min((p + R @ q)[2] for q in ([.19, .19, 0], [-.19, .19, 0], [.19, -.19, 0], [-.19, -.19, 0], [0, 0, .71]))
            if low < 0:
                p[2] -= low
                if v[2] < 0:
                    v[2] = -v[2] * .38 if v[2] < -.6 else 0
                v[:2] *= .955 if v[2] == 0 else .86
                w = w * (.93 if v[2] == 0 else .75) + np.cross([0, 0, 1.], v) * .06
                if v[2] == 0:                                                 # topple flat
                    axis = R @ np.array([0, 0, 1.])
                    if abs(axis[2]) > .30:
                        q = np.cross(axis, [0, 0, -1.]) if axis[2] > 0 else np.cross(axis, [0, 0, 1.])
                        w += q * 1.2
            t = self.t_hit + (i + 1) * dt
            near = [(sp, Rb, tb, None) for sp, (Rb, tb) in self.fixed if abs(tb[0] - p[0]) + abs(tb[1] - p[1]) < 6]
            for car in movers:
                g = car.pose(self.shot, t)
                if t <= car.tr[self.shot]['T'][-1] and abs(g['x'] - p[0]) + abs(g['y'] - p[1]) < 5:
                    near.append((car.sp, *car_matrices(car.sp, g)[0], car))
            for sp, Rb, tb, car in near:                                      # glance off the bodywork
                for _ in range(3):
                    dep, n, at = cone_depth(sp, Rb, tb, CONE_PTS @ R.T + p)
                    if dep <= 0:
                        break
                    vc = np.zeros(3)
                    if car:
                        (R1, t1), _ = car_matrices(sp, car.pose(self.shot, t - .02))
                        vc = (at - (t1 + R1 @ (Rb.T @ (at - tb)))) / .02
                    p = p + n * (dep + .004)
                    rel = v - vc; vn = float(rel @ n)
                    if vn < 0:
                        v = v - 1.35 * vn * n - .10 * (rel - vn * n)
                        w = w * .8 + np.cross(at - p, n) * min(-vn, 6.) * 3.
            out.append((p.copy(), R.copy()))
        self.track = out

    def pose(self, t):
        if self.t_hit is None or t <= self.t_hit:
            return np.eye(3), self.p0
        f = (t - self.t_hit) * 120
        i = min(int(f), len(self.track) - 2)
        a = min(f - i, 1.)
        p = self.track[i][0] * (1 - a) + self.track[i + 1][0] * a
        return self.track[i + 1 if a > .5 else i][1], p


# construction furniture around the plate: barricades (x, y, heading) and drums
BARRICADES = ((-6.4, 193.6, .12), (-4.2, 194.6, .15), (-2.0, 196.2, .3), (-1.4, 199.6, 1.45), (-1.7, 203.6, 1.52), (-1.9, 207.8, 1.6), (5.9, 214.2, 1.5), (5.9, 219.4, 1.62), (6.4, 209.6, 1.2), (-6.9, 222.6, .9))
BARRELS = ((-1.45, 201.6), (-1.7, 205.7), (-1.95, 210.4), (5.6, 211.8), (5.7, 216.8), (5.7, 222.4))
CONES = {1: [], 2: [(-6.6, 104.9), (-6.0, 106.3), (-5.9, 107.9), (-6.3, 109.4), (-6.7, 110.9), (1.6, 113.2), (2.6, 110.9), (3.9, 109.6), (5.3, 109.2), (6.6, 109.3)],
         3: [(-4.7, 189.8), (-3.0, 191.0), (-1.4, 192.2), (0., 193.4), (1.15, 194.6), (1.75, 196.0), (1.72, 197.4), (1.60, 198.9), (1.45, 200.6), (1.2, 202.6), (1.0, 205.), (.9, 208.)],
         4: [(.55, 199.), (.45, 202.), (.40, 205), (.35, 208), (.30, 211), (.25, 214.), (4.9, 211.), (5.0, 214.), (5.0, 217.4)]}


def cones(A, B, specs):
    r = np.random.default_rng(5)
    fixed = [(specs[k], car_matrices(specs[k], REST | dict(x=x, y=y, yaw=h))[0]) for k, x, y, h, _ in parked()]
    return [Cone(x, y, s, (A, B), specs, r, fixed) for s, L in CONES.items() for x, y in L]


def cone_hidden(c, A, B, cfg, traffic=()):
    """Shots in which a cone is struck from the set: left over from another shot and on that shot's racing line or
    lens path, or (its own shot) tumbling right into the lens."""
    out = set()
    for s in range(1, 5):
        for t in np.arange(cfg['CAM_CUTS'][s - 1], cfg['CAM_CUTS'][s], 1 / 60):
            q = c.pose(t)[1]
            p = camera(A, B, cfg, t, s)[0]
            if np.linalg.norm(q - p) < (2.4 if s == c.shot else 5.5):
                out.add(s)
            if s != c.shot:
                for g, sp in [(A.pose(s, t), A.sp), (B.pose(s, t), B.sp)] + [(m.pose(t), m.sp) for m in traffic if m.shot == s]:
                    dx, dy = q[0] - g['x'], q[1] - g['y']
                    ca, sa = math.cos(g['yaw']), math.sin(g['yaw'])
                    f, l = dx * ca + dy * sa, -dx * sa + dy * ca
                    if sp['ends'][0] - .4 < f < sp['ends'][1] + .4 and abs(l) < max(v for _, v in sp['W']) + .35:
                        out.add(s)
            if s in out:
                break
    return out


# ------------------------------------------------------------------ cameras
def noise1(t, seed, f):
    """Band-limited handheld noise, roughly +-1."""
    r = np.random.default_rng(seed)
    ph, am, fr = r.uniform(0, 2 * math.pi, 7), r.uniform(.4, 1, 7), f * r.uniform(.45, 1.9, 7)
    return float(np.sum(am * np.sin(2 * math.pi * fr * t + ph)) / am.sum() * 1.8)


def keyed(tab, t):
    tab = np.array(tab, float)
    f = PchipInterpolator(tab[:, 0], tab[:, 1:], axis=0)
    return f(np.clip(t, tab[0, 0], tab[-1, 0]))


def camera(A, B, cfg, t, shot):
    """-> position, look-at target, roll(rad), focal length (mm, 36 mm back)."""
    a, b = A.pose(shot, t), B.pose(shot, t)
    sh = cfg['CAM_SHAKE']
    if shot == 1:       # CAM 4 -> CAM 1: low tailgate, then slings past both cars to the front three-quarter
        k = keyed([(0, -1.0, -15.6, .60), (.7, -1.5, -13.6, .56), (1.35, -2.2, -10.4, .55), (2.0, -2.4, -5.6, .55), (2.6, -1.9, 1.6, .55), (3.1, -.5, 6.0, .50), (3.6, .35, 8.0, .46)], t)
        p = np.array([k[0], a['y'] + k[1], k[2]])
        w = smooth(.2, 1.3, t)
        m = keyed([(0, .40), (1.0, .38), (2., .34), (2.7, .30), (3.5, .30)], t)[0]
        tgt = np.array([a['x'] * (1 - m) + b['x'] * m, a['y'] * (1 - m) + b['y'] * m, .82])
        f = keyed([(0, 27), (2, 23), (3.5, 27)], t)[0]
        roll = -.018 * a['a_lat'] / G
        amp = 1.0
    elif shot == 2:     # CAM 2: third-floor fire escape on the north-east corner, panning down with the slide
        p = np.array([11.65, 117.45, 12.15])
        ca = np.array([a['x'], a['y'], .5]); cb = np.array([b['x'], b['y'], .5])
        m = keyed([(3.5, .30), (4.6, .24), (5.5, .26), (6.3, .42), (7., .55)], t)[0]
        tgt = ca * (1 - m) + cb * m
        tgt = tgt + np.array([0, 0, keyed([(3.5, 2.2), (5, .6), (7., .6)], t)[0]])
        f = keyed([(3.5, 36), (4.9, 46), (5.8, 43), (6.4, 34), (7., 27)], t)[0]
        roll = .012 * math.sin(t * 1.3)
        amp = .30
    elif shot == 3:     # CAM 1/3: street-level chase behind the interceptor's left quarter
        y = b['y'] - keyed([(7, 7.4), (8.4, 7.0), (9.6, 7.2), (11, 6.6)], t)[0]
        x = keyed([(95, .6), (112, .4), (128, -.7), (144, -1.9), (153, -1.6), (163, -.4), (172, .9), (182, 1.3), (190, 1.0), (200, .6)], y)[0]
        p = np.array([x, y, keyed([(7, .55), (9.2, .62), (9.9, .85), (11, .55)], t)[0]])
        m = .30
        tgt = np.array([a['x'] * (1 - m) + b['x'] * m, a['y'] * (1 - m) + b['y'] * m, .95])
        f = keyed([(7, 29), (8.8, 28), (9.8, 30), (11, 29)], t)[0]
        roll = -.022 * b['a_lat'] / G
        amp = 1.15
    else:               # hero low beside the plate, whips north with the landing and lifts to reveal the bridge
        p = keyed([(11, -4.1, 224.6, .42), (12.9, -4.1, 224.7, .45), (13.6, -3.9, 225.6, .62), (14.3, -2.9, 231.0, 1.2), (15.2, -1.2, 243., 2.2)], t)
        az = keyed([(11.0, 156.), (11.7, 150.), (12.05, 134.), (12.32, 100.), (12.60, 65.), (12.90, 50.), (13.2, 43.), (13.55, 33.), (14.0, 19.), (15.0, 8.5)], t)[0]
        el = keyed([(11, 1.6), (11.5, 1.9), (11.9, 3.5), (12.3, 9.), (12.7, 3.0), (13.3, 4.5), (13.7, 3.0), (15, 4.4)], t)[0]
        a_, e_ = math.radians(az), math.radians(el)
        tgt = p + 10 * np.array([math.sin(a_) * math.cos(e_), math.cos(a_) * math.cos(e_), math.sin(e_)])
        f = keyed([(11, 47), (11.5, 39), (11.95, 25), (12.5, 20.5), (13.1, 21.5), (13.5, 24), (14.2, 30), (15, 40)], t)[0]
        roll = 0.
        amp = .45
        for c in (A, B):                                                     # landing thump
            dt = t - c.t_land_f
            if dt > 0:
                amp += 3.2 * math.exp(-dt * 7)
            dt = t - c.t_launch_f
            if dt > 0:
                amp += 1.4 * math.exp(-dt * 9)
    amp *= sh
    d = np.linalg.norm(tgt - p)
    j = np.array([noise1(t, 10 + shot, 5.5), noise1(t, 20 + shot, 5.5), noise1(t, 30 + shot, 7.5)])
    p = p + j * np.array([.010, .010, .012]) * amp
    lo = np.array([noise1(t, 40 + shot, 1.1), noise1(t, 50 + shot, 1.1), noise1(t, 60 + shot, 1.3)])
    hi = np.array([noise1(t, 70 + shot, 8.), noise1(t, 80 + shot, 8.), noise1(t, 90 + shot, 9.)])
    tgt = tgt + (lo * .010 + hi * .0035) * d * amp
    roll += (noise1(t, 15 + shot, 1.0) * .006 + noise1(t, 25 + shot, 7) * .0022) * amp
    return p, tgt, roll, f


def cam_matrix(p, tgt, roll):
    d = tgt - p; d = d / np.linalg.norm(d)
    r = np.cross(d, [0, 0, 1.]); r /= np.linalg.norm(r)
    u = np.cross(r, d)
    c, s = math.cos(roll), math.sin(roll)
    r2, u2 = r * c + u * s, -r * s + u * c
    return np.stack([r2, u2, -d], 1)                                         # camera looks down -Z


def shot_at(cfg, t):
    c = cfg['CAM_CUTS']
    return int(min(np.searchsorted(c, t + 1e-6, side='right'), 4))
