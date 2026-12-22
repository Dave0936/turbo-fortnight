import test from 'node:test';
import assert from 'node:assert/strict';
import { Simulation } from '../js/simulation.js';
import { TAU, DEG } from '../js/kinematics.js';

const still = (s) => { s.gravity = [0, 0]; return s; }; // keep the rotor out of the energy budget
const run = (s, seconds, dt = 1 / 60) => { for (let i = 0; i < Math.round(seconds / dt); i++) s.step(dt); return s; };

test('one minute at full speed is 480 beats and one turn of the cage', () => {
  const s = still(new Simulation()), beat = s.beat, cage = s.angles.cage, minutes = s.minutes; run(s, 60);
  assert.ok(Math.abs(s.beat - beat - 480) < 1e-6); assert.ok(Math.abs(s.angles.cage - cage + TAU) < 1e-6); assert.ok(Math.abs(s.minutes - minutes - 1) < 1e-6);
});
test('slow motion scales the clock and leaves the reported rate alone', () => {
  const s = still(new Simulation()), beat = s.beat; s.speed = 0.01; run(s, 10);
  assert.ok(Math.abs(s.beat - beat - 0.8) < 1e-9); assert.equal(s.telemetry.hz, 4); assert.ok(Math.abs(s.telemetry.rpm - 1) < 1e-12);
});
test('pulling the crown stops the balance and turns only the hands', () => {
  const s = still(new Simulation()); s.crownMode = 'set'; run(s, 1); const beat = s.beat, cage = s.angles.cage, minutes = s.minutes;
  s.turnCrown(TAU); run(s, 1); assert.equal(s.beat, beat); assert.equal(s.angles.cage, cage); assert.ok(Math.abs(s.minutes - minutes - 34) < 1e-9); assert.equal(s.amplitude, 0);
});
test('winding only works one way and stops at 72 hours', () => {
  const s = still(new Simulation({ reserve: 10 })); s.turnCrown(-20); assert.equal(s.reserve, 10); s.turnCrown(20); assert.ok(s.reserve > 10); s.wind(500); assert.equal(s.reserve, 72);
});
test('an empty spring stops the watch, at any frame rate', () => {
  for (const dt of [1 / 60, 0.4]) { const s = still(new Simulation()); s.setReserve(0); run(s, 6, dt); assert.equal(s.telemetry.hz, 0); assert.ok(s.amplitude < 5 * DEG, `${s.amplitude}`); }
});
test('a hidden tab catches up, and never runs past the end of the spring', () => {
  const s = still(new Simulation({ reserve: 2 })), minutes = s.minutes; s.step(3600); assert.ok(Math.abs(s.minutes - minutes - 60) < 1e-6); assert.ok(Math.abs(s.reserve - 1) < 1e-9);
  s.step(36000); assert.ok(s.reserve < 1e-9); assert.ok(Math.abs(s.minutes - minutes - 120) < 1e-3);
});
