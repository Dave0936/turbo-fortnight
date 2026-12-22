/** Small signed distance toolkit. Plates and bridges are described as fields, then traced to outlines. */
export const circle = (cx, cy, r) => (x, y) => Math.hypot(x - cx, y - cy) - r;
export const capsule = (ax, ay, bx, by, r1, r2 = r1) => {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1e-9;
  return (x, y) => {
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L));
    return Math.hypot(x - ax - t * dx, y - ay - t * dy) - (r1 + (r2 - r1) * t);
  };
};
export const box = (cx, cy, hx, hy, r = 0, rot = 0) => {
  const c = Math.cos(-rot), s = Math.sin(-rot);
  return (x, y) => {
    const u = x - cx, v = y - cy;
    const qx = Math.abs(u * c - v * s) - hx + r, qy = Math.abs(u * s + v * c) - hy + r;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
  };
};
/** Smooth curve through points, as a stroke of half width r. */
export const curve = (points, r) => {
  const pts = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)], p1 = points[i], p2 = points[i + 1], p3 = points[Math.min(points.length - 1, i + 2)];
    for (let k = 0; k < 12; k++) {
      const t = k / 12, t2 = t * t, t3 = t2 * t;
      pts.push([0, 1].map((a) => 0.5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t3)));
    }
  }
  pts.push(points.at(-1));
  const segs = pts.slice(1).map((p, i) => capsule(pts[i][0], pts[i][1], p[0], p[1], r));
  return (x, y) => { let d = Infinity; for (const s of segs) d = Math.min(d, s(x, y)); return d; };
};
export const union = (...f) => (x, y) => { let d = Infinity; for (const g of f) d = Math.min(d, g(x, y)); return d; };
export const cut = (a, ...f) => (x, y) => { let d = a(x, y); for (const g of f) d = Math.max(d, -g(x, y)); return d; };
export const both = (a, b) => (x, y) => Math.max(a(x, y), b(x, y));
export const grow = (a, r) => (x, y) => a(x, y) - r;
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
/** Union and cut with a fillet of radius near k. */
export const blend = (k, ...f) => (x, y) => { let d = f[0](x, y); for (let i = 1; i < f.length; i++) d = smin(d, f[i](x, y), k); return d; };
export const carve = (k, a, ...f) => (x, y) => { let d = a(x, y); for (const g of f) d = -smin(-d, g(x, y), k); return d; };
/** Angular sector around a point, positive outside. `mid` and `half` in radians. */
export const sector = (cx, cy, mid, half) => (x, y) => {
  let a = Math.atan2(y - cy, x - cx) - mid;
  a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
  return (a - half) * Math.max(0.5, Math.hypot(x - cx, y - cy));
};

/**
 * Trace f = 0 inside `bounds` [x0, y0, x1, y1]. Returns loops with material on the left,
 * each point carrying the outward normal of the field.
 */
export function trace(f, bounds, step) {
  const [x0, y0, x1, y1] = bounds;
  const nx = Math.ceil((x1 - x0) / step), ny = Math.ceil((y1 - y0) / step);
  const v = new Float32Array((nx + 1) * (ny + 1));
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) v[j * (nx + 1) + i] = f(x0 + i * step, y0 + j * step) || 1e-7;
  const at = (i, j) => v[j * (nx + 1) + i];
  const points = new Map(), next = new Map();
  const edge = (i, j, vert) => {
    const key = (j * (nx + 1) + i) * 2 + (vert ? 1 : 0);
    if (!points.has(key)) {
      const a = at(i, j), b = vert ? at(i, j + 1) : at(i + 1, j), t = a / (a - b);
      points.set(key, [x0 + (i + (vert ? 0 : t)) * step, y0 + (j + (vert ? t : 0)) * step]);
    }
    return key;
  };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = at(i, j) < 0, b = at(i + 1, j) < 0, c = at(i + 1, j + 1) < 0, d = at(i, j + 1) < 0;
    const id = (a ? 1 : 0) | (b ? 2 : 0) | (c ? 4 : 0) | (d ? 8 : 0);
    if (id === 0 || id === 15) continue;
    const B = () => edge(i, j, false), T = () => edge(i, j + 1, false), L = () => edge(i, j, true), Rr = () => edge(i + 1, j, true);
    const link = (p, q) => next.set(p, q); // material stays on the left
    switch (id) {
      case 1: link(B(), L()); break; case 2: link(Rr(), B()); break; case 3: link(Rr(), L()); break;
      case 4: link(T(), Rr()); break; case 6: link(T(), B()); break; case 7: link(T(), L()); break;
      case 8: link(L(), T()); break; case 9: link(B(), T()); break; case 11: link(Rr(), T()); break;
      case 12: link(L(), Rr()); break; case 13: link(B(), Rr()); break; case 14: link(L(), B()); break;
      case 5: link(B(), L()); link(T(), Rr()); break; case 10: link(Rr(), B()); link(L(), T()); break;
    }
  }
  const h = step * 0.05, loops = [];
  const grad = (x, y) => {
    const gx = f(x + h, y) - f(x - h, y), gy = f(x, y + h) - f(x, y - h), L = Math.hypot(gx, gy) || 1;
    return [gx / L, gy / L, L / (2 * h)];
  };
  while (next.size) {
    const start = next.keys().next().value;
    let k = start; const loop = [];
    while (next.has(k)) { const q = next.get(k); next.delete(k); loop.push(points.get(k)); k = q; }
    if (loop.length < 6) continue;
    const refined = loop.map(([x, y]) => {
      for (let n = 0; n < 2; n++) { const g = grad(x, y), d = f(x, y) / (g[2] || 1); const m = Math.max(-step, Math.min(step, d)); x -= g[0] * m; y -= g[1] * m; }
      return [x, y];
    });
    // Merge slivers, then thin out straight runs.
    const pts = refined.filter((p, i) => { const q = refined[(i + 1) % refined.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > step * 0.3; });
    const out = []; let last = null;
    for (let i = 0; i < pts.length; i++) {
      const g = grad(...pts[i]);
      if (last && g[0] * last.n[0] + g[1] * last.n[1] > 0.9994 && Math.hypot(pts[i][0] - last.p[0], pts[i][1] - last.p[1]) < step * 5 && i < pts.length - 1) continue;
      last = { p: pts[i], n: [g[0], g[1]] };
      out.push(last);
    }
    if (out.length > 4) loops.push({ pts: out.map((o) => o.p), nrm: out.map((o) => o.n) });
  }
  return loops;
}
