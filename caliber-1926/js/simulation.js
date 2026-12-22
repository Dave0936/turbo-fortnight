/**
 * The clock. A single beat counter advances with real time; everything else is derived from it.
 * No component keeps time of its own.
 */
import {
  BEATS_PER_SECOND, balanceAngle, forkAngle, amplitudeFor, trainAngles, handAngles, trainForces, HOURS_PER_BARREL_TURN, RESERVE_HOURS,
  TAU, LIFT_ANGLE, CAGE_STEP, BALANCE_HZ, TEETH as T, NOMINAL_AMPLITUDE,
} from './kinematics.js';
import { releasedBeats, beatPhase } from './escapement-geometry.js';

const ARM_RATIO = T.ratchet / T.crownWheel * (T.crownWheel / T.windingPinion); // crown turns for one barrel arbor turn

export class Simulation {
  constructor({ minutes = 608.7, reserve = 58 } = {}) {
    this.beat = 336.5; // cage starts at 42 seconds, as the hero is composed
    this.speed = 1; this.playing = true; this.crownMode = 'wind'; this.crownOut = 0; this.crownAngle = 0;
    this.setMinutes = minutes - this.beat / BEATS_PER_SECOND / 60;
    this.reserve = reserve; this.arbor = 0; this.amplitude = amplitudeFor(reserve);
    this.winding = false; this.windTimer = 0; this.clock = 0;
    this.rotorAngle = 0; this.rotorSpeed = 0; this.gravity = [0, -1];
    this.beats = []; // recent beat times, for the measured rate
    this.derive();
  }

  get hacked() { return this.crownMode === 'set'; }
  get running() { return this.playing && !this.hacked && this.reserve > 0; }

  /** Turn the crown by `turn` radians. Pushed in it winds, pulled out it sets the hands. */
  turnCrown(turn) {
    this.crownAngle += turn;
    if (this.crownMode === 'set') { this.setMinutes += (turn / TAU) * 34; return; }
    if (turn <= 0) return; // the click lets the crown free wheel backwards
    this.wind((turn / TAU / ARM_RATIO) * HOURS_PER_BARREL_TURN);
  }
  /** Add hours to the mainsprings. A full spring slips on its bridle rather than overwinding. */
  wind(hours) {
    const before = this.reserve;
    this.reserve = Math.min(RESERVE_HOURS, Math.max(0, this.reserve + hours));
    const gained = this.reserve - before;
    if (gained > 0) { this.arbor += (gained / HOURS_PER_BARREL_TURN) * TAU; this.winding = true; this.windTimer = 0.12; }
  }
  setReserve(hours) {
    if (hours > this.reserve) this.wind(hours - this.reserve); else this.reserve = Math.max(0, hours);
  }

  step(dt) {
    this.clock += dt;
    this.windTimer -= dt; if (this.windTimer <= 0) this.winding = false;
    this.crownOut += ((this.crownMode === 'set' ? 1 : 0) - this.crownOut) * Math.min(1, dt * 9);
    this.swingRotor(dt);
    let dts = this.playing ? dt * this.speed : 0;
    if (this.running) dts = Math.min(dts, this.reserve * 3600); // stop exactly where the spring runs out, however long the gap
    const target = this.running ? amplitudeFor(this.reserve) : this.playing ? 0 : this.amplitude;
    // Swing builds and dies exponentially; the stop lever acts faster than friction does.
    this.amplitude += (target - this.amplitude) * (1 - Math.exp(-dts / (this.hacked ? 0.06 : 0.8)));
    if (target === 0 && this.amplitude < 0.002) this.amplitude = 0;
    const alive = this.amplitude > LIFT_ANGLE / 2; // too small a swing cannot unlock the wheel
    if (alive && dts > 0) {
      const before = Math.floor(this.beat);
      this.beat += dts * BEATS_PER_SECOND;
      this.ticks = Math.floor(this.beat) - before;
      this.reserve = Math.max(0, this.reserve - dts / 3600);
    } else {
      this.ticks = 0;
      if (dts > 0 && this.amplitude > 0) this.dying = (this.dying || 0) + dts * BEATS_PER_SECOND;
    }
    this.derive();
  }

  derive() {
    const alive = this.amplitude > LIFT_ANGLE / 2;
    // Rest between beats is half way, so a stopped watch sits locked.
    this.theta = balanceAngle(this.beat, this.amplitude);
    this.thetaRate = this.playing && alive ? this.amplitude * Math.PI * BEATS_PER_SECOND * this.speed * Math.cos(Math.PI * this.beat) : 0;
    this.psi = alive ? forkAngle(this.theta) : (this.lastPsi ?? forkAngle(this.theta));
    if (alive) { this.lastPsi = this.psi; this.advance = releasedBeats(this.beat, this.psi); }
    this.advance ??= releasedBeats(this.beat, this.psi);
    this.angles = trainAngles(this.advance);
    this.minutes = this.setMinutes + this.advance / BEATS_PER_SECOND / 60;
    this.hands = handAngles(this.minutes);
    this.phaseName = this.hacked ? 'Hacked' : this.running ? beatPhase(this.beat, this.theta) : 'At rest';
  }

  /** The winding mass is a damped pendulum in whatever gravity the watch is held in. */
  swingRotor(dt) {
    const [gx, gy] = this.gravity, h = Math.min(dt, 0.04) / 4;
    for (let i = 0; i < 4; i++) {
      const s = Math.sin(this.rotorAngle), c = Math.cos(this.rotorAngle); // mass points along (s, -c)
      const torque = (gx * c + gy * s) * 46;
      this.rotorSpeed += (torque - this.rotorSpeed * 1.15) * h; this.rotorAngle += this.rotorSpeed * h;
    }
    if (this.reserve > 0 && this.reserve < RESERVE_HOURS) this.reserve = Math.min(RESERVE_HOURS, this.reserve + (Math.abs(this.rotorSpeed * h * 4) / TAU) * (RESERVE_HOURS / 1080));
  }

  get telemetry() {
    const live = this.running && this.amplitude > LIFT_ANGLE / 2;
    return {
      amplitude: this.amplitude, hz: live ? BALANCE_HZ : 0, rpm: live ? (CAGE_STEP * BEATS_PER_SECOND * 60) / TAU : 0,
      reserve: this.reserve, phase: this.phaseName, forces: trainForces(this.reserve), nominal: NOMINAL_AMPLITUDE,
    };
  }
}
