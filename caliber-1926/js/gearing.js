/**
 * Gear geometry that cannot collide.
 *
 * Wheels get a watchmaker's cycloidal style tooth: radial flanks and a rounded ogive tip.
 * The mating pinion is not drawn, it is hobbed: the wheel is rolled past the blank in small
 * steps and everything the wheel sweeps, plus a running clearance, is cut away. The result
 * is conjugate to that wheel by construction.
 */
import { TAU } from './kinematics.js';

const polar = (r, a) => [r * Math.cos(a), r * Math.sin(a)];

/** Outline of a full wheel, counter clockwise, tooth 0 centred on angle 0. */
export function wheelOutline(teeth, module, { addendum = 1.25, dedendum = 1.5, fill = 0.47, tip = 5, root = 2 } = {}) {
  const rp = (teeth * module) / 2, ra = rp + addendum * module, rf = rp - dedendum * module;
  const pitch = TAU / teeth, half = (pitch * fill) / 2;
  const pts = [];
  for (let i = 0; i < teeth; i++) {
    const c = i * pitch;
    pts.push(polar(rf, c - half * 1.06));
    pts.push(polar(rp, c - half));
    for (let k = 1; k < tip * 2; k++) { // ogive between the two pitch points
      const u = k / tip - 1; // -1..1
      const r = rp + (ra - rp) * Math.pow(1 - Math.abs(u) ** 2.1, 0.62);
      pts.push(polar(r, c + half * u));
    }
    pts.push(polar(rp, c + half));
    pts.push(polar(rf, c + half * 1.06));
    for (let k = 1; k < root; k++) pts.push(polar(rf, c + half * 1.06 + (k / root) * (pitch - half * 2.12)));
  }
  return pts;
}

/**
 * Cut a mating gear by rolling `master` (outline of a wheel with `zm` teeth) around a blank.
 * Returns the outline with leaf 0 centred on angle 0.
 */
export function hobbedOutline(master, zm, z, module, { addendum = 0.9, clearance = 0.03, samples = 48, core = 0.42 } = {}) {
  const rp = (z * module) / 2, D = ((zm + z) * module) / 2;
  const outer = rp + addendum * module, gap = clearance * module;
  const pitch = TAU / z, n = samples;
  const r = new Float64Array(n + 1).fill(outer); // half open leaf, angle 0..pitch
  const perTooth = master.length / zm;
  const reach = 3;
  const rolls = 160;
  for (let s = 0; s <= rolls; s++) {
    const b = (s / rolls - 0.5) * pitch * 3; // blank rotation
    const a = (-b * z) / zm; // master rotation
    // Master sits at angle 0 of the blank at distance D. Its tooth space faces leaf 0 at b = 0.
    const a0 = Math.PI + Math.PI / zm + a;
    const first = -(reach + 1) * perTooth, last = (reach + 1) * perTooth;
    let prev = null;
    for (let i = first; i <= last; i++) {
      const p = master[((i % master.length) + master.length) % master.length];
      const c = Math.cos(a0), si = Math.sin(a0);
      const x = D + p[0] * c - p[1] * si, y = p[0] * si + p[1] * c;
      const cb = Math.cos(-b), sb = Math.sin(-b);
      const q = [x * cb - y * sb, x * sb + y * cb];
      if (prev) carve(prev, q);
      prev = q;
    }
  }
  function carve(p, q) {
    if (Math.min(Math.hypot(...p), Math.hypot(...q)) > outer + gap * 2) return;
    let a1 = Math.atan2(p[1], p[0]), a2 = Math.atan2(q[1], q[0]);
    if (Math.abs(a2 - a1) > Math.PI) return;
    if (a1 > a2) [a1, a2] = [a2, a1];
    const pad = gap / rp;
    const lo = Math.ceil(((a1 - pad) / pitch) * n), hi = Math.floor(((a2 + pad) / pitch) * n);
    for (let k = lo; k <= hi; k++) {
      const ang = Math.max(a1, Math.min(a2, (k / n) * pitch));
      const dx = q[0] - p[0], dy = q[1] - p[1];
      const den = Math.cos(ang) * dy - Math.sin(ang) * dx;
      let rad = Math.abs(den) < 1e-9 ? Math.min(Math.hypot(...p), Math.hypot(...q)) : (p[0] * dy - p[1] * dx) / den;
      rad = Math.max(Math.min(Math.hypot(...p), Math.hypot(...q)), rad) - gap;
      const j = ((k % n) + n) % n;
      if (rad < r[j]) r[j] = rad;
    }
  }
  const min = rp * core;
  const pts = [];
  for (let i = 0; i < z; i++) for (let k = 0; k < n; k++) {
    const kk = Math.min(r[k], r[(n - k) % n]); // leaves are symmetrical
    pts.push(polar(Math.max(min, kk), i * pitch + (k / n) * pitch));
  }
  return simplify(pts, module * 0.012);
}

/** Drop vertices that sit on a straight line between their neighbours. */
export function simplify(pts, eps) {
  const n = pts.length, keep = new Uint8Array(n);
  const far = (a, b) => {
    let m = 0, mi = -1;
    const p = pts[a], q = pts[b % n], dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1e-12;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((pts[i][0] - p[0]) * dy - (pts[i][1] - p[1]) * dx) / L;
      if (d > m) { m = d; mi = i; }
    }
    return [m, mi];
  };
  const run = (a, b) => { const [m, i] = far(a, b); if (m > eps) { keep[i] = 1; run(a, i); run(i, b); } };
  const quarter = Math.floor(n / 4);
  for (let q = 0; q < 4; q++) { keep[q * quarter] = 1; run(q * quarter, q === 3 ? n : (q + 1) * quarter); }
  return pts.filter((_, i) => keep[i]);
}

/**
 * Phase that seats a tooth of B in a space of A.
 * `angle` is the direction from A to B, `rotA` is the rotation of A at that instant.
 */
export function meshPhase(zA, rotA, zB, angle) {
  const phaseA = (zA * (angle - rotA)) / TAU;
  return angle + Math.PI - (TAU / zB) * (0.5 - phaseA);
}

/* ---------- Tests and overlay helpers ---------- */

export const place = (pts, rot, [x, y] = [0, 0]) => {
  const c = Math.cos(rot), s = Math.sin(rot);
  return pts.map((p) => [p[0] * c - p[1] * s + x, p[0] * s + p[1] * c + y]);
};

const orient = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
export const segmentsCross = (a, b, c, d) =>
  orient(a, b, c) * orient(a, b, d) < 0 && orient(c, d, a) * orient(c, d, b) < 0;

export function polygonsOverlap(A, B) {
  let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
  for (const p of B) { minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); miny = Math.min(miny, p[1]); maxy = Math.max(maxy, p[1]); }
  for (let i = 0; i < A.length; i++) {
    const a = A[i], b = A[(i + 1) % A.length];
    if (Math.max(a[0], b[0]) < minx || Math.min(a[0], b[0]) > maxx || Math.max(a[1], b[1]) < miny || Math.min(a[1], b[1]) > maxy) continue;
    for (let j = 0; j < B.length; j++) if (segmentsCross(a, b, B[j], B[(j + 1) % B.length])) return true;
  }
  return false;
}

/** Smallest distance between two outlines that do not overlap. */
export function polygonGap(A, B) {
  let best = Infinity;
  const scan = (P, Q) => {
    for (const p of P) for (let j = 0; j < Q.length; j++) {
      const a = Q[j], b = Q[(j + 1) % Q.length];
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1e-12)));
      best = Math.min(best, Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy));
    }
  };
  scan(A, B); scan(B, A);
  return best;
}
