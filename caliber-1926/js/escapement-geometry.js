/**
 * Swiss lever escapement, solved rather than animated.
 *
 * The pallet stones are placed from their locking and discharge angles, then for every fork
 * angle we search for the furthest the escape wheel can turn before a tooth touches a stone.
 * Lock, recoil, impulse and drop fall out of the contact search. Teeth cannot pass through
 * stones because the search will not let them.
 *
 * Local frame: escape wheel at the origin, pallet arbor at (0, D). The wheel turns clockwise.
 */
import { DEG, TAU, ESCAPE_TEETH, ESCAPE_RADIUS as R, PALLET_TO_ESCAPE as D, FORK_HALF_SWING, ESCAPE_STEP, forkAngle } from './kinematics.js';
import { place, polygonsOverlap } from './gearing.js';

const LOCK = 4.2 * DEG; // fork angle at which a tooth is let go
const TOOTH = 4.5 * DEG; // angular width of the club toe
const HEEL = R * 1.0403; // the toe slopes up to the heel and gives the last of the impulse
const DRAW = 13 * DEG;
const SPLIT = -0.8 * DEG; // fork angle at which impulse passes from stone face to tooth face
const polar = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
const about = ([x, y], a, cy) => {
  const c = Math.cos(a), s = Math.sin(a), v = y - cy;
  return [x * c - v * s, x * s + v * c + cy];
};

/** One pallet stone in the frame of the fork at rest. */
function stone(lockAngle, sign) {
  const L = about(polar(R, lockAngle), -sign * LOCK, D);
  const E = about(polar(R, lockAngle - 6 * DEG), -sign * SPLIT, D);
  const dir = lockAngle - DRAW, len = 0.86; // the face leans with the wheel, which draws the stone in
  const up = polar(len, dir);
  return [L, E, [E[0] + up[0], E[1] + up[1]], [L[0] + up[0], L[1] + up[1]]];
}
export const ENTRY_STONE = stone(123 * DEG, 1);
export const EXIT_STONE = stone(63 * DEG, -1);

/** Club tooth, locking corner on angle 0, trailing side positive. */
const TOOTH_POINTS = [
  [R * 0.70, 11.5], [R * 0.76, 7.4], [R * 0.87, 3.9], [R, 0], [HEEL, 4.5], [HEEL - 0.085, 6.1], [R * 0.9, 7.2], [R * 0.79, 10.2], [R * 0.71, 15],
];
export const ESCAPE_OUTLINE = (() => {
  const pts = [];
  for (let i = 0; i < ESCAPE_TEETH; i++) for (const [r, a] of TOOTH_POINTS) pts.push(polar(r, (i * TAU) / ESCAPE_TEETH + a * DEG));
  return pts;
})();

const forkStones = (psi) => [ENTRY_STONE, EXIT_STONE].map((s) => s.map((p) => about(p, psi, D)));
const wheelAt = (angle) => place(ESCAPE_OUTLINE, angle);
const blocked = (angle, stones) => {
  const w = wheelAt(angle);
  return stones.some((s) => polygonsOverlap(w, s));
};

/** Furthest clockwise turn from `from` that keeps every tooth clear of both stones. */
function advanceUntilContact(from, psi, limit) {
  const stones = forkStones(psi);
  const step = 0.1 * DEG;
  let a = from;
  let guard = 0;
  while (blocked(a, stones) && guard++ < 60) a += 0.05 * DEG; // the stone pushes the wheel back
  let travelled = 0;
  while (travelled < limit && !blocked(a - step, stones)) { a -= step; travelled += step; }
  let lo = 0, hi = step;
  for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2; if (blocked(a - m, stones)) hi = m; else lo = m; }
  return a - lo;
}

const SAMPLES = 96;

/** Once a tooth leaves the stone the wheel is in free flight: spread that jump over a few samples. */
function easeDrop(table) {
  let j = 1;
  for (let i = 1; i <= SAMPLES; i++) if (table[i] - table[i - 1] > table[j] - table[j - 1]) j = i;
  const from = table[j - 1], span = Math.min(5, SAMPLES - j);
  for (let k = 0; k < span; k++) table[j + k] = from + (table[j + k] - from) * ((k + 1) / (span + 1)) ** 1.6;
}

/**
 * Tables of wheel travel against fork travel for both beats.
 * table[i] is the fraction of one 12 degree beat gained when the fork has made i / SAMPLES of its swing.
 */
export const { ENTRY_TABLE, EXIT_TABLE, LOCK_ANGLE } = (() => {
  const top = FORK_HALF_SWING;
  const rest = advanceUntilContact(126 * DEG, top, 24 * DEG); // a tooth resting on the entry stone
  const run = (from, sign) => {
    const table = new Float64Array(SAMPLES + 1);
    let a = from;
    for (let i = 0; i <= SAMPLES; i++) {
      const psi = sign * top * (1 - (2 * i) / SAMPLES);
      a = advanceUntilContact(a, psi, 14 * DEG);
      table[i] = (from - a) / ESCAPE_STEP;
    }
    easeDrop(table);
    return [table, a];
  };
  const [entry, locked] = run(rest, 1);
  const [exit] = run(locked, -1);
  return { ENTRY_TABLE: entry, EXIT_TABLE: exit, LOCK_ANGLE: rest + 0.06 * DEG }; // a film of oil between tooth and stone
})();

/**
 * Beats released so far, for a continuous beat count and the present fork angle.
 * Between crossings the wheel is locked and the value rests on an integer.
 */
export function releasedBeats(beat, psi) {
  const n = Math.round(beat); // nearest zero crossing
  const even = ((n % 2) + 2) % 2 === 0; // even crossings release the entry stone
  const travel = Math.max(0, Math.min(1, ((even ? 1 : -1) * -psi + FORK_HALF_SWING) / (2 * FORK_HALF_SWING)));
  const t = (even ? ENTRY_TABLE : EXIT_TABLE);
  const x = travel * SAMPLES, i = Math.min(SAMPLES - 1, Math.floor(x));
  const g = t[i] + (t[i + 1] - t[i]) * (x - i);
  return n - 1 + g + (even ? 0 : ENTRY_TABLE[SAMPLES] - 1); // the two locks are a hair apart
}

/** Which part of the beat we are in, for the overlay and the scope. */
export function beatPhase(beat, theta) {
  const n = Math.round(beat), even = ((n % 2) + 2) % 2 === 0;
  const psi = forkAngle(theta);
  const travel = ((even ? 1 : -1) * -psi + FORK_HALF_SWING) / (2 * FORK_HALF_SWING);
  if (travel < 0.002 || travel > 0.998) return 'Locked';
  if (travel < 0.15) return 'Unlocking';
  return travel < (even ? DROP_START[0] : DROP_START[1]) ? 'Impulse' : 'Drop';
}

/** Share of the fork swing after which the tooth has left the stone. */
export const DROP_START = [0.93, 0.87];
