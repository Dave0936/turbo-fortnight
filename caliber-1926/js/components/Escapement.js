/**
 * Balance, Breguet hairspring, pallet fork and escape wheel. Lives inside the tourbillon cage
 * and only reads the simulation; nothing here keeps its own time.
 */
import { BufferAttribute, BufferGeometry, Color, Group, Mesh, MeshPhysicalMaterial, DoubleSide } from '../../vendor/three.module.min.js';
import {
  DEG, TAU, TEETH, MODULE, ESCAPE_ARBOR, PALLET_ARBOR, PALLET_TO_ESCAPE, PALLET_TO_BALANCE, JEWEL_RADIUS, ESCAPE_STEP,
} from '../kinematics.js';
import { ESCAPE_OUTLINE, ENTRY_STONE, EXIT_STONE, LOCK_ANGLE } from '../escapement-geometry.js';
import { hobbedOutline, wheelOutline } from '../gearing.js';
import { Z } from '../layout.js';
import { capsule, circle, cut, trace, blend, both } from '../sdf.js';
import { Layer, Mesher, METAL, FIN, shape, spokeHoles, jewels } from './parts.js';

/** Angle that turns the solver frame (pallet arbor straight above the wheel) into the cage frame. */
const FRAME = Math.atan2(PALLET_ARBOR[1] - ESCAPE_ARBOR[1], PALLET_ARBOR[0] - ESCAPE_ARBOR[0]) - Math.PI / 2;

/** Flat spiral with a raised terminal curve. Rebuilt every frame from the balance angle. */
export class BreguetHairspring {
  constructor(material) {
    this.turns = 10.5; this.perTurn = 44; this.r0 = 0.62; this.r1 = 2.72; this.half = [0.07, 0.016]; // blade height, thickness
    this.n = Math.round(this.turns * this.perTurn) + 40;
    const verts = (this.n + 1) * 8, idx = [];
    for (let i = 0; i < this.n; i++) for (let s = 0; s < 4; s++) { const a = i * 8 + s * 2, b = a + 8; idx.push(a, b, b + 1, a, b + 1, a + 1); }
    this.geo = new BufferGeometry();
    this.pos = new BufferAttribute(new Float32Array(verts * 3), 3).setUsage(35048);
    this.nrm = new BufferAttribute(new Float32Array(verts * 3), 3).setUsage(35048);
    this.geo.setAttribute('position', this.pos); this.geo.setAttribute('normal', this.nrm); this.geo.setIndex(idx);
    this.mesh = new Mesh(this.geo, material); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.line = new Float32Array((this.n + 1) * 3);
    this.update(0);
  }
  /**
   * Centre line. The blade keeps its length: winding by `theta` adds turns, so the coils must
   * shrink by the ratio of turns, and swell when it unwinds. The outer end is pinned to the
   * stud, the inner end rides on the collet.
   */
  update(theta) {
    const N = this.turns, total = N * TAU, wound = total + theta, squeeze = total / wound; // + winds up
    const flat = Math.round(N * this.perTurn), z0 = (Z.spring[0] + Z.spring[1]) / 2;
    for (let i = 0; i <= this.n; i++) {
      let r, a, z = z0;
      if (i <= flat) {
        const s = i / flat, base = this.r0 + (this.r1 - this.r0) * s, grip = Math.min(1, s * N / 1.2);
        r = base * (1 + (squeeze - 1) * grip * grip * (3 - 2 * grip));
        a = theta - wound * s; // collet at theta, last coil at a fixed angle
      } else { // overcoil: lift off the plane and sweep inwards to the stud
        const s = (i - flat) / (this.n - flat), e = s * s * (3 - 2 * s);
        r = this.r1 * squeeze * (1 - e) + 1.95 * e; a = -total - s * 200 * DEG; z += 0.24 * Math.min(1, s * 3.2) ** 2 * (3 - 2 * Math.min(1, s * 3.2));
      }
      this.line[i * 3] = r * Math.cos(a); this.line[i * 3 + 1] = r * Math.sin(a); this.line[i * 3 + 2] = z;
    }
    const L = this.line, P = this.pos.array, Q = this.nrm.array, [h, t] = this.half;
    for (let i = 0; i <= this.n; i++) {
      const a = Math.max(0, i - 1) * 3, b = Math.min(this.n, i + 1) * 3, c = i * 3;
      let dx = L[b] - L[a], dy = L[b + 1] - L[a + 1]; const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
      const nx = dy, ny = -dx; let o = i * 24;
      const put = (sx, sz, ax, ay, az) => { P[o] = L[c] + nx * sx * t; P[o + 1] = L[c + 1] + ny * sx * t; P[o + 2] = L[c + 2] + sz * h; Q[o] = ax; Q[o + 1] = ay; Q[o + 2] = az; o += 3; };
      put(1, -1, nx, ny, 0); put(1, 1, nx, ny, 0); put(1, 1, 0, 0, 1); put(-1, 1, 0, 0, 1);
      put(-1, 1, -nx, -ny, 0); put(-1, -1, -nx, -ny, 0); put(-1, -1, 0, 0, -1); put(1, -1, 0, 0, -1);
    }
    this.pos.needsUpdate = this.nrm.needsUpdate = true;
  }
  /** Where the blade is pinned. */
  get studPoint() { const i = this.n * 3; return [this.line[i], this.line[i + 1], this.line[i + 2]]; }
}

export class Escapement {
  constructor() {
    this.balance = this.buildBalance();
    this.spring = this.buildSpring();
    this.fork = this.buildFork();
    this.escape = this.buildEscapeWheel();
    this.layers = [this.balance, this.roller, this.spring, this.fork, this.escape];
  }

  buildBalance() {
    const L = new Layer('Balance wheel and timing screws', { cage: 9.4, label: 'Balance wheel\nand timing screws' });
    const [z0, z1] = Z.balance, zm = (z0 + z1) / 2, rim = new Mesher(), arms = new Mesher(), stone = new Mesher();
    this.balanceSpin = new Group(); L.group.add(this.balanceSpin);
    rim.lathe([[3.18, z0], [3.5, z0], [3.5, z1], [3.18, z1], [3.18, z0]].map(([r, z]) => [r, z]), { color: METAL.gold, seg: 128, fins: [FIN.circular, FIN.polish, FIN.circular, FIN.polish] });
    const hub = capsule(0, 0, 0, 0, 0.62);
    const spokes = [0, 1].map((k) => capsule(3.3 * Math.cos(k * Math.PI / 2), 3.3 * Math.sin(k * Math.PI / 2), -3.3 * Math.cos(k * Math.PI / 2), -3.3 * Math.sin(k * Math.PI / 2), 0.17));
    arms.plate(trace(cut(both(blend(0.7, hub, ...spokes), circle(0, 0, 3.24)), circle(0, 0, 0.3)), [-3.6, -3.6, 3.6, 3.6], 0.06), zm - 0.1, zm + 0.1, { color: METAL.gold, top: FIN.satin, bevel: 0.05 });
    for (let i = 0; i < 16; i++) { // timing screws stand out from the rim
      const a = ((i + 0.5) / 16) * TAU, c = Math.cos(a), s = Math.sin(a), n = 14, r = 0.135;
      const loop = (R, rad, nr, nx) => { const base = arms.p.length / 3; for (let k = 0; k <= n; k++) { const t = (k / n) * TAU, u = Math.cos(t), v = Math.sin(t); arms.vert(c * R - s * u * rad, s * R + c * u * rad, zm + v * rad, -s * u * nr + c * nx, c * u * nr + s * nx, v * nr, METAL.gold, FIN.polish); } return base; };
      const join = (A, B) => { for (let k = 0; k < n; k++) arms.quad(A + k, A + k + 1, B + k + 1, B + k); };
      join(loop(3.46, r * 0.6, 1, 0), loop(3.6, r * 0.6, 1, 0)); join(loop(3.6, r * 0.6, 0, -1), loop(3.6, r, 0, -1)); join(loop(3.6, r, 1, 0), loop(3.82, r, 1, 0)); join(loop(3.82, r, 0.7, 0.7), loop(3.86, r * 0.75, 0.7, 0.7)); join(loop(3.86, r * 0.75, 0, 1), loop(3.86, 0, 0, 1));
    }
    // Staff, roller and impulse jewel: the only part of the balance that ever touches the fork.
    const staff = new Mesher(), S = this.roller = new Layer('Balance staff', { cage: 9.4 });
    this.staffSpin = new Group(); S.group.add(this.staffSpin);
    staff.lathe([[0, Z.cageFrame[1] - 0.12], [0.05, Z.cageFrame[1] - 0.1], [0.07, -0.86], [0.13, -0.82], [0.13, Z.roller[0]], [0.5, Z.roller[0]], [0.5, Z.roller[1]], [0.2, Z.roller[1]], [0.2, 0.02], [0, 0.02]], { color: METAL.steel, seg: 36 });
    rim.lathe([[0.2, 0.02], [0.6, 0.04], [0.6, 0.3], [0.24, 0.34], [0.24, z0 - 0.06], [0.5, z0 - 0.06], [0.5, z1 + 0.05], [0.3, z1 + 0.12], [0.1, z1 + 0.16], [0.06, 1.58], [0, 1.6]], { color: METAL.steel, seg: 36 });
    // Impulse jewel hangs from the roller towards the pallet arbor when the balance is at rest.
    const towards = Math.atan2(PALLET_ARBOR[1], PALLET_ARBOR[0]);
    stone.lathe([[0, Z.fork[0] - 0.02], [0.05, Z.fork[0] - 0.02], [0.05, Z.roller[0]], [0, Z.roller[0]]], { at: [JEWEL_RADIUS * Math.cos(towards), JEWEL_RADIUS * Math.sin(towards)], color: [1, 1, 1], seg: 16 });
    jewels.count++;
    L.mesh(rim, L.set.metal, this.balanceSpin); S.mesh(staff, S.set.metal, this.staffSpin); S.mesh(stone, S.set.ruby, this.staffSpin);
    this.arms = L.mesh(arms, L.set.metal, this.balanceSpin);
    this.ghosts = Array.from({ length: 6 }, () => { const g = L.mesh(this.arms.geometry, L.set.ghost, L.group, { cast: false }); g.visible = false; return g; });
    L.anchor = [3.5, 0, zm];
    return L;
  }

  buildSpring() {
    const L = new Layer('Breguet hairspring', { cage: 5.2, label: 'Breguet hairspring' });
    const blade = L.set.keep(Object.assign(new MeshPhysicalMaterial({ color: new Color('#aeb6c4'), metalness: 1, roughness: 0.22, side: DoubleSide }), { userData: { uniforms: { uFade: { value: 1 }, uXray: { value: 0 }, uXrayAlpha: { value: 1 } } } }));
    this.hairspring = new BreguetHairspring(blade);
    L.group.add(this.hairspring.mesh);
    const [sx, sy, sz] = this.hairspring.studPoint, stud = new Mesher();
    stud.rod([sx, sy], 0.17, sz - 0.12, sz + 0.12, { color: METAL.gold });
    L.mesh(stud); L.anchor = [2.6, 0, 0.2];
    return L;
  }

  buildFork() {
    const L = new Layer('Pallet fork', { cage: 2.0, label: 'Pallet fork' });
    const swing = this.forkSwing = new Group(); swing.position.set(PALLET_ARBOR[0], PALLET_ARBOR[1], 0); L.group.add(swing);
    // Solver frame to fork frame: move the pallet arbor to the origin, then turn.
    const c = Math.cos(FRAME), s = Math.sin(FRAME);
    const map = ([x, y]) => { const v = y - PALLET_TO_ESCAPE; return [x * c - v * s, x * s + v * c]; };
    const stones = [ENTRY_STONE, EXIT_STONE].map((q) => q.map(map));
    const lever = Math.atan2(-PALLET_ARBOR[1], -PALLET_ARBOR[0]), lx = Math.cos(lever), ly = Math.sin(lever);
    const reach = PALLET_TO_BALANCE - JEWEL_RADIUS, tip = reach + 0.1;
    const arms = stones.map((q) => { const m = [(q[2][0] + q[3][0]) / 2, (q[2][1] + q[3][1]) / 2], k = [(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2]; const mid = [m[0] * 0.8 + k[0] * 0.2, m[1] * 0.8 + k[1] * 0.2]; return capsule(0, 0, mid[0], mid[1], 0.13, 0.2); });
    const head = capsule(lx * (reach - 0.12) - ly * 0.15, ly * (reach - 0.12) + lx * 0.15, lx * (reach - 0.12) + ly * 0.15, ly * (reach - 0.12) - lx * 0.15, 0.13);
    const body = blend(0.16, circle(0, 0, 0.26), ...arms, capsule(0, 0, lx * (reach - 0.2), ly * (reach - 0.2), 0.12, 0.075), head);
    const notch = capsule(lx * (reach - 0.02), ly * (reach - 0.02), lx * (tip + 0.5), ly * (tip + 0.5), 0.062);
    const trim = (x, y) => -(Math.hypot(x - lx * PALLET_TO_BALANCE, y - ly * PALLET_TO_BALANCE) - 0.3); // clears the roller nose
    const m = new Mesher(), ruby = new Mesher(), [z0, z1] = Z.fork;
    m.plate(trace((x, y) => Math.max(cut(body, notch)(x, y), trim(x, y)), [-2, -2, 2, 2], 0.022), z0, z1, { color: METAL.steel, top: FIN.satin, bevel: 0.035 });
    m.rod([0, 0], 0.085, Z.cageFrame[1] - 0.1, Z.escapeBridge[0] + 0.06, { color: METAL.steel });
    for (const q of stones) { ruby.plate(shape(q), z0 - 0.035, z1 + 0.035, { color: [1, 1, 1], top: 0, wall: 0, edge: 0, bevel: 0.015 }); jewels.count++; }
    L.mesh(m, L.set.metal, swing); L.mesh(ruby, L.set.ruby, swing);
    L.anchor = [PALLET_ARBOR[0], PALLET_ARBOR[1], (z0 + z1) / 2];
    return L;
  }

  buildEscapeWheel() {
    const L = new Layer('Escape wheel', { cage: -0.6, label: 'Escape wheel\nand pinion' });
    const spin = this.escapeSpin = new Group(); spin.position.set(ESCAPE_ARBOR[0], ESCAPE_ARBOR[1], 0); L.group.add(spin);
    const m = new Mesher(), [z0, z1] = Z.escapeWheel;
    m.plate(shape(ESCAPE_OUTLINE, spokeHoles(0.3, 0.98, 4, 0.15)), z0, z1, { color: METAL.steel, top: FIN.circular, wall: FIN.polish, bevel: 0.022 });
    m.lathe([[0, Z.escapePinion[0]], [0.08, Z.escapePinion[0]], [0.08, z0 - 0.05], [0.2, z0 - 0.05], [0.2, z1 + 0.05], [0.07, z1 + 0.1], [0.05, -0.12], [0, -0.1]], { color: METAL.steel, seg: 24 });
    const rel = new Group(); L.group.add(rel);
    // The pinion shares the arbor but is phased to the fixed wheel, so it is a separate mesh on the same spin.
    const pin = new Mesher().plate(shape(hobbedOutline(wheelOutline(TEETH.fixed, MODULE.fixed), TEETH.fixed, TEETH.escapePinion, MODULE.fixed)), ...Z.escapePinion, { color: METAL.steel, top: FIN.polish, wall: FIN.polish, bevel: 0.015 });
    L.mesh(m, L.set.metal, spin);
    this.escapePinion = L.mesh(pin, L.set.metal, rel); this.escapePinion.position.set(ESCAPE_ARBOR[0], ESCAPE_ARBOR[1], 0);
    L.anchor = [ESCAPE_ARBOR[0], ESCAPE_ARBOR[1], z0];
    return L;
  }

  /** `sim` supplies theta (balance), psi (fork) and advance (beats released). */
  update(sim, frameSeconds) {
    this.balanceSpin.rotation.z = this.staffSpin.rotation.z = sim.theta;
    this.hairspring.update(sim.theta);
    this.forkSwing.rotation.z = sim.psi;
    // Advance 9 (any odd count) is a tooth on the entry stone at LOCK_ANGLE in the solver frame.
    this.escapeSpin.rotation.z = LOCK_ANGLE + FRAME - (sim.advance - 9) * ESCAPE_STEP;
    this.escapePinion.rotation.z = this.pinionPhase - sim.advance * ESCAPE_STEP;
    // Motion blur: show where the arms travelled during this frame.
    const swept = Math.abs(sim.thetaRate * frameSeconds), fast = swept > 14 * DEG;
    this.arms.visible = !fast;
    this.ghosts.forEach((g, i) => { g.visible = fast; g.rotation.z = sim.theta - sim.thetaRate * frameSeconds * (i / this.ghosts.length); });
  }
}
