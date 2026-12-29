"""Makes a photo walkable: splits it into the photo, cut cleanly where near things end, and a filled-in plate behind it.

  python3 rooms.py [NAME ...]

Reads PHOTOS/NAME.webp and DEPTH/NAME.npy (nearness, 0 to 1, from Depth Anything V2 Small, Apache 2.0; not stored here).
Writes, into img/depth: NAME.webp (distance for both surfaces, 12 bits), NAME-cut.webp (where the photo is cut)
and NAME-back.webp (what is behind it).
"""
import os, sys
import cv2, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
PHOTOS = os.environ.get('PHOTOS', HERE + '/../img/'); DEPTH = os.environ.get('DEPTH', HERE + '/depth/'); OUT = HERE + '/../img/depth/'
#  name: how much further the back is than the front, point spacing, reach behind an edge, shade behind an edge, flatten the back
ROOMS = {'dining-room': (9., 4, 170, .34, .62), 'hearth': (3.2, 4.5, 130, .5, 0), 'cellar': (8., 4.5, 130, .42, .7), 'ember-room': (7., 4, 200, .42, 0)}
THIN = {'dining-room': 13, 'cellar': 41, 'ember-room': 47}
STEP = {'dining-room': 1.27, 'cellar': 1.5, 'ember-room': 1.32}                # how big a jump in distance counts as an edge (1.16 unless listed)


def fill(img, mask):
    """Continue the texture around a hole into it"""
    dst = np.zeros_like(img); lab = cv2.cvtColor(img, cv2.COLOR_BGR2Lab)
    cv2.xphoto.inpaint(lab, (1 - mask) * 255, dst, cv2.xphoto.INPAINT_SHIFTMAP)
    return cv2.cvtColor(dst, cv2.COLOR_Lab2BGR)


def build(n):
    far, cell, reach, shade, flat = ROOMS[n]; THR = STEP.get(n, 1.16)
    im = cv2.imread(PHOTOS + n + '.webp'); d = np.load(DEPTH + n + '.npy').astype(np.float32); H, W = d.shape
    for _ in range(3): d = cv2.bilateralFilter(d, 9, .03, 4)
    inv = 1 / far + (1 - 1 / far) * d                       # one over distance: the nearest thing sits at 1
    if n in THIN:                                           # candles and stems lie on whatever is behind them
        e = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (THIN[n],) * 2); inv = cv2.GaussianBlur(cv2.morphologyEx(inv, cv2.MORPH_OPEN, e), (0, 0), 1)
    if n in STEP: inv = cv2.GaussianBlur(cv2.bilateralFilter(inv.astype(np.float32), 25, .06, 9), (0, 0), 1.2)
    if flat:                                                # the far wall is a wall
        z = 1 / inv; k = np.clip((z - far * flat) / (far * .1), 0, 1); k = cv2.GaussianBlur(k, (0, 0), 4); inv = 1 / (z * (1 - k) + far * .92 * k)
    gw, gh = round(W / cell) + 1, round(H / cell) + 1
    K = np.ones((3, 3), np.uint8); h = cv2.resize(inv, (W // 2, H // 2), interpolation=cv2.INTER_AREA)
    lo = cv2.erode(h, K, iterations=2); F = np.where(h / lo > THR, lo, 9.).astype(np.float32)
    for _ in range(reach // 2):
        m = cv2.erode(F, K); F = np.minimum(F, np.where(h > m * THR, m, 9.)).astype(np.float32)
    hard = (F < 8).astype(np.uint8); mask = cv2.dilate(hard, K, iterations=3)
    c = cv2.resize(im, (W // 2, H // 2), interpolation=cv2.INTER_AREA)
    back = fill(c, mask); tel = cv2.inpaint(c, mask * 255, 5, cv2.INPAINT_TELEA)
    grey = lambda a: cv2.GaussianBlur(cv2.cvtColor(a, cv2.COLOR_BGR2GRAY), (0, 0), 14).astype(np.float32)[..., None]
    back = back.astype(np.float32) * np.minimum(1.1, (np.minimum(grey(tel), 60) + 4) / (grey(back) + 4))
    lum = np.minimum(back.mean(2, keepdims=True), 42); warm = np.float32([.5, .86, 1.5])  # shadows here are always warm, and never bright
    back = np.clip(back * .1 + lum * warm * .9, 0, 255)
    w = cv2.GaussianBlur(mask.astype(np.float32), (0, 0), 2.2)[..., None]; dist = cv2.distanceTransform(mask, cv2.DIST_L2, 5)[..., None]
    dark = shade + (1 - shade) * np.exp(-dist / 14); back = c * (1 - w) + back * dark * w
    cv2.imwrite(OUT + n + '-back.webp', np.clip(back, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 70])
    L = np.log(h); a, b = L.min(), L.max()
    ih = np.exp(cv2.inpaint(((L - a) / (b - a) * 255).astype(np.uint8), mask * 255, 5, cv2.INPAINT_TELEA).astype(np.float32) / 255 * (b - a) + a)
    ih = np.where(mask > 0, np.minimum(ih, h), h).astype(np.float32); ih = np.where(mask > 0, cv2.GaussianBlur(ih, (0, 0), 6), ih)
    # the front: near things grow a little so the cut falls just outside their outline
    s = int(cell * 1.6) * 2 + 1; grown = cv2.dilate(inv, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (s, s))); f = np.where(grown / inv > THR, grown, inv).astype(np.float32)

    def grid(a):
        xs = np.linspace(0, a.shape[1] - 1, gw, dtype=np.float32); ys = np.linspace(0, a.shape[0] - 1, gh, dtype=np.float32)
        return cv2.remap(a.astype(np.float32), *np.meshgrid(xs, ys), cv2.INTER_LINEAR)
    fr, bk = grid(f), grid(ih)
    # cut a smooth band, wide enough to take out every stretched cell along the edge
    lf = np.log(f); step = (np.maximum(np.abs(np.diff(lf, axis=0, append=lf[-1:])), np.abs(np.diff(lf, axis=1, append=lf[:, -1:]))) > np.log(1 + (THR - 1) * .35)).astype(np.uint8)
    if n in STEP:                                           # only long, definite edges are worth a cut
        k, lab, st, _ = cv2.connectedComponentsWithStats(cv2.dilate(step, K)); long = np.hypot(st[:, 2], st[:, 3]) > 190; long[0] = False; step = step * long[lab].astype(np.uint8)
    b = int(cell * 1.45) * 2 + 1; band = cv2.GaussianBlur(cv2.dilate(step, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (b, b))).astype(np.float32), (0, 0), 2.4)
    keep = 1 - np.clip((band - .3) / .4, 0, 1)
    if n == 'hearth':                                       # little movement here, and thin tongs to keep: cut only what stretches
        xx, yy = np.meshgrid(np.arange(W, dtype=np.float32) * (gw - 1) / (W - 1), np.arange(H, dtype=np.float32) * (gh - 1) / (H - 1)); m = cv2.remap(fr, xx, yy, cv2.INTER_LINEAR)
        keep = cv2.GaussianBlur(cv2.erode((1 - np.clip((cv2.GaussianBlur(np.maximum(m / f, f / m), (0, 0), 1) - 1.035) / .05, 0, 1)).astype(np.float32), K, iterations=1), (0, 0), 1.1)
    cv2.imwrite(OUT + n + '-cut.webp', (cv2.resize(keep, (W // 2, H // 2), interpolation=cv2.INTER_AREA) * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 55])

    def code(a):  # the square root of nearness, 12 bits over two channels
        e = np.sqrt(1 / far); q = np.clip(np.round((np.sqrt(a) - e) / (1 - e) * 4095), 0, 4095).astype(np.uint16)
        return np.dstack([np.zeros_like(q, np.uint8), ((q & 15) * 16 + 8).astype(np.uint8), (q >> 4).astype(np.uint8)])
    cv2.imwrite(OUT + n + '.webp', np.vstack([code(fr), code(bk)]), [cv2.IMWRITE_WEBP_QUALITY, 101])
    print(n, gw, gh, gw * gh, 'behind: %.0f%%' % (mask.mean() * 100), *['%s %d KB' % (k or 'depth', os.path.getsize(OUT + n + k + '.webp') // 1024) for k in ('', '-back', '-cut')])


if __name__ == '__main__':
    for n in sys.argv[1:] or ROOMS: build(n)
