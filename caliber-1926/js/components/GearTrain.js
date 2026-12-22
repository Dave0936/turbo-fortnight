/** Twin barrels, centre wheel, third wheel and the motion works. Phases are set so every tooth sits in a space. */
import { TEETH as T, MODULE as M, CENTER, TOURBILLON, BARREL_1, BARREL_2, THIRD, MINUTE_WHEEL, pitchRadius } from '../kinematics.js';
import { wheelOutline, hobbedOutline, meshPhase } from '../gearing.js';
import { Z } from '../layout.js';
import { Layer, Mesher, METAL, FIN, shape, wheel, pinion } from './parts.js';

const dir = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);

export class GearTrain {
  constructor(cage) {
    this.barrels = new Layer('Twin barrels', { stack: -2.4, label: 'Twin barrels, 72 hours' });
    this.train = new Layer('Going train', { stack: -3.4, label: 'Going train' });
    this.motion = new Layer('Motion works', { stack: 16.5, label: 'Motion works, 12 to 1' });
    this.layers = [this.motion, this.barrels, this.train];

    const barrelOut = wheelOutline(T.barrel, M.barrel), centerOut = wheelOutline(T.center, M.center), thirdOut = wheelOutline(T.third, M.third);
    // Barrels
    this.drums = [BARREL_1, BARREL_2].map((at) => {
      const m = new Mesher(), r = pitchRadius(T.barrel, M.barrel) - 0.25, [d0, d1] = Z.barrelDrum;
      m.plate(shape(barrelOut), ...Z.barrelTeeth, { color: METAL.rhodium, top: FIN.circular, wall: FIN.polish, bevel: 0.025 });
      m.lathe([[0, d0], [r, d0], [r, d1 - 0.12], [r - 0.12, d1], [r - 0.42, d1], [r - 0.48, d1 - 0.07], [1.25, d1 - 0.07], [1.2, d1 + 0.02], [0.78, d1 + 0.02], [0.78, d1 - 0.1], [0, d1 - 0.1]], { color: METAL.rhodium, seg: 96, fins: [4, 5, 7, 4, 7, 3, 7, 4, 0, 4] });
      const mesh = this.barrels.mesh(m); mesh.position.set(at[0], at[1], 0); return mesh;
    });
    // Arbors belong to the ratchets: they turn when you wind, not when the watch runs.
    this.arbors = [BARREL_1, BARREL_2].map((at) => {
      const m = new Mesher();
      m.rod([0, 0], 0.4, Z.ratchets[1] + 0.02, 0.2, { color: METAL.steel }); m.rod([0, 0], 0.24, 0.18, 0.92, { color: METAL.steel });
      const mesh = this.barrels.mesh(m); mesh.position.set(at[0], at[1], 0); return mesh;
    });
    this.barrels.anchor = [BARREL_1[0] + 5.6, BARREL_1[1], -0.4];

    // Centre arbor: pinion, wheel and the long post that carries the hands
    const cm = new Mesher();
    wheel(cm, centerOut, { r: pitchRadius(T.center, M.center), z: Z.centerWheel, spokes: 5, rim: 0.75, hub: 1.05, width: 0.42 });
    const cp = pinion(new Mesher(), hobbedOutline(barrelOut, T.barrel, T.centerPinion, M.barrel), Z.centerPinion);
    cp.lathe([[0, -3.7], [0.1, -3.7], [0.12, -2.7], [0.24, -2.6], [0.24, -0.2], [0.18, -0.1], [0.18, 3.5], [0, 3.52]], { color: METAL.steel, seg: 24 });
    this.center = this.train.mesh(cm); this.centerPinion = this.train.mesh(cp);

    const tm = new Mesher();
    wheel(tm, thirdOut, { r: pitchRadius(T.third, M.third), z: Z.thirdWheel, spokes: 5, rim: 0.72, hub: 1.0, width: 0.4 });
    const tp = pinion(new Mesher(), hobbedOutline(centerOut, T.center, T.thirdPinion, M.center), Z.thirdPinion);
    tp.lathe([[0, -3.6], [0.08, -3.6], [0.1, -2.6], [0.14, -2.5], [0.14, 0.2], [0.08, 0.3], [0.08, 0.9], [0, 0.9]], { color: METAL.steel, seg: 20 });
    this.third = this.train.mesh(tm); this.thirdPinion = this.train.mesh(tp);
    for (const x of [this.third, this.thirdPinion]) x.position.set(THIRD[0], THIRD[1], 0);
    this.train.anchor = [THIRD[0] - 5, THIRD[1], -2.2];

    // Motion works under the dial
    const minuteOut = wheelOutline(T.minuteWheel, M.cannon), hourOut = wheelOutline(T.hour, M.minutePinion);
    this.cannon = this.motion.mesh(pinion(new Mesher(), hobbedOutline(minuteOut, T.minuteWheel, T.cannon, M.cannon), Z.cannon));
    const mw = wheel(new Mesher(), minuteOut, { r: 1.8, z: Z.minuteWheel, spokes: 4, rim: 0.4, hub: 0.6, width: 0.25 });
    this.minuteWheel = this.motion.mesh(mw);
    this.minutePinion = this.motion.mesh(pinion(new Mesher(), hobbedOutline(hourOut, T.hour, T.minutePinion, M.minutePinion), Z.hourWheel));
    const hw = wheel(new Mesher(), hourOut, { r: 1.92, z: Z.hourWheel, spokes: 0, color: METAL.gold });
    hw.lathe([[0.2, 1.5], [0.46, 1.5], [0.46, 2.8], [0.2, 2.8]], { color: METAL.gold, seg: 24 });
    this.hourWheel = this.motion.mesh(hw);
    for (const x of [this.minuteWheel, this.minutePinion]) x.position.set(MINUTE_WHEEL[0], MINUTE_WHEEL[1], 0);
    this.motion.anchor = [2, 0, 1.4];

    // Seat every mesh once. After that the ratios keep teeth in step for ever.
    this.phase = { barrel: [0, 0], centerPinion: 0, center: 0 };
    this.phase.thirdPinion = meshPhase(T.center, 0, T.thirdPinion, dir(CENTER, THIRD));
    this.phase.third = 0;
    cage.seat(meshPhase(T.third, 0, T.cagePinion, dir(THIRD, TOURBILLON)));
    this.phase.barrel = [BARREL_1, BARREL_2].map((b) => meshPhase(T.centerPinion, 0, T.barrel, dir(CENTER, b)));
    this.phase.minuteWheel = meshPhase(T.cannon, 0, T.minuteWheel, dir(CENTER, MINUTE_WHEEL));
    this.phase.hourWheel = meshPhase(T.minutePinion, 0, T.hour, dir(MINUTE_WHEEL, CENTER));
  }

  update(sim) {
    const a = sim.angles, h = sim.hands, p = this.phase;
    this.center.rotation.z = this.centerPinion.rotation.z = a.center;
    this.third.rotation.z = p.third + a.third; this.thirdPinion.rotation.z = p.thirdPinion + a.third;
    this.drums.forEach((d, i) => { d.rotation.z = p.barrel[i] + a.barrel; });
    this.arbors.forEach((d) => { d.rotation.z = sim.arbor; });
    this.cannon.rotation.z = h.minute;
    this.minuteWheel.rotation.z = p.minuteWheel + h.minuteWheel; this.minutePinion.rotation.z = h.minuteWheel;
    this.hourWheel.rotation.z = p.hourWheel + h.hour;
  }
}
