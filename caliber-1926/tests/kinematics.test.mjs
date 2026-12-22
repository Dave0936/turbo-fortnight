import test from 'node:test';
import assert from 'node:assert/strict';
import * as k from '../js/kinematics.js';
import { releasedBeats, ENTRY_STONE, EXIT_STONE, ESCAPE_OUTLINE, LOCK_ANGLE, ENTRY_TABLE, EXIT_TABLE } from '../js/escapement-geometry.js';
import { place, polygonsOverlap } from '../js/gearing.js';
import { ENVELOPES, MESHES, CAGE_ENVELOPES } from '../js/layout.js';

const close = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`);

test('beat rate, cage period and hand gearing follow from tooth counts', () => {
  close(k.BALANCE_HZ, 4);
  close(k.BEATS_PER_CAGE_TURN, 480);
  close(k.CAGE_PERIOD, 60);
  close(k.CAGE_STEP / k.DEG, 0.75);
  close(k.ESCAPE_STEP / k.DEG, 12);
  close(k.RATIO.hourPerMinute, 1 / 12);
  close(k.BARREL_TURNS, 9);
  const a = k.trainAngles(28800); // one hour of beats
  close(a.center, -k.TAU, 1e-6);
  close(a.cage, -k.TAU * 60, 1e-6);
  close(k.handAngles(720).hour, -k.TAU, 1e-9);
});

test('balance swings 270 degrees each way and reverses eight times a second', () => {
  let turns = 0, prev = 0, max = 0;
  for (let i = 1; i <= 8000; i++) {
    const beat = (i / 8000) * 8;
    const v = k.balanceAngle(beat) - k.balanceAngle(beat - 1e-3);
    if (i > 1 && Math.sign(v) !== Math.sign(prev)) turns++;
    prev = v; max = Math.max(max, Math.abs(k.balanceAngle(beat)));
  }
  assert.equal(turns, 8);
  close(max / k.DEG, 270, 1e-3);
});

test('fork swings exactly six degrees each side and rests outside the lift arc', () => {
  close(k.forkAngle(270 * k.DEG) / k.DEG, -6, 1e-9);
  close(k.forkAngle(-270 * k.DEG) / k.DEG, 6, 1e-9);
  close(k.forkAngle(0), 0);
});

test('escape wheel locks between crossings, never jumps, and never touches a stone', () => {
  const D = k.PALLET_TO_ESCAPE;
  const stoneAt = (s, psi) => place(s.map(([x, y]) => [x, y - D]), psi, [0, D]);
  let prev = null, hits = 0;
  for (let i = 0; i <= 6000; i++) {
    const beat = 9.5 + (i / 6000) * 2; // one entry and one exit release
    const psi = k.forkAngle(k.balanceAngle(beat));
    const adv = releasedBeats(beat, psi);
    if (prev !== null) assert.ok(Math.abs(adv - prev) < 0.25, `jump ${adv - prev} at ${beat}`);
    prev = adv;
    // LOCK_ANGLE is the attitude with a tooth on the entry stone, which is advance 9 here (odd).
    const wheel = place(ESCAPE_OUTLINE, LOCK_ANGLE - (adv - 9) * k.ESCAPE_STEP);
    if (polygonsOverlap(wheel, stoneAt(ENTRY_STONE, psi)) || polygonsOverlap(wheel, stoneAt(EXIT_STONE, psi))) hits++;
  }
  assert.equal(hits, 0);
  close(releasedBeats(10.5, -k.FORK_HALF_SWING) - releasedBeats(8.5, -k.FORK_HALF_SWING), 2, 1e-9);
  assert.ok(Math.min(...ENTRY_TABLE) < 0 && Math.min(...EXIT_TABLE) < 0, 'draw must cause recoil');
});

const clash = (list, allowed = []) => {
  const bad = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j];
    if (allowed.some((p) => p.includes(a.id) && p.includes(b.id))) continue;
    if (a.at[0] === b.at[0] && a.at[1] === b.at[1] && !a.plate && !b.plate && /Arbor|staff/.test(a.id + b.id)) continue; // same arbor
    if (Math.min(a.z[1], b.z[1]) - Math.max(a.z[0], b.z[0]) <= 1e-9) continue;
    const gap = Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) - a.r - b.r;
    if (gap < 0.02) bad.push(`${a.id} / ${b.id} gap ${gap.toFixed(3)}`);
  }
  return bad;
};
test('no moving part enters the space of another', () => assert.deepEqual(clash(ENVELOPES, MESHES), []));
test('nothing inside the cage collides', () => assert.deepEqual(clash(CAGE_ENVELOPES), []));
