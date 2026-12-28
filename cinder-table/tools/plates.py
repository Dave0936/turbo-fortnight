"""Artwork for the table.

  python3 plates.py cut PHOTO NAME [cx cy r] [--over]
      Cuts the plate out of a photo taken from straight above and saves
      img/dishes/NAME.webp, plus NAME-s.webp for phones. cx, cy and r are pixels in
      the photo, measured to the outer edge of the rim. Without them the rim is
      found automatically, but it often lands a little inside: look at the result.
      --over keeps food that hangs over the rim, such as a fish tail.

  python3 plates.py draw
      Draws the empty glazed plates, the glass and the linen.

Needs numpy, Pillow and scipy.
"""
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd

IMG = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'img')


def save(a, name, q=84):
    path = os.path.join(IMG, name)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    Image.fromarray(np.clip(a, 0, 255).astype('uint8')).save(path, quality=q, method=6)
    print(name, os.path.getsize(path) // 1024, 'KB')


def find_rim(im):
    """Fit a circle to the strongest closed edge near the middle of the photo."""
    w, t = im.width, np.linspace(0, 2 * np.pi, 360, endpoint=False)
    g = nd.gaussian_filter(np.asarray(im.convert('L'), float), 1.6)
    gx, gy, c, s = nd.sobel(g, 1) / 8, nd.sobel(g, 0) / 8, np.cos(t), np.sin(t)

    def score(cx, cy, r):
        at = [cy + r * s, cx + r * c]
        e = np.abs(nd.map_coordinates(gx, at, order=1) * c + nd.map_coordinates(gy, at, order=1) * s)
        return np.mean(np.minimum(e, 5))

    best = max((score(w / 2 + i, im.height / 2 + j, r), w / 2 + i, im.height / 2 + j, r)
               for r in range(int(w * .27), int(w * .42), 3) for i in range(-12, 13, 4) for j in range(-12, 13, 4))
    return best[1:]


def cut(photo, name, rim=None, over=False, size=720):
    im = Image.open(photo).convert('RGB')
    cx, cy, r = rim or find_rim(im)
    print(name, 'rim', cx, cy, r)
    r *= .993
    k = 1.2 if over else 1                       # room around the plate for the overhang
    n = round(size * k)
    f = 2 * r * k / n
    sq = im.transform((n, n), Image.AFFINE, (f, 0, cx - r * k, 0, f, cy - r * k), Image.BICUBIC)
    m = Image.new('L', (n * 4, n * 4), 0)
    e = (n - size) * 2 + 4
    ImageDraw.Draw(m).ellipse((e, e, n * 4 - e, n * 4 - e), fill=255)
    a = np.asarray(m.resize((n, n), Image.LANCZOS), float) / 255
    c = np.asarray(sq, float)
    if over:                                     # food is warm, the cloth is a cool grey
        warm = nd.gaussian_filter(c[..., 0] - c[..., 2], 1.2) > 17
        y, x = np.mgrid[0:n, 0:n]
        d = np.hypot(x - n / 2, y - n / 2) / (size / 2)
        lab, _ = nd.label(nd.binary_closing(warm & (d > .96), iterations=3))
        out = np.bincount(lab[(d > 1.03)], minlength=lab.max() + 1); out[0] = 0
        bit = nd.binary_fill_holes(nd.binary_opening(lab == out.argmax(), iterations=1))
        bit = nd.gaussian_filter(bit.astype(float), .8)
        shade = np.clip(nd.shift(nd.gaussian_filter(bit, 9), (12, 7)) * .85, 0, 1) * (1 - a)
        food = np.maximum(a, bit)
        alpha = food + shade * (1 - food)        # its own soft shadow on the cloth
        c = (c * food[..., None] + np.array([4., 8, 12]) * (shade * (1 - food))[..., None]) / np.maximum(alpha, 1e-6)[..., None]
        a = alpha
    full = np.dstack([c, a * 255])
    save(full, 'dishes/%s.webp' % name, 82)
    small = Image.fromarray(np.clip(full, 0, 255).astype('uint8')).resize((round(480 * k),) * 2, Image.LANCZOS)
    save(np.asarray(small), 'dishes/%s-s.webp' % name, 80)


def noise(rng, n, s):
    a = nd.gaussian_filter(rng.standard_normal((n, n)), s, mode='wrap')
    return a / a.std()


GLAZES = {  # body, pooled glaze, bare clay at the rim, speckle strength
    'ash': ((206, 200, 186), (184, 176, 160), (120, 92, 70), 1.25),
    'blue': ((112, 130, 142), (78, 98, 114), (112, 84, 64), .7),
    'moss': ((88, 104, 78), (56, 74, 56), (104, 76, 54), .55),
    'ox': ((112, 42, 40), (72, 22, 26), (60, 34, 26), .35),
    'rust': ((146, 94, 60), (104, 62, 40), (70, 46, 34), .8),
    'coal': ((66, 64, 64), (46, 45, 47), (124, 96, 70), .6),
}


def plate(name, seed, n=640, bowl=False):
    rng = np.random.default_rng(seed)
    N = n
    y, x = np.mgrid[0:N, 0:N]
    u, v = (x - N / 2 + .5) / (N / 2), (y - N / 2 + .5) / (N / 2)
    a = np.arctan2(v, u)
    wob = 1 + .004 * np.sin(2 * a + seed) + .003 * np.sin(3 * a + 2 * seed)   # thrown by hand
    r = np.hypot(u, v) * wob / .988
    # Height: flat well, a shoulder, a rising wall, a rounded lip
    s0, s1 = (.46, .9) if bowl else (.7, .93)
    k = np.clip((r - s0) / (s1 - s0), 0, 1)
    h = (.34 if bowl else .15) * k * k * (3 - 2 * k) - .22 * np.clip((r - .955) / .045, 0, 1) ** 2
    h += .0007 * np.sin(r * (74 + 9 * np.sin(seed))) * (r < .97)               # throwing rings
    h += .00028 * noise(rng, N, 5) + .0009 * noise(rng, N, 24)
    gy, gx = np.gradient(nd.gaussian_filter(h, 1.1), 2 / N)
    nz = 1 / np.sqrt(1 + gx ** 2 + gy ** 2)
    nx, ny = -gx * nz, -gy * nz
    L = np.array([-.42, -.5, .76]); L /= np.linalg.norm(L)
    diff = np.clip(nx * L[0] + ny * L[1] + nz * L[2], 0, 1)
    H = L + np.array([0, 0, 1]); H /= np.linalg.norm(H)
    spec = np.clip(nx * H[0] + ny * H[1] + nz * H[2], 0, 1)
    body, pool, clay, sp = [np.array(c, float) if isinstance(c, tuple) else c for c in GLAZES[name]]
    m = np.clip(.5 + .22 * noise(rng, N, 26) + .16 * noise(rng, N, 7) + .5 * (r - .62), 0, 1)[..., None]
    c = pool * (1 - m) + body * m
    sh = np.exp(-((r - s0) / .05) ** 2)[..., None]                             # glaze pools at the shoulder
    c = c * (1 - .3 * sh) + pool * .3 * sh
    lip = np.clip((r - .945 + .012 * noise(rng, N, 9)) / .03, 0, 1)[..., None]  # and runs thin at the lip
    c = c * (1 - .72 * lip) + clay * .72 * lip
    for size, thr, dark in ((.8, 3.0, .55), (1.5, 3.05, .7), (2.4, 3.2, .6)):   # iron speckle
        c *= 1 - (dark * sp * np.clip((noise(rng, N, size) - thr) * 2.2, 0, 1))[..., None]
    shade = (.3 + .86 * diff)[..., None]
    c = c * shade + 255 * (.2 * spec ** 26 + .3 * spec ** 220)[..., None] * (1 - .6 * lip)
    c *= np.clip(1.04 - .1 * (u + v), .8, 1.2)[..., None]
    alpha = np.clip((1 - r) * N / 2 + .5, 0, 1) * 255
    save(np.dstack([c, alpha]), 'plates/%s%s.webp' % (name, '-bowl' if bowl else ''), 80)


def glass(n=640):
    """The Charred Fig & Verjus Fizz, from above."""
    rng = np.random.default_rng(5)
    y, x = np.mgrid[0:n, 0:n]
    u, v = (x - n / 2 + .5) / (n / 2), (y - n / 2 + .5) / (n / 2)
    r, a = np.hypot(u, v), np.arctan2(v, u)
    c = np.zeros((n, n, 3)); al = np.zeros((n, n))
    liquid = np.clip((.86 - r) * n / 2, 0, 1)
    deep, light = np.array([126., 44, 50]), np.array([214., 118, 92])
    m = np.clip(.5 - .42 * (u + v) + .1 * noise(rng, n, 30), 0, 1)[..., None]
    col = deep * (1 - m) + light * m
    im = Image.new('L', (n, n), 0); d = ImageDraw.Draw(im)                      # bubbles
    for _ in range(170):
        q, b = np.sqrt(rng.random()) * .82, rng.random() * 6.283
        if rng.random() < .5: q = .74 + .1 * rng.random()
        px, py, s = n / 2 * (1 + q * np.cos(b)), n / 2 * (1 + q * np.sin(b)), rng.uniform(1.5, 5.5)
        d.ellipse((px - s, py - s, px + s, py + s), outline=int(rng.uniform(90, 210)), width=1)
        d.point((px - s * .4, py - s * .4), fill=255)
    bub = np.asarray(im.filter(ImageFilter.GaussianBlur(.6)), float)[..., None] / 255
    ice = Image.new('L', (n, n), 0); d = ImageDraw.Draw(ice)
    for ang, px, py, s in ((.35, .42, .44, .21), (1.05, .6, .6, .17)):
        pts = [(n * (px + s * np.cos(ang + k * np.pi / 2)), n * (py + s * np.sin(ang + k * np.pi / 2))) for k in range(4)]
        d.polygon(pts, fill=70); d.line(pts + pts[:1], fill=200, width=5)
    ice = np.asarray(ice.filter(ImageFilter.GaussianBlur(3)), float)[..., None] / 255
    col = col * (1 - .42 * ice) + np.array([246., 214, 196]) * .42 * ice + 235 * .8 * bub
    c += col * liquid[..., None]; al = np.maximum(al, liquid * 242)
    ring = np.exp(-((r - .93) / .035) ** 2) * (.4 + .6 * np.clip(np.cos(a + 2.35), 0, 1) ** 2 + .3 * np.clip(np.cos(a - .8), 0, 1) ** 6)
    edge = (r < .99)
    c += np.array([236., 232, 222]) * (ring * edge)[..., None]
    al = np.maximum(al, np.clip(ring * 1.4, 0, 1) * 235 * edge); al = np.maximum(al, 40 * edge)
    save(np.dstack([c, al]), 'plates/fizz.webp', 80)


def linen(n=560):
    rng = np.random.default_rng(11)
    y, x = np.mgrid[0:n, 0:n]
    th = lambda ax: nd.gaussian_filter(rng.standard_normal((n, n)), (34, .6) if ax else (.6, 34), mode='wrap')
    warp, weft = th(1), th(0)
    w = warp / warp.std() + weft / weft.std() + .9 * np.sin(2 * np.pi * x / 4) * np.sin(2 * np.pi * y / 4)
    w += .35 * noise(rng, n, 70)
    c = np.array([39., 50, 61]) * (1 + .05 * w)[..., None]
    path = os.path.join(IMG, 'linen.webp')
    Image.fromarray(np.clip(c, 0, 255).astype('uint8')).save(path, quality=78, method=6)
    print('linen.webp', os.path.getsize(path) // 1024, 'KB')


if __name__ == '__main__':
    if sys.argv[1:2] == ['cut']:
        cut(sys.argv[2], sys.argv[3], [float(v) for v in sys.argv[4:] if v != '--over'] or None, '--over' in sys.argv)
    elif sys.argv[1:] == ['draw']:
        for i, g in enumerate(GLAZES):
            plate(g, i + 2)
        glass(); linen()
    else:
        print(__doc__)
