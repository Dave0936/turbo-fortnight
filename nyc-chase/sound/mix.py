"""Sound for the chase: every layer is timed and positioned from the film's own animation data.

    python sound/telemetry.py      # motion + event times out of the animation
    python sound/mix.py            # -> nyc_chase_scene14B_sound.mp4 (video stream copied, not re-encoded)

Needs the ten recordings listed in SOURCES in sound/src/. They are licensed library sounds, so they are not in the repo.
"""
import json, subprocess, numpy as np
from scipy import signal as sg
from scipy.io import wavfile
from dsp import *
SOURCES = {  # file -> Epidemic Sound title
    'v8': 'Vehicles, Car, Cadillac, 1963, Engine Runs, Revs, Recorded At Tail',
    'wrx': 'Vehicles, Car, Subaru Impreza GD WRX, Take 13, Onboard, Engine, Rpm Ramps',
    'skid': 'Vehicles, Skid, Car Drifting, Skids, On Concrete, Wet Circuit, Exterior Perspective, Engines 01',
    'screech': 'Vehicles, Skid, Peugeot, Drive, Accelerate, Depart, Slip, Tire, Drift, Screech 02',
    'siren': 'Vehicles, Siren, Police Siren Wail, Long',
    'plate': 'Vehicles, Misc, Cars Driving Over Metal Plates, Rattle',
    'wreck': 'Metal, Impact, Abandoned Vehicle, Car Wreck, Blue Car 1, Front Part, Hits',
    'scrape': 'Metal, Friction, Metal Object, Thin Sharp Edge, Scrape, Drag On Concrete',
    'city': 'Ambience, Urban, City, Traffic, Distant, Intense Horns',
    'horn': 'Vehicles, Horn, Kia Soul 2008, Horn Short, Outside',
}
S = str(HERE / 'src') + '/'; EV = json.load(open(W / 'events.json')); r = np.random.default_rng(7)
stems, sends = {}, np.zeros(N)


def add(name, dry, send=None, gain=1.):
    global sends
    stems[name] = stems.get(name, np.zeros((N, 2))) + dry * gain
    if send is not None: sends += send * gain


def seg(tab): return np.concatenate([curve(tb, t[(t >= a) & (t < b)], .03) for a, b, tb in tab])


# ------------------------------------------------------------------ engine performance (rpm, throttle)
rpmA = seg([(0, 3.5, [(0, 3900), (1.0, 5000), (1.2, 4700), (1.75, 3500), (2.15, 3650), (3.1, 5000), (3.5, 5350)]),
            (3.5, 7., [(3.5, 4300), (3.9, 3700), (4.45, 2700), (4.62, 4100), (5.0, 4700), (5.6, 5200), (6.05, 5400), (6.35, 4200), (7, 5300)]),
            (7., 11., [(7, 4300), (8.05, 5200), (8.4, 4600), (8.85, 3300), (9.15, 3500), (10.0, 4700), (11, 5350)]),
            (11., 15., [(11, 4600), (11.93, 5250), (12.12, 6000), (12.9, 5900), (13.03, 5500), (13.14, 3500), (13.45, 3600), (14.25, 4900), (14.36, 3850), (15, 4650)])])
thA = seg([(0, 3.5, [(0, .9), (1.05, 1), (1.18, .25), (2.0, .25), (2.15, 1), (3.5, 1)]),
           (3.5, 7., [(3.5, .8), (3.75, .7), (3.85, .15), (4.5, .15), (4.6, 1), (6.05, 1), (6.2, .5), (6.45, 1), (7, 1)]),
           (7., 11., [(7, 1), (8.1, 1), (8.25, .2), (9.1, .2), (9.25, 1), (11, 1)]),
           (11., 15., [(11, 1), (12.0, 1), (12.3, .8), (13., .45), (13.1, .3), (13.35, .4), (13.5, 1), (14.24, 1), (14.29, .1), (14.37, .1), (14.42, 1), (15, 1)])])
rpmB = seg([(0, 3.5, [(0, 4300), (1.1, 5900), (1.3, 5700), (2.1, 4100), (2.35, 4300), (3.5, 6100)]),
            (3.5, 7., [(3.5, 4600), (4.4, 4300), (5.05, 3200), (5.3, 4700), (6.2, 5600), (6.6, 4900), (7, 5700)]),
            (7., 11., [(7, 4700), (8.2, 6000), (8.6, 5300), (9.15, 3900), (9.5, 4200), (10.4, 5500), (11, 6050)]),
            (11., 15., [(11, 4700), (12.6, 5700), (12.95, 6300), (13.8, 6200), (13.95, 4300), (14.2, 4300), (15, 5700)])])
thB = seg([(0, 3.5, [(0, 1), (1.2, 1), (1.4, .3), (2.2, .3), (2.35, 1), (3.5, 1)]),
           (3.5, 7., [(3.5, .8), (4.2, .7), (4.4, .2), (5.1, .2), (5.25, 1), (7, 1)]),
           (7., 11., [(7, 1), (8.3, 1), (8.5, .25), (9.3, .25), (9.45, 1), (11, 1)]),
           (11., 15., [(11, 1), (12.9, 1), (13.7, .5), (13.95, .35), (14.15, .5), (14.3, 1), (15, 1)])])

# ------------------------------------------------------------------ car A: big V8
wob = filt(r.normal(size=N), 'low', 9); wob = wob / rms(wob) * .009 + np.clip(filt(r.normal(size=N), 'low', 38) * 30, -2, 2) * .004
ph = np.cumsum(rpmA * (1 + wob) / 120) / SR                                                                  # 720-degree cycles
bank = (0, 1, 0, 0, 1, 0, 1, 1)                                                                   # crossplane firing: L R L L R L R R
k_all = np.arange(int(ph[-1] * 8)); t_fire = np.interp((k_all + r.normal(0, .050, len(k_all))) / 8, ph, t)
amp = (.55 + .45 * np.interp(t_fire, t, thA)) * (1 + r.normal(0, .17, len(k_all))) * np.array([1, .78, 1.12, .60, 1., .90, .68, 1.15])[k_all % 8]
pipe = [np.zeros(N), np.zeros(N)]
for k, tf, a in zip(k_all, t_fire, amp):
    i = tf * SR; j = int(i)
    if j < N - 2: pipe[bank[k % 8]][j] += a * (1 - i + j); pipe[bank[k % 8]][j + 1] += a * (i - j)
tau = np.arange(int(.03 * SR)) / SR
pulse = (np.exp(-tau / .0026) - np.exp(-tau / .00035)) - .55 * (np.exp(-tau / .0075) - np.exp(-tau / .0026))
raw = np.zeros(N)
for b, (f1, f2) in enumerate(((92, 415), (108, 505))):
    p = sg.fftconvolve(pipe[b], pulse)[:N]; gate = sg.fftconvolve(pipe[b], np.exp(-tau / .0032))[:N]
    p = p + gate * filt(r.normal(size=N), 'bandpass', [500, 6500]) * .16                           # gas rush in each pulse
    p = np.tanh(p * 1.5)
    raw += p + .9 * filt(p, 'bandpass', [f1 * .8, f1 * 1.25]) + .7 * filt(p, 'bandpass', [f2 * .8, f2 * 1.25])
cad = load(S + 'v8.mp3'); loud = np.concatenate([cad[int(2.65 * SR):int(3.45 * SR)], cad[int(7.35 * SR):int(7.95 * SR)]])
f, Pc = sg.welch(loud, SR, nperseg=4096); f, Ps = sg.welch(raw, SR, nperseg=4096)                 # borrow the real car's tone
oct_ = lambda P: np.array([np.mean(P[(f >= max(q / 1.35, 1)) & (f <= q * 1.35 + 12)]) for q in f])
H = np.clip(np.sqrt(oct_(Pc) / oct_(Ps)), 0, None); H /= np.median(H[(f > 80) & (f < 3000)]); H = np.clip(H, .10, 5.); H[f < 35] = 0
raw = sg.fftconvolve(np.pad(raw, (0, 2000)), sg.firwin2(2049, f / (SR / 2), H))[1024:1024 + N]
T_, f_, c_ = track_f0(cad, 60, 200); ok = ((T_ > .85) & (T_ < 1.25)) | ((T_ > 1.85) & (T_ < 2.05)) | ((T_ > 2.6) & (T_ < 3.55)) | ((T_ > 7.25) & (T_ < 8.2))
fire = rpmA / 15.
gr = engine(cad, f_, T_, np.where(ok, 1., 0.), fire * np.where(fire > 285, .5, 1.), grain=.10, max_shift=2.0)
low = filt(raw, 'bandpass', [55, 210]); A = norm(raw + .7 * low, .1) + .58 * norm(gr, .1)
A = A * (.52 + .48 * thA) * (rpmA / 4500) ** .7
bright = filt(A, 'high', 1200); A = A - bright * .75 * (1 - thA)
pops = np.zeros(N)                                                                                 # overrun burble
for tp in np.arange(0, 15, .034):
    tp += r.uniform(0, .03); i = int(tp * SR)
    if i < N - 3000 and thA[i] < .35 and r.random() < .55:
        m = int(r.uniform(.012, .035) * SR); pops[i:i + m] += r.normal(size=m) * np.exp(-np.arange(m) / m * 5) * r.uniform(.2, 1.)
A += filt(pops, 'bandpass', [90, 1900]) * .42; A *= np.clip((t - .02) / .10, 0, 1)
dA, _ = geometry('A'); dB, _ = geometry('B')
add('engine A', *place(np.tanh(A * 2.2) / 2.2, 'A', ref=15, send=.30), gain=1.5)

# ------------------------------------------------------------------ car B: turbo flat four (recorded rpm ramps)
w = load(S + 'wrx.mp3', 0, 203); T2, f2, c2 = track_f0(w, 21, 62)
B = engine(w, f2, T2, np.where((c2 > .6), 1., 0.), rpmB / 120., grain=.13, max_shift=1.35, seed=3)
B = norm(B, .1); air = filt(B, 'bandpass', [700, 5200]); B = (B + .9 * air) * (.45 + .55 * thB) * (rpmB / 5000) ** .6
whis = np.sin(2 * np.pi * np.cumsum(rpmB * 1.2 * (1 + .012 * filt(r.normal(size=N), 'low', 60) * 20)) / SR) * .0030 * thB * (rpmB / 5500) ** 3            # turbo
bov = np.zeros(N)
for tb in (1.24, 4.32, 8.38, 13.02): bov += at(filt(r.normal(size=int(.30 * SR)), 'bandpass', [1700, 6500]) * np.exp(-np.arange(int(.30 * SR)) / SR / .085), tb, .075)
add('engine B', *place(B + whis + bov, 'B', ref=8, send=.24), gain=1.05)

# ------------------------------------------------------------------ tyres
def slip(who):
    return np.interp(t, D['t'], np.abs(np.degrees(D[who + 'beta'])) * ~D[who + 'air'])
skid = load(S + 'skid.mp3'); scr = load(S + 'screech.mp3')
def bed(parts, n=N):                                                                             # crossfaded loop of the good skids
    o = np.zeros(n + SR * 4); i = 0; x = int(.12 * SR)
    while i < n:
        for a, b in parts:
            q = norm(skid[int(a * SR):int(b * SR)], .1).copy(); q[:x] *= np.linspace(0, 1, x); q[-x:] *= np.linspace(1, 0, x); m = min(len(q), len(o) - i)
            if m > 0: o[i:i + m] += q[:m]
            i += len(q) - x
    return filt(o[:n], 'high', 380)                                                              # keep the tyres, drop that car's engine
for who, parts, off in (('A', ((2.9, 4.8), (21.0, 23.2), (9.7, 10.9)), 0), ('B', ((15.9, 17.2), (26.0, 27.7), (21.6, 23.0)), 1)):
    s = slip(who); e = np.clip((s - 5) / 26, 0, 1) ** .8 + np.clip((s - 5) / 6, 0, 1) * .16
    e = np.convolve(e, np.hanning(2400) / np.hanning(2400).sum(), 'same')
    add('tyres', *place(bed(parts) * e, who, ref=22, send=.30), gain=1.25)
q = norm(scr[int(.95 * SR):int(3.9 * SR)], .1)
add('tyres', *place(at(q, 4.42, 1., .15, 1.25) * np.clip(slip('A') / 25, 0, 1), 'A', ref=22, send=.30), gain=.95)
add('tyres', *place(at(q[int(.7 * SR):], 5.45, 1., .15, 1.38) * np.clip(slip('B') / 25, 0, 1), 'B', ref=22, send=.30), gain=.55)
for who, tt, g in (('A', 1.28, .30), ('B', 1.62, .34), ('A', 8.45, .30), ('B', 8.75, .42), ('A', 13.05, .85), ('B', 13.87, .75)):   # brake / touchdown chirps
    add('tyres', *place(at(q[int(1.1 * SR):int(1.1 * SR) + int(.42 * SR)] * np.linspace(1, 0, int(.42 * SR)) ** .8, tt, g, .012, 1.3), who, ref=18, send=.3))
for who, ref in (('A', 7), ('B', 5)):                                                            # spray off the wet road
    v = np.interp(t, D['t'], D[who + 'V'] * ~D[who + 'air']); v = np.convolve(np.pad(v, 600, 'edge'), np.ones(1201) / 1201, 'valid')
    n_ = filt(r.normal(size=N), 'bandpass', [900, 7500], 1) + .6 * filt(r.normal(size=N), 'bandpass', [120, 500], 1)
    fl = 1 + .35 * np.interp(t, np.arange(0, 15.1, .09), r.normal(size=len(np.arange(0, 15.1, .09))))
    add('wet road', *place(n_ * fl * (v / 24) ** 2 * .055, who, ref=ref, send=.05))

# ------------------------------------------------------------------ siren: held tone re-pitched into a US wail, then yelp
si = load(S + 'siren.mp3', 5.2, 12.2); si = np.concatenate([si, si[::-1]]); si = filt(si, 'high', 500); si = si / np.sqrt(sg.fftconvolve(si ** 2, np.ones(9600) / 9600, 'same').clip(1e-9)); si = norm(np.tile(si, 3), .1)
wail = .5 - .5 * np.cos(2 * np.pi * ((t + .9) % 3.4 / 3.4) ** .8); yelp = .5 - .5 * np.cos(2 * np.pi * ((t * 3.1) % 1) ** .75)
m = np.where((t >= 7) & (t < 11), yelp, wail); m = np.convolve(np.pad(m, 1200, 'edge'), np.ones(2401) / 2401, 'valid')
rate = .58 + .72 * m; pos = np.cumsum(rate); sir = np.interp(pos % (len(si) - 1), np.arange(len(si)), si)
add('siren', *place(sir * (1 - .25 * m), 'B', ref=20, send=.42), gain=.36)

# ------------------------------------------------------------------ sparks, steel plate, landings
sc = norm(filt(load(S + 'scrape.mp3'), 'high', 500), .1); pl = load(S + 'plate.mp3'); wr = load(S + 'wreck.mp3')
for name, a, b, sh in [e for e in EV if e[0].startswith('spark')]:
    n = int((b - a + .12) * SR); o = int(r.uniform(.2, 2.) * SR); e = np.exp(-np.linspace(0, 2.6, n)) if sh == 4 else np.hanning(n) ** .6
    fizz = np.zeros(n); h = r.integers(0, n, int(n / 130)); fizz[h] = r.normal(size=len(h)) * r.exponential(1, len(h)).clip(0, 2.5)
    fizz = sg.fftconvolve(fizz, r.normal(size=72) * np.exp(-np.arange(72) / 16))[:n]; fizz = filt(fizz, 'bandpass', [2800, 11000]); fizz = np.tanh(fizz / rms(fizz) / 2.5) * .25   # crackles, not clicks
    add('sparks', *place(at((sc[o:o + n] * .75 + fizz * .55) * e, a, 1.), name[-1], ref=14, send=.25), gain={1: .34, 2: .55, 3: .42, 4: .85}[sh])


def hits(x, k, gap=.35):
    e = np.sqrt(sg.fftconvolve(x ** 2, np.ones(480) / 480, 'same').clip(0)); o = []
    for i in np.argsort(-np.maximum(np.diff(e[::240], prepend=0), 0)):
        if all(abs(i * 240 - j) > gap * SR for j in o): o.append(int(i * 240))
        if len(o) == k: return o
hp, hw = hits(pl, 6), hits(wr, 8); print('plate hits', [round(h / SR, 2) for h in hp], 'wreck hits', [round(h / SR, 2) for h in hw])
def grab(x, h, L, pre=.004): q = x[max(0, int(h - pre * SR)):int(h + L * SR)]; return q / np.abs(q).max()
def thump(f0, f1, L): tt = np.arange(int(L * SR)) / SR; return np.sin(2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-tt / .035)) / SR) * np.exp(-tt / (L / 4.5)) * np.clip(tt / .002, 0, 1)
J = {e[0][-1]: e[1:] for e in EV if e[0].startswith('jump')}
for who, k in (('A', 1.), ('B', .82)):
    lf, lr, df, dr = J[who]; u = 0 if who == 'A' else 1
    x = at(grab(pl, hp[u], .7), lf - .10, .75) + at(grab(pl, hp[u + 2], .7), lr - .015, .60) + at(thump(95, 52, .35), lf - .10, .55) + at(grab(wr, hw[u + 2], .8), lf - .04, .40, rate=.8)
    x += at(grab(wr, hw[u], 1.0), min(df, dr), .95, rate=.72) + at(grab(wr, hw[u + 3], .8), min(df, dr) + .055, .50, rate=.9) + at(thump(110, 40, .6), min(df, dr), 1.15) + at(thump(85, 46, .3), min(df, dr) + .19, .4)
    add('impacts', *place(x, who, ref=22, send=.45, doppler=0.), gain=.52 * k)
for tt, who, g in ((5.35, 'A', .22), (6.0, 'B', .20), (8.9, 'A', .20), (9.15, 'B', .26), (1.05, 'B', .16)):    # suspension bottoming under the spark hits
    add('impacts', *place(at(grab(wr, hw[4], .5), tt, 1., rate=.75) + at(thump(90, 50, .25), tt, .5), who, ref=16, send=.3, doppler=0.), gain=g)

# ------------------------------------------------------------------ cones: hollow plastic
def cone(L=.35, p=1.):
    tt = np.arange(int(L * SR)) / SR; q = sum(a * np.sin(2 * np.pi * f * p * tt + r.uniform(0, 6)) * np.exp(-tt / d) for f, a, d in ((172, 1., .045), (395, .7, .03), (640, .45, .022), (1130, .25, .012)))
    return q * np.clip(tt / .0008, 0, 1) + r.normal(size=len(tt)) * np.exp(-tt / .006) * .5
for _, tt, sh, x, y in [e for e in EV if e[0] == 'cone']:
    z = at(cone(), tt, .9)
    for b, g in ((.62, .35), (.97, .26), (1.19, .18), (1.34, .11)): z += at(cone(p=r.uniform(.9, 1.2)), tt + b * r.uniform(.85, 1.15), g)
    z = z * np.clip((CUTS[sh] - t) / .03, 0, 1)
    add('cones', *place(z, 'A', ref=18, send=.3, doppler=0.), gain=.40 if sh == 2 else .36)

# ------------------------------------------------------------------ cabs, air, city
def pan(x, p): p = np.broadcast_to(p, x.shape); return np.stack([x * np.sqrt((1 - p) / 2), x * np.sqrt((1 + p) / 2)], 1)
wh = filt(r.normal(size=N), 'bandpass', [160, 2600], 1) * (np.exp(-((t - 2.66) / .10) ** 2) + .35 * np.exp(-((t - 2.66) / .28) ** 2))       # cab wipes the lens
add('traffic', pan(wh, np.clip((t - 2.66) / .22, -.9, .9)), wh * .1, .30)
hn = norm(load(S + 'horn.mp3'), .1); hn = hn[int(.02 * SR):int(.62 * SR)]
def honk(t0, L, rate0, rate1, p, g):
    n = int(L * SR); core = hn[int(.12 * SR):int(.42 * SR)]; x_ = int(.05 * SR); lp = core.copy(); lp[:x_] = lp[:x_] * np.linspace(0, 1, x_) + core[-x_:] * np.linspace(1, 0, x_); lp = lp[:-x_]
    ps = np.cumsum(np.linspace(rate0, rate1, n)); y = np.interp(ps % (len(lp) - 1), np.arange(len(lp)), lp)
    y2 = np.interp(ps * .79 % (len(lp) - 1), np.arange(len(lp)), lp); z = at(y + .8 * y2, t0, 1., .015); add('traffic', pan(z, p), z * .5, g)
honk(2.28, .62, 1.06, .90, np.clip((t - 2.66) / .25, -.8, .8), .30); honk(5.15, .22, 1., 1., .55, .05); honk(5.45, .55, 1., 1., .55, .05)
honk(8.62, .20, .94, .94, -.6, .13); honk(8.90, .70, .95, .86, -.6, .15); honk(10.35, .55, 1.12, 1.02, -.5, .13); honk(13.5, .8, .9, .88, -.4, .04)
for tt, wd, g in ((12.22, .16, .34), (13.05, .20, .26)):                                                                             # bodies passing overhead
    x = filt(r.normal(size=N), 'bandpass', [110, 1500], 1) * np.exp(-((t - tt) / wd) ** 2); add('traffic', pan(x, np.clip((tt - t) / .3, -.8, .8)), x * .1, g)
ci = load(S + 'city.mp3', 78, 93.0, mono=False)[:N]; add('city', filt(ci, 'high', 70) / rms(ci) * .1, None, .11)
st = filt(r.normal(size=(N, 2)), 'bandpass', [1800, 8000], 1); add('city', st * (np.where((t > 3.5) & (t < 7), .012, 0) + .02 * np.exp(-((t - 9.05) / .35) ** 2))[:, None])

# ------------------------------------------------------------------ mix
duck = 1 - .35 * np.clip(sum(np.exp(-np.clip(t - x, 0, None) / .28) * (t >= x) for x in (J['A'][0] - .1, J['A'][3], J['B'][0] - .1, J['B'][3])), 0, 1)       # make room for the hits
duck = np.convolve(np.pad(duck, 240, 'edge'), np.ones(481) / 481, 'valid')
stems['reverb'] = street_reverb(sends) * .66
for k in ('engine A', 'engine B', 'siren', 'city', 'tyres'): stems[k] = stems[k] * duck[:, None]
tot = sum(stems.values()); tot = filt(tot, 'high', 28)
fade = np.clip(t / .03, 0, 1) * np.clip((15. - t) / .35, 0, 1) ** .7; tot *= fade[:, None]
def lufs(x):
    wavfile.write(W / 'tmp.wav', SR, x.astype(np.float32))
    o = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(W / 'tmp.wav'), '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(o.rsplit('I:', 1)[1].split()[0])
g = 1.                                                                                             # -14 LUFS, peaks under -1.5 dB with room for AAC
for _ in range(5):
    out = limiter(np.tanh(tot * g * 1.05) / 1.05, .72); L_ = lufs(out); g *= 10 ** ((-14 - L_) / 20)
for k, v in stems.items():
    v = v * g; print('%-9s' % k, 'shots dB', [round(20 * np.log10(rms(v[int(a * SR):int(b * SR)]))) for a, b in zip(CUTS, CUTS[1:])]); np.save(W / ('stem_%s.npy' % k.replace(' ', '_')), v.astype(np.float32))
np.savez(W / 'perf.npz', rpmA=rpmA[::480], rpmB=rpmB[::480], thA=thA[::480])
wavfile.write(W / 'mix.wav', SR, out.astype(np.float32)); print('loudness', L_, 'LUFS')
V = HERE.parent / 'nyc_chase_scene14B.mp4'; M = HERE.parent / 'nyc_chase_scene14B_sound.mp4'
subprocess.check_call(['ffmpeg', '-y', '-v', 'error', '-i', str(V), '-i', str(W / 'mix.wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k', '-movflags', '+faststart', str(M)]); print(M)
