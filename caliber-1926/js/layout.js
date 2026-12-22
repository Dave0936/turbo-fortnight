/**
 * Where everything sits through the thickness of the watch (z, millimetres, dial side positive)
 * and the space each moving part sweeps. Components build from Z; the tests check ENVELOPES.
 */
import {
  TEETH, MODULE, pitchRadius, CENTER, TOURBILLON, BARREL_1, BARREL_2, THIRD, CROWN_WHEEL, IDLER, MINUTE_WHEEL, ROTOR,
  ESCAPE_ARBOR, PALLET_ARBOR,
} from './kinematics.js';

export const Z = {
  crystal: [3.75, 4.75], bezel: [2.0, 3.9],
  minuteHand: [3.25, 3.45], hourHand: [2.8, 3.0], subHands: [2.3, 2.42], numerals: [2.0, 2.28],
  dial: [1.6, 2.0], moonDisc: [1.32, 1.46],
  hourWheel: [1.38, 1.52], minuteWheel: [1.16, 1.3], cannon: [1.14, 1.34],
  frontBridge: [0.3, 1.0],
  // tourbillon
  cageBridge: [1.42, 1.82], balance: [0.72, 1.12], spring: [0.12, 0.26], roller: [-0.34, -0.24],
  escapeBridge: [-0.2, 0.0], fork: [-0.8, -0.6], escapeWheel: [-0.79, -0.61], cageFrame: [-1.3, -1.0],
  escapePinion: [-1.7, -1.4], fixedWheel: [-1.65, -1.45], cagePinion: [-2.42, -2.05], cageCock: [-3.4, -2.8],
  // going train
  barrelTeeth: [-1.28, -1.0], barrelDrum: [-1.0, 0.16], centerPinion: [-1.36, -0.92],
  centerWheel: [-1.95, -1.77], thirdPinion: [-2.0, -1.72], thirdWheel: [-2.35, -2.15],
  // rear
  mainplate: [-3.8, -2.6], rearBridge: [-4.4, -3.8], ratchets: [-4.82, -4.52], rotor: [-5.7, -5.05],
  case: [-6.0, 2.1], caseback: [-7.1, -5.9], caseGlass: [-6.6, -6.2], stem: -3.2,
};

export const R = {
  movement: 16, dial: 16.5, dialAperture: 5.62, cage: 5.3, balanceRim: 3.5, balanceScrews: 3.86, fixedPosts: 2.55,
  rotor: 5.4, cageArm: 4.75, minuteHand: 14.6, hourHand: 9.6,
};
const outer = (t, m, add = 1.25) => pitchRadius(t, m) + add * m;

/** Swept cylinders. Pairs that are meant to touch are named in MESHES. */
export const ENVELOPES = [
  { id: 'cage', at: TOURBILLON, r: R.cage, z: [Z.cageFrame[0], Z.cageBridge[1]] },
  { id: 'fixedWheel', at: TOURBILLON, r: outer(TEETH.fixed, MODULE.fixed), z: Z.fixedWheel },
  { id: 'escapePinionOrbit', at: TOURBILLON, r: outer(TEETH.fixed, MODULE.fixed) + 0.42, z: Z.escapePinion },
  { id: 'cagePinion', at: TOURBILLON, r: outer(TEETH.cagePinion, MODULE.third, 0.9), z: Z.cagePinion },
  { id: 'center', at: CENTER, r: outer(TEETH.center, MODULE.center), z: Z.centerWheel },
  { id: 'centerPinion', at: CENTER, r: outer(TEETH.centerPinion, MODULE.barrel, 0.9), z: Z.centerPinion },
  { id: 'centerArbor', at: CENTER, r: 0.24, z: [-3.8, 1.0] },
  { id: 'third', at: THIRD, r: outer(TEETH.third, MODULE.third), z: Z.thirdWheel },
  { id: 'thirdPinion', at: THIRD, r: outer(TEETH.thirdPinion, MODULE.center, 0.9), z: Z.thirdPinion },
  { id: 'thirdArbor', at: THIRD, r: 0.14, z: [-3.8, 1.0] },
  { id: 'barrel1', at: BARREL_1, r: outer(TEETH.barrel, MODULE.barrel), z: [Z.barrelTeeth[0], Z.barrelDrum[1]] },
  { id: 'barrel2', at: BARREL_2, r: outer(TEETH.barrel, MODULE.barrel), z: [Z.barrelTeeth[0], Z.barrelDrum[1]] },
  { id: 'barrelArbor1', at: BARREL_1, r: 0.42, z: [-4.9, 1.0] },
  { id: 'barrelArbor2', at: BARREL_2, r: 0.42, z: [-4.9, 1.0] },
  { id: 'ratchet1', at: BARREL_1, r: outer(TEETH.ratchet, MODULE.ratchet), z: Z.ratchets },
  { id: 'ratchet2', at: BARREL_2, r: outer(TEETH.ratchet, MODULE.ratchet), z: Z.ratchets },
  { id: 'idler', at: IDLER, r: outer(TEETH.idler, MODULE.ratchet, 0.9), z: Z.ratchets },
  { id: 'crownWheel', at: CROWN_WHEEL, r: outer(TEETH.crownWheel, MODULE.ratchet, 0.9), z: Z.ratchets },
  { id: 'rotor', at: ROTOR, r: R.rotor, z: Z.rotor },
  { id: 'cannon', at: CENTER, r: outer(TEETH.cannon, MODULE.cannon, 0.9), z: Z.cannon },
  { id: 'minuteWheel', at: MINUTE_WHEEL, r: outer(TEETH.minuteWheel, MODULE.cannon), z: Z.minuteWheel },
  { id: 'minutePinion', at: MINUTE_WHEEL, r: outer(TEETH.minutePinion, MODULE.minutePinion, 0.9), z: Z.hourWheel },
  { id: 'hourWheel', at: CENTER, r: outer(TEETH.hour, MODULE.minutePinion), z: Z.hourWheel },
  { id: 'hourHand', at: CENTER, r: R.hourHand, z: Z.hourHand },
  { id: 'minuteHand', at: CENTER, r: R.minuteHand, z: Z.minuteHand },
  { id: 'dial', at: CENTER, r: R.dial, z: Z.dial, plate: true },
  { id: 'numerals', at: CENTER, r: R.dial, z: Z.numerals, plate: true },
  { id: 'subHands', at: CENTER, r: R.dial, z: Z.subHands, plate: true },
  { id: 'crystal', at: CENTER, r: R.dial, z: Z.crystal, plate: true },
];
/** Pairs that mesh or share an arbor, or pass through an opening cut for them. */
export const MESHES = [
  ['escapePinionOrbit', 'fixedWheel'], ['cagePinion', 'third'], ['center', 'thirdPinion'],
  ['centerPinion', 'barrel1'], ['centerPinion', 'barrel2'],
  ['ratchet1', 'idler'], ['ratchet2', 'idler'], ['ratchet1', 'crownWheel'],
  ['cannon', 'minuteWheel'], ['minutePinion', 'hourWheel'],
  ['cage', 'dial'], ['subHands', 'dial'], ['numerals', 'dial'],
];

/** Inside the cage, relative to the balance staff. */
export const CAGE_ENVELOPES = [
  { id: 'balance', at: [0, 0], r: R.balanceScrews, z: Z.balance },
  { id: 'springStud', at: [0, 0], r: 3.05, z: [Z.spring[0], Z.spring[1] + 0.26] },
  { id: 'roller', at: [0, 0], r: 0.5, z: Z.roller },
  { id: 'staff', at: [0, 0], r: 0.13, z: [-1.15, 1.62] },
  { id: 'escapeWheel', at: ESCAPE_ARBOR, r: 1.77, z: Z.escapeWheel },
  { id: 'escapeArbor', at: ESCAPE_ARBOR, r: 0.09, z: [-1.7, -0.1] },
  { id: 'palletArbor', at: PALLET_ARBOR, r: 0.09, z: [-1.15, -0.1] },
  ...[90, 210, 330].map((a) => ({
    id: 'pillar' + a, at: [R.cageArm * Math.cos((a * Math.PI) / 180), R.cageArm * Math.sin((a * Math.PI) / 180)], r: 0.3, z: [-1.0, 1.42],
  })),
];
