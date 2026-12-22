// Volumetric smoke / steam / haze + spark compositor. Built as a shared library, driven from fx.py.
// Density: puffs eroded by a tiling Worley/Perlin field -> voxel grid. Lighting: swept sun + sky transmittance through the
// smoke, building shadows from a height map (gives the light shafts), point/spot lights, Henyey-Greenstein phase.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <vector>
using std::vector; using std::min; using std::max;
struct V3 { float x, y, z; };
static inline V3 operator+(V3 a, V3 b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static inline V3 operator-(V3 a, V3 b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static inline V3 operator*(V3 a, float s) { return {a.x * s, a.y * s, a.z * s}; }
static inline float dot(V3 a, V3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline float sat(float v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
static inline uint32_t hsh(uint32_t x) { x ^= x >> 16; x *= 0x7feb352dU; x ^= x >> 15; x *= 0x846ca68bU; x ^= x >> 16; return x; }
static inline float rnd(uint32_t x) { return hsh(x) * (1.f / 4294967296.f); }

static const int NN = 96;
static vector<float> NOI;
static vector<float> VIS;            // sun visibility past the buildings
static int vx, vy, vz; static float vx0, vy0; static const float VR = 1.0f, VRZ = 1.0f;
static V3 SUN;

static float worley(float x, float y, float z, int f, int s) {
    int ix = (int)floorf(x), iy = (int)floorf(y), iz = (int)floorf(z); float d = 9;
    for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) for (int c = -1; c <= 1; c++) {
        int px = ((ix + a) % f + f) % f, py = ((iy + b) % f + f) % f, pz = ((iz + c) % f + f) % f;
        uint32_t h = px + py * 57u + pz * 3251u + s * 90001u;
        float dx = ix + a + rnd(h) - x, dy = iy + b + rnd(h + 7777777) - y, dz = iz + c + rnd(h + 15555555) - z;
        d = min(d, dx * dx + dy * dy + dz * dz);
    }
    return sqrtf(d);
}
static inline float noise(float x, float y, float z) {        // tiling trilinear, units = tiles
    x = (x - floorf(x)) * NN; y = (y - floorf(y)) * NN; z = (z - floorf(z)) * NN;
    int i = (int)x % NN, j = (int)y % NN, k = (int)z % NN; float a = x - (int)x, b = y - (int)y, c = z - (int)z;
    int i1 = (i + 1) % NN, j1 = (j + 1) % NN, k1 = (k + 1) % NN;
#define Q(I, J, K) NOI[((K) * NN + (J)) * NN + (I)]
    float p = (Q(i, j, k) * (1 - a) + Q(i1, j, k) * a) * (1 - b) + (Q(i, j1, k) * (1 - a) + Q(i1, j1, k) * a) * b;
    float q = (Q(i, j, k1) * (1 - a) + Q(i1, j, k1) * a) * (1 - b) + (Q(i, j1, k1) * (1 - a) + Q(i1, j1, k1) * a) * b;
    return p * (1 - c) + q * c;
}
static inline float vis(V3 p) {
    float x = (p.x - vx0) / VR - .5f, y = (p.y - vy0) / VR - .5f, z = p.z / VRZ - .5f;
    if (z >= vz - 1.01f) return 1; if (z < 0) z = 0;
    x = min(max(x, 0.f), vx - 1.01f); y = min(max(y, 0.f), vy - 1.01f);
    int i = (int)x, j = (int)y, k = (int)z; float a = x - i, b = y - j, c = z - k; const float *g = &VIS[(size_t)(k * vy + j) * vx + i]; size_t S = vx, T = (size_t)vx * vy;
    float p0 = (g[0] * (1 - a) + g[1] * a) * (1 - b) + (g[S] * (1 - a) + g[S + 1] * a) * b;
    float p1 = (g[T] * (1 - a) + g[T + 1] * a) * (1 - b) + (g[T + S] * (1 - a) + g[T + S + 1] * a) * b;
    return p0 * (1 - c) + p1 * c;
}

extern "C" void fx_init(const float *hm, int nx, int ny, float x0, float y0, float res, const float *sun) {
    SUN = {sun[0], sun[1], sun[2]};
    NOI.resize(NN * NN * NN);
#pragma omp parallel for
    for (int k = 0; k < NN; k++) for (int j = 0; j < NN; j++) for (int i = 0; i < NN; i++) {
        float x = i / (float)NN, y = j / (float)NN, z = k / (float)NN, s = 0;
        s += .55f * worley(x * 5, y * 5, z * 5, 5, 1) + .28f * worley(x * 11, y * 11, z * 11, 11, 2) + .17f * worley(x * 23, y * 23, z * 23, 23, 3);
        NOI[(k * NN + j) * NN + i] = sat((s - .12f) / .75f);
    }
    vx0 = x0; vy0 = y0; vx = (int)(nx * res / VR); vy = (int)(ny * res / VR); vz = 26; VIS.assign((size_t)vx * vy * vz, 1.f);
#pragma omp parallel for collapse(2) schedule(dynamic, 16)
    for (int k = 0; k < vz; k++) for (int j = 0; j < vy; j++) for (int i = 0; i < vx; i++) {
        V3 p{x0 + (i + .5f) * VR, y0 + (j + .5f) * VR, (k + .5f) * VRZ}; float v = 1;
        for (float t = .4f; t < 130; t += .8f) {
            V3 q = p + SUN * t; if (q.z > 26) break;
            int a = (int)((q.x - x0) / res), b = (int)((q.y - y0) / res);
            if (a < 0 || b < 0 || a >= nx || b >= ny) break;
            if (hm[(size_t)b * nx + a] > q.z) { v = 0; break; }
        }
        VIS[((size_t)k * vy + j) * vx + i] = v;
    }
}

// cams: ns x 12 (pos, right, up, back). puffs: n x 8 (x y z r den seed kind age). lights: m x 10 (pos, rgb, dir, cosCone; cone<-1 => point)
extern "C" void fx_frame(int W, int H, float *rgb, const float *depth, int ns, const float *cams, float tanx, const float *puffs, int n,
                         const float *lights, int m, const float *suncol, const float *skycol, const float *par, const float *wet, int ww, int wh,
                         float wx0, float wy1, float wres, uint32_t seed, float *Tout) {
    const float haze0 = par[0], hz_h = par[1], h = par[2], sigS = par[3];
    V3 cp{cams[0], cams[1], cams[2]};
    // ---- voxelise puffs
    float lo[3] = {1e9, 1e9, 0}, hi[3] = {-1e9, -1e9, .5f}; const float FAR_ = 95;
    vector<int> use;
    for (int i = 0; i < n; i++) {
        const float *p = puffs + i * 8; float dx = p[0] - cp.x, dy = p[1] - cp.y;
        if (dx * dx + dy * dy > FAR_ * FAR_ || p[4] < 1e-4f) continue;
        use.push_back(i);
        for (int a = 0; a < 3; a++) { lo[a] = min(lo[a], p[a] - p[3] * 1.1f); hi[a] = max(hi[a], p[a] + p[3] * 1.1f); }
    }
    lo[2] = 0; hi[2] = min(hi[2], 13.f);
    int gx = 0, gy = 0, gz = 0; vector<float> D, L, A;
    const bool any = !use.empty();
    if (any) {
        gx = (int)((hi[0] - lo[0]) / h) + 2; gy = (int)((hi[1] - lo[1]) / h) + 2; gz = (int)((hi[2] - lo[2]) / h) + 2;
        D.assign((size_t)gx * gy * gz, 0.f);
#pragma omp parallel
        {
#pragma omp for schedule(static, 1)
            for (int slab = 0; slab < 64; slab++) {               // partition in y so no two threads touch the same voxel
                int ya = (int)((int64_t)gy * slab / 64), yb = (int)((int64_t)gy * (slab + 1) / 64);
                for (int u : use) {
                    const float *p = puffs + u * 8; float r = p[3], ir = 1 / r, sd = p[5], R = r * 1.05f;
                    int j0 = max(ya, (int)((p[1] - R - lo[1]) / h)), j1 = min(yb - 1, (int)((p[1] + R - lo[1]) / h) + 1);
                    if (j0 > j1) continue;
                    int i0 = max(0, (int)((p[0] - R - lo[0]) / h)), i1 = min(gx - 1, (int)((p[0] + R - lo[0]) / h) + 1);
                    int k0 = max(0, (int)((p[2] - R - lo[2]) / h)), k1 = min(gz - 1, (int)((p[2] + R - lo[2]) / h) + 1);
                    bool steam = p[6] > .9f; float ero = steam ? .95f : .80f, ca = cosf(sd), sa = sinf(sd), age = p[7];
                    float nf = .34f * ir, wf = .42f;
                    for (int k = k0; k <= k1; k++) for (int j = j0; j <= j1; j++) for (int i = i0; i <= i1; i++) {
                        float x = lo[0] + i * h - p[0], y = lo[1] + j * h - p[1], z = lo[2] + k * h - p[2];
                        float q2 = (x * x + y * y + z * z) * ir * ir; if (q2 > 1.1f) continue;
                        float q = sqrtf(q2), X = x * ca - y * sa, Y = x * sa + y * ca;
                        float a = noise(X * nf + sd * .37f, Y * nf + sd * .11f, z * nf - age * .05f);
                        float b = noise((x + p[0]) * wf, (y + p[1]) * wf + sd * .01f, (z + p[2]) * wf - age * .22f);
                        float f = 1 - q; f = f * (1.75f - .75f * f);
                        float d = f * 1.45f - ero * (.62f * a + .38f * b);
                        if (d > 0) D[((size_t)k * gy + j) * gx + i] += p[4] * min(d * 1.7f, 1.f);
                    }
                }
            }
        }
        // ---- swept transmittance: sun (travels +x), sky (from above)
        L.assign(D.size(), 1.f); A.assign(D.size(), 1.f);
        float sx = -SUN.x, dy = SUN.y / sx, dz = SUN.z / sx, len = h / sx;      // step back toward the sun per -x voxel
#pragma omp parallel for schedule(dynamic, 4)
        for (int kk = 0; kk < 1; kk++) {
            vector<float> od((size_t)gy * gz, 0.f), nd((size_t)gy * gz);
            for (int i = 0; i < gx; i++) {
                for (int k = 0; k < gz; k++) for (int j = 0; j < gy; j++) {
                    float fy = j + dy, fz = k + dz, o = 0;
                    if (fy >= 0 && fz >= 0 && fy < gy - 1 && fz < gz - 1) {
                        int a = (int)fy, b = (int)fz; float u = fy - a, v = fz - b; const float *g = &od[(size_t)b * gy + a];
                        o = (g[0] * (1 - u) + g[1] * u) * (1 - v) + (g[gy] * (1 - u) + g[gy + 1] * u) * v;
                    }
                    size_t id = ((size_t)k * gy + j) * gx + i; L[id] = o; nd[(size_t)k * gy + j] = o + D[id] * len * sigS;
                }
                od.swap(nd);
            }
        }
#pragma omp parallel for
        for (int j = 0; j < gy; j++) for (int i = 0; i < gx; i++) {
            float o = 0; for (int k = gz - 1; k >= 0; k--) { size_t id = ((size_t)k * gy + j) * gx + i; A[id] = expf(-.42f * o); o += D[id] * h * sigS; }
        }
#pragma omp parallel for
        for (size_t i = 0; i < L.size(); i++) L[i] = .80f * expf(-L[i]) + .20f * expf(-L[i] * .22f);   // cheap multiple scattering
    }
    auto grid = [&](V3 p, float &d, float &l, float &a) -> bool {
        float x = (p.x - lo[0]) / h, y = (p.y - lo[1]) / h, z = (p.z - lo[2]) / h;
        if (x < 0 || y < 0 || z < 0 || x >= gx - 1 || y >= gy - 1 || z >= gz - 1) return false;
        int i = (int)x, j = (int)y, k = (int)z; float u = x - i, v = y - j, w = z - k; size_t o = ((size_t)k * gy + j) * gx + i, S = gx, T = (size_t)gx * gy;
        auto tri = [&](const vector<float> &G) { const float *g = &G[o];
            float p0 = (g[0] * (1 - u) + g[1] * u) * (1 - v) + (g[S] * (1 - u) + g[S + 1] * u) * v, p1 = (g[T] * (1 - u) + g[T + 1] * u) * (1 - v) + (g[T + S] * (1 - u) + g[T + S + 1] * u) * v;
            return p0 * (1 - w) + p1 * w; };
        d = tri(D); if (d < 1e-4f) { l = a = 1; return true; } l = tri(L); a = tri(A); return true;
    };
    auto hg = [](float c, float g) { float q = 1 + g * g - 2 * g * c; return (1 - g * g) / (q * sqrtf(q)); };
    auto march = [&](V3 o, V3 d, float tmax, float jit, float step, float *S, float &T) {
        T = 1; S[0] = S[1] = S[2] = 0; if (!any) return;
        float t0 = 0, t1 = tmax; const float O[3] = {o.x, o.y, o.z}, DD[3] = {d.x, d.y, d.z}; const float B[3] = {lo[0] + (gx - 1) * h, lo[1] + (gy - 1) * h, lo[2] + (gz - 1) * h};
        for (int a = 0; a < 3; a++) { float inv = 1 / (fabsf(DD[a]) < 1e-6f ? 1e-6f : DD[a]), u = (lo[a] - O[a]) * inv, v = (B[a] - O[a]) * inv; if (u > v) std::swap(u, v); t0 = max(t0, u); t1 = min(t1, v); }
        if (t0 >= t1) return;
        float c = dot(d, SUN), ph = .62f * hg(c, .62f) + .38f * hg(c, -.12f);
        float t = t0 + jit * step;
        while (t < t1) {
            V3 p = o + d * t; float dn, l, a, st = step * (1 + t * .012f);
            if (grid(p, dn, l, a) && dn > 2e-3f) {
                float od = dn * sigS * st, tr = expf(-od), v = vis(p), sh = v * l * ph;
                float in[3] = {suncol[0] * sh + skycol[0] * a, suncol[1] * sh + skycol[1] * a, suncol[2] * sh + skycol[2] * a};
                for (int q = 0; q < m; q++) {
                    const float *g = lights + q * 10; V3 e = p - V3{g[0], g[1], g[2]}; float r2 = dot(e, e); if (r2 > 196) continue;
                    float k = 1 / (r2 + .25f);
                    if (g[9] > -1) { float cs = dot(e, V3{g[6], g[7], g[8]}) / sqrtf(r2 + 1e-5f); k *= sat((cs - g[9]) / (1 - g[9]) * 2.2f) * 2.f; }
                    in[0] += g[3] * k; in[1] += g[4] * k; in[2] += g[5] * k;
                }
                float w = T * (1 - tr); S[0] += in[0] * w; S[1] += in[1] * w; S[2] += in[2] * w; T *= tr;
                if (T < .01f) { T = 0; break; }
            }
            t += st;
        }
    };
    // ---- half resolution march
    int w2 = (W + 1) / 2, h2 = (H + 1) / 2; vector<float> SM((size_t)w2 * h2 * 4), HZ((size_t)w2 * h2 * 4), RF((size_t)w2 * h2 * 4, 0.f), DZ((size_t)w2 * h2);
    const float tany = tanx * H / W;
#pragma omp parallel for schedule(dynamic, 8)
    for (int y = 0; y < h2; y++) for (int x = 0; x < w2; x++) {
        size_t id = (size_t)y * w2 + x; float z = 0; { float q[4]; int c = 0; for (int b = 0; b < 2; b++) for (int a = 0; a < 2; a++) { int X = min(2 * x + a, W - 1), Y = min(2 * y + b, H - 1); q[c++] = depth[(size_t)Y * W + X]; } std::sort(q, q + 4); z = q[1]; }
        DZ[id] = z; float acc[4] = {0, 0, 0, 0}; V3 P0{0, 0, 0}, d0{0, 0, 0};
        for (int s = 0; s < ns; s++) {
            const float *c = cams + s * 12; float u = ((2 * x + 1.f) / W * 2 - 1) * tanx, v = (1 - (2 * y + 1.f) / H * 2) * tany;
            V3 d{c[3] * u + c[6] * v - c[9], c[4] * u + c[7] * v - c[10], c[5] * u + c[8] * v - c[11]}; float ln = sqrtf(dot(d, d)); d = d * (1 / ln);
            V3 o{c[0], c[1], c[2]}; float S[3], T; march(o, d, min(z * ln, 400.f), rnd(id * 4 + s + seed * 7919u), h * .95f, S, T);
            acc[0] += S[0]; acc[1] += S[1]; acc[2] += S[2]; acc[3] += T; if (s == 0) { P0 = o + d * (z * ln); d0 = d; }
        }
        for (int a = 0; a < 4; a++) SM[id * 4 + a] = acc[a] / ns;
        // haze with building shadows -> shafts
        {
            const float *c = cams; V3 o{c[0], c[1], c[2]}; float tmax = min(z / max(-dot(d0, V3{c[9], c[10], c[11]}), .05f), 1400.f);
            float T = 1, S[3] = {0, 0, 0}, cs = dot(d0, SUN), ph = .55f * hg(cs, .72f) + .45f * hg(cs, .05f); const int K = 40; float jit = rnd(id * 4 + 3 + seed * 104729u), tp = 0;
            for (int k = 0; k < K; k++) {
                float f = (k + 1.f) / K, t = tmax * f * f, st = t - tp, tm = tp + st * jit; tp = t; V3 p = o + d0 * tm;
                float od = haze0 * expf(-max(p.z, 0.f) / hz_h) * st, tr = expf(-od), v = vis(p), wgt = T * (1 - tr);
                for (int a = 0; a < 3; a++) S[a] += wgt * (suncol[a] * v * ph * .62f + skycol[a] * 1.05f); T *= tr;
            }
            HZ[id * 4] = S[0]; HZ[id * 4 + 1] = S[1]; HZ[id * 4 + 2] = S[2]; HZ[id * 4 + 3] = T;
        }
        // smoke mirrored in standing water
        if (any && z < 90 && P0.z < .035f && P0.z > -.05f) {
            int a = (int)((P0.x - wx0) / wres), b = (int)((wy1 - P0.y) / wres);
            if (a >= 0 && b >= 0 && a < ww && b < wh) {
                float w = wet[(size_t)b * ww + a]; if (w > .06f) {
                    float ct = -d0.z, F = .03f + .97f * powf(1 - sat(ct), 5.f); F *= sat(w * 1.25f) * .85f;
                    V3 r{d0.x + (rnd(id * 9 + seed) - .5f) * .05f * (1.2f - w), d0.y + (rnd(id * 9 + 5 + seed) - .5f) * .05f * (1.2f - w), -d0.z};
                    float S[3], T; march(P0, r, 30, rnd(id * 7 + seed), h * 2.2f, S, T);
                    RF[id * 4] = S[0] * F; RF[id * 4 + 1] = S[1] * F; RF[id * 4 + 2] = S[2] * F; RF[id * 4 + 3] = F * (1 - T);
                }
            }
        }
    }
    // small depth-aware blur removes ray jitter
    auto blur = [&](vector<float> &B, int R) {
        vector<float> O(B.size());
#pragma omp parallel for
        for (int y = 0; y < h2; y++) for (int x = 0; x < w2; x++) {
            size_t id = (size_t)y * w2 + x; float z = DZ[id], w = 0, a[4] = {0, 0, 0, 0};
            for (int j = -R; j <= R; j++) for (int i = -R; i <= R; i++) {
                int X = min(max(x + i, 0), w2 - 1), Y = min(max(y + j, 0), h2 - 1); size_t q = (size_t)Y * w2 + X; float r = fabsf(DZ[q] - z) / (z * .08f + .05f), k = expf(-r * r - (i * i + j * j) * .30f) + 1e-6f;
                w += k; for (int c = 0; c < 4; c++) a[c] += B[q * 4 + c] * k;
            }
            for (int c = 0; c < 4; c++) O[id * 4 + c] = a[c] / w;
        }
        B.swap(O);
    };
    blur(SM, 1); blur(HZ, 2); blur(RF, 2);
    // ---- joint-bilateral upsample to full-resolution layers
    vector<float> LY((size_t)W * H * 9);                         // smoke rgbT, haze rgbT, sun-shadow
#pragma omp parallel for
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
        size_t id = (size_t)y * W + x; float z = depth[id], fx = (x - .5f) * .5f, fy = (y - .5f) * .5f; int ix = (int)floorf(fx), iy = (int)floorf(fy); float a = fx - ix, b = fy - iy;
        float s[4] = {0, 0, 0, 0}, hz[4] = {0, 0, 0, 0}, rf[4] = {0, 0, 0, 0}, w = 0;
        for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) {
            int X = min(max(ix + i, 0), w2 - 1), Y = min(max(iy + j, 0), h2 - 1); size_t q = (size_t)Y * w2 + X; float r = fabsf(DZ[q] - z) / (z * .06f + .04f);
            float k = (i ? a : 1 - a) * (j ? b : 1 - b) * (1 / (1 + r * r * 8)) + 1e-6f; w += k;
            for (int c = 0; c < 4; c++) { s[c] += SM[q * 4 + c] * k; hz[c] += HZ[q * 4 + c] * k; rf[c] += RF[q * 4 + c] * k; }
        }
        float *o = &LY[id * 9]; for (int c = 0; c < 4; c++) { o[c] = s[c] / w; o[4 + c] = hz[c] / w; rf[c] /= w; }
        float sh = 1;
        if (any && z < 120) {                                    // smoke shadow on whatever the sun reaches
            const float *c = cams; float u = ((x + .5f) / W * 2 - 1) * tanx, v = (1 - (y + .5f) / H * 2) * tany;
            V3 P{c[0] + (c[3] * u + c[6] * v - c[9]) * z, c[1] + (c[4] * u + c[7] * v - c[10]) * z, c[2] + (c[5] * u + c[8] * v - c[11]) * z}; float d, l, amb;
            P.z += .05f; if (grid(P, d, l, amb)) { int I = (int)((P.x - lo[0]) / h), J = (int)((P.y - lo[1]) / h), K = (int)((P.z - lo[2]) / h); size_t q = ((size_t)K * gy + J) * gx + I; l = L[q]; amb = A[q];
                float vv = vis(P) * .72f; sh = vv * l + (1 - vv) * (.35f + .65f * amb); }
        }
        o[8] = sh; float *p = rgb + id * 3; for (int c = 0; c < 3; c++) p[c] = p[c] * (1 - rf[3]) + rf[c];
    }
    // ---- composite. The depth plate is one random shutter/lens sample per pixel, so layer lookups are averaged along the
    //      screen-space motion and over a small disc: edges then blend exactly as wide as the plate's own blur.
    const float *ca = cams, *cb = cams + (ns - 1) * 12;
#pragma omp parallel for schedule(dynamic, 8)
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
        size_t id = (size_t)y * W + x; float z = min(depth[id], 500.f), u = ((x + .5f) / W * 2 - 1) * tanx, v = (1 - (y + .5f) / H * 2) * tany;
        V3 P{ca[0] + (ca[3] * u + ca[6] * v - ca[9]) * z, ca[1] + (ca[4] * u + ca[7] * v - ca[10]) * z, ca[2] + (ca[5] * u + ca[8] * v - ca[11]) * z}, e = P - V3{cb[0], cb[1], cb[2]};
        float Z = -(e.x * cb[9] + e.y * cb[10] + e.z * cb[11]), mx = 0, my = 0;
        if (Z > .1f) { mx = W * .5f + (e.x * cb[3] + e.y * cb[4] + e.z * cb[5]) / Z * (W * .5f / tanx) - (x + .5f); my = H * .5f - (e.x * cb[6] + e.y * cb[7] + e.z * cb[8]) / Z * (W * .5f / tanx) - (y + .5f); }
        float ml = hypotf(mx, my); if (ml > W * .06f) { mx *= W * .06f / ml; my *= W * .06f / ml; ml = W * .06f; }
        float s[9] = {0}; int N = min(14, 5 + (int)(ml * .35f)); float R = W * .00125f, r0 = rnd(id * 3 + seed) * 6.283f;
        for (int k = 0; k < N; k++) {
            float f = (k + .5f) / N - .5f, q = R * sqrtf((k + .5f) / N), an = r0 + k * 2.39996f;
            int X = min(max((int)(x + .5f + mx * f + q * cosf(an)), 0), W - 1), Y = min(max((int)(y + .5f + my * f + q * sinf(an)), 0), H - 1); const float *o = &LY[((size_t)Y * W + X) * 9];
            for (int c = 0; c < 9; c++) s[c] += o[c];
        }
        for (int c = 0; c < 9; c++) s[c] /= N;
        float *p = rgb + id * 3; for (int c = 0; c < 3; c++) p[c] = (p[c] * s[8] * s[7] + s[4 + c]) * s[3] + s[c];
        Tout[id] = s[3];
    }
}

// segs: k x 9 (x0 y0 z0 x1 y1 z1 intensity temp width). cam0/cam1 = shutter open / close
extern "C" void fx_sparks(int W, int H, float *rgb, const float *depth, const float *Ts, const float *c0, const float *c1, float tanx, const float *segs, int k, float gain,
                          const float *wet, int ww, int wh, float wx0, float wy1, float wres) {
    const float fpx = W * .5f / tanx;
    auto proj = [&](const float *c, V3 p, float &X, float &Y, float &Z) { V3 e = p - V3{c[0], c[1], c[2]}; Z = -(e.x * c[9] + e.y * c[10] + e.z * c[11]); if (Z < .08f) return false;
        X = W * .5f + (e.x * c[3] + e.y * c[4] + e.z * c[5]) / Z * fpx; Y = H * .5f - (e.x * c[6] + e.y * c[7] + e.z * c[8]) / Z * fpx; return true; };
    for (int pass = 0; pass < 2; pass++) for (int i = 0; i < k; i++) {
        const float *s = segs + i * 9; V3 a{s[0], s[1], s[2]}, b{s[3], s[4], s[5]}; if (pass) { a.z = -a.z; b.z = -b.z; }
        float x0, y0, z0, x1, y1, z1; if (!proj(c0, a, x0, y0, z0) || !proj(c1, b, x1, y1, z1)) continue;
        float len = hypotf(x1 - x0, y1 - y0); if (len > W) continue; float zz = (z0 + z1) * .5f, wd = min(max(.75f, .0050f * s[8] * fpx / zz), 5.f) * (pass ? 2.6f : 1.f);
        float I = gain * s[6] * 34 / (1 + len / (26 * wd)) * (pass ? .16f : 1.f), T = s[7]; float col[3] = {1.f, .30f + .42f * T, .05f + .30f * T * T};
        float R = wd * 2.4f; int xa = (int)max(0.f, min(x0, x1) - R), xb = (int)min(W - 1.f, max(x0, x1) + R), ya = (int)max(0.f, min(y0, y1) - R), yb = (int)min(H - 1.f, max(y0, y1) + R);
        float dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy + 1e-6f;
        for (int y = ya; y <= yb; y++) for (int x = xa; x <= xb; x++) {
            float t = ((x + .5f - x0) * dx + (y + .5f - y0) * dy) / l2; t = sat(t); float ex = x + .5f - x0 - dx * t, ey = y + .5f - y0 - dy * t, d2 = ex * ex + ey * ey; if (d2 > R * R) continue;
            size_t id = (size_t)y * W + x; float z = z0 + (z1 - z0) * t, g = 1;
            if (!pass) { if (depth[id] < z - .12f) continue; }
            else {                                                  // mirrored copy: only on open wet ground
                float dz = depth[id]; if (dz > z) continue; const float *c = c0; float u = ((x + .5f) / W * 2 - 1) * tanx, v = (1 - (y + .5f) / H * 2) * tanx * H / W;
                float pz = c[2] + (c[5] * u + c[8] * v - c[11]) * dz; if (pz > .04f) continue; float px = c[0] + (c[3] * u + c[6] * v - c[9]) * dz, py = c[1] + (c[4] * u + c[7] * v - c[10]) * dz;
                int A = (int)((px - wx0) / wres), B = (int)((wy1 - py) / wres); if (A < 0 || B < 0 || A >= ww || B >= wh) continue; { float q = wet[(size_t)B * ww + A]; g = .10f + 2.4f * q * q + .4f * q; }
            }
            float f = I * g * expf(-d2 / (wd * wd * .55f)) * (.30f + .70f * Ts[id]) * (.55f + .45f * t); for (int q = 0; q < 3; q++) rgb[id * 3 + q] += f * col[q];
        }
    }
}
