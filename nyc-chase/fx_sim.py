"""Particle emission tied to the vehicle sim: tyre smoke, exhaust, manhole steam, sparks. Deterministic per frame."""
import math
import numpy as np
import choreo as C

SUN = C.SUN / np.linalg.norm(C.SUN)


def smoothn(x, a, b):
    return np.clip((x - a) / (b - a), 0, 1)


def spark_events(A, B, cfg):
    """[(shot, car, t0, t1, local xy(z) of contact, rate/s, speed scale, upward)]"""
    e = []
    e.append((2, A, 5.02, 5.62, (-.86, 1.75, .20), 1500, .75, 2.8))                       # apex kerb / sill
    e.append((2, A, 5.30, 5.95, (-.90, -1.2, .16), 900, .7, 2.2))
    e.append((2, B, 5.80, 6.35, (-.84, 1.5, .18), 1000, .75, 2.4))
    e.append((1, A, 2.62, 2.86, (.93, .9, .35), 700, .8, 1.6)); e.append((1, B, 1.02, 1.22, (0, 1.9, .10), 600, .8, 1.4))
    e.append((3, A, 8.86, 9.10, (0, 1.9, .14), 900, .85, 1.8)); e.append((3, B, 9.12, 9.40, (0, 1.9, .12), 900, .85, 1.8))
    e.append((3, A, 10.12, 10.45, (-.95, .6, .30), 900, .8, 2.0))
    for c in (A, B):
        k = 1. if c is A else .75
        t = c.t_launch_f
        e.append((4, c, t - .10, t + .06, (0, 2.0, .10), 5200 * k, .80, 3.4))             # chin hits the plate
        e.append((4, c, t - .02, t + .17, (0, -.4, .10), 5200 * k, .75, 3.0))             # floorpan drags over the edge
        e.append((4, c, t + .10, t + .22, (0, -2.0, .12), 3000 * k, .7, 2.6))
        l = min(c.t_land_f, c.t_land_r)
        e.append((4, c, l - .01, l + .14, (0, -1.9, .06), 2600 * k, .85, 2.4)); e.append((4, c, l + .03, l + .20, (0, 1.9, .06), 1900 * k, .85, 2.2))
    return e


def contact(car, shot, t, loc):
    g = car.pose(shot, t)
    (R, p), _ = C.car_matrices(car.sp, g)
    q = p + R @ np.array(loc)
    v = g['V'] * np.array([math.cos(g['yaw'] - g['beta']), math.sin(g['yaw'] - g['beta']), 0])
    return q, v, R


def spark_glow(A, B, cfg, T, S):
    out = []
    for c in (A, B):
        P, E = np.zeros((len(T), 3)) + [0, 0, -50], np.zeros(len(T))
        for sh, car, t0, t1, loc, rate, *_ in spark_events(A, B, cfg):
            if car is not c:
                continue
            for i, (t, s) in enumerate(zip(T, S)):
                if s == sh and t0 <= t <= t1 + .12:
                    q, _, _ = contact(car, sh, t, loc)
                    k = min(1, (t - t0) / .02 + .2) * (1 if t < t1 else 1 - (t - t1) / .12)
                    e = 260 * (rate / 4000) ** .6 * k * (.7 + .3 * math.sin(t * 190) * math.sin(t * 77)) * min(cfg['SPARK_COUNT'], 2)
                    if e > E[i]:
                        E[i] = e; P[i] = q + [0, 0, .12]
        out.append((P, E))
    return out


class Sparks:
    """All sparks pre-integrated: ballistic, drag, one or two bounces."""

    def __init__(self, A, B, cfg):
        r = np.random.default_rng(404)
        self.items = {1: [], 2: [], 3: [], 4: []}
        for sh, car, t0, t1, loc, rate, sp, up in spark_events(A, B, cfg):
            n = int(rate * (t1 - t0) * cfg['SPARK_COUNT'])
            for t in r.uniform(t0, t1, n):
                q, v, R = contact(car, sh, t, np.array(loc) + r.normal(size=3) * [.28 if loc[0] == 0 else .05, .10, .02])
                q[2] = max(q[2], .02)
                d = r.normal(size=3) * [2.0, 2.0, 1.2]
                vel = v * sp * r.uniform(.45, 1.0) + d + [0, 0, abs(r.normal(0, up))]
                self.items[sh].append((t, r.uniform(.12, .75) * (1.25 if sh == 4 else 1.), q, vel, r.uniform(.4, 1.) ** 2, r.uniform(.6, 1.6)))

    @staticmethod
    def pos(q, v, a):
        """Position after `a` seconds with drag k and up to two bounces."""
        k = 1.4
        p, v = q.copy(), v.copy()
        dt = 1 / 240
        while a > 1e-6:
            h = min(dt, a)
            v[2] -= 9.81 * h; v *= 1 - k * h
            p = p + v * h
            if p[2] < .012 and v[2] < 0:
                p[2] = .012; v[2] *= -.42; v[:2] *= .72
            a -= h
        return p

    def frame(self, shot, t, sh):
        """Segments over the shutter: x0..z0, x1..z1, intensity, temperature."""
        out = []
        for tb, life, q, v, br, wd in self.items[shot]:
            a0, a1 = t - tb, t + sh - tb
            if a1 <= 0 or a0 >= life:
                continue
            a0 = max(a0, 0)
            p0 = self.pos(q, v, a0); p1 = self.pos(q, v, a1) if a1 - a0 > 0 else p0
            k = 1 - a0 / life
            out.append((*p0, *p1, br * (k ** .7) * 1., k, wd))
        return np.array(out, np.float32).reshape(-1, 9)


class Smoke:
    """Puff system. Each puff: birth, position integrated with drag + curl-ish turbulence + buoyancy, growing radius."""

    def __init__(self, A, B, cfg):
        self.cfg = cfg
        r = np.random.default_rng(99)
        self.P = {}
        FPS = cfg['FPS']
        for shot in (1, 2, 3, 4):
            t0, t1 = cfg['CAM_CUTS'][shot - 1], cfg['CAM_CUTS'][shot]
            L = []
            for car in (A, B):
                for t in np.arange(t0 - .45, t1 + .05, 1 / 90):
                    g = car.pose(shot, t)
                    _, W = C.car_matrices(car.sp, g)
                    slip = abs(g['beta'])
                    drift = smoothn(slip, .10, .42)
                    brake = smoothn(-g['a_lon'], 5., 10.)
                    burn = smoothn(g['a_lon'], 3.5, 7.) * .4
                    vel = g['V'] * np.array([math.cos(g['yaw'] - g['beta']), math.sin(g['yaw'] - g['beta']), 0])
                    side = np.array([math.cos(g['yaw']), math.sin(g['yaw']), 0])
                    for wi in range(4):
                        rear = wi > 1
                        s = drift * (1. if rear else .22) + brake * (.08 if rear else .12) + (burn * .3 if rear else 0) + (.05 if rear else 0)
                        land = 0.
                        if shot == 4:
                            dt = t - (car.t_land_r if rear else car.t_land_f)
                            land = .11 * max(0, 1 - dt / .30) if dt > 0 else 0.
                            s = 0 if g['air'] else s + land
                        s *= cfg['SMOKE_DENSITY'] * {1: 1., 2: .72, 3: .45, 4: .65}[shot]
                        if s < .03 or r.random() > min(1, .35 + s):
                            continue
                        p = W[wi][1] - [0, 0, car.sp['wheel_r'] - .10] - side * .25 + r.normal(size=3) * [.10, .10, .04]
                        v = vel * r.uniform(.10, .34) - side * r.uniform(.5, 3.2) + r.normal(size=3) * [.8, .8, .35] + [0, 0, r.uniform(.2, 1.1)]
                        L.append((t, *p, *v, .20 + .10 * r.random(), s * r.uniform(.6, 1.3), r.uniform(1.6, 3.6), r.random() * 100, 0.))
                    if r.random() < .5:                                                 # exhaust haze
                        (R, q), _ = C.car_matrices(car.sp, g)
                        for sx in (-.5, .5):
                            p = q + R @ np.array([sx, car.sp['ends'][0] - .05, .25])
                            L.append((t, *p, *(vel * .25 + r.normal(size=3) * .4), .10, .10, r.uniform(.5, .9), r.random() * 100, 0.))
                if shot == 4:                                                           # dust off the plate and trench lip
                    for k in range(46):
                        t = car.t_launch_f + r.uniform(-.05, .2)
                        L.append((t, C.PLATE['x'] + r.uniform(-1.5, 1.5), C.PLATE['y1'] + r.uniform(-.6, .5), .12, *(r.normal(size=3) * [1.4, 2.6, .8] + [0, 3.5, .9]), .26, .20 * cfg['SMOKE_DENSITY'], r.uniform(.9, 1.8), r.random() * 100, .35))
            P = np.array(L)
            # manhole steam: long pre-roll so columns are established at the cut
            S = []
            cam_y = {1: (-70, 75), 2: (80, 130), 3: (105, 232), 4: (195, 275)}[shot]
            src = [(m, 1.) for m in STEAM if cam_y[0] < m[1] < cam_y[1]]
            for (x, y, str_), _ in src:
                for t in np.arange(t0 - 4.5, t1, 1 / 16.):
                    S.append((t, x + r.normal(0, .14), y + r.normal(0, .14), .05, r.normal(.45, .14), r.normal(-.15, .14), r.uniform(1.0, 1.7), .20, .26 * str_ * cfg['STEAM_DENSITY'] * r.uniform(.6, 1.3), r.uniform(2.6, 4.4), r.random() * 100, 1.))
            self.P[shot] = np.vstack([P, np.array(S)]) if S else P
        self.cars = (A, B)

    def frame(self, shot, t, cam=None):
        """-> x y z radius density seed kind age"""
        P = self.P[shot]
        a = t - P[:, 0]
        k = (a > 0) & (a < P[:, 9])
        P, a = P[k], a[k]
        life = P[:, 9]; steam = P[:, 11] > .9; u = a / life
        drag = np.where(steam, .55, 2.6)
        s = (1 - np.exp(-drag * a)) / drag
        x = P[:, 1:4] + P[:, 4:7] * s[:, None]
        sd = P[:, 10]
        # drifting eddies + breeze from the west, buoyant rise
        w = np.where(steam, .9, .55)
        x[:, 0] += w * a * .55 + .30 * a * np.sin(sd * 7.1 + a * 1.9) + .12 * a * np.sin(sd * 3 + x[:, 1] * 1.4)
        x[:, 1] += .30 * a * np.sin(sd * 5.3 + a * 1.6 + 1) - .1 * a
        x[:, 2] += np.where(steam, .55 * a, .42 * a) + .10 * a * np.sin(sd * 9.7 + a * 2.2)
        # car wakes drag nearby puffs along
        for car in self.cars:
            for lag in (.06, .16, .28):
                g = car.pose(shot, t - lag)
                d = np.hypot(x[:, 0] - g['x'], x[:, 1] - g['y'])
                f = np.exp(-(d / 1.5) ** 2) * np.exp(-np.clip(x[:, 2], 0, 9) / 1.4) * (a > lag)
                away = np.stack([x[:, 0] - g['x'], x[:, 1] - g['y']], 1) / np.maximum(d, .2)[:, None]
                x[:, :2] += away * (f * np.where(steam, .18, .5))[:, None]
        rad = P[:, 7] + np.where(steam, .34 * a + .05, .92 * a ** .62 * np.clip(.55 + P[:, 8] * .55, .5, 1.35))
        x[:, 2] = np.maximum(x[:, 2], rad * .42)
        den = P[:, 8] * np.where(steam, 1.5, 3.0) * (P[:, 7] / rad) ** np.where(steam, 1.25, 1.12) * np.clip(a / .05, 0, 1) * (1 - u) ** 1.25
        if cam is not None:                                                             # never let a puff swallow the lens
            den = den * smoothn(np.linalg.norm(x - cam, axis=1) - rad, .2, 3.2)
        return np.column_stack([x, rad, den, sd, P[:, 11], a]).astype(np.float32)


# (x, y, strength): blueprint puts the main vent just north of Elizabeth St
STEAM = [(-.5, 113.6, 1.1), (3.1, -31., .9), (1.2, 21., .8), (2.9, 63., 1.1), (-4.6, 96., .55), (-2.6, 163., 1.15), (.9, 176., .7), (6.4, 232.5, 1.15), (4.6, 247., .7), (-4.0, 205., .9), (2.0, 262., .8), (2.9, 140.5, .8)]
