"""Digitise refs/contour_map.jpg into a metric elevation model (assets/dem.bin).

Coastline  : flood-filled automatically from the ink drawing.
Cliff band : hatched strip on the west (coast -> traced cliff-top polyline).
Contours   : traced polylines (sketch pixel coordinates) used as hard constraints
             for a thin-plate/membrane solve, so slopes stay smooth between them.
Heights are "raw" metres on the sketch's 0..100 scale; CONFIG.terrainHeightScale
is applied later by build_world.mjs.
"""
import numpy as np, json, sys
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
import scipy.sparse as sp, scipy.sparse.linalg as spl

W, H = 864, 1152
Y0, Y1 = 150, 1010            # working window (rows)
img = np.asarray(Image.open('refs/contour_map.jpg').convert('L')).astype(np.float32)
bg = ndi.gaussian_filter(img, 40)
ink = (img < bg - 60)

# ---- coastline: flood the paper from outside, whatever is enclosed by the coast ink is land
thick = ndi.binary_dilation(ink, iterations=1)
lab, n = ndi.label(~thick)
outside = lab == lab[5, 5]
solid = ~outside
solid = ndi.binary_erosion(solid, iterations=1)
solid = ndi.binary_opening(solid, structure=np.hypot(*np.mgrid[-9:10,-9:10]) <= 9)
lab, n = ndi.label(solid)
land = lab == lab[541, 296]
land = ndi.binary_fill_holes(land)
land = ndi.gaussian_filter(land.astype(np.float32), 1.2) > .5
print('land px', land.sum(), 'bbox', np.argwhere(land).min(0), np.argwhere(land).max(0))

def poly(points, closed=True, width=1):
    im = Image.new('L', (W, H)); d = ImageDraw.Draw(im)
    p = [tuple(map(float, q)) for q in points]
    d.line(p + ([p[0]] if closed else []), fill=255, width=width)
    return np.asarray(im) > 0
def fill(points):
    im = Image.new('L', (W, H)); ImageDraw.Draw(im).polygon([tuple(map(float, q)) for q in points], fill=255)
    return np.asarray(im) > 0
def smooth(points, n=8, closed=True):
    p = np.array(points, float); m = len(p); out = []
    for i in range(m if closed else m - 1):
        g = (lambda k: p[k % m]) if closed else (lambda k: p[min(max(k, 0), m - 1)])
        a, b, c, d = g(i-1), g(i), g(i+1), g(i+2)
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3))
    if not closed: out.append(p[-1])
    return np.array(out)

# ---- traced geometry (sketch px) -------------------------------------------------
cliff_top = [(303,244),(305,265),(300,278),(280,291),(262,298),(256,310),(254,330),(247,352),(232,358),(224,375),(232,395),
 (235,410),(225,425),(222,445),(210,462),(195,472),(178,485),(167,497),(163,512),(153,528),(152,543),(165,552),(167,568),
 (172,585),(182,602),(199,620),(210,647),(202,670),(188,690),(185,710),(197,738),(220,750),(258,762),(271,780),(272,805),
 (285,820),(290,850),(307,860),(315,875),(350,885),(358,905)]
# raw height of the cliff edge, tapering into the beaches at either end
def edge_h(y): return np.interp(y, [240,265,300,350,420,480,530,600,650,710,750,800,850,885,908], [4,9,16,28,44,56,63,60,57,55,47,34,21,11,4])
C = {
 5:  [(295,295),(320,267),(350,255),(380,250),(410,255),(445,270),(475,267),(490,290),(510,312),(540,325),(600,307),(620,322),(655,355),(667,390),(655,420),(655,460),(675,495),(687,530),(680,560),(660,590),(650,630),(635,650),(645,670),(646,715),(630,750),(600,775),(575,784),(550,775),(525,760),(495,758),(460,767),(430,782),(407,810),(402,842),(409,867),(395,887),(375,895)],
 10: [(275,307),(310,297),(330,282),(360,274),(385,275),(410,287),(440,302),(465,327),(495,350),(525,356),(555,351),(580,357),(595,375),(600,405),(605,430),(615,470),(620,500),(631,535),(625,570),(602,615),(590,640),(585,680),(565,710),(520,715),(475,732),(450,755),(420,775),(405,795),(395,825),(380,857),(365,860),(340,852),(312,846)],
 20: [(280,325),(300,315),(330,307),(365,300),(385,301),(420,322),(450,365),(485,390),(510,400),(535,420),(560,465),(565,500),(572,540),(565,570),(540,600),(530,640),(510,675),(450,700),(420,720),(395,747),(383,775),(365,802),(352,816),(330,820),(305,806)],
 30: [(285,337),(310,321),(340,317),(370,320),(390,330),(410,350),(430,380),(455,415),(480,430),(500,455),(517,485),(517,525),(512,555),(500,577),(485,602),(480,635),(460,655),(430,680),(405,715),(380,745),(364,775),(345,797),(328,805),(300,784)],
 40: [(290,350),(310,337),(330,335),(355,342),(375,357),(385,390),(400,415),(410,445),(432,465),(447,500),(455,535),(447,565),(437,585),(432,615),(400,635),(390,670),(360,715),(350,745),(325,762),(305,755),(292,742)],
 55: [(292,385),(312,365),(330,366),(348,380),(356,410),(372,440),(388,470),(402,505),(408,535),(402,570),(385,605),(365,640),(350,685),(332,715),(312,722),(295,712),(280,690)],
 75: [(325,405),(337,420),(345,455),(360,490),(372,517),(370,550),(360,590),(342,615),(332,650),(315,675),(300,676),(285,662),(270,635),(262,600),(248,565),(242,530),(247,500),(260,465),(280,430),(305,410)],
 87: [(310,442),(325,470),(338,520),(339,560),(325,610),(305,635),(290,630),(275,600),(262,565),(257,530),(264,495),(285,465)],
 98: [(296,501),(310,504),(322,518),(328,541),(322,562),(310,577),(290,580),(273,567),(264,545),(266,523),(278,506)],
}
cen = np.array([310, 560.])

yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
ct = smooth(cliff_top, 10, closed=False)
top_mask = poly(ct, closed=False)
dt_top, idx = ndi.distance_transform_edt(~top_mask, return_indices=True)
edge = edge_h(idx[0].astype(float)); edge = ndi.gaussian_filter(edge, 6)
dcoast_in = ndi.distance_transform_edt(land)
dcoast_out = ndi.distance_transform_edt(~land)
sd = dcoast_in - dcoast_out                # signed distance to coast, + on land

# inland polygon = land minus cliff band: close cliff-top line far to the east
inland = fill(np.vstack([ct, [(360,1000),(860,1000),(860,150),(303,150)]])) & land
band = land & ~inland
print('band px', band.sum())

# ---- constrained solve (membrane + thin plate) on inland region ------------------
fixed = np.full((H, W), np.nan, np.float32)
for h, p in C.items():
    m = poly(smooth(p, 10, h >= 75), h >= 75) & inland & (dt_top > 7)
    # contours that run behind the cliff edge are not constraints there: the cliff-edge height wins
    fixed[m] = h
pad = (xx-302)**2 + (yy-543)**2 < 29**2      # flat summit pad for the lighthouse compound
fixed[pad] = 100
fixed[top_mask & land] = edge[top_mask & land]
fixed[land & (dcoast_in < 1.5) & inland] = 1.0
r0, r1 = Y0, Y1
reg = inland[r0:r1] | (top_mask[r0:r1] & land[r0:r1]); F = fixed[r0:r1]
ids = -np.ones(reg.shape, int); ids[reg] = np.arange(reg.sum()); N = reg.sum()
# graph Laplacian with natural boundaries
rows, cols = [], []
for dy, dx in ((0,1),(1,0)):
    a = ids[:reg.shape[0]-dy, :reg.shape[1]-dx]; b = ids[dy:, dx:]
    ok = (a >= 0) & (b >= 0); rows.append(a[ok]); cols.append(b[ok])
i = np.concatenate(rows); j = np.concatenate(cols)
A = sp.coo_matrix((np.ones(len(i)), (i, j)), (N, N)).tocsr(); A = A + A.T
L = sp.diags(np.asarray(A.sum(1)).ravel()) - A
f = F[reg]; w = np.where(np.isnan(f), 0, 1.0); f = np.nan_to_num(f)
M = L.T @ L * 6.0 + L * .05 + sp.diags(w * .6)
print('solve', N); x0 = spl.spsolve(M.tocsc(), w * .6 * f)
h = np.zeros((H, W), np.float32); tmp = np.zeros(reg.shape, np.float32); tmp[reg] = x0; h[r0:r1] = tmp

# ---- cliff band profile: rocky toe, near-vertical face, rounded lip ---------------
t = np.clip(dcoast_in / (dcoast_in + dt_top + 1e-3), 0, 1)
prof = np.interp(t, [0, .10, .24, .40, .62, .80, .92, 1], [0, .035, .10, .42, .78, .93, .985, 1.0])
h[band] = (edge * prof)[band]
# sea bed
sea = -np.interp(dcoast_out, [0, 6, 20, 60, 200], [0.0, 1.6, 4.0, 9, 20])
h[~land] = sea[~land]

# ---- low shore: bays get a shallow beach ramp, headlands a small rocky bank -------
conc = ndi.gaussian_filter(land.astype(np.float32), 26)
cidx = ndi.distance_transform_edt(~((dcoast_in > 0) & (dcoast_in < 1.5)), return_distances=False, return_indices=True)
conc_c = conc[cidx[0], cidx[1]]
bay = np.clip((conc_c - .47) / .12, 0, 1); bay = ndi.gaussian_filter(bay, 8)
westness = ndi.gaussian_filter((band & (edge > 12)).astype(np.float32), 9); westness = np.clip(westness*3, 0, 1)
south_bay = np.exp(-(((xx-470)/85)**2 + ((yy-800)/48)**2)); bay = np.clip(np.maximum(bay, south_bay*1.4), 0, 1) * (1-westness)
d = np.clip(dcoast_in, 0, 60)
bank = np.interp(d, [0, 3, 8, 14, 30], [0, 3.2, 6.0, 6.8, 6.8]); beach = np.interp(d, [0, 14, 24, 34, 60], [0, 2.6, 4.4, 7.2, 9])
near = np.exp(-(d/20)**2)
shore = bank*(1-bay) + beach*bay
m = inland
h[m] = np.where(d[m] < 60, np.maximum(h[m]*(1-near[m]*bay[m]) + shore[m]*near[m]*bay[m], np.minimum(shore[m]*(1-bay[m]), 7)), h[m])

hs = ndi.gaussian_filter(h, 1.1)
wide = ndi.gaussian_filter(h, 3.0)
lowland = np.clip((dt_top-6)/12, 0, 1) * (sd > 4)
hh = hs*(1-lowland) + wide*lowland
P = np.clip(1-(np.hypot(xx-302, yy-543)-31)/14, 0, 1); P = P*P*(3-2*P); hh = hh*(1-P) + 100*P

np.concatenate([hh.ravel(), sd.astype(np.float32).ravel(), bay.astype(np.float32).ravel()]).astype('<f4').tofile('assets/dem.bin')
json.dump(dict(w=W, h=H, layers=['height_raw','shore_px','bay'], lighthouse=[296,541], camStart=[544,1052], sunArrow=[[65,262],[167,308]]), open('assets/dem.json','w'))
print('range', hh.min(), hh.max())
if len(sys.argv) > 1:
    gy, gx = np.gradient(hh*.85/.55); nrm = 1/np.sqrt(gx**2+gy**2+1); lx, ly, lz = -.75,-.35,.55
    sh = np.clip((-gx*lx-gy*ly+lz)*nrm, 0, 1)
    rgb = np.stack([sh*255*np.where(land,1,.35), sh*255*np.where(land, 1-.5*bay,.5), sh*255*np.where(land,.8,.8)], -1)
    for lv in range(5, 100, 5):
        e = (hh > lv) ^ ndi.binary_erosion(hh > lv); rgb[e] = rgb[e]*.6
    Image.fromarray(rgb.astype(np.uint8)).crop((40,180,780,980)).save(sys.argv[1])
