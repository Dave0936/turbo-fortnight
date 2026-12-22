// One WebGL2 canvas, three scenes: the sky above Luxor, the ground under a tree, the Earth.

import { compile, quad, texture } from './gl.js';
import * as S from './shaders.js';
import { ELEMENTS, STARS, PLANETS } from './data.js';
import { local, sunAltAz, axisPoint, distanceKm, bearing, elementsAt } from './eclipse.js';

const D = Math.PI / 180, TAU = Math.PI * 2;
export const LUXOR = { name: 'Luxor', lat: 25.6872, lon: 32.6396, zone: 'Africa/Cairo' };
export const SUN_RADIUS = 0.2626;     // degrees, early August
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(...a); return a.map(v => v / l); };
const add = (a, b, s = 1) => a.map((v, i) => v + b[i] * s);
export const skyDir = (az, alt) => [Math.sin(az * D) * Math.cos(alt * D), Math.cos(az * D) * Math.cos(alt * D), Math.sin(alt * D)];

function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// Mountains and valleys around the edge of the Moon (invented, at about twice true relief).
const LIMB_N = 1024, LIMB = new Float32Array(LIMB_N);
{
  const r = rng(27);
  for (const [f, a] of [[5, .22], [11, .30], [23, .34], [47, .30], [97, .24], [190, .16]]) {
    const v = Array.from({ length: f }, () => r() * 2 - 1);
    for (let i = 0; i < LIMB_N; i++) {
      const x = i / LIMB_N * f, j = Math.floor(x), t = x - j, s = t * t * (3 - 2 * t);
      LIMB[i] += a * mix(v[j % f], v[(j + 1) % f], s);
    }
  }
  for (let i = 0; i < LIMB_N; i++) LIMB[i] = clamp(LIMB[i], -1, 1);
}
const limbAt = a => { const x = ((a / TAU) % 1 + 1) % 1 * LIMB_N - .5, i = Math.floor(x), t = x - i; return mix(LIMB[(i + LIMB_N) % LIMB_N], LIMB[(i + 1) % LIMB_N], t) * .00425; };

// How much photosphere is showing, and where: up to 16 light sources for the glare.
const BINS = 16, RAYS = 768, beadBuf = new Float32Array(BINS * 4), rayW = new Float32Array(RAYS), rayR = new Float32Array(RAYS);
function exposed(mx, my, k) {
  const m2 = mx * mx + my * my; let total = 0;
  for (let i = 0; i < RAYS; i++) {
    const a = (i + .5) / RAYS * TAU, ux = Math.cos(a), uy = Math.sin(a), b = ux * mx + uy * my;
    let s0 = 2, s1 = 2, w = 1, rr = .7;
    for (let j = 0, kr = k; j < 2; j++) {
      const q = kr * kr - m2 + b * b;
      if (q <= 0) { s0 = s1 = 2; break; }
      const s = Math.sqrt(q); s0 = b - s; s1 = b + s;
      const e = Math.max(s1, 0); kr = k * (1 + limbAt(Math.atan2(e * uy - my, e * ux - mx)));
    }
    if (s0 < 1 && s1 > 0) {
      const inner = clamp(s0), outer = clamp(s1), wo = 1 - outer * outer, wi = inner * inner;
      w = wo + wi; rr = w > 0 ? (wo * (1 + outer) / 2 + wi * inner * .7) / w : 1;
    }
    rayW[i] = w; rayR[i] = rr; total += w;
  }
  beadBuf.fill(0);
  if (total > 0) {
    // spread the bins over the arc that is actually lit, so thin crescents break into beads
    let gap = 0, gapEnd = 0, run = 0;
    for (let i = 0; i < RAYS * 2; i++) { if (rayW[i % RAYS] <= 0) { run++; if (run > gap && run <= RAYS) { gap = run; gapEnd = i; } } else run = 0; }
    const start = gap ? gapEnd + 1 : 0, span = RAYS - gap;
    for (let i = 0; i < span; i++) {
      const j = (start + i) % RAYS, w = rayW[j]; if (!w) continue;
      const n = Math.min(BINS - 1, Math.floor(i / span * BINS)) * 4, a = (j + .5) / RAYS * TAU;
      beadBuf[n] += w * rayR[j] * Math.cos(a); beadBuf[n + 1] += w * rayR[j] * Math.sin(a); beadBuf[n + 2] += w;
    }
    for (let n = 0; n < BINS; n++) { const w = beadBuf[n * 4 + 2]; if (w) { beadBuf[n * 4] /= w; beadBuf[n * 4 + 1] /= w; beadBuf[n * 4 + 2] = w / total; beadBuf[n * 4 + 3] = n * 5.3; } }
  }
  return total / RAYS;
}

// The horizon seen from the east bank: Theban hills across the Nile, palms, a colonnade.
function landStrip() {
  const W = 4096, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true }), r = rng(9);
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = 'round';
  const X = az => ((az % 360) + 360) % 360 / 360 * W, Y = alt => H - (alt + 2) / 26 * H, sx = W / 360, sy = H / 26;
  const both = f => { f(0); f(-W); f(W); };
  // hills: low desert to the east, the Theban massif and its peak to the west
  const hill = az => { const w = Math.exp(-(((az - 282) / 34) ** 2)), e = Math.exp(-(((az - 95) / 50) ** 2)), pk = Math.max(0, 1 - Math.abs(az - 288) / 7) * 1.7;
    return .5 + 3.1 * w + pk + 1.0 * e + .35 * Math.sin(az * .21) * w + .28 * Math.sin(az * .73 + 1) * (w + .3) + .12 * Math.sin(az * 2.1) + (w > .3 ? .35 * Math.sign(Math.sin(az * .37)) : 0) * .4; };
  g.beginPath(); g.moveTo(0, H); for (let i = 0; i <= W; i += 3) g.lineTo(i, Y(hill(i / W * 360))); g.lineTo(W, H); g.fill();
  const palm = (az, h, lean) => both(o => {
    const x = X(az) + o, top = Y(h), base = Y(-2), tx = x + lean * sx;
    g.lineWidth = Math.max(2.4, h * .32); g.beginPath(); g.moveTo(x, base); g.quadraticCurveTo(x + lean * sx * .15, (base + top) / 2, tx, top); g.stroke();
    const n = 13, L = (1.7 + h * .19);
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (-.12 + 1.24 * i / (n - 1)) + (r() - .5) * .12, l = L * (.8 + .35 * r());
      const ex = tx + Math.cos(a) * l * sx, ey = top - Math.sin(a) * l * sy * .75 + l * l * .16 * sy * .5;
      const mx = tx + Math.cos(a) * l * .55 * sx, my = top - Math.sin(a) * l * .95 * sy * .75 - .25 * sy;
      g.lineWidth = 1.5; g.beginPath(); g.moveTo(tx, top); g.quadraticCurveTo(mx, my, ex, ey); g.stroke();
      for (let t = .2; t < 1; t += .085) {
        const px = (1 - t) ** 2 * tx + 2 * t * (1 - t) * mx + t * t * ex, py = (1 - t) ** 2 * top + 2 * t * (1 - t) * my + t * t * ey, q = l * .30 * (1 - t * .55);
        g.lineWidth = 1.1; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a) * q * .5 * sx, py + q * .75 * sy); g.stroke();
        g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a) * q * .9 * sx, py + q * .18 * sy); g.stroke();
      }
    }
  });
  const box = (a0, a1, h0, h1) => both(o => g.fillRect(X(a0) + o, Y(h1), (a1 - a0) * sx, Y(h0) - Y(h1)));
  // colonnade of papyrus columns to the south, with an obelisk and a pylon beside it
  for (let i = 0; i < 9; i++) { const a = 176 + i * 3.1, h = 9.4 - i * .32; box(a, a + 1.15, -2, h - 1.7);
    both(o => { const x = X(a) + o, w = 1.15 * sx; g.beginPath(); g.moveTo(x, Y(h - 1.9)); g.quadraticCurveTo(x - .2 * sx, Y(h - .9), x - .52 * sx, Y(h)); g.lineTo(x + w + .52 * sx, Y(h)); g.quadraticCurveTo(x + w + .2 * sx, Y(h - .9), x + w, Y(h - 1.9)); g.fill(); }); }
  both(o => { g.beginPath(); g.moveTo(X(175) + o, Y(11)); g.lineTo(X(175) + o, Y(9.3)); g.lineTo(X(203.2) + o, Y(6.7)); g.lineTo(X(203.2) + o, Y(8.0)); g.fill(); });
  both(o => { const q = (a0, a1, t0, t1, h) => { g.beginPath(); g.moveTo(X(a0) + o, Y(-2)); g.lineTo(X(t0) + o, Y(h)); g.lineTo(X(t1) + o, Y(h)); g.lineTo(X(a1) + o, Y(-2)); g.fill(); };
    q(150, 159, 151.1, 158.2, 10.6); q(161.4, 170.4, 162.2, 169.3, 10.6); box(158, 162.5, -2, 6.6);
    g.beginPath(); g.moveTo(X(145.3) + o, Y(-2)); g.lineTo(X(145.65) + o, Y(13)); g.lineTo(X(146.1) + o, Y(14.3)); g.lineTo(X(146.55) + o, Y(13)); g.lineTo(X(146.9) + o, Y(-2)); g.fill(); });
  // low town and a minaret to the north-east
  for (let a = 28; a < 78; a += 1.4 + r() * 2.2) box(a, a + 1.2 + r() * 2.2, -2, 1.3 + r() * 2.1);
  box(51, 51.9, -2, 8.6); box(50.75, 52.15, 6.2, 6.5); both(o => { g.beginPath(); g.ellipse(X(51.45) + o, Y(8.6), .5 * sx, .75 * sy, 0, 0, TAU); g.fill(); });
  // feluccas on the river
  for (const [a, h] of [[251, 6.2], [264, 4.2], [307, 5.4]]) both(o => { const x = X(a) + o; g.beginPath(); g.moveTo(x - .3 * sx, Y(.4)); g.lineTo(x + 1.5 * sx, Y(h)); g.quadraticCurveTo(x + 2.5 * sx, Y(h * .5), x + 2.7 * sx, Y(.7)); g.fill(); g.beginPath(); g.moveTo(x - 1.4 * sx, Y(.75)); g.quadraticCurveTo(x + 1 * sx, Y(-1), x + 3.6 * sx, Y(.85)); g.fill(); });
  for (const p of [[3, 9, 1], [9, 13.5, -1.2], [14.5, 10.5, 1.4], [22, 8, -.6], [84, 8.5, .8], [89, 12, -1], [97, 9.6, 1.4], [112, 7.6, .4], [119, 14, 1.6], [126, 11, -1.4], [131, 8.4, .8], [212, 10, -1], [217, 14.2, 1.3], [224, 11.6, 1.6], [231, 8, -.5], [240, 12.6, -1.6], [322, 9, .8], [328, 13, -1.4], [334, 10.6, 1.3], [343, 14.4, 1], [350, 9.5, -1.2]]) palm(p[0], p[1] * 1.45, p[2] * 1.5);
  // people, looking up
  const person = (az, h) => both(o => { const x = X(az) + o, s = h * sy / 10, top = Y(h); g.beginPath(); g.ellipse(x + .25 * s, top, 1.0 * s, 1.15 * s, .5, 0, TAU); g.fill(); g.beginPath(); g.moveTo(x - 1.5 * s, top + 2.5 * s); g.quadraticCurveTo(x, top + .5 * s, x + 1.5 * s, top + 2.5 * s); g.lineTo(x + 1.7 * s, H); g.lineTo(x - 1.7 * s, H); g.fill(); });
  for (const [a, h] of [[104, 4.6], [106.4, 5.3], [109, 3.4], [270, 5.2], [273, 4.7], [296, 5.0], [36, 5.1], [39, 4.6], [234.5, 4.9], [356, 5.2], [359, 3.5]]) person(a, h * 1.25);
  const d = g.getImageData(0, 0, W, H).data, out = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) out[(H - 1 - y) * W + x] = d[(y * W + x) * 4];
  return { data: out, W, H };
}

const POLE = [0, Math.cos(LUXOR.lat * D), Math.sin(LUXOR.lat * D)];

export function createStage(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const draw = quad(gl);
  const sky = compile(gl, S.VERT, S.SKY), dapple = compile(gl, S.VERT, S.DAPPLE), globe = compile(gl, S.VERT, S.GLOBE);
  const star = compile(gl, S.STAR_VERT, S.STAR_FRAG);

  // --- bake the corona
  const cw = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE)), ch = 512;
  const tCorona = texture(gl, 0, cw, ch);
  {
    const layers = [
      [[.62, .16, .30, .10, .13, .05, .05], [1.99, .45, 1.25, .3, .92, .2, .5]],
      [[.40, .30, .26, .18, .08, .08, .03], [2.35, 1.15, .35, 1.0, .1, .7, .3]],
      [[.30, .34, .16, .22, .12, .05, .05], [1.55, .05, 2.0, .6, .5, .1, .8]],
    ];
    const uC = [], uP = [], uNeutral = new Float32Array(96), uNN = [], R = 2.5;
    layers.forEach(([c, p], L) => {
      uC.push(...c); uP.push(...p);
      const psi = t => c.reduce((s, v, i) => s + v * 2 * R ** -(i + 1) * Math.sin((i + 1) * (t - p[i])), 0);
      const dps = t => c.reduce((s, v, i) => s + v * 2 * R ** -(i + 1) * (i + 1) * Math.cos((i + 1) * (t - p[i])), 0);
      const roots = [];
      for (let i = 0; i < 720; i++) { const a = i / 720 * TAU, b = (i + 1) / 720 * TAU, fa = dps(a), fb = dps(b); if (fa * fb < 0) roots.push({ a: a + (b - a) * fa / (fa - fb), s: fa > 0 ? 1 : -1 }); }
      const n = Math.min(roots.length, 8); uNN.push(n);
      roots.slice(0, n).forEach((q, i) => {
        const nx = roots[(i + 1) % n].a, pv = roots[(i + n - 1) % n].a, gap = (x, y) => { const d = Math.abs(x - y) % TAU; return Math.min(d, TAU - d); };
        uNeutral.set([q.a, psi(q.a), q.s, Math.min(gap(nx, q.a), gap(pv, q.a)) * .5 + .02], (L * 8 + i) * 4);
      });
    });
    const bake = compile(gl, S.VERT, S.CORONA.replace('uniform int uNN[3]', 'uniform float uNNf[3]').replace('i<uNN[L]', 'i<int(uNNf[L])'));
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tCorona, 0);
    gl.viewport(0, 0, cw, ch); bake.use(); bake.set({ uRes: [cw, ch], uC, uP, uNeutral, uNNf: uNN }); draw();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb);
  }
  texture(gl, 1, LIMB_N, 1, { format: gl.RED, internal: gl.R8, data: Uint8Array.from(LIMB, v => Math.round((v * .5 + .5) * 255)) });
  { const l = landStrip(); texture(gl, 2, l.W, l.H, { format: gl.RED, internal: gl.R8, data: l.data, mip: true }); }
  const dayTex = texture(gl, 3, 1, 1, { data: new Uint8Array([20, 40, 70, 255]) }), nightTex = texture(gl, 4, 1, 1, { data: new Uint8Array([0, 0, 0, 255]) });

  // --- stars
  const all = [...STARS.map(s => [...skyDir(s[0], s[1]), s[2], s[3]]), ...PLANETS.filter(p => p.alt > 0).map(p => [...skyDir(p.az, p.alt), p.mag, p.name === 'Mars' ? 1.6 : .4])];
  const starVao = gl.createVertexArray(); gl.bindVertexArray(starVao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(all.flat()), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 20, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 16);

  let texIn = 0, texWanted = false, tries = 0;
  function loadEarth() {
    if (texWanted || tries > 1) return; texWanted = true; tries++;
    const get = src => new Promise((ok, no) => { const i = new Image(); i.onerror = no; i.onload = () => i.decode().then(() => ok(i), no); i.src = src; });
    Promise.all([get('assets/earth-day.jpg'), get('assets/earth-night.jpg')]).then(([a, b]) => {
      gl.deleteTexture(dayTex); gl.deleteTexture(nightTex);
      texture(gl, 3, 0, 0, { source: a, mip: true }); texture(gl, 4, 0, 0, { source: b, mip: true });
      texIn = performance.now();
    }).catch(() => { texWanted = false; });
  }

  // --- the view of the sky
  function skyView(s) {
    const l = local(LUXOR.lat, LUXOR.lon, s.T), aa = sunAltAz(LUXOR.lat, LUXOR.lon, s.T), sun = skyDir(aa.az, aa.alt);
    const w = smooth(0, 1, s.wide);
    const F = norm([sun[0] * (1 - w), sun[1] * (1 - w), sun[2] * (1 - w) + w]);
    let U = norm(add([0, 1, 0], F, -F[1])), R = cross(F, U);
    const enlarge = mix(1, 9, smooth(.2, .03, s.R)), fov = SUN_RADIUS * D * enlarge / s.R;
    const project = d => { const z = clamp(dot(d, F), -1, 1), x = dot(d, R), y = dot(d, U), h = Math.hypot(x, y) || 1, t = Math.acos(z) / fov; return [x / h * t + s.cx, y / h * t + s.cy, z]; };
    const step = norm(add(sun, add(POLE, sun, -dot(POLE, sun)), .002));
    const angle = () => { const a = project(sun), b = project(step); return Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2; };
    const roll = angle() * (1 - w), c = Math.cos(roll), n = Math.sin(roll);
    [R, U] = [add(R.map(v => v * c), U, n), add(U.map(v => v * c), R, -n)];
    const north = angle(), cn = Math.cos(north), sn = Math.sin(north), mx = -l.east, my = l.north;
    return { l, aa, fov, F, R, U, project, north, sun: project(sun), moon: [mx * cn - my * sn, mx * sn + my * cn], k: l.k };
  }

  function drawSky(s, W, H) {
    const v = skyView(s), flux = exposed(v.moon[0], v.moon[1], v.k);
    const day = Math.pow(flux, .3), cor = Math.exp(-flux * 150);
    const ax = axisPoint(s.T); let umb = [-9999, 3000], rad = 128;
    if (ax) { const km = distanceKm(LUXOR, ax), b = bearing(LUXOR, ax) * D; umb = [km * Math.sin(b), km * Math.cos(b)]; rad = Math.abs(v.l.L2) * 6378; }
    const base = { uRes: [W, H], uTime: s.time, uDim: s.dim ?? 1 };
    if (s.ground < .999) {
      sky.use(); sky.set({ ...base, uC: [s.cx, s.cy], uSun: v.sun.slice(0, 2), uMoon: v.moon, uFov: v.fov, uR: s.R, uK: v.k, uNorth: v.north, uS: flux, uDay: day, uCor: cor,
        uEarth: s.earth ?? 0, uShim: s.still ? 0 : 1, uBead: beadBuf, uLens: s.lens || [9, 9, .1], uLensOn: s.lensOn ?? 0, uWide: smooth(.25, .8, s.wide), uUmb: umb, uUmbR: rad,
        uCam: [...v.R, ...v.U, ...v.F], tCorona: 0, tLimb: 1, tLand: 2 });
      gl.disable(gl.BLEND); draw();
      const A = cor * (1 - smooth(0, .06, day)) * (s.dim ?? 1);
      if (A > .01) {
        star.use(); star.set({ uRes: [W, H], uC: [s.cx, s.cy], uFov: v.fov, uA: A, uPx: Math.max(1, Math.min(W, H) / 900), uCam: [...v.R, ...v.U, ...v.F] });
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(starVao); gl.drawArrays(gl.POINTS, 0, all.length); gl.disable(gl.BLEND);
      }
    }
    if (s.ground > .001) {
      dapple.use(); dapple.set({ ...base, uMoon: v.moon, uK: v.k, uDay: Math.pow(flux, .45), uMix: s.ground, uSide: s.side ? 1 : 0 });
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); draw(); gl.disable(gl.BLEND);
    }
    return { ...v, flux, day, cor };
  }

  // --- the Earth
  const G = { X: ELEMENTS.x, Y: ELEMENTS.y, d: ELEMENTS.d.map(v => v * D), mu: ELEMENTS.mu.map(v => v * D) };
  function globeView(g) {
    const a = g.lat * D, o = g.lon * D, n = [Math.cos(a) * Math.cos(o), Math.cos(a) * Math.sin(o), Math.sin(a)], eye = n.map(v => v * g.dist);
    const R = [-Math.sin(o), Math.cos(o), 0], F = n.map(v => -v), U = cross(R, F);
    return { eye, R, U, F,
      project(lat, lon, lift = 0) { const p = [Math.cos(lat * D) * Math.cos(lon * D), Math.cos(lat * D) * Math.sin(lon * D), Math.sin(lat * D)].map(q => q * (1 + lift)), v = add(p, eye, -1), z = dot(v, F); return [g.zoom * dot(v, R) / z + g.cx, g.zoom * dot(v, U) / z + g.cy, dot(p, n) - 1 / g.dist]; },
      pick(x, y) { const q = [(x - g.cx) / g.zoom, (y - g.cy) / g.zoom], d = norm(add(add(F, R, q[0]), U, q[1])), b = dot(eye, d), h = b * b - (dot(eye, eye) - 1); if (h < 0) return null; const p = add(eye, d, -b - Math.sqrt(h)); return { lat: Math.asin(clamp(p[2], -1, 1)) / D, lon: Math.atan2(p[1], p[0]) / D }; } };
  }
  function drawGlobe(g, W, H) {
    loadEarth();
    const v = globeView(g), e = elementsAt(g.T);
    globe.use(); globe.set({ uRes: [W, H], uC: [g.cx, g.cy], uEye: v.eye, uView: [...v.R, ...v.U, ...v.F.map(q => -q)], uZoom: g.zoom, uTime: g.time, uIn: 1, uPath: g.path, uDim: g.dim, uTex: texIn ? smooth(0, 700, performance.now() - texIn) : 0,
      uE0: [e.x, e.y, e.d, e.mu], uE1: [e.l1, e.l2, e.tf1, e.tf2], uX: G.X, uY: G.Y, uD: [...G.d], uMu: [...G.mu], uL1: ELEMENTS.l1, uL2: ELEMENTS.l2, tDay: 3, tNight: 4 });
    gl.disable(gl.BLEND); draw();
    return v;
  }

  function size(w, h) { if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } gl.viewport(0, 0, w, h); }
  return {
    gl, size, loadEarth, skyView, globeView,
    sky(s) { gl.viewport(0, 0, canvas.width, canvas.height); return drawSky(s, canvas.width, canvas.height); },
    globe(g) { gl.viewport(0, 0, canvas.width, canvas.height); return drawGlobe(g, canvas.width, canvas.height); },
    // Draw the scenes that are not on screen yet into one pixel, so the first scroll to them does not stall.
    warm(s, g) { gl.viewport(0, 0, 1, 1); drawSky({ ...s, ground: .5 }, 1, 1); drawGlobe(g, 1, 1); },
    // Render one still at any size and hand it back as a 2D canvas (for the poster).
    still(s, w, h) {
      const ow = canvas.width, oh = canvas.height; size(w, h); drawSky(s, w, h);
      const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(canvas, 0, 0); size(ow, oh); return c;
    },
  };
}
