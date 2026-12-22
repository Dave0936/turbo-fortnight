/**
 * Builds merged geometry for watch parts. Each vertex carries its metal colour and a finish
 * code, so one shader can render polished bevels, striped faces and satin flanks in one draw.
 */
import { BufferGeometry, BufferAttribute, ShapeUtils, Vector2, Color } from '../vendor/three.module.min.js';

/** Finish codes, matched by the shader in materials.js. */
export const FIN = {
  polish: 0, geneva: 1, perlage: 2, sunburst: 3, circular: 4, satin: 5, matte: 6, mirror: 7, brush: 8,
  guilloche: 10, opaline: 11, slate: 12, azure: 13, enamel: 14,
};
const lin = (hex) => { const c = new Color(hex); return [c.r, c.g, c.b]; };
export const METAL = {
  rhodium: lin('#d2d3d4'), steel: lin('#c6c9cc'), titanium: lin('#b3b0ab'), darkSteel: lin('#8d9196'),
  rose: lin('#e3aa8b'), roseDeep: lin('#b76e79'), gold: lin('#eec26e'), brass: lin('#e6bd68'), blued: lin('#224488'), bluedBright: lin('#2f62bd'),
  rotor: lin('#f0c796'), silver: lin('#dddbd5'), slate: lin('#313438'), night: lin('#101d4a'),
};
const area = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; };
const inside = (pt, poly) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if (a[1] > pt[1] !== b[1] > pt[1] && pt[0] < ((b[0] - a[0]) * (pt[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
};
/** Turn plain point lists into an outer loop plus holes with material on the left. */
export const shape = (outer, holes = []) => [
  { pts: area(outer) > 0 ? outer : outer.slice().reverse() },
  ...holes.map((h) => ({ pts: area(h) < 0 ? h : h.slice().reverse() })),
];
export const ring = (r, n = 48, at = [0, 0]) => Array.from({ length: n }, (_, i) => [at[0] + r * Math.cos((i / n) * Math.PI * 2), at[1] + r * Math.sin((i / n) * Math.PI * 2)]);

/** Openings between spokes, with softened corners. */
export function spokeHoles(r0, r1, count, width, offset = 0) {
  const holes = [];
  for (let i = 0; i < count; i++) {
    const a0 = offset + (i / count) * Math.PI * 2, a1 = a0 + (Math.PI * 2) / count, pts = [], c = (r1 - r0) * 0.14;
    const arc = (r, from, to, n) => { for (let k = 0; k <= n; k++) { const a = from + ((to - from) * k) / n; pts.push([r * Math.cos(a), r * Math.sin(a)]); } };
    const w = (r) => width / 2 / r;
    arc(r1, a0 + w(r1) + c / r1, a1 - w(r1) - c / r1, 14);
    pts.push(...[r1 - c].map((r) => [r * Math.cos(a1 - w(r)), r * Math.sin(a1 - w(r))]));
    pts.push(...[r0 + c].map((r) => [r * Math.cos(a1 - w(r)), r * Math.sin(a1 - w(r))]));
    arc(r0, a1 - w(r0) - c / r0, a0 + w(r0) + c / r0, 6);
    pts.push(...[r0 + c].map((r) => [r * Math.cos(a0 + w(r)), r * Math.sin(a0 + w(r))]));
    pts.push(...[r1 - c].map((r) => [r * Math.cos(a0 + w(r)), r * Math.sin(a0 + w(r))]));
    holes.push(pts);
  }
  return holes;
}

export class Mesher {
  constructor() { this.p = []; this.n = []; this.c = []; this.f = []; this.i = []; this.m = null; }

  /** Rotate about z by `rot`, then move to `at`; applies to everything added inside `fn`. */
  at(at, rot, fn) { const old = this.m; this.m = [Math.cos(rot), Math.sin(rot), at[0], at[1], at[2] || 0]; fn(this); this.m = old; return this; }

  vert(x, y, z, nx, ny, nz, color, fin, cx = 0, cy = 0) {
    const m = this.m;
    if (m) {
      const [c, s, tx, ty, tz] = m;
      [x, y, z] = [x * c - y * s + tx, x * s + y * c + ty, z + tz];
      [nx, ny] = [nx * c - ny * s, nx * s + ny * c];
      [cx, cy] = [cx * c - cy * s + tx, cx * s + cy * c + ty];
    }
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(color[0], color[1], color[2]); this.f.push(fin, cx, cy);
    return this.p.length / 3 - 1;
  }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }

  /** Flat part between z0 and z1 from loops (material on the left). Bevels are true 45 degree facets. */
  plate(loops, z0, z1, { color = METAL.steel, top = FIN.satin, bottom = top, wall = FIN.satin, edge = FIN.mirror, bevel = 0.04, bevelTop = bevel, bevelBottom = bevel, centre = [0, 0], edgeColor = color } = {}) {
    const S = Math.SQRT1_2, [cx, cy] = centre;
    const parts = loops.map(({ pts, nrm }) => {
      const n = pts.length, seg = [], mit = [];
      for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1e-9; seg.push([dy / L, -dx / L]); }
      const na = [], nb = [];
      for (let i = 0; i < n; i++) {
        const p = seg[(i + n - 1) % n], q = seg[i], dot = p[0] * q[0] + p[1] * q[1];
        let mx = p[0] + q[0], my = p[1] + q[1]; const L = Math.hypot(mx, my) || 1; mx /= L; my /= L;
        const k = 1 / Math.max(0.55, mx * q[0] + my * q[1]);
        mit.push([mx * k, my * k]);
        if (dot > 0.82) { const m = nrm && nrm[i][0] * mx + nrm[i][1] * my > 0.9 ? nrm[i] : [mx, my]; na.push(m); nb.push(m); } else { na.push(p); nb.push(q); }
      }
      return { pts, na, nb, mit };
    });
    for (const { pts, na, nb, mit } of parts) {
      const n = pts.length;
      const strip = (za, ia, zb, ib, nz, fin, col) => {
        const h = nz === 0 ? 1 : S;
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n, A = pts[i], B = pts[j], ma = mit[i], mb = mit[j], u = nb[i], w = na[j];
          const v = (P, m, k, z, q) => this.vert(P[0] - m[0] * k, P[1] - m[1] * k, z, q[0] * h, q[1] * h, nz * S, col, fin, cx, cy);
          this.quad(v(A, ma, ia, za, u), v(B, mb, ia, za, w), v(B, mb, ib, zb, w), v(A, ma, ib, zb, u));
        }
      };
      strip(z0 + bevelBottom, 0, z1 - bevelTop, 0, 0, wall, color);
      if (bevelTop) strip(z1 - bevelTop, 0, z1, bevelTop, 1, edge, edgeColor);
      if (bevelBottom) strip(z0, bevelBottom, z0 + bevelBottom, 0, -1, edge, edgeColor);
    }
    // Faces: group holes under the outer loop that contains them.
    const outers = parts.filter((q) => area(q.pts) > 0), holes = parts.filter((q) => area(q.pts) <= 0);
    for (const o of outers) {
      const mine = holes.filter((h) => inside(h.pts[0], o.pts) && !outers.some((x) => x !== o && Math.abs(area(x.pts)) < Math.abs(area(o.pts)) && inside(x.pts[0], o.pts) && inside(h.pts[0], x.pts)));
      const face = (inset, z, nz, fin) => {
        const sets = [o, ...mine].map((q) => q.pts.map((p, i) => new Vector2(p[0] - q.mit[i][0] * inset, p[1] - q.mit[i][1] * inset)));
        const tris = ShapeUtils.triangulateShape(sets[0], sets.slice(1));
        const base = this.p.length / 3;
        for (const s of sets) for (const v of s) this.vert(v.x, v.y, z, 0, 0, nz, color, fin, cx, cy);
        for (const [a, b, c] of tris) nz > 0 ? this.i.push(base + a, base + b, base + c) : this.i.push(base + a, base + c, base + b);
      };
      face(bevelTop, z1, 1, top);
      face(bevelBottom, z0, -1, bottom);
    }
    return this;
  }

  /** Revolve [r, z] points about a z axis at `at`. Corners sharper than ~30 degrees stay crisp. */
  lathe(profile, { at = [0, 0], color = METAL.steel, fin = FIN.polish, seg = 48, smooth = 0.86, fins = null } = {}) {
    const n = profile.length, sn = [];
    for (let i = 0; i < n - 1; i++) { const dr = profile[i + 1][0] - profile[i][0], dz = profile[i + 1][1] - profile[i][1], L = Math.hypot(dr, dz) || 1e-9; sn.push([dz / L, -dr / L]); }
    for (let i = 0; i < n - 1; i++) {
      const cur = sn[i], avg = (o) => { if (!o || o[0] * cur[0] + o[1] * cur[1] < smooth) return cur; const x = o[0] + cur[0], y = o[1] + cur[1], L = Math.hypot(x, y); return [x / L, y / L]; };
      const a = avg(sn[i - 1]), b = avg(sn[i + 1]), f = fins ? fins[i] : fin;
      const base = this.p.length / 3;
      for (let k = 0; k <= seg; k++) {
        const t = (k / seg) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
        this.vert(at[0] + profile[i][0] * c, at[1] + profile[i][0] * s, profile[i][1], a[0] * c, a[0] * s, a[1], color, f, at[0], at[1]);
        this.vert(at[0] + profile[i + 1][0] * c, at[1] + profile[i + 1][0] * s, profile[i + 1][1], b[0] * c, b[0] * s, b[1], color, f, at[0], at[1]);
      }
      for (let k = 0; k < seg; k++) { const q = base + k * 2; this.quad(q, q + 2, q + 3, q + 1); }
    }
    return this;
  }

  /** Cylinder with chamfered ends. */
  rod(at, r, z0, z1, { color, fin = FIN.polish, top = FIN.circular, seg = 28, chamfer = Math.min(r * 0.22, (z1 - z0) * 0.3) } = {}) {
    return this.lathe([[0, z0], [r - chamfer, z0], [r, z0 + chamfer], [r, z1 - chamfer], [r - chamfer, z1], [0, z1]], { at, color, seg, fins: [top, FIN.mirror, fin, FIN.mirror, top] });
  }

  /** Slotted screw. `dir` is +1 when the head faces the dial, -1 when it faces the caseback. */
  screw(at, r, z, dir, { color = METAL.blued, rot = 0.6, height = r * 0.62, shank = 0 } = {}) {
    const slot = r * 0.17, depth = height * 0.5, half = [];
    const a0 = Math.asin(slot / r);
    for (let k = 0; k <= 18; k++) { const a = a0 + ((Math.PI - 2 * a0) * k) / 18; half.push([r * Math.cos(a), r * Math.sin(a)]); }
    const lo = Math.min(z, z + dir * height), hi = Math.max(z, z + dir * height);
    const opt = { color, top: FIN.circular, wall: FIN.polish };
    this.at(at, rot, () => {
      if (dir > 0) this.rod([0, 0], r * 0.995, lo, hi - depth, { color, chamfer: 0.001 }); else this.rod([0, 0], r * 0.995, lo + depth, hi, { color, chamfer: 0.001 });
      for (const flip of [0, Math.PI]) {
        const c = Math.cos(flip), s = Math.sin(flip), pts = half.map(([x, y]) => [x * c - y * s, x * s + y * c]);
        const b = r * 0.12;
        this.plate(shape(pts), dir > 0 ? hi - depth : lo, dir > 0 ? hi : lo + depth, { ...opt, bevelTop: dir > 0 ? b : 0, bevelBottom: dir > 0 ? 0 : b });
      }
      if (shank) this.rod([0, 0], r * 0.55, dir > 0 ? lo - shank : hi, dir > 0 ? lo : hi + shank, { color });
    });
    return this;
  }

  /** Append any three.js geometry through a Matrix4. */
  add(geo, matrix, color, fin = FIN.polish) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (matrix) g.applyMatrix4(matrix);
    const p = g.attributes.position, n = g.attributes.normal;
    for (let k = 0; k < p.count; k++) this.i.push(this.vert(p.getX(k), p.getY(k), p.getZ(k), n.getX(k), n.getY(k), n.getZ(k), color, fin));
    return this;
  }

  build() {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.c), 3));
    g.setAttribute('aFin', new BufferAttribute(new Float32Array(this.f), 3));
    g.setIndex(new BufferAttribute(this.p.length / 3 > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1));
    g.computeBoundingSphere();
    return g;
  }
}
