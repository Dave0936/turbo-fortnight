"""Numeric clipping test: oriented-box overlap of every vehicle pair + camera clearance on every frame."""
import sys
import numpy as np
import choreo as C
from dims import SPECS
from settings import CONFIG


def obb(sp, g, pad=0.):
    w = max(v for _, v in sp['W']) + pad
    e0, e1 = sp['ends'][0] - pad, sp['ends'][1] + pad
    c, s = np.cos(g['yaw']), np.sin(g['yaw'])
    P = np.array([(e1, w), (e1, -w), (e0, -w), (e0, w)])
    return np.stack([g['x'] + P[:, 0] * c - P[:, 1] * s, g['y'] + P[:, 0] * s + P[:, 1] * c], 1)


def gap(P, Q):
    """SAT separation (negative = penetration depth)."""
    best = -1e9
    for X in (P, Q):
        for i in range(4):
            e = X[(i + 1) % 4] - X[i]
            n = np.array([e[1], -e[0]]) / np.hypot(*e)
            a, b = P @ n, Q @ n
            best = max(best, b.min() - a.max(), a.min() - b.max())
    return best


def run(verbose=True):
    A, B, T = C.build(CONFIG, SPECS)
    park = [(k, dict(x=x, y=y, yaw=h)) for k, x, y, h, _ in C.parked()]
    bad, near = [], {}
    for f in range(CONFIG['FRAMES']):
        t = f / CONFIG['FPS']
        s = C.shot_at(CONFIG, t)
        H = [('A', SPECS['muscle'], A.pose(s, t)), ('B', SPECS['interceptor'], B.pose(s, t))]
        M = [(f'{m.kind}#{i}', SPECS[m.kind], m.pose(t)) for i, m in enumerate(T) if m.shot == s]
        P = [(f'parked-{k}@{g["y"]:.0f}', SPECS[k], g) for k, g in park]
        mv = H + M
        for i, (n, sp, g) in enumerate(mv):
            q = obb(sp, g)
            for n2, sp2, g2 in mv[i + 1:] + P:
                if abs(g2['x'] - g['x']) + abs(g2['y'] - g['y']) > 14:
                    continue
                d = gap(q, obb(sp2, g2))
                k = (s, n, n2)
                if d < near.get(k, (9, 0))[0]:
                    near[k] = (d, t)
            for (x, y, h), (hw, hd) in [(b, (1.0, .30)) for b in C.BARRICADES] + [((x, y, 0.), (.30, .30)) for x, y in C.BARRELS]:
                if abs(x - g['x']) + abs(y - g['y']) < 8 and not (n in 'AB' and s == 4 and g['zf'] > .5):
                    e = np.array([np.cos(h), np.sin(h)]); o = np.array([-e[1], e[0]])
                    d = gap(q, np.array([x, y]) + np.array([e * hw + o * hd, e * hw - o * hd, -e * hw - o * hd, -e * hw + o * hd]))
                    if d < near.get((s, n, f'works@{x:.0f},{y:.0f}'), (9, 0))[0]:
                        near[(s, n, f'works@{x:.0f},{y:.0f}')] = (d, t)
            if n in 'AB' and s != 4 or (n in 'AB' and g['y'] < 200):
                if np.abs(q[:, 0]).max() > C.HALF and abs(g['y'] - C.ELIZ) > 9 and s != 2:
                    bad.append((t, n, 'over curb'))
        p, tgt, r, fl = C.camera(A, B, CONFIG, t, s)
        for n, sp, g in mv + P:
            if abs(g['x'] - p[0]) + abs(g['y'] - p[1]) < 9 and p[2] < 2.2:
                c = np.array([[p[0] - .01, p[1] - .01], [p[0] + .01, p[1] - .01], [p[0] + .01, p[1] + .01], [p[0] - .01, p[1] + .01]])
                d = gap(c, obb(sp, g))
                k = (s, 'CAM', n)
                if d < near.get(k, (9, 0))[0]:
                    near[k] = (d, t)
    boxes = [(n, SPECS[k], C.car_matrices(SPECS[k], C.REST | g)[0]) for (n, _, g), (k, _) in zip(P, park)]
    for i, c in enumerate(C.cones(A, B, SPECS)):                                       # cones against every body, every frame
        hid = C.cone_hidden(c, A, B, CONFIG, T)
        for f in range(CONFIG['FRAMES']):
            t = f / CONFIG['FPS']; s = C.shot_at(CONFIG, t)
            if s in hid:
                continue
            R, q = c.pose(t)
            Q = C.CONE_PTS @ R.T + q
            V = [('A', A.sp, C.car_matrices(A.sp, A.pose(s, t))[0]), ('B', B.sp, C.car_matrices(B.sp, B.pose(s, t))[0])]
            V += [(f'{m.kind}#{j}', SPECS[m.kind], C.car_matrices(SPECS[m.kind], m.pose(t))[0]) for j, m in enumerate(T) if m.shot == s] + boxes
            for n, sp, (Rb, tb) in V:
                if abs(tb[0] - q[0]) + abs(tb[1] - q[1]) < 7:
                    d = -C.cone_depth(sp, Rb, tb, Q)[0]
                    if d < near.get((s, n, f'cone{i}'), (9, 0))[0]:
                        near[(s, n, f'cone{i}')] = (d, t)
    hits = {k: v for k, v in near.items() if v[0] < (.25 if k[1] == 'CAM' else -.05 if k[2][:4] == 'cone' else .04)}
    if verbose:
        for k, v in sorted(near.items(), key=lambda kv: kv[1][0])[:14]:
            print(f'shot {k[0]}  {k[1]:>10} vs {k[2]:<18} min gap {v[0]:+.2f} m at t={v[1]:.2f}s')
        print('over-curb frames:', len(bad), bad[:3])
        print('A launch/land', round(A.t_launch_f, 2), round(A.t_land_r, 2), round(A.t_land_f, 2), ' B', round(B.t_launch_f, 2), round(B.t_land_r, 2), round(B.t_land_f, 2))
        for c in (A, B):
            for s, d in c.tr.items():
                k = (d['T'] >= CONFIG['CAM_CUTS'][s - 1]) & (d['T'] <= CONFIG['CAM_CUTS'][s])
                print(c.kind, s, 'y %.0f..%.0f' % (d['y'][k][0], d['y'][k][-1]), 'max lat g %.2f' % (np.abs(d['a_lat'][k]).max() / 9.81),
                      'slip %.0f' % np.degrees(np.abs(d['beta'][k]).max()), 'roll %.1f' % np.degrees(np.abs(d['roll'][k]).max()), 'pitch %.1f' % np.degrees(np.abs(d['pit'][k]).max()))
    print('CLIPPING:', 'none' if not hits and not bad else hits)
    return not hits and not bad


if __name__ == '__main__':
    sys.exit(0 if run() else 1)
