/** Ratchets, crown wheel, click and the micro rotor: everything that puts energy in. */
import { Group, Mesh, PlaneGeometry } from '../../vendor/three.module.min.js';
import { TEETH as T, MODULE as M, BARREL_1, BARREL_2, IDLER, CROWN_WHEEL, ROTOR, TAU, DEG } from '../kinematics.js';
import { wheelOutline, hobbedOutline, meshPhase } from '../gearing.js';
import { R, Z } from '../layout.js';
import { blend, both, capsule, carve, circle, curve, cut, trace, union } from '../sdf.js';
import { rotorEngraving } from '../artwork.js';
import { Layer, Mesher, METAL, FIN, shape, ring } from './parts.js';

const dir = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
const CLICK = [BARREL_1[0] + 5.35 * Math.cos(100 * DEG), BARREL_1[1] + 5.35 * Math.sin(100 * DEG)];

export class WindingWorks {
  constructor() {
    this.works = new Layer('Winding works', { stack: -25, label: 'Ratchet and crown wheels' });
    this.rotorLayer = new Layer('Micro rotor', { stack: -30, label: 'Micro rotor, solid gold' });
    this.layers = [this.works, this.rotorLayer];
    const L = this.works, [z0, z1] = Z.ratchets, ratchet = wheelOutline(T.ratchet, M.ratchet, { fill: 0.45 });
    const disc = (outline, r, screws) => {
      const m = new Mesher();
      m.plate(shape(outline, [ring(0.36, 24)]), z0, z1, { color: METAL.rhodium, top: FIN.sunburst, wall: FIN.polish, bevel: 0.045 });
      screws(m, r); return m;
    };
    const single = (m) => { m.screw([0, 0], 0.95, z0 - 0.02, -1, { color: METAL.rhodium, height: 0.26, rot: 0.9 }); };
    this.ratchets = [BARREL_1, BARREL_2].map((at) => { const x = L.mesh(disc(ratchet, 4.2, single)); x.position.set(at[0], at[1], 0); return x; });
    const crown = hobbedOutline(ratchet, T.ratchet, T.crownWheel, M.ratchet, { samples: 28 });
    this.crownWheel = L.mesh(disc(crown, 2.8, (m) => {
      m.lathe([[0, z0 - 0.12], [1.62, z0 - 0.12], [1.7, z0 - 0.04], [1.7, z0 + 0.02], [0, z0 + 0.02]], { color: METAL.rhodium, seg: 48, fins: [3, 7, 0, 0] });
      m.screw([0, 0], 0.6, z0 - 0.1, -1, { color: METAL.rhodium, height: 0.2 });
      for (const s of [1, -1]) m.screw([s * 1.1, 0], 0.24, z0 - 0.1, -1, { color: METAL.rhodium, height: 0.12, rot: s });
    }));
    this.crownWheel.position.set(CROWN_WHEEL[0], CROWN_WHEEL[1], 0);
    this.idler = L.mesh(disc(hobbedOutline(ratchet, T.ratchet, T.idler, M.ratchet, { samples: 28 }), 1.8, (m) => m.screw([0, 0], 0.62, z0 - 0.02, -1, { color: METAL.rhodium, height: 0.2 })));
    this.idler.position.set(IDLER[0], IDLER[1], 0);

    // Click: a pawl that drops into the first ratchet, with its spring
    this.click = new Group(); this.click.position.set(CLICK[0], CLICK[1], 0); L.group.add(this.click);
    const toR = dir(CLICK, BARREL_1), tipA = toR - 58 * DEG, reach = 1.42;
    const cm = new Mesher();
    const body = blend(0.3, circle(0, 0, 0.55), capsule(0, 0, reach * Math.cos(tipA), reach * Math.sin(tipA), 0.34, 0.06), circle(-0.62 * Math.cos(tipA), -0.62 * Math.sin(tipA), 0.34));
    cm.plate(trace(body, [-2, -2, 2, 2], 0.03), z0, z1, { color: METAL.steel, top: FIN.brush, bevel: 0.07 });
    cm.screw([0, 0], 0.36, z0 + 0.02, -1, { color: METAL.rhodium, height: 0.16, rot: 0.3 });
    L.mesh(cm, L.set.metal, this.click);
    this.spring = new Group(); this.spring.position.set(CLICK[0] + 2.6, CLICK[1] + 1.2, 0); L.group.add(this.spring);
    const sm = new Mesher();
    sm.plate(trace(blend(0.2, circle(0, 0, 0.42), curve([[0, 0], [-0.9, 0.7], [-2.2, 0.55], [-3.0, -0.35]], 0.075)), [-3.6, -1, 1, 1.4], 0.03), z0 + 0.05, z1 - 0.05, { color: METAL.steel, top: FIN.brush, bevel: 0.03 });
    sm.screw([0, 0], 0.3, z0 + 0.06, -1, { color: METAL.blued, height: 0.16 });
    L.mesh(sm, L.set.metal, this.spring);
    L.anchor = [CROWN_WHEEL[0], CROWN_WHEEL[1], z0];

    this.phase = {
      crown: meshPhase(T.ratchet, 0, T.crownWheel, dir(BARREL_1, CROWN_WHEEL)),
      idler: meshPhase(T.ratchet, 0, T.idler, dir(BARREL_1, IDLER)),
    };
    // The second ratchet meets the idler, so its phase follows from the idler's.
    this.phase.second = meshPhase(T.idler, this.phase.idler, T.ratchet, dir(IDLER, BARREL_2));
    this.vibrate = 0;
    this.buildRotor();
  }

  buildRotor() {
    const L = this.rotorLayer, [z0, z1] = Z.rotor, m = new Mesher(), hub = new Mesher();
    this.rotor = new Group(); this.rotor.position.set(ROTOR[0], ROTOR[1], 0); L.group.add(this.rotor);
    const lower = (x, y) => y - 0.55; // heavy half hangs below the axis
    const mass = both(both(circle(0, 0, R.rotor), (x, y) => 3.5 - Math.hypot(x, y)), lower);
    const scroll = (s) => union(curve([[0, -3.7], [s * 0.7, -2.7], [s * 1.7, -2.5], [s * 2.1, -3.1], [s * 1.5, -3.35]], 0.17), curve([[s * 0.2, -1.5], [s * 0.35, -2.2], [s * 1.2, -2.0], [s * 1.9, -1.55], [s * 2.6, -1.9], [s * 2.5, -2.6]], 0.15));
    const web = blend(0.35, circle(0, 0, 1.75), capsule(-3.8, -0.1, 3.8, -0.1, 0.36), capsule(0, 0, 0, -3.7, 0.3, 0.42), scroll(1), scroll(-1));
    m.plate(trace(cut(both(blend(0.3, mass, web), circle(0, 0, R.rotor)), circle(0, 0, 1.12)), [-5.8, -5.8, 5.8, 5.8], 0.05), z0, z1 - 0.18, { color: METAL.rotor, top: FIN.satin, bottom: FIN.circular, bevel: 0.11 });
    m.plate(trace(carve(0.2, mass, circle(0, 0, 3.7)), [-5.8, -5.8, 5.8, 1], 0.06), z1 - 0.18, z1 + 0.12, { color: METAL.rotor, top: FIN.satin, bevel: 0.05 });
    // Ball bearing
    hub.lathe([[0.62, z0 + 0.06], [1.12, z0 + 0.02], [1.12, z1], [0.62, z1]], { color: METAL.steel, seg: 48, fins: [4, 0, 4] });
    hub.lathe([[0.84, z0 + 0.0], [0.92, z0 + 0.0], [0.92, z0 + 0.06], [0.84, z0 + 0.06]], { color: METAL.darkSteel, seg: 48 });
    hub.rod([0, 0], 0.5, z0 - 0.02, Z.mainplate[0] + 0.02, { color: METAL.steel }); hub.screw([0, 0], 0.5, z0 - 0.0, -1, { color: METAL.rhodium, height: 0.12, rot: 0.8 });
    L.mesh(m, L.set.metal, this.rotor);
    const h = L.mesh(hub); h.position.set(ROTOR[0], ROTOR[1], 0);
    const art = new Mesh(new PlaneGeometry(11.2, 11.2), L.set.decal(rotorEngraving(11.2, 1024, 4.52, 'CALIBER 1926  ·  31 JEWELS  ·  72 HOURS'), { roughness: 0.5 }));
    art.rotation.y = Math.PI; art.position.z = z0 - 0.012; this.rotor.add(art); art.receiveShadow = true;
    L.anchor = [ROTOR[0] - 4, ROTOR[1] - 2, z0];
  }

  /** The arbors turn one way only; the click lifts over each tooth and snaps home. */
  update(sim, dt) {
    const a = sim.arbor, p = this.phase;
    this.ratchets[0].rotation.z = a; this.ratchets[1].rotation.z = p.second + a;
    this.crownWheel.rotation.z = p.crown - (a * T.ratchet) / T.crownWheel;
    this.idler.rotation.z = p.idler - (a * T.ratchet) / T.idler;
    const tooth = (((a * T.ratchet) / TAU) % 1 + 1) % 1;
    if (sim.winding) this.vibrate = 1; else this.vibrate = Math.max(0, this.vibrate - dt * 3.5);
    const lift = tooth < 0.86 ? tooth / 0.86 : (1 - tooth) / 0.14;
    const ringing = this.vibrate * Math.sin(sim.clock * 190) * 0.018;
    this.click.rotation.z = (sim.winding ? lift * 0.075 : 0) + ringing * 0.4;
    this.spring.rotation.z = (sim.winding ? lift * 0.03 : 0) + ringing;
    this.rotor.rotation.z = sim.rotorAngle;
  }
}
