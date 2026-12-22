"""Small audio toolkit for the chase mix: placement from the film's own camera/car motion, pitch-tracked engine, reverb, limiter."""
import subprocess, numpy as np
from pathlib import Path
from scipy import signal as sg
SR, DUR = 48000, 15.0
N = int(SR * DUR); t = np.arange(N) / SR
CUTS = (0., 3.5, 7., 11., 15.)
HERE = Path(__file__).resolve().parent; W = HERE / 'work'
D = np.load(W / 'tel.npz')


def load(path, a=0., b=None, mono=True):
    c = ['ffmpeg', '-v', 'error', '-ss', str(a)] + (['-t', str(b - a)] if b else []) + ['-i', path, '-f', 'f32le', '-ar', str(SR), '-ac', '1' if mono else '2', '-']
    x = np.frombuffer(subprocess.check_output(c), np.float32).astype(float)
    return x if mono else x.reshape(-1, 2)


def filt(x, kind, f, order=2):
    return sg.sosfiltfilt(sg.butter(order, f, kind, fs=SR, output='sos'), x, axis=0)


def curve(tab, tt=t, smooth=.04):
    y = np.interp(tt, *zip(*tab))
    k = max(1, int(smooth * SR)); w = np.hanning(k + 2)[1:-1]
    return np.convolve(np.pad(y, (k // 2, k - 1 - k // 2), 'edge'), w / w.sum(), 'valid')


def rms(x): return float(np.sqrt(np.mean(np.square(x)) + 1e-20))


def norm(x, level=.1): return x * level / rms(x)


def at(x, t0, gain=1., fade=.004, rate=1.):
    """Mono one-shot x at film time t0 -> full-length mono track."""
    if rate != 1.: x = np.interp(np.arange(0, len(x) - 1, rate), np.arange(len(x)), x)
    x = x.copy(); k = int(fade * SR); x[:k] *= np.linspace(0, 1, k); x[-k:] *= np.linspace(1, 0, k)
    y = np.zeros(N); i = int(t0 * SR); j0 = max(0, -i); m = min(len(x) - j0, N - max(i, 0))
    if m > 0: y[max(i, 0):max(i, 0) + m] = x[j0:j0 + m] * gain
    return y


def geometry(who, tt=None):
    """Distance and left/right angle of a car from the camera, per shot (no interpolation across cuts)."""
    T = D['t']; d, az = np.zeros(N), np.zeros(N)
    x, y = D[who + 'x'], D[who + 'y']; c, g = D['cam'], D['tgt']
    v = np.stack([x - c[:, 0], y - c[:, 1], .6 - c[:, 2]], 1); f = g - c
    dd = np.linalg.norm(v, axis=1)
    aa = np.arctan2(f[:, 0] * v[:, 1] - f[:, 1] * v[:, 0], (f[:, :2] * v[:, :2]).sum(1))       # + = left of frame
    for s in range(1, 5):
        m = D['shot'] == s; k = (t >= CUTS[s - 1]) & (t < CUTS[s])
        d[k] = np.interp(t[k], T[m], dd[m]); az[k] = np.interp(t[k], T[m], np.unwrap(aa[m]))
    return d, az


def place(x, who, ref=9., send=.25, doppler=1., width=.8):
    """Mono full-length source riding on car `who`: distance gain, air/diffraction loss, doppler, pan. -> (dry stereo, reverb send)"""
    d, az = geometry(who); y = np.zeros((N, 2)); w = np.zeros(N); n = np.arange(N)
    dull = filt(x, 'low', 2600)
    for s in range(1, 5):
        k = (t >= CUTS[s - 1]) & (t < CUTS[s]); dk = d[k]
        src = n[k] - doppler * (dk - dk.min()) / 343. * SR
        a = np.clip((dk - 8) / 50, 0, .85)
        q = np.interp(src, n, x) * (1 - a) + np.interp(src, n, dull) * a
        g = ref / (ref + dk) * 1.6
        e = np.ones(k.sum()); m = int(.010 * SR); e[:m] = np.linspace(0, 1, m); e[-m:] = np.linspace(1, 0, m)
        p = np.clip(np.sin(az[k]) * width, -1, 1)
        y[k, 0] = q * g * e * np.sqrt((1 + p) / 2); y[k, 1] = q * g * e * np.sqrt((1 - p) / 2)
        w[k] = q * e * send * ref ** .5 / (ref + dk) ** .5
    return y, w


def street_reverb(send):
    """Brick canyon: a few hard slaps off the facades, then a ~1 s diffuse tail."""
    L = int(1.5 * SR); out = np.zeros((N, 2)); tt = np.arange(L) / SR
    for ch in (0, 1):
        r = np.random.default_rng(40 + ch); h = r.normal(size=L) * np.exp(-tt / .17) * np.clip((tt - .018) / .03, 0, 1) * .020
        h += r.normal(size=L) * np.exp(-tt / .42) * np.clip((tt - .06) / .08, 0, 1) * .006
        for k in range(7):
            i = int((.021 + .019 * k + r.uniform(0, .012)) * SR); h[i:i + 40] += .30 * .72 ** k * np.hanning(40) * r.choice((-1, 1)) / 6
        h = filt(h, 'low', 5200); out[:, ch] = sg.fftconvolve(send, h)[:N]
    return out


def track_f0(x, lo, hi, hop=.02, win=.12):
    """Firing frequency over time (normalised autocorrelation, median-smoothed)."""
    y = filt(x, 'bandpass', [lo * .8, min(hi * 4, 2500)]); W, H = int(win * SR), int(hop * SR); f, c = [], []
    for i in range(0, len(y) - W, H):
        s = y[i:i + W] * np.hanning(W); S = np.fft.rfft(s, 2 * W); r = np.fft.irfft(np.abs(S) ** 2)[:W]; r = r / (r[0] + 1e-12) / (1 - np.arange(W) / W + 1e-3)
        a, b = int(SR / hi), int(SR / lo); k = a + int(np.argmax(r[a:b])); f.append(SR / k); c.append(r[k])
    return np.arange(len(f)) * hop + win / 2, sg.medfilt(np.array(f), 5), np.array(c)


def engine(x, f_src, T_src, conf, f_want, grain=.11, max_shift=1.9, seed=1):
    """Re-perform an engine recording at a wanted firing-frequency curve: overlapping grains, each taken from where the
    recording was nearest that pitch, resampled to the exact pitch and phase-aligned with what is already there."""
    r = np.random.default_rng(seed); G = int(grain * SR); H = G // 2; w = np.hanning(G + 1)[:G]; out = np.zeros(N + 2 * G); ok = conf > np.quantile(conf, .35); last = -9.
    lev = np.sqrt(sg.fftconvolve(x ** 2, np.ones(4800) / 4800, 'same') + 1e-12)
    for o in range(0, N, H):
        want = f_want[min(o + H, N - 1)]; cost = np.abs(np.log2(f_src / want)) + np.where(ok, 0, .6) + .25 * (np.abs(T_src - last) < .10) + r.uniform(0, .10, len(f_src))
        i = int(np.argmin(cost)); last = T_src[i]; rate = float(np.clip(want / f_src[i], 1 / max_shift, max_shift)); per = SR / want
        s0 = T_src[i] * SR - G * rate / 2; best = None
        prev = out[o:o + H]
        for ph in np.arange(0, 1, 1 / 16):                                                      # line the pulses up
            idx = s0 + ph * per * rate + np.arange(G) * rate
            if idx[0] < 0 or idx[-1] >= len(x) - 1: continue
            g = np.interp(idx, np.arange(int(idx[0]), int(idx[-1]) + 2), x[int(idx[0]):int(idx[-1]) + 2]); c = float(g[:H] @ prev) if o else 0.
            if best is None or c > best[0]: best = (c, g / lev[int(T_src[i] * SR)])
        if best: out[o:o + G] += best[1] * w
    return out[:N]


def limiter(y, ceil=.80, look=.004, rel=.09):
    pk = np.abs(y).max(1); k = int(look * SR); g = np.minimum(1, ceil / np.maximum(sg.lfilter([1], [1], pk), 1e-9))
    from scipy.ndimage import minimum_filter1d
    g = minimum_filter1d(g, 2 * k + 1); a = np.exp(-1 / (rel * SR)); o = np.empty_like(g); s = 1.
    for i, q in enumerate(g): s = q if q < s else a * s + (1 - a) * q; o[i] = s
    o = np.convolve(np.pad(o, (k // 2, k - 1 - k // 2), 'edge'), np.ones(k) / k, 'valid')
    return np.clip(y * o[:, None], -ceil * 1.05, ceil * 1.05)
