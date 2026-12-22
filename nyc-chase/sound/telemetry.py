"""Dump camera / car motion and event times from the film's own animation."""
import sys, json, numpy as np
from pathlib import Path
HERE = Path(__file__).resolve().parent; W = HERE / 'work'; W.mkdir(exist_ok=True)
sys.path.insert(0, str(HERE.parent))
import choreo as C, fx_sim as F
from dims import SPECS
from settings import CONFIG as cfg
A, B, T = C.build(cfg, SPECS); cuts = cfg['CAM_CUTS']; HZ = 120
t = np.arange(int(15 * HZ)) / HZ
shot = np.array([C.shot_at(cfg, x) for x in t])
out = dict(t=t, shot=shot)
cam = [C.camera(A, B, cfg, x, int(s)) for x, s in zip(t, shot)]
out['cam'] = np.array([c[0] for c in cam]); out['tgt'] = np.array([c[1] for c in cam])
for n, car in (('A', A), ('B', B)):
    g = [car.pose(int(s), x) for x, s in zip(t, shot)]
    for k in ('x', 'y', 'V', 'beta', 'a_lon', 'a_lat', 'yaw'): out[n + k] = np.array([q[k] for q in g])
    out[n + 'air'] = np.array([q['air'] for q in g])
np.savez(W / 'tel.npz', **out)
ev = []
for i, c in enumerate(C.cones(A, B, SPECS)):
    if c.t_hit is not None and cuts[c.shot - 1] <= c.t_hit < cuts[c.shot] and not C.cone_hidden(c, A, B, cfg, T): ev.append(('cone', round(float(c.t_hit), 3), c.shot, *map(float, c.p0[:2])))
for sh, car, a, b, *_ in F.spark_events(A, B, cfg): ev.append(('spark_' + ('A' if car is A else 'B'), round(float(a), 3), round(float(b), 3), sh))
for n, c in (('A', A), ('B', B)): ev.append(('jump_' + n, float(c.t_launch_f), float(c.t_launch_r) if hasattr(c, 't_launch_r') else None, float(c.t_land_f), float(c.t_land_r)))
json.dump(ev, open(W / 'events.json', 'w'))
print(len(ev), 'events')
