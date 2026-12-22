import test from 'node:test';
import assert from 'node:assert/strict';
import { TAU, TEETH as T, MODULE as M } from '../js/kinematics.js';
import { wheelOutline, hobbedOutline, meshPhase, place, polygonsOverlap, polygonGap } from '../js/gearing.js';

const pairs = [
  ['barrel to centre pinion', T.barrel, T.centerPinion, M.barrel],
  ['centre to third pinion', T.center, T.thirdPinion, M.center],
  ['third to cage pinion', T.third, T.cagePinion, M.third],
  ['fixed wheel to escape pinion', T.fixed, T.escapePinion, M.fixed],
  ['cannon train to minute wheel', T.minuteWheel, T.cannon, M.cannon],
  ['hour wheel to minute pinion', T.hour, T.minutePinion, M.minutePinion],
  ['ratchet to crown wheel', T.ratchet, T.crownWheel, M.ratchet],
  ['ratchet to idler', T.ratchet, T.idler, M.ratchet],
];
for (const [name, za, zb, m] of pairs) {
  test(`${name} (${za}:${zb}) interlocks without touching`, () => {
    const A = wheelOutline(za, m), B = hobbedOutline(A, za, zb, m);
    const D = ((za + zb) * m) / 2, dir = 0.7, at = [D * Math.cos(dir), D * Math.sin(dir)];
    let overlap = 0, gap = Infinity;
    const steps = 40;
    for (let i = 0; i < steps; i++) {
      const ra = 0.31 + ((i / steps) * TAU) / za;
      const rb = meshPhase(za, ra, zb, dir);
      const a = place(A, ra), b = place(B, rb, at);
      const near = a.filter((p) => Math.hypot(p[0] - at[0], p[1] - at[1]) < ((zb * m) / 2) + 4 * m);
      if (polygonsOverlap(b, a)) overlap++;
      gap = Math.min(gap, polygonGap(near, b));
    }
    assert.equal(overlap, 0);
    assert.ok(gap < 0.12 * m, `teeth must actually engage, gap ${gap / m} modules`);
    const tip = Math.max(...A.map((p) => Math.hypot(...p))) + Math.max(...B.map((p) => Math.hypot(...p)));
    assert.ok(tip > D + 1.2 * m, 'teeth must reach into each other');
  });
}
