/** Rose gold case, sapphire crystals, crown and stem, and the slate the watch rests on. */
import { Group, Mesh, SphereGeometry } from '../../vendor/three.module.min.js';
import { DEG, TAU, CROWN_WHEEL, TEETH as T, MODULE as M } from '../kinematics.js';
import { Z } from '../layout.js';
import { box, trace } from '../sdf.js';
import { Layer, Mesher, METAL, FIN, shape } from './parts.js';

export class CaseAndCrown {
  constructor() {
    this.bezel = this.buildBezel();
    this.band = this.buildBand();
    this.back = this.buildBack();
    this.screws = this.buildScrews();
    this.crownLayer = this.buildCrown();
    this.slab = this.buildSlab();
    this.layers = [this.bezel, this.band, this.crownLayer, this.back, this.screws, this.slab];
  }

  buildBezel() {
    const L = new Layer('Bezel', { stack: 41, label: 'Sapphire crystal and bezel' });
    const m = new Mesher(), arc = [];
    for (let i = 0; i <= 16; i++) { const a = (i / 16) * 104 * DEG; arc.push([17.75 + 1.9 * Math.cos(a), 2.55 + 1.35 * Math.sin(a)]); } // one soft shoulder
    m.lathe([[16.4, 2.05], [19.4, 2.05], [19.65, 2.3], ...arc, [17.0, 3.78], [16.86, 3.62], [16.45, 2.3], [16.4, 2.05]], { color: METAL.rose, seg: 180, smooth: 0.8 });
    L.mesh(m);
    const glass = (r, rise, z, sign) => {
      const R = (r * r + rise * rise) / (2 * rise), th = Math.asin(r / R);
      const g = new SphereGeometry(R, 72, 12, 0, TAU, 0, th); g.rotateX(Math.PI / 2); g.translate(0, 0, -R + rise);
      if (sign < 0) g.rotateX(Math.PI); g.translate(0, 0, z); return g;
    };
    const c = new Mesh(glass(16.95, 1.0, 3.75, 1), L.set.glass); c.renderOrder = 10; L.group.add(c);
    this.glass = glass; L.anchor = [-18, 0, 3.4];
    return L;
  }

  buildBand() {
    const L = new Layer('Case band', { stack: 0 });
    const m = new Mesher(), [z0, z1] = Z.case;
    m.lathe([[16.7, z0], [18.0, z0], [18.3, z0 + 0.2], [18.9, -3.6], [19.25, -0.6], [19.2, z1 - 0.3], [18.95, z1], [16.7, z1], [16.7, z0]], { color: METAL.rose, seg: 180, fins: [0, 7, 5, 5, 5, 7, 0, 5], smooth: 0.8 });
    // Lugs: lofted, thick at the case, drawn out and turned down
    for (const sx of [1, -1]) for (const sy of [1, -1]) {
      const N = 18, K = 28, rows = [];
      for (let i = 0; i <= N + 1; i++) {
        const t = Math.min(1, i / N), end = i === N + 1;
        const y = 15.2 + 9.6 * t, zc = -0.7 - 4.9 * t ** 2.1, w = (1.95 - 0.6 * t) * (end ? 0.02 : 1), h = (2.5 - 1.05 * t) * (end ? 0.02 : 1);
        const x = 10.4 + 0.5 * t, slope = Math.atan(4.9 * 2.1 * Math.max(t, 0.02) ** 1.1 / 9.6);
        const round = t > 0.93 && !end ? 1 - 0.28 * ((t - 0.93) / 0.07) ** 2 : 1;
        const row = [];
        for (let k = 0; k < K; k++) {
          const a = (k / K) * TAU, e = 0.42, cx = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** e, cy = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** e;
          const u = cx * w * round, v = cy * h * round;
          row.push([sx * (x + u), sy * (y + v * Math.sin(slope)), zc + v * Math.cos(slope)]);
        }
        rows.push(row);
      }
      const flip = sx * sy < 0;
      for (let i = 0; i <= N; i++) for (let k = 0; k < K; k++) {
        const q = [rows[i][k], rows[i][(k + 1) % K], rows[i + 1][(k + 1) % K], rows[i + 1][k]];
        const s = (i0, k0) => { // smooth normal from neighbours, kept flat across the lug's crisp edges
          const A = rows[Math.min(N, i0 + 1)][k0], B = rows[Math.max(0, i0 - 1)][k0], C = rows[i0][(k0 + 1) % K], D = rows[i0][(k0 + K - 1) % K];
          const a = [A[0] - B[0], A[1] - B[1], A[2] - B[2]], b = [C[0] - D[0], C[1] - D[1], C[2] - D[2]];
          let n = [b[1] * a[2] - b[2] * a[1], b[2] * a[0] - b[0] * a[2], b[0] * a[1] - b[1] * a[0]]; const l = Math.hypot(...n) || 1; n = n.map((x) => (x / l) * (flip ? 1 : -1)); return n;
        };
        const cap = i === N, nrm = cap ? Array(4).fill([0, sy * 0.92, -0.38]) : [s(i, k), s(i, (k + 1) % K), s(i + 1, (k + 1) % K), s(i + 1, k)];
        const top = Math.abs(nrm[0][0]) < 0.5, v = q.map((p, j) => m.vert(p[0], p[1], p[2], ...nrm[j], METAL.rose, cap ? FIN.mirror : top ? FIN.brush : FIN.polish));
        flip ? m.quad(...v) : m.quad(v[3], v[2], v[1], v[0]);
      }
    }
    m.lathe([[1.0, 0], [1.9, 0], [1.9, 0.01], [1.0, 0.01]], { at: [0, 0], color: METAL.rose, seg: 3 }); // seat, hidden inside
    L.mesh(m); return L;
  }

  buildBack() {
    const L = new Layer('Caseback', { stack: -37, label: 'Exhibition caseback' });
    const m = new Mesher(), [z0, z1] = Z.caseback;
    m.lathe([[15.7, z1], [15.7, z0 + 0.5], [15.95, z0 + 0.14], [16.2, z0], [17.5, z0], [17.95, z0 + 0.2], [18.25, z0 + 0.65], [18.25, z1], [15.7, z1]], { color: METAL.rose, seg: 180, fins: [0, 0, 0, 0, 0, 0, 0, 0], smooth: 0.82 });
    L.mesh(m);
    const g = new Mesh(this.glass(15.6, 0.25, Z.caseGlass[0] + 0.3, -1), L.set.glass); g.renderOrder = 10; L.group.add(g);
    L.anchor = [-17.5, -3, z0];
    return L;
  }

  buildScrews() {
    const L = new Layer('Caseback screws', { stack: -42, label: 'Six case screws' });
    const m = new Mesher();
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.42; m.screw([16.85 * Math.cos(a), 16.85 * Math.sin(a)], 0.52, Z.caseback[0] + 0.03, -1, { color: METAL.rose, height: 0.14, rot: i * 1.1, shank: 2.4 }); }
    L.mesh(m); L.anchor = [16.85 * Math.cos(0.42), 16.85 * Math.sin(0.42), Z.caseback[0]];
    return L;
  }

  buildCrown() {
    const L = new Layer('Crown', { stack: -13, label: 'Crown and stem' });
    const turn = this.crown = new Group(); turn.position.set(0, 0, Z.stem); turn.rotation.y = Math.PI / 2; // local z runs outwards along +x
    this.crownSlide = new Group(); this.crownSlide.add(turn); L.group.add(this.crownSlide);
    this.crownSpin = new Group(); turn.add(this.crownSpin);
    const m = new Mesher(), flutes = [], n = 24;
    for (let i = 0; i < n; i++) for (let k = 0; k < 7; k++) { const u = k / 7, a = ((i + u) / n) * TAU, r = 2.95 - 0.36 * Math.pow(Math.abs(Math.cos(Math.PI * u)), 3.2); flutes.push([r * Math.cos(a), r * Math.sin(a)]); }
    m.plate(shape(flutes), 20.5, 23.5, { color: METAL.rose, top: FIN.circular, wall: FIN.polish, bevel: 0.3 });
    m.lathe([[0, 23.5], [2.35, 23.5], [2.35, 23.62], [2.2, 23.78], [1.2, 23.98], [0, 24.04]], { color: METAL.rose, seg: 64, fins: [0, 0, 7, 0, 0] });
    m.lathe([[1.7, 19.4], [2.1, 19.5], [2.1, 20.5], [1.7, 20.5]], { color: METAL.rose, seg: 48 });
    m.plate(monogram(), 24.0, 24.12, { color: METAL.rose, top: FIN.polish, bevel: 0.03, bevelBottom: 0 });
    m.rod([0, 0], 0.32, 9.6, 20.5, { color: METAL.steel, seg: 20 });
    // Winding pinion under the crown wheel, and the sliding pinion behind it
    const cog = (zc, r, len) => { const p = [], t = T.windingPinion; for (let i = 0; i < t; i++) for (const [u, k] of [[0.02, 0.86], [0.2, 1], [0.48, 1], [0.66, 0.86]]) p.push([r * k * Math.cos(((i + u) / t) * TAU), r * k * Math.sin(((i + u) / t) * TAU)]); m.plate(shape(p), zc, zc + len, { color: METAL.steel, top: FIN.circular, wall: FIN.polish, bevel: 0.03 }); };
    cog(CROWN_WHEEL[0] + (T.crownWheel * M.ratchet) / 2 - 0.35, 0.86, 0.6); cog(12.1, 0.56, 1.3);
    L.mesh(m, L.set.metal, this.crownSpin);
    L.anchor = [22, 0, Z.stem];
    return L;
  }

  buildSlab() {
    const L = new Layer('Slate', { stack: 0 });
    const m = new Mesher();
    m.plate(trace(box(0, 0, 37, 34, 0.7), [-39, -36, 39, 36], 0.7), -20, Z.caseback[0] - 0.02, { color: METAL.slate, top: FIN.slate, wall: FIN.slate, edge: FIN.slate, bevel: 0.55 });
    const mesh = L.mesh(m); mesh.rotation.z = 7 * DEG; mesh.position.set(-1, 2, 0);
    return L;
  }

  /** The crown slides out 1.3 mm to set the hands and turns in both positions. */
  update(sim) {
    this.crownSlide.position.x = sim.crownOut * 1.3;
    this.crownSpin.rotation.z = sim.crownAngle;
  }
}

function monogram() {
  const a = box(-0.42, 0, 0.1, 0.8), b = box(0.42, 0, 0.1, 0.8), c = box(0, 0, 0.4, 0.09), r = (x, y) => Math.abs(Math.hypot(x, y) - 1.35) - 0.07;
  return trace((x, y) => Math.min(a(x, y), b(x, y), c(x, y), r(x, y)), [-1.8, -1.8, 1.8, 1.8], 0.03);
}
