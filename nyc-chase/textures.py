"""Procedural textures (numpy / OpenCV / PIL). Nothing here is photographic or downloaded."""
import math
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import choreo as C

CJK = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'
BOLD = '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'
SERIF = '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'
# painted ground map extents (world metres)
GX0, GX1, GY0, GY1, GRES = -60., 60., -70., 272., .03


def fbm(n, beta=1.6, seed=0, lo=1, m=None):
    """Tileable 1/f^beta noise in 0..1 (n x m)."""
    m = m or n
    r = np.random.default_rng(seed)
    f = np.hypot(np.fft.fftfreq(n)[:, None] * n, np.fft.rfftfreq(m)[None] * m)
    a = np.where(f >= lo, 1 / np.maximum(f, 1) ** beta, 0)
    x = np.fft.irfft2(np.fft.rfft2(r.normal(size=(n, m))) * a, s=(n, m)).astype(np.float32)
    lo_, hi_ = np.percentile(x, [.5, 99.5])
    return np.clip((x - lo_) / (hi_ - lo_), 0, 1)


def normal_map(h, strength):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    gy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * strength
    n = np.dstack([-gx, -gy, np.ones_like(h)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return (n * .5 + .5).astype(np.float32)


def srgb(lin):
    lin = np.clip(lin, 0, 1)
    return np.where(lin < .0031308, lin * 12.92, 1.055 * lin ** (1 / 2.4) - .055).astype(np.float32)


# ---------------------------------------------------------------- brick
def brick(tints, n=2048):
    """Running bond, 16 stretchers x 48 courses = 3.25 x 3.2 m tile. -> list of sRGB maps, normal map."""
    rng = np.random.default_rng(3)
    y, x = np.mgrid[0:n, 0:n].astype(np.float32) / n
    wob = (fbm(n, 1.8, 1) - .5) * .0016
    row = np.floor((y + wob) * 48).astype(int) % 48
    fy = ((y + wob) * 48) % 1
    u = (x + wob) * 16 + (row % 2) * .5
    col = np.floor(u).astype(int) % 16
    fx = u % 1
    m = np.minimum(np.minimum(fx, 1 - fx) * 16 / 16 * 3.0, np.minimum(fy, 1 - fy))
    mortar = 1 - np.clip((m - .055) / .06, 0, 1)
    tone = rng.normal(0, 1, (48, 16))[row, col].astype(np.float32)
    hue = rng.random((48, 16))[row, col].astype(np.float32)
    grit = fbm(n, .7, 5)
    big = fbm(n, 1.7, 6)
    out = []
    for base, mort in tints:
        c = np.array(base, np.float32)[None, None] * (1 + .17 * tone[..., None]) * (.72 + .56 * grit[..., None])
        c = c * (1 + (hue[..., None] > .86) * -.38)
        c = c * (.78 + .44 * big[..., None])
        c = c * (1 - mortar[..., None]) + np.array(mort, np.float32) * (.7 + .5 * grit[..., None]) * mortar[..., None]
        out.append(srgb(c))
    return out, normal_map(-mortar * 1.0 + .35 * grit + .1 * tone, 1.5)


def grime(n=1024):
    """Streaky vertical soot (tileable), multiplier."""
    a = fbm(n, 1.5, 21)
    s = cv2.resize(fbm(n, 1.0, 22)[:24], (n, n), interpolation=cv2.INTER_CUBIC)
    return np.clip(.50 + .42 * a + .30 * s, .25, 1.)


# ---------------------------------------------------------------- road
def asphalt(n=2048):
    """4 m tile: neutral detail multiplier around 1 (stored /2) + normal map."""
    f = fbm(n, .45, 31)
    peb = cv2.GaussianBlur(np.random.default_rng(1).random((n, n)).astype(np.float32), (0, 0), 1.3, borderType=cv2.BORDER_REFLECT)
    peb = (peb - peb.mean()) / peb.std()
    med = fbm(n, 1.3, 33)
    d = 1 + .16 * np.clip(peb, -2, 2.6) + .5 * (f - .5) + .5 * (med - .5)
    # fine alligator cracks from a voronoi-ish ridge field
    r = np.abs(fbm(n, 1.75, 34) - .5) + .55 * np.abs(fbm(n, 1.5, 35) - .5)
    crack = np.clip(1 - r / .012, 0, 1) * (fbm(n, 2., 36) > .5)
    d = d * (1 - .75 * crack)
    h = .30 * np.clip(peb, -2, 2) + 1.2 * med - 2.5 * crack
    return np.clip(d / 2, 0, 1).astype(np.float32), normal_map(h, 1.0)


def concrete(n=2048):
    """6 m tile of 1.5 m sidewalk flags, + normal."""
    y, x = np.mgrid[0:n, 0:n].astype(np.float32) / n
    fx, fy = (x * 4) % 1, (y * 4) % 1
    e = np.minimum(np.minimum(fx, 1 - fx), np.minimum(fy, 1 - fy))
    j = 1 - np.clip((e - .004) / .006, 0, 1)
    t = np.random.default_rng(8).normal(0, 1, (4, 4))[(y * 4).astype(int) % 4, (x * 4).astype(int) % 4]
    g, b = fbm(n, .6, 41), fbm(n, 1.7, 42)
    gum = (cv2.GaussianBlur((np.random.default_rng(9).random((n, n)) > .99985).astype(np.float32), (0, 0), 4) > .004)
    c = .155 * (1 + .08 * t) * (.75 + .5 * g) * (.62 + .76 * b) * (1 - .7 * j) * (1 - .45 * gum)
    wet = np.clip((fbm(n, 1.9, 43) - .52) * 4, 0, 1)
    rgb = c[..., None] * np.array([1.0, .96, .90]) * (1 - .45 * wet[..., None])
    return np.dstack([srgb(rgb), (.62 - .42 * wet)]).astype(np.float32), normal_map(-1.6 * j + .3 * g, 1.2)


def ground_map():
    """World-space painted street: albedo (sRGB) + wetness in alpha. Row 0 = north edge."""
    W, H = int((GX1 - GX0) / GRES), int((GY1 - GY0) / GRES)
    rng = np.random.default_rng(12)

    def big(beta, seed, scale=1.):
        n = fbm(1024, beta, seed)
        k = int(1024 * scale)
        t = np.tile(n, (H // k + 2, W // k + 2)) if scale == 1 else None
        if t is None:
            up = cv2.resize(n, (k, k), interpolation=cv2.INTER_CUBIC)
            t = np.tile(up, (H // k + 2, W // k + 2))
        return t[:H, :W]
    px = lambda x, y: ((np.asarray(x, float) - GX0) / GRES, (GY1 - np.asarray(y, float)) / GRES)
    alb = np.full((H, W), .082, np.float32)
    alb *= .74 + .52 * big(1.5, 51, 1.)
    alb *= .80 + .40 * big(1.7, 52, 3.)
    # utility-cut patches and tar seams
    for i in range(110):
        x, y = rng.uniform(-8, 6), rng.uniform(GY0, GY1)
        w, h = rng.uniform(.8, 2.6), rng.uniform(1.2, 9)
        a, b = px([x, x + w], [y + h, y])
        a, b = a.astype(int), b.astype(int)
        alb[max(b[0], 0):b[1], a[0]:a[1]] *= rng.uniform(.62, 1.30)
        cv2.rectangle(alb, (int(a[0]), int(b[0])), (int(a[1]), int(b[1])), .040, 1)
    crack = np.zeros((H, W), np.uint8)
    for i in range(420):
        p = np.array([rng.uniform(-8, 8) if i % 3 else rng.uniform(-58, 58), rng.uniform(GY0, GY1)])
        th = rng.choice([0, math.pi / 2]) + rng.normal(0, .3)
        P = [p]
        for k in range(rng.integers(15, 60)):
            th += rng.normal(0, .28)
            p = p + .22 * np.array([math.cos(th), math.sin(th)]); P.append(p)
        P = np.array(P); x, y = px(P[:, 0], P[:, 1])
        cv2.polylines(crack, [np.round(np.stack([x, y], 1) * 8).astype(np.int32)], False, 255, int(rng.integers(1, 3)), cv2.LINE_AA, 3)
    c = crack.astype(np.float32) / 255
    alb *= 1 - .72 * c
    del crack
    rgb = np.dstack([alb * 1.0, alb * .985, alb * .96])
    # lane wear: polished wheel tracks
    xs = np.linspace(GX0, GX1, W)
    track = sum(np.exp(-((xs - q) / .32) ** 2) for q in (-5.4, -3.7, -2.5, -.8, .8, 2.4, 3.7, 5.4))
    rgb *= (1 + .16 * track[None, :, None]).astype(np.float32)
    # --- paint
    wear = np.clip((big(1.1, 55, 1.) - .24) * 3.2, 0, 1) * np.clip(.35 + .9 * big(1.6, 56, 2.), 0, 1)
    mask = np.zeros((H, W), np.uint8)
    ymask = np.zeros((H, W), np.uint8)

    def quad(M, P):
        P = np.array(P, float); x, y = px(P[:, 0], P[:, 1])
        cv2.fillPoly(M, [np.round(np.stack([x, y], 1) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)

    def rect(M, x0, x1, y0, y1):
        quad(M, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)])
    segs = [(GY0, -14.5), (14.5, 85.5), (114.5, 222.), (258., 266.)]
    for a, b in segs:
        for q in (-.17, .07):
            rect(ymask, q, q + .10, a, b)
        for sx in (-1, 1):
            rect(mask, sx * 5.75 - .05, sx * 5.75 + .05, a, b)
            y = a + 1
            while y < b - 3:
                rect(mask, sx * 2.95 - .06, sx * 2.95 + .06, y, y + 3.0); y += 9
    can = lambda x: C.CANAL + C.CANAL_SLOPE * x
    for yc, hw in ((C.BROOME, 6.5), (C.ELIZ, 6.5)):                          # ladder crosswalks
        for s in (-1, 1):
            for k in range(12):
                x = -7.3 + k * 1.27
                rect(mask, x, x + .62, yc + s * (hw + .7), yc + s * (hw + 3.9))
            rect(mask, (.3 if s < 0 else -7.7), (7.7 if s < 0 else -.3), yc + s * (hw + 5.0), yc + s * (hw + 5.5))
            for k in range(10):
                y = yc - 5.9 + k * 1.24
                rect(mask, s * (8 + .7), s * (8 + 3.9), y, y + .6)
        for s in (-1, 1):
            for q in (-.15, .06):
                rect(ymask, min(s * 14, s * 60), max(s * 14, s * 60), yc + q, yc + q + .10)
    for s in (-1, 1):
        for k in range(12):
            x = -7.3 + k * 1.27
            y0 = can(x) + s * 9.4
            quad(mask, [(x, y0), (x + .62, y0 - .14), (x + .62, y0 - .14 + s * 3.2), (x, y0 + s * 3.2)])
        for k in range(13):
            d = -7.4 + k * 1.2
            x0, x1 = s * 8.8, s * 12.
            quad(mask, [(x0, can(x0) + d), (x1, can(x1) + d), (x1, can(x1) + d + .6), (x0, can(x0) + d + .6)])
        for q in (-.15, .08):
            x0, x1 = s * 14, s * 60
            quad(ymask, [(x0, can(x0) + q), (x1, can(x1) + q), (x1, can(x1) + q + .1), (x0, can(x0) + q + .1)])
    m = (mask.astype(np.float32) / 255 * wear * .92)[..., None]
    rgb = rgb * (1 - m) + np.array([.50, .49, .455], np.float32) * m
    m = (ymask.astype(np.float32) / 255 * wear * .95)[..., None]
    rgb = rgb * (1 - m) + np.array([.52, .27, .028], np.float32) * m
    del mask, ymask, m
    # --- standing water: low spots, gutters, cracks
    n1, n2 = big(1.75, 61, 4.), big(1.35, 62, 1.)
    gut = np.clip(np.abs(np.abs(xs) - 7.75) * -1.6 + 1, 0, 1)[None].astype(np.float32)
    w = n1 * .80 + n2 * .30 + gut * .24 - track[None].astype(np.float32) * .035 + c * .1
    puddle = np.clip((w - .695) * 11, 0, 1)
    damp = np.clip((w - .30) * 2.5, 0, 1)
    wet = np.clip(.34 * damp + .66 * puddle, 0, 1)
    rgb *= (1 - .42 * damp - .22 * puddle)[..., None]
    out = np.empty((H, W, 4), np.uint8)
    out[..., :3] = (srgb(rgb) * 255 + .5).astype(np.uint8)
    out[..., 3] = (wet * 255).astype(np.uint8)
    return out


# ---------------------------------------------------------------- windows & shops
def window_atlas(n=256):
    """4x4 cells of apartment windows. RGB albedo/emission, A = emission mask."""
    r = np.random.default_rng(71)
    out = np.zeros((n * 4, n * 4, 4), np.float32)
    y, x = np.mgrid[0:n, 0:n].astype(np.float32) / n
    for i in range(16):
        c = np.zeros((n, n, 3), np.float32) + .010
        lit = i >= 11
        if lit:
            warm = np.array([(1., .55, .20), (1., .66, .32), (.95, .72, .45), (1., .5, .16), (.62, .75, .9)][i - 11])
            g = np.exp(-(((x - r.uniform(.3, .7)) / .55) ** 2 + ((y - .25) / .7) ** 2))
            c = c + (warm * (.25 + .75 * g[..., None]))
            for k in range(4):
                a, b = r.uniform(0, .85), r.uniform(.45, .8)
                c[int(b * n):, int(a * n):int((a + r.uniform(.08, .25)) * n)] *= .35
        k = i % 5
        fab = np.array([(.35, .32, .27), (.22, .10, .08), (.40, .38, .34), (.12, .16, .2), (.30, .26, .18)][k])
        fold = .72 + .28 * np.sin(x * 2 * math.pi * 11 + 2 * np.sin(y * 5))
        if k in (0, 1, 3):                                         # drapes
            w = .16 + .16 * r.random() + .04 * np.sin(y * 4 + i)
            m = ((x < w) | (x > 1 - w))[..., None]
            c = np.where(m, fab * fold[..., None] * (.9 if lit else .22), c)
        elif k == 2:                                               # roller blind
            h = r.uniform(.25, .75)
            c = np.where((y < h)[..., None], fab * (.8 if lit else .30), c)
        else:                                                      # venetian
            sl = (.55 + .45 * (((y * 26) % 1) > .35))
            c = np.where((y < .92)[..., None], fab * sl[..., None] * (.75 if lit else .26), c)
        q = out[(i // 4) * n:(i // 4 + 1) * n, (i % 4) * n:(i % 4 + 1) * n]
        q[..., :3] = c
        q[..., 3] = 1. if lit else 0.
    return out


def shop_atlas():
    """4 x 4 cells of shop-window interiors (1024 x 512 each)."""
    r = np.random.default_rng(81)
    W, H = 1024, 512
    A = np.zeros((H * 4, W * 4, 3), np.float32)
    words = ['烤鴨 叉燒', '特價', 'SALE', '電話卡', '新鮮水果', '開市', 'FRESH', '點心', 'ATM INSIDE', '早餐 $5', '粥粉麵飯', '中藥']
    for i in range(16):
        warm = [(1., .62, .27), (1., .78, .50), (.80, .92, 1.), (1., .55, .20)][i % 4]
        im = np.zeros((H, W, 3), np.float32)
        yy = np.linspace(0, 1, H)[:, None, None]
        im += np.array(warm) * (.62 - .42 * yy)
        for k in range(5):                                          # ceiling tubes
            x = int((k + .5) * W / 5 + r.normal(0, 12))
            cv2.line(im, (x, 40), (int(W / 2 + (x - W / 2) * .55), 120), tuple(np.array(warm) * 3.2), 9, cv2.LINE_AA)
        for row in range(4):                                        # shelving with stock
            y0 = 175 + row * 78
            x = 0
            while x < W:
                w = int(r.uniform(9, 34)); h = int(r.uniform(28, 62))
                col = np.array([(.8, .12, .06), (.9, .55, .05), (.1, .45, .12), (.9, .85, .7), (.08, .2, .5), (.55, .2, .08), (.9, .75, .1)][r.integers(7)])
                im[y0 + 66 - h:y0 + 66, x:x + w] = col * np.array(warm) * r.uniform(.25, .95)
                x += w + int(r.integers(0, 5))
            im[y0 + 66:y0 + 72] = .10
        if i % 4 == 0:                                              # hanging roast ducks
            for k in range(11):
                x = 70 + k * 84
                cv2.line(im, (x, 60), (x, 150), (.2, .2, .2), 3)
                cv2.ellipse(im, (x, 205), (22, 52), 0, 0, 360, (.55, .16, .03), -1, cv2.LINE_AA)
        for k in range(int(r.integers(0, 3))):                      # people inside
            x = int(r.uniform(80, W - 80))
            cv2.ellipse(im, (x, 440), (52, 130), 0, 0, 360, (.03, .025, .025), -1, cv2.LINE_AA); cv2.circle(im, (x, 285), 27, (.05, .035, .03), -1, cv2.LINE_AA)
        im = cv2.GaussianBlur(im, (0, 0), 3.2)
        pil = Image.fromarray((np.clip(im / 1.6, 0, 1) * 255).astype(np.uint8)); d = ImageDraw.Draw(pil)
        for k in range(int(r.integers(2, 6))):                      # posters on the glass
            x, y = r.uniform(20, W - 220), r.uniform(150, 380)
            s = words[r.integers(len(words))]
            f = ImageFont.truetype(CJK, int(r.integers(34, 66)))
            bb = d.textbbox((0, 0), s, font=f)
            bg, fg = [((225, 40, 30), (255, 225, 90)), ((250, 240, 215), (190, 20, 20)), ((250, 205, 30), (180, 15, 15)), ((240, 245, 240), (20, 90, 50))][r.integers(4)]
            d.rectangle((x, y, x + bb[2] + 24, y + bb[3] + 20), fill=bg); d.text((x + 12, y + 8), s, font=f, fill=fg)
        a = np.array(pil).astype(np.float32) / 255 * 1.6
        if i % 3 == 0:                                              # neon
            t = Image.new('L', (W, H)); dt = ImageDraw.Draw(t)
            x = int(r.uniform(300, 700))
            dt.text((x, 118), ['OPEN', '營業中', '酒吧', 'OPEN'][i % 4], font=ImageFont.truetype(CJK, 78), fill=255, anchor='mm')
            t = np.array(t).astype(np.float32) / 255
            col = np.array([(1, .1, .06), (.1, .9, .5), (.2, .5, 1.)][i % 3 if i < 9 else 1])
            a = a + (t + 1.2 * cv2.GaussianBlur(t, (0, 0), 12))[..., None] * col * 2.2
        A[(i // 4) * H:(i // 4 + 1) * H, (i % 4) * W:(i % 4 + 1) * W] = a
    return np.clip(A / 3., 0, 1)


SIGNS = [('金龍酒家', 'GOLDEN DRAGON RESTAURANT', (150, 16, 14), (255, 214, 90)), ('福州魚丸', 'FUZHOU FISH BALL', (238, 232, 214), (176, 18, 20)),
         ('永安大藥房', 'WING ON PHARMACY', (16, 84, 52), (250, 246, 230)), ('東方麵包店', 'EASTERN BAKERY', (244, 190, 36), (160, 16, 16)),
         ('大利肉食公司', 'DAI LEE MEAT MARKET', (176, 26, 22), (250, 246, 236)), ('新世界書局', 'NEW WORLD BOOKS', (22, 42, 104), (250, 240, 210)),
         ('', 'CANAL HARDWARE & LOCKS', (24, 26, 30), (240, 188, 30)), ('榮記燒臘', 'WING KEE ROAST DUCK', (238, 232, 214), (150, 20, 16)),
         ('', 'LUCKY 8 DELI GROCERY', (20, 104, 60), (252, 248, 236)), ('珠寶金行', 'JADE & GOLD JEWELRY', (120, 12, 20), (250, 210, 100)),
         ('海鮮批發', 'SEAFOOD WHOLESALE', (14, 74, 110), (246, 246, 240)), ('', 'MOTT ST. BARBER', (230, 226, 214), (24, 34, 84)),
         ('越南河粉', 'PHO SAIGON', (204, 60, 22), (255, 236, 190)), ('茶莊', 'TEN MOUNTAIN TEA CO.', (34, 62, 40), (226, 206, 150)),
         ('', 'CHECKS CASHED 24 HRS', (246, 204, 20), (18, 18, 18)), ('旅行社', 'EASTBOUND TRAVEL', (28, 92, 150), (255, 255, 250))]


def sign_atlas():
    """16 fascia signs, 2048 x 256 each, stacked."""
    A = Image.new('RGB', (2048, 4096))
    d = ImageDraw.Draw(A)
    for i, (cn, en, bg, fg) in enumerate(SIGNS):
        y = i * 256
        d.rectangle((0, y, 2048, y + 256), fill=bg)
        d.rectangle((14, y + 14, 2034, y + 242), outline=fg, width=6)
        if cn:
            d.text((560, y + 126), cn, font=ImageFont.truetype(CJK, 190 if len(cn) < 6 else 160), fill=fg, anchor='mm')
            sz = min(120, int(1750 / len(en) * 1.0))
            d.text((1500, y + 128), en, font=ImageFont.truetype(BOLD, min(sz, 86)), fill=fg, anchor='mm')
        else:
            d.text((1024, y + 128), en, font=ImageFont.truetype(BOLD, min(150, int(2900 / len(en)))), fill=fg, anchor='mm')
    a = np.array(A).astype(np.float32) / 255
    return a * (.80 + .20 * cv2.resize(fbm(512, 1.4, 90), (2048, 4096)))[..., None]


BLADES = [('金龍酒家', (190, 24, 18), (255, 220, 90)), ('大藥房', (244, 188, 24), (170, 14, 14)), ('按摩足療', (20, 96, 60), (255, 250, 230)), ('燒臘飯店', (250, 238, 210), (180, 20, 18)),
          ('珠寶', (120, 14, 22), (255, 214, 110)), ('卡拉OK', (30, 40, 120), (255, 120, 170)), ('理髮', (246, 246, 240), (20, 40, 130)), ('海鮮酒樓', (208, 44, 20), (255, 232, 130))]


def blade_atlas():
    A = Image.new('RGB', (2048, 1024)); d = ImageDraw.Draw(A)
    for i, (s, bg, fg) in enumerate(BLADES):
        x = i * 256
        d.rectangle((x, 0, x + 256, 1024), fill=bg); d.rectangle((x + 12, 12, x + 244, 1012), outline=fg, width=7)
        n = len(s); h = 960 / n
        for k, ch in enumerate(s):
            d.text((x + 128, 32 + h * (k + .5)), ch, font=ImageFont.truetype(CJK, int(min(206, h * .92))), fill=fg, anchor='mm')
    return np.array(A).astype(np.float32) / 255


def shutter():
    """Two graffitied roll-down gates side by side (2048 x 1024) + normals."""
    r = np.random.default_rng(95)
    y = np.linspace(0, 1, 1024, endpoint=False)
    rib = np.abs(((y * 30) % 1) - .5) * 2
    a = np.zeros((1024, 2048, 3), np.float32) + np.array([.42, .42, .41]) * (.72 + .4 * rib[:, None, None])
    a *= (.62 + .6 * cv2.resize(fbm(512, 1.6, 96), (2048, 1024)))[..., None]
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)); d = ImageDraw.Draw(im)
    for k in range(9):                                              # looping tags
        x0, y0 = r.uniform(60, 1800), r.uniform(250, 850)
        t = np.linspace(0, r.uniform(9, 17), 160)
        s = r.uniform(35, 85)
        X = x0 + s * (np.cos(t * r.uniform(1.4, 2.4)) * r.uniform(.4, .8) + t * .42); Y = y0 + s * np.sin(t * r.uniform(1.7, 2.9))
        col = [(20, 20, 24), (28, 30, 90), (150, 24, 30), (225, 225, 230), (30, 100, 70)][r.integers(5)]
        d.line(list(zip(X, Y)), fill=col, width=int(r.integers(7, 20)), joint='curve')
    a = np.array(im).astype(np.float32) / 255
    h = np.repeat(rib[:, None], 2048, 1).astype(np.float32)
    return a, normal_map(h, 6.)


def tower_atlas(n=512):
    """Distant high-rise curtain walls: 4 variants side by side; A = lit windows."""
    r = np.random.default_rng(99)
    out = np.zeros((n, n * 4, 4), np.float32)
    for i in range(4):
        nx, ny = [(16, 32), (12, 26), (20, 40), (10, 32)][i]
        base = np.array([(.36, .30, .25), (.24, .27, .32), (.42, .36, .30), (.30, .24, .21)][i])
        q = np.zeros((n, n, 4), np.float32); q[..., :3] = base
        for a in range(nx):
            for b in range(ny):
                x0, x1 = int((a + .2) * n / nx), int((a + .8) * n / nx)
                y0, y1 = int((b + .25) * n / ny), int((b + .8) * n / ny)
                lit = r.random() < .12
                q[y0:y1, x0:x1, :3] = np.array([1., .68, .34]) * r.uniform(.3, 1.) if lit else base * .28
                q[y0:y1, x0:x1, 3] = float(lit)
        out[:, i * n:(i + 1) * n] = q
    return out


# ---------------------------------------------------------------- sky
def sky(w=2048):
    """Equirect HDR dusk sky, linear float RGB. Blender mapping: u = .5 - atan2(y, x) / 2pi."""
    h = w // 2
    v, u = np.mgrid[0:h, 0:w].astype(np.float32)
    el = (0.5 - (v + .5) / h) * math.pi
    az = ((u + .5) / w - .5) * 2 * math.pi
    D = np.dstack([np.cos(el) * np.cos(az), -np.cos(el) * np.sin(az), np.sin(el)])   # direction per texel
    s = C.SUN / np.linalg.norm(C.SUN)
    cs = np.clip(D @ s, -1, 1)
    z = np.clip(D[..., 2], 0, 1)
    zen, mid, hor = np.array([.135, .215, .40]), np.array([.42, .47, .58]), np.array([1.02, .74, .50])
    a = np.clip(z / .16, 0, 1) ** .7
    b = np.clip((z - .10) / .7, 0, 1) ** .75
    c = hor * (1 - a[..., None]) + mid * a[..., None]
    c = c * (1 - b[..., None]) + zen * b[..., None]
    west = np.clip((cs + .3) / 1.3, 0, 1)
    c = c * (.62 + .85 * west[..., None] ** 1.5)
    # high streaky clouds on a plane, lit warm from the sun side
    k = 1 / np.maximum(D[..., 2], .035)
    px, py = D[..., 0] * k, D[..., 1] * k
    N = fbm(1024, 1.55, 101, lo=2); N2 = fbm(1024, 1.25, 102, lo=3)
    smp = lambda T, X, Y: cv2.remap(T, ((X % 1) * 1023).astype(np.float32), ((Y % 1) * 1023).astype(np.float32), cv2.INTER_LINEAR)
    d = smp(N, px * .045 + py * .012, py * .10) * .72 + smp(N2, px * .11, py * .21) * .38
    d = np.clip((d - .46) * 3.0, 0, 1) * np.clip(D[..., 2] / .10, 0, 1)
    under = np.clip((cs + .15), 0, 1)[..., None]
    cl = np.array([.44, .43, .50]) * (.55 + .35 * z[..., None]) + np.array([1.9, 1.02, .52]) * under ** 2.2 * np.exp(-z[..., None] * 1.6)
    c = c * (1 - .82 * d[..., None]) + cl * .82 * d[..., None]
    # aureole
    c = c + np.array([3.4, 2.1, 1.0]) * np.exp((cs[..., None] - 1) * 26) + np.array([9., 6., 3.2]) * np.exp((cs[..., None] - 1) * 380)
    below = D[..., 2] < 0
    c[below] = np.array([.16, .13, .11])
    return c.astype(np.float32)


if __name__ == '__main__':
    import sys, time
    t = time.time()
    g = ground_map(); print('ground', g.shape, round(time.time() - t, 1))
    out = sys.argv[1]
    cv2.imwrite(out + '/ground_prev.jpg', cv2.resize(g[..., 2::-1], None, fx=.12, fy=.12, interpolation=cv2.INTER_AREA)[-1500:, :])
    a = shop_atlas(); cv2.imwrite(out + '/shops.jpg', cv2.resize(a[..., ::-1] ** .5 * 255, None, fx=.4, fy=.4))
    s = sky(1024); cv2.imwrite(out + '/sky.jpg', np.clip(s[:, :, ::-1] / (1 + s[:, :, ::-1]) * 1.4, 0, 1) ** (1 / 2.2) * 255)
    b, n = brick([((.30, .105, .066), (.30, .27, .24))], 1024); cv2.imwrite(out + '/brick.jpg', b[0][..., ::-1] * 255)
    print(round(time.time() - t, 1))
