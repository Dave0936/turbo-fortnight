/**
 * One minute flying tourbillon. The cage carries the escapement and is turned by the third
 * wheel; the escape pinion walks around the fixed wheel, sixteen turns to each turn of the cage.
 */
import { Group } from '../../vendor/three.module.min.js';
import { DEG, TEETH, MODULE, TOURBILLON, THIRD, ESCAPE_ARBOR, PALLET_ARBOR } from '../kinematics.js';
import { wheelOutline, hobbedOutline, meshPhase } from '../gearing.js';
import { R, Z } from '../layout.js';
import { blend, capsule, circle, cut, trace } from '../sdf.js';
import { Layer, Mesher, METAL, FIN, shape, spokeHoles, jewel, pinion } from './parts.js';
import { Escapement } from './Escapement.js';

const PILLARS = [90, 210, 330].map((a) => [R.cageArm * Math.cos(a * DEG), R.cageArm * Math.sin(a * DEG)]);
const FEET = [[2.35, -4.2], [-2.35, -4.2]]; // legs of the escapement cock, clear of the escape wheel
const TO_THIRD = Math.atan2(THIRD[1] - TOURBILLON[1], THIRD[0] - TOURBILLON[0]);
export const FIXED_POSTS = [80, 180, -80].map((d) => { const a = TO_THIRD + d * DEG; return [R.fixedPosts * Math.cos(a), R.fixedPosts * Math.sin(a)]; });

/** Outline of the rear cock, shared with the mainplate so the pocket always fits it. */
export const cockField = (() => {
  const a = -8 * DEG, arm = (s) => capsule(0, 0, s * 6.35 * Math.cos(a), s * 6.35 * Math.sin(a), 0.62, 0.34);
  return blend(0.7, circle(0, 0, 1.12), arm(1), arm(-1), ...FIXED_POSTS.map(([x, y]) => blend(0.3, capsule(0, 0, x, y, 0.3, 0.26), circle(x, y, 0.42))));
})();

export class TourbillonCage {
  constructor() {
    this.group = new Group(); this.group.position.set(TOURBILLON[0], TOURBILLON[1], 0);
    this.carriage = new Group(); this.group.add(this.carriage);
    this.escapement = new Escapement();
    this.upper = this.buildUpperBridge();
    this.frame = this.buildFrame();
    this.pinion = this.buildCagePinion();
    this.fixed = this.buildFixedWheel();
    this.cock = this.buildCock();
    this.rotating = [this.upper, ...this.escapement.layers, this.frame, this.pinion];
    this.layers = [...this.rotating, this.fixed, this.cock];
    for (const l of this.rotating) this.carriage.add(l.group);
    this.group.add(this.fixed.group, this.cock.group);
    // Seat the escape pinion in the fixed wheel at cage angle zero.
    const dir = Math.atan2(ESCAPE_ARBOR[1], ESCAPE_ARBOR[0]);
    this.escapement.pinionPhase = meshPhase(TEETH.fixed, 0, TEETH.escapePinion, dir);
  }

  buildUpperBridge() {
    const L = new Layer('Upper tourbillon bridge', { cage: 14.2, label: 'Upper tourbillon bridge' });
    const m = new Mesher(), ruby = new Mesher(), [z0, z1] = Z.cageBridge;
    const field = blend(0.9, circle(0, 0, 0.92), ...PILLARS.map(([x, y]) => capsule(0, 0, x, y, 0.27, 0.2)));
    const lobes = blend(0.35, field, ...PILLARS.map(([x, y]) => circle(x, y, 0.5)), capsule(PILLARS[0][0], PILLARS[0][1], 0, 5.18, 0.16, 0.03));
    m.plate(trace(cut(lobes, circle(0, 0, 0.5)), [-5.6, -5.6, 5.6, 5.6], 0.045), z0, z1, { color: METAL.steel, top: FIN.satin, bevel: 0.09 });
    for (const p of PILLARS) { m.rod(p, 0.27, Z.cageFrame[1], z0, { color: METAL.steel }); m.screw(p, 0.34, z1 - 0.02, 1, { rot: Math.atan2(p[1], p[0]) + 0.5, height: 0.2, color: METAL.bluedBright }); }
    jewel(m, ruby, [0, 0], 0.35, z1 - 0.12, 1, { bore: 0.16 });
    L.mesh(m); L.mesh(ruby, L.set.ruby); L.anchor = [PILLARS[1][0], PILLARS[1][1], z1];
    return L;
  }

  buildFrame() {
    const L = new Layer('Titanium cage frame', { cage: -4.6, label: 'Titanium cage frame\nthree arms, hand bevelled' });
    const m = new Mesher(), ruby = new Mesher(), [z0, z1] = Z.cageFrame, E = ESCAPE_ARBOR, P = PALLET_ARBOR;
    const rim = (x, y) => Math.abs(Math.hypot(x, y) - 4.82) - 0.24;
    const field = blend(0.55, rim, circle(0, 0, 0.72), ...PILLARS.map(([x, y]) => blend(0.4, capsule(0, 0, x, y, 0.24, 0.24), circle(x, y, 0.55))), capsule(E[0], E[1], E[0], E[1] - 1.6, 0.36, 0.3), circle(E[0], E[1], 0.42), capsule(0, 0, P[0], P[1], 0.24), circle(P[0], P[1], 0.36), capsule(E[0], E[1], P[0], P[1], 0.17));
    m.plate(trace(field, [-5.6, -5.6, 5.6, 5.6], 0.045), z0, z1, { color: METAL.titanium, top: FIN.satin, bevel: 0.08 });
    for (const p of PILLARS) m.screw(p, 0.3, z0 + 0.03, -1, { color: METAL.rhodium, height: 0.13, rot: 1 + p[0] });
    // Cock over the escape wheel and pallet arbor
    const [b0, b1] = Z.escapeBridge;
    const cock = blend(0.3, ...FEET.map(([x, y]) => capsule(E[0], E[1], x, y, 0.2, 0.17)), ...FEET.map(([x, y]) => circle(x, y, 0.32)), circle(E[0], E[1], 0.36), capsule(E[0], E[1], P[0], P[1], 0.17), circle(P[0], P[1], 0.33));
    m.plate(trace(cock, [-3, -5, 3, -0.5], 0.035), b0, b1, { color: METAL.rhodium, top: FIN.satin, bevel: 0.05 });
    for (const f of FEET) { m.rod(f, 0.2, z1, b0, { color: METAL.steel }); m.screw(f, 0.22, b1 - 0.01, 1, { color: METAL.bluedBright, height: 0.11, rot: f[0] }); }
    for (const p of [E, P]) { jewel(m, ruby, p, 0.17, b1 - 0.02, 1, { bore: 0.2 }); jewel(m, ruby, p, 0.17, z0 + 0.03, -1, { bore: 0.2, chaton: false }); }
    jewel(m, ruby, [0, 0], 0.26, z1 - 0.03, 1, { bore: 0.2 });
    L.mesh(m); L.mesh(ruby, L.set.ruby); L.anchor = [-4.8, 0, (z0 + z1) / 2];
    return L;
  }

  buildCagePinion() {
    const L = new Layer('Cage pinion', { cage: -8.8, label: 'Cage pinion' });
    const m = new Mesher(), master = wheelOutline(TEETH.third, MODULE.third);
    m.lathe([[0, -2.95], [0.09, -2.95], [0.12, -2.7], [0.3, -2.62], [0.3, Z.cageFrame[0]], [0, Z.cageFrame[0]]], { color: METAL.steel, seg: 32 });
    pinion(m, hobbedOutline(master, TEETH.third, TEETH.cagePinion, MODULE.third), Z.cagePinion);
    this.pinionMesh = L.mesh(m); L.anchor = [0.7, 0, -2.2];
    return L;
  }

  buildFixedWheel() {
    const L = new Layer('Fixed wheel', { cage: -7.4, label: 'Fixed wheel\n96 teeth, never turns' });
    const m = new Mesher(), [z0, z1] = Z.fixedWheel;
    m.plate(shape(wheelOutline(TEETH.fixed, MODULE.fixed), spokeHoles(0.95, 2.3, 5, 0.32).concat([Array.from({ length: 40 }, (_, i) => [0.5 * Math.cos((i / 40) * 2 * Math.PI), 0.5 * Math.sin((i / 40) * 2 * Math.PI)])])), z0, z1, { color: METAL.gold, top: FIN.circular, wall: FIN.polish, bevel: 0.02 });
    for (const p of FIXED_POSTS) m.rod(p, 0.17, Z.cageCock[1], z0, { color: METAL.steel });
    L.mesh(m); L.anchor = [-2.5, 0, z0];
    return L;
  }

  buildCock() {
    const L = new Layer('Tourbillon cock', { stack: 0, cage: -13.6, label: 'Jewel bearings\nin the rear cock' });
    const m = new Mesher(), ruby = new Mesher(), [z0, z1] = Z.cageCock;
    m.plate(trace(cut(cockField, circle(0, 0, 0.52)), [-7.2, -7.2, 7.2, 7.2], 0.05), z0, z1, { color: METAL.steel, top: FIN.satin, bottom: FIN.brush, bevel: 0.12 });
    for (const p of FIXED_POSTS) m.screw(p, 0.27, z0 + 0.05, -1, { color: METAL.rhodium, height: 0.16, rot: p[0] * 2 });
    for (const s of [1, -1]) m.screw([s * 5.0 * Math.cos(-8 * DEG), s * 5.0 * Math.sin(-8 * DEG)], 0.24, z0 + 0.03, -1, { height: 0.14, rot: s, color: METAL.bluedBright });
    jewel(m, ruby, [0, 0], 0.37, z0 + 0.13, -1, { bore: 0.16 });
    L.mesh(m); L.mesh(ruby, L.set.ruby); L.anchor = [0.5, 0, z0];
    return L;
  }

  /** Phase of the cage pinion, set once by the gear train that drives it. */
  seat(phase) { this.pinionMesh.rotation.z = phase; }
  update(sim, frameSeconds) {
    this.carriage.rotation.z = sim.angles.cage;
    this.escapement.update(sim, frameSeconds);
  }
}
