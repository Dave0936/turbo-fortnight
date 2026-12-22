/**
 * Caliber 1926: every number that drives the movement.
 *
 * Pure maths, no rendering. The 3D components, the X ray overlay, the printed gear
 * table on the page and the tests all read from here, so they cannot disagree.
 *
 * Units: millimetres, radians, seconds, newton millimetres.
 * Frame: seen from the dial, +x is 3 o'clock, +y is 12 o'clock, +z points at the reader.
 * Clockwise seen from the dial is therefore NEGATIVE.
 */

export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;

/* ---------- Oscillator ---------- */

export const VPH = 28800;
export const BEATS_PER_SECOND = VPH / 3600; // 8 half swings, 4 Hz
export const BALANCE_HZ = BEATS_PER_SECOND / 2;
export const NOMINAL_AMPLITUDE = 270 * DEG;
export const LIFT_ANGLE = 52 * DEG; // arc over which the balance touches the fork
export const ESCAPE_TEETH = 15;

/* ---------- Tooth counts ---------- */

export const TEETH = {
  barrel: 96, centerPinion: 12,
  center: 80, thirdPinion: 10,
  third: 75, cagePinion: 10,
  fixed: 96, escapePinion: 6,
  escape: ESCAPE_TEETH,
  cannon: 12, minuteWheel: 36, minutePinion: 10, hour: 40,
  ratchet: 60, crownWheel: 40, idler: 26, windingPinion: 20,
};

export const RATIO = {
  /** Escape wheel turns per cage turn, measured inside the cage. */
  escapePerCage: TEETH.fixed / TEETH.escapePinion, // 16
  cagePerThird: TEETH.third / TEETH.cagePinion, // 7.5
  thirdPerCenter: TEETH.center / TEETH.thirdPinion, // 8
  centerPerBarrel: TEETH.barrel / TEETH.centerPinion, // 8
  hourPerMinute: (TEETH.cannon / TEETH.minuteWheel) * (TEETH.minutePinion / TEETH.hour), // 1/12
};

/** One tooth passes per full oscillation, so two beats per tooth. */
export const BEATS_PER_CAGE_TURN = 2 * ESCAPE_TEETH * RATIO.escapePerCage; // 480
export const CAGE_PERIOD = BEATS_PER_CAGE_TURN / BEATS_PER_SECOND; // 60 s
export const CAGE_STEP = TAU / BEATS_PER_CAGE_TURN; // 0.75 degrees
export const ESCAPE_STEP = TAU / (2 * ESCAPE_TEETH); // 12 degrees, inside the cage

export const RESERVE_HOURS = 72;
export const HOURS_PER_BARREL_TURN = RATIO.centerPerBarrel; // centre wheel turns once an hour
export const BARREL_TURNS = RESERVE_HOURS / HOURS_PER_BARREL_TURN; // 9

/* ---------- Modules and centre distances ---------- */

export const MODULE = { barrel: 0.12, center: 0.135, third: 0.145, fixed: 0.0608, cannon: 0.1, minutePinion: 0.096, ratchet: 0.14 };
export const pitchRadius = (teeth, module) => (teeth * module) / 2;
const centreDistance = (a, b, m) => ((a + b) * m) / 2;

export const DIST = {
  barrelCenter: centreDistance(TEETH.barrel, TEETH.centerPinion, MODULE.barrel), // 6.48
  centerThird: centreDistance(TEETH.center, TEETH.thirdPinion, MODULE.center), // 6.075
  thirdCage: centreDistance(TEETH.third, TEETH.cagePinion, MODULE.third), // 6.1625
  cageEscape: centreDistance(TEETH.fixed, TEETH.escapePinion, MODULE.fixed), // 3.1008
  cannonMinute: centreDistance(TEETH.cannon, TEETH.minuteWheel, MODULE.cannon), // 2.4
  ratchetCrown: centreDistance(TEETH.ratchet, TEETH.crownWheel, MODULE.ratchet), // 7.0
  ratchetIdler: centreDistance(TEETH.ratchet, TEETH.idler, MODULE.ratchet), // 6.02
};

/** Intersection of two circles; `side` picks the solution to the left (+1) or right (-1) of a to b. */
export function circleCross(a, ra, b, rb, side) {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy);
  const k = (ra * ra - rb * rb + d * d) / (2 * d);
  const h2 = ra * ra - k * k;
  if (h2 < 0) throw new Error(`circles do not meet: d=${d}, ra=${ra}, rb=${rb}`);
  const h = Math.sqrt(h2) * side;
  return [a[0] + (dx * k - dy * h) / d, a[1] + (dy * k + dx * h) / d];
}

/* ---------- Arbor positions (dial view) ---------- */

export const CENTER = [0, 0];
export const TOURBILLON = [0, -8.4];
const BARREL_SPREAD = 68 * DEG;
export const BARREL_1 = [Math.sin(BARREL_SPREAD) * DIST.barrelCenter, Math.cos(BARREL_SPREAD) * DIST.barrelCenter];
export const BARREL_2 = [-BARREL_1[0], BARREL_1[1]];
export const THIRD = circleCross(CENTER, DIST.centerThird, TOURBILLON, DIST.thirdCage, -1);
export const CROWN_WHEEL = [BARREL_1[0] + 6.19, BARREL_1[1] - Math.sqrt(DIST.ratchetCrown ** 2 - 6.19 ** 2)];
export const IDLER = circleCross(BARREL_2, DIST.ratchetIdler, BARREL_1, DIST.ratchetIdler, 1);
export const MINUTE_WHEEL = [DIST.cannonMinute * Math.cos(35 * DEG), DIST.cannonMinute * Math.sin(35 * DEG)];
export const ROTOR = [-9.6, 1.0];

/* Inside the cage, measured from the balance staff, cage at angle zero. */
export const ESCAPE_RADIUS = 1.7;
export const PALLET_TO_ESCAPE = ESCAPE_RADIUS / Math.cos(30 * DEG);
export const PALLET_TO_BALANCE = 1.9;
export const ESCAPE_ARBOR = [DIST.cageEscape * Math.cos(-90 * DEG), DIST.cageEscape * Math.sin(-90 * DEG)];
export const PALLET_ARBOR = circleCross([0, 0], PALLET_TO_BALANCE, ESCAPE_ARBOR, PALLET_TO_ESCAPE, 1);
/** Impulse jewel radius chosen so the 52 degree lift swings the fork through exactly 12 degrees. */
export const FORK_HALF_SWING = 6 * DEG;
export const JEWEL_RADIUS = (() => {
  const t = Math.tan(FORK_HALF_SWING), h = LIFT_ANGLE / 2;
  return (t * PALLET_TO_BALANCE) / (Math.sin(h) + t * Math.cos(h));
})();

/* ---------- Oscillator state ---------- */

/** Balance angle for a beat count. Integer beats are zero crossings. */
export const balanceAngle = (beat, amplitude = NOMINAL_AMPLITUDE) => amplitude * Math.sin(Math.PI * beat);

/** Fork angle from pure geometry: the impulse jewel carries the notch while it is inside it. */
export function forkAngle(theta) {
  const half = LIFT_ANGLE / 2;
  const t = Math.max(-half, Math.min(half, theta));
  return -Math.atan2(JEWEL_RADIUS * Math.sin(t), PALLET_TO_BALANCE - JEWEL_RADIUS * Math.cos(t));
}

/* ---------- Mainspring and energy ---------- */

/** Mainspring torque relative to full wind: flat above a day, then it falls away. */
export function torqueCurve(hours) {
  if (hours <= 0) return 0;
  if (hours >= 24) return 1;
  const x = hours / 24;
  return 0.42 + 0.58 * (1 - (1 - x) ** 2.2);
}
/** Impulse energy rises with torque and loss with amplitude squared, so amplitude follows the root. */
export const amplitudeFor = (hours) => NOMINAL_AMPLITUDE * Math.sqrt(torqueCurve(hours));

export const BARREL_TORQUE = 7; // N·mm for each of the two barrels, fully wound
const MESH_EFFICIENCY = 0.965;

/** Torque and tangential tooth force at each mesh of the going train. */
export function trainForces(hours) {
  const m = torqueCurve(hours) * BARREL_TORQUE;
  const center = (2 * m * MESH_EFFICIENCY) / RATIO.centerPerBarrel;
  const third = (center * MESH_EFFICIENCY) / RATIO.thirdPerCenter;
  const cage = (third * MESH_EFFICIENCY) / RATIO.cagePerThird;
  const escape = (cage * MESH_EFFICIENCY) / RATIO.escapePerCage;
  return {
    torque: { barrel: m, center, third, cage, escape },
    force: { // newtons at the pitch circle
      barrel: m / pitchRadius(TEETH.barrel, MODULE.barrel),
      center: center / pitchRadius(TEETH.center, MODULE.center),
      third: third / pitchRadius(TEETH.third, MODULE.third),
      fixed: cage / DIST.cageEscape,
      escape: escape / ESCAPE_RADIUS,
    },
  };
}

/* ---------- Whole train from one number ---------- */

/**
 * Angles of every wheel for `advance`, the number of beats the escapement has released
 * (fractional while a tooth is giving impulse). Everything is geared to the escape wheel,
 * so nothing in the train can drift.
 */
export function trainAngles(advance) {
  const cage = -advance * CAGE_STEP;
  const third = -cage / RATIO.cagePerThird;
  const center = -third / RATIO.thirdPerCenter;
  const barrel = -center / RATIO.centerPerBarrel;
  return { escape: -advance * ESCAPE_STEP, cage, third, center, barrel };
}

/** Hand angles from the minutes shown. */
export function handAngles(minutes) {
  const minute = (-minutes / 60) * TAU;
  return { minute, hour: minute * RATIO.hourPerMinute, minuteWheel: (-minute * TEETH.cannon) / TEETH.minuteWheel };
}
