/** Mainplate, the striped bridges under the dial and the striped bridge seen through the caseback. */
import { DEG, CENTER, TOURBILLON, THIRD, BARREL_1, BARREL_2, IDLER, CROWN_WHEEL, ROTOR, MINUTE_WHEEL } from '../kinematics.js';
import { R, Z } from '../layout.js';
import { blend, both, box, capsule, carve, circle, curve, cut, grow, sector, trace } from '../sdf.js';
import { Layer, Mesher, METAL, FIN, jewel } from './parts.js';
import { cockField } from './TourbillonCage.js';

const FULL = [-16.6, -16.6, 16.6, 16.6];
const c = (p, r) => circle(p[0], p[1], r);
const cageOpening = (r) => c(TOURBILLON, r);
/** The opening that lets the going train be seen from the back. */
const trainWindow = blend(1.2, circle(-3.4, -0.7, 1.9), circle(-1.6, -2.7, 1.25));

export class Plates {
  constructor() {
    this.main = this.buildMainplate();
    this.front = this.buildFrontBridges();
    this.rear = this.buildRearBridge();
    this.layers = [this.front, this.main, this.rear];
  }

  buildMainplate() {
    const L = new Layer('Mainplate', { stack: -13, label: 'Mainplate, perlage' });
    const m = new Mesher(), ruby = new Mesher(), [z0, z1] = Z.mainplate, zm = z1 - 0.2;
    const holes = [[9.4, -7.6, 0.42], [11.8, -5.4, 0.3], [-11.6, -6.2, 0.42], [-9.2, -9.6, 0.3], [13.6, 5.4, 0.35], [-13.2, 5.8, 0.42], [3.4, 13.2, 0.4], [-3.8, 13, 0.3], [8.2, 11.2, 0.34], [-8.8, 10.8, 0.4], [0.6, 10.6, 0.26], [7.2, -11.6, 0.34], [-7.4, -12, 0.36], [12.4, -8.8, 0.26], [-13.9, -1.2, 0.3], [1.2, 6.9, 0.36], [-1.4, 8.6, 0.24]].map(([x, y, r]) => circle(x, y, r));
    const pocket = both(grow(cockAt, 0.1), cageOpening(7));
    const opening = cut(cageOpening(5.5), c(THIRD, 0.95));
    const window = cut(trainWindow, c(THIRD, 1.0), c(CENTER, 1.05), c(BARREL_2, 1.15));
    const lower = carve(0.12, cut(c(CENTER, R.movement), window), opening, pocket, ...holes);
    m.plate(trace(lower, FULL, 0.13), z0, zm, { color: METAL.rhodium, top: FIN.perlage, bottom: FIN.perlage, bevel: 0.1 });
    // Milled recesses are the gaps in a second, thinner layer.
    const recess = blend(0.5, c(BARREL_1, 6.15), c(BARREL_2, 6.15), c(CENTER, 5.95), c(THIRD, 5.9), capsule(6, -3, 9, -1.4, 1.2));
    const upper = cut(carve(0.25, c(CENTER, R.movement - 0.02), recess, cageOpening(5.7)), ...holes.map((h) => grow(h, 0.1)), box(13.6, 0, 3.4, 0.62, 0.3));
    m.plate(trace(upper, FULL, 0.13), zm, z1, { color: METAL.rhodium, top: FIN.perlage, bevelTop: 0.08, bevelBottom: 0 });
    // Raised wall that carries the bridges.
    const wall = cut(both(c(CENTER, 15.9), (x, y) => 14.7 - Math.hypot(x, y)), sectorGap(-90, 27), sectorGap(0, 7), sectorGap(150, 9), sectorGap(48, 5));
    m.plate(trace(wall, FULL, 0.13), z1, Z.frontBridge[0], { color: METAL.rhodium, top: FIN.perlage, wall: FIN.satin, bevelTop: 0.1, bevelBottom: 0 });
    // Keyless works: setting lever, yoke and spring.
    const steel = { color: METAL.steel, top: FIN.brush, bevel: 0.06 };
    m.plate(trace(cut(blend(0.3, capsule(11.2, 2.4, 12.9, 0.9, 0.42, 0.3), circle(11, 2.6, 0.62)), circle(11, 2.6, 0.2)), [9.5, 0, 14, 4], 0.04), z1 + 0.02, z1 + 0.32, steel);
    m.plate(trace(blend(0.3, curve([[10.4, -3.6], [11.6, -2.4], [11.9, -1.2], [11.4, -0.5]], 0.3), circle(10.4, -3.6, 0.55)), [9, -5, 13, 0.4], 0.04), z1 + 0.02, z1 + 0.32, steel);
    m.plate(trace(curve([[14.2, -4.6], [13.5, -3.2], [12.9, -2.2], [12.3, -1.6]], 0.11), [11.5, -5.2, 15, -1], 0.035), z1 + 0.02, z1 + 0.24, steel);
    for (const p of [[11, 2.6], [10.4, -3.6], [14.2, -4.6]]) m.screw(p, 0.38, z1 + 0.3, 1, { height: 0.16, color: METAL.rhodium, rot: p[0] });
    for (const p of [CENTER, THIRD, BARREL_1, BARREL_2]) jewel(m, ruby, p, p === CENTER || p === THIRD ? 0.36 : 0.52, zm + 0.02, 1, { bore: 0.5 });
    for (const p of [[8.6, -9.4], [-10.4, -8.1], [-5.2, 11.9], [6, 12.6], [-13.4, 2.6], [13.2, 8]]) jewel(m, ruby, p, 0.3, z1 + 0.02, 1, { chaton: false });
    for (const p of [[14.1, 3.3], [-14.3, -4.4], [-11.4, 8.9], [11, 9.4]]) m.screw(p, 0.42, z1, 1, { height: 0.2, color: METAL.blued, rot: p[1] });
    L.mesh(m); L.mesh(ruby, L.set.ruby); L.anchor = [-15.5, -2, (z0 + z1) / 2];
    return L;
  }

  buildFrontBridges() {
    const L = new Layer('Bridges', { stack: 12, label: 'Bridges, Côtes de Genève' });
    const m = new Mesher(), ruby = new Mesher(), [z0, z1] = Z.frontBridge;
    const arch = blend(0.9, capsule(-4.4, -1.6, -1.8, -2.9, 1.25), capsule(1.9, -2.6, 6.6, -3.6, 1.35, 1.1));
    const upperWindow = blend(0.8, capsule(5.6, 9.2, 8.6, 7.4, 1.5, 1.1), circle(3.6, 10.2, 0.7));
    const seams = [curve([[-4.8, -1.2], [-6.2, 1.4], [-5.2, 5.2], [-7.4, 9.4], [-9.8, 14.6]], 0.17), curve([[6.6, -3.4], [9.8, -3.0], [12.4, -4.6], [17, -5]], 0.17), curve([[1.9, -2.2], [2.6, 1.8], [1.2, 5.6], [3.2, 9.8]], 0.17), curve([[5, 10.6], [3.4, 13], [3.2, 16.4]], 0.17)];
    const keep = [c(THIRD, 0.8), c(CENTER, 1.25)];
    const field = cut(c(CENTER, 15.5), cut(cageOpening(5.62), keep[0]), cut(arch, ...keep), cut(upperWindow, c(BARREL_1, 1.3)), ...seams.map((s) => cut(s, ...keep)), ...[CENTER].map((p) => c(p, 0.5)), c(MINUTE_WHEEL, 0.18));
    m.plate(trace(field, FULL, 0.11), z0, z1, { color: METAL.rhodium, top: FIN.geneva, bottom: FIN.perlage, bevel: 0.17, bevelBottom: 0.06 });
    jewel(m, ruby, CENTER, 0.42, z1 - 0.1, 1, { bore: 0.6 });
    jewel(m, ruby, THIRD, 0.34, z1 + 0.02, 1);
    for (const p of [BARREL_1, BARREL_2]) jewel(m, ruby, p, 0.52, z1 + 0.02, 1, { bore: 0.5 });
    for (const p of [[-1.6, 7.6], [9.6, -1.4]]) jewel(m, ruby, p, 0.3, z1 + 0.02, 1);
    const blues = [[-13.4, 4], [-12.6, -5.6], [-8.2, 12], [-3.4, 13.4], [0.4, 12.6], [8.6, 11.8], [13.8, 3.2], [13.4, -2.6], [9.2, -10.8], [13, -7.4], [-8.6, -11.4], [-9.6, 6.8]];
    blues.forEach((p, i) => m.screw(p, 0.52, z1 + 0.01, 1, { height: 0.24, rot: i * 1.3 }));
    for (const p of [[6.2, -7.2], [-6.4, -6.2]]) m.screw(p, 0.3, z1 + 0.01, 1, { height: 0.16, color: METAL.rhodium, rot: p[0] });
    L.mesh(m); L.mesh(ruby, L.set.ruby); L.anchor = [-14, -4, z1];
    return L;
  }

  buildRearBridge() {
    const L = new Layer('Rear bridge', { stack: -21, label: 'Winding bridge, striped' });
    const m = new Mesher(), ruby = new Mesher(), [z0, z1] = Z.rearBridge;
    const rotorBay = blend(1.6, c(ROTOR, 5.95), capsule(-5.4, -1.0, -3.2, -1.4, 2.3, 1.9), circle(-1.7, -2.8, 1.35));
    const keep = blend(0.8, c(CENTER, 1.15), c(IDLER, 2.6), circle(-1.2, 4.8, 1.6));
    const lobe = capsule(THIRD[0], THIRD[1], THIRD[0] - 1.2, THIRD[1] - 3.4, 1.0, 1.4);
    const seam = curve([[-0.8, -2.2], [1.8, -2.6], [5.4, -4.6], [9.6, -5.2], [13, -4.4], [16.8, -5]], 0.13);
    const field = cut(carve(0.5, c(CENTER, 15.92), cut(cageOpening(5.9), lobe), cut(rotorBay, keep, lobe)), seam, c(BARREL_2, 0.75), ...[[-3.6, 13.6], [14.2, 4.6]].map((p) => c(p, 0.42)));
    m.plate(trace(field, FULL, 0.11), z0, z1, { color: METAL.rhodium, top: FIN.perlage, bottom: FIN.geneva, bevel: 0.2, bevelTop: 0.02 });
    const face = z0 - 0.02;
    jewel(m, ruby, CENTER, 0.5, face, -1, { bore: 0.16 });
    jewel(m, ruby, THIRD, 0.46, face, -1, { bore: 0.16 });
    for (const p of [[-1.4, 5.4], [-4.6, 7.9], [0.9, 9.4]]) jewel(m, ruby, p, 0.46, face, -1, { bore: 0.16 });
    const blues = [[-0.6, 12.8], [-7.4, 12.2], [13.4, 7], [14.1, -4.0], [11.4, -9.2], [7.6, -10.8], [-7.6, -11.4], [-12.4, -7.6]];
    blues.forEach((p, i) => m.screw(p, 0.62, face, -1, { height: 0.26, rot: i * 0.9 + 0.4 }));
    for (const p of [[13.8, -6.8], [-10.8, -10.2]]) m.screw(p, 0.4, face, -1, { height: 0.18, color: METAL.rhodium, rot: p[1] });
    L.mesh(m); L.mesh(ruby, L.set.ruby); L.anchor = [14, -4, z0];
    return L;
  }
}
const cockAt = (x, y) => cockField(x - TOURBILLON[0], y - TOURBILLON[1]);
const sectorGap = (deg, half) => sector(0, 0, deg * DEG, half * DEG);
