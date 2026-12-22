// Small deterministic noise kit shared by the offline builders.
const P = new Uint8Array(512);
{ let s = 1337; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const a = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  for (let i = 0; i < 512; i++) P[i] = a[i & 255]; }
const G = new Float32Array(256 * 3);
{ let s = 4242; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 256; i++) { const z = r() * 2 - 1, t = r() * 6.283185, q = Math.sqrt(1 - z * z); G[i*3] = q*Math.cos(t); G[i*3+1] = q*Math.sin(t); G[i*3+2] = z; } }
export function rng(seed) { let s = (seed * 48271) % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
/** gradient noise, about -1..1 */
export function gn(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf*xf*xf*(xf*(xf*6-15)+10), v = yf*yf*yf*(yf*(yf*6-15)+10), w = zf*zf*zf*(zf*(zf*6-15)+10);
  const X = xi & 255, Y = yi & 255, Z = zi & 255;
  const g = (a, b, c, dx, dy, dz) => { const i = P[P[P[a & 255] + (b & 255)] + (c & 255)] * 3; return G[i]*dx + G[i+1]*dy + G[i+2]*dz; };
  const a = g(X,Y,Z,xf,yf,zf), b = g(X+1,Y,Z,xf-1,yf,zf), c = g(X,Y+1,Z,xf,yf-1,zf), d = g(X+1,Y+1,Z,xf-1,yf-1,zf);
  const e = g(X,Y,Z+1,xf,yf,zf-1), f = g(X+1,Y,Z+1,xf-1,yf,zf-1), h = g(X,Y+1,Z+1,xf,yf-1,zf-1), k = g(X+1,Y+1,Z+1,xf-1,yf-1,zf-1);
  const l0 = a+u*(b-a), l1 = c+u*(d-c), l2 = e+u*(f-e), l3 = h+u*(k-h);
  const m0 = l0+v*(l1-l0), m1 = l2+v*(l3-l2);
  return (m0+w*(m1-m0)) * 1.55;
}
export function fbm(x, y, z, o = 4) { let a = 0, w = .5; for (let i = 0; i < o; i++) { a += w*gn(x, y, z); x = x*2.03+11.7; y = y*2.03+5.1; z = z*2.03-3.3; w *= .5; } return a; }
export const h1 = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
/** 3-D Voronoi. out = [F1, F2, cellHash] */
export function worley(x, y, z, out) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z); let f1 = 9, f2 = 9, id = 0;
  for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const a = xi+i, b = yi+j, c = zi+k, h = P[P[P[a & 255] + (b & 255)] + (c & 255)];
    const dx = i + P[h+1]/255*.9 - (x-xi), dy = j + P[h+37]/255*.9 - (y-yi), dz = k + P[h+91]/255*.9 - (z-zi);
    const d = dx*dx+dy*dy+dz*dz; if (d < f1) { f2 = f1; f1 = d; id = P[h+173]; } else if (d < f2) f2 = d;
  }
  out[0] = Math.sqrt(f1); out[1] = Math.sqrt(f2); out[2] = id/255; return out;
}
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const sstep = (a, b, x) => { const t = clamp((x-a)/(b-a)); return t*t*(3-2*t); };
export const lerp = (a, b, t) => a + (b-a)*t;

/** faceted Voronoi: each cell is a randomly tilted plane, which reads as fractured rock. out = [offset(-.5...5), edge(F2-F1), hash] */
export function facet(x, y, z, tilt, out) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z); let f1 = 9, f2 = 9, h0 = 0, ox = 0, oy = 0, oz = 0;
  for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const h = P[P[P[(xi+i) & 255] + ((yi+j) & 255)] + ((zi+k) & 255)];
    const dx = i + P[h+1]/255*.92 - (x-xi), dy = j + P[h+37]/255*.92 - (y-yi), dz = k + P[h+91]/255*.92 - (z-zi);
    const d = dx*dx+dy*dy+dz*dz; if (d < f1) { f2 = f1; f1 = d; h0 = h; ox = dx; oy = dy; oz = dz; } else if (d < f2) f2 = d;
  }
  const g = P[h0+61]*3; out[0] = P[h0+173]/255 - .5 + (ox*G[g]+oy*G[g+1]+oz*G[g+2])*tilt; out[1] = Math.sqrt(f2)-Math.sqrt(f1); out[2] = P[h0+211]/255; return out;
}
