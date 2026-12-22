/**
 * Everything drawn on top of the movement: part labels with leader lines, and the X ray
 * analysis (tooth forces at each mesh, pivots that rub, and running clearances).
 */
import { Group, Mesh, MeshBasicMaterial, RingGeometry, CircleGeometry, CylinderGeometry, ConeGeometry, Vector3, DoubleSide } from '../vendor/three.module.min.js';
import {
  TEETH as T, MODULE as M, pitchRadius, CENTER, THIRD, TOURBILLON, BARREL_1, BARREL_2, ESCAPE_ARBOR, PALLET_ARBOR, DIST, trainForces,
} from './kinematics.js';
import { Z, R } from './layout.js';
import { ENTRY_STONE, EXIT_STONE } from './escapement-geometry.js';

/** A point in the escapement frame (escape wheel at the origin, pallet arbor above) in cage coordinates. */
const tilt = Math.atan2(PALLET_ARBOR[1] - ESCAPE_ARBOR[1], PALLET_ARBOR[0] - ESCAPE_ARBOR[0]) - Math.PI / 2;
const inCage = ([x, y]) => [ESCAPE_ARBOR[0] + x * Math.cos(tilt) - y * Math.sin(tilt), ESCAPE_ARBOR[1] + x * Math.sin(tilt) + y * Math.cos(tilt)];
const middle = (pts) => [0, 1].map((k) => pts.reduce((s, p) => s + p[k], 0) / pts.length);
const LOCK_POINTS = { entry: inCage(ENTRY_STONE[0]), exit: inCage(EXIT_STONE[0]) };
const NS = 'http://www.w3.org/2000/svg';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- Labels ---------- */

export class Labels {
  constructor(host, studio) {
    this.host = host; this.studio = studio; this.items = [];
    this.svg = document.createElementNS(NS, 'svg'); this.svg.setAttribute('aria-hidden', 'true'); host.append(this.svg);
    this.strength = 0;
  }
  /** `list` holds { layer, anchor } or { at }, with text and side. Side is fixed so labels never swap columns. */
  set(list, key) {
    if (this.key === key) return; this.key = key;
    for (const i of this.items) { i.el.remove(); i.line.remove(); i.dot.remove(); }
    this.items = list.map((d) => {
      const el = document.createElement('div'); el.className = `tag ${d.side}`;
      d.text.split('\n').forEach((t, n) => { const s = document.createElement(n ? 'small' : 'b'); s.textContent = t; el.append(s); });
      const line = document.createElementNS(NS, 'polyline'), dot = document.createElementNS(NS, 'circle'); dot.setAttribute('r', 3);
      this.svg.append(line, dot); this.host.append(el);
      return { ...d, el, line, dot };
    });
  }
  update(visible) {
    this.strength += ((visible ? 1 : 0) - this.strength) * (visible ? 0.12 : 0.35); this.host.style.opacity = this.strength < 0.02 ? 0 : this.strength.toFixed(3);
    if (this.strength < 0.02 || !this.items.length) return;
    const { studio: s } = this, I = s.insets, W = s.size.w, H = s.size.h, narrow = W < 720;
    const x0 = I.l + (narrow ? 12 : 28), x1 = W - I.r - (narrow ? 12 : 28), top = I.t + 4, bottom = H - I.b - 8;
    for (const side of ['left', 'right']) {
      const col = this.items.filter((i) => i.side === side);
      for (const i of col) { [i.x, i.y] = i.at ? i.at() : s.project(i.layer, i.anchor); i.h = i.el.offsetHeight || 20; }
      col.sort((a, b) => a.y - b.y);
      let y = top; for (const i of col) { i.ty = Math.max(y, i.y - i.h / 2); y = i.ty + i.h + 6; }
      y = bottom; for (const i of col.slice().reverse()) { i.ty = Math.min(i.ty, y - i.h); y = i.ty - 6; }
      for (const i of col) {
        const w = i.el.offsetWidth, mid = i.ty + Math.min(i.h / 2, 11);
        const gap = narrow ? 14 : Math.max(26, Math.min(W * 0.1, 130));
        const mean = side === 'left' ? this.edge(col, -1) - gap - w : this.edge(col, 1) + gap;
        const tx = clamp(narrow ? (side === 'left' ? x0 : x1 - w) : mean, x0, Math.max(x0, x1 - w));
        i.el.style.transform = `translate(${tx.toFixed(1)}px,${i.ty.toFixed(1)}px)`;
        const sx = side === 'left' ? tx + w + 7 : tx - 7, ex = side === 'left' ? sx + (narrow ? 5 : 18) : sx - (narrow ? 5 : 18);
        i.line.setAttribute('points', `${sx.toFixed(1)},${mid.toFixed(1)} ${ex.toFixed(1)},${mid.toFixed(1)} ${i.x.toFixed(1)},${i.y.toFixed(1)}`);
        i.dot.setAttribute('cx', i.x.toFixed(1)); i.dot.setAttribute('cy', i.y.toFixed(1));
      }
    }
  }
  /** Outer edge of a column's anchors, so labels line up beside the stack. */
  edge(col, dir) { const v = col.map((i) => i.x); return dir < 0 ? Math.min(...v) : Math.max(...v); }
}

/** Labels for each mode, taken from the layers themselves. */
export function labelsFor(studio, view) {
  const by = (n) => studio.all.find((l) => l.name === n);
  const make = (rows) => rows.map(([name, side, anchor, text]) => { const layer = by(name); return { layer, side, text: text ?? layer.label, anchor: anchor ?? layer.anchor }; });
  if (view === 'stack' || view === 'ortho') return make([
    ['Bezel', 'left', [-17, -4, 3.4]], ['Hands', 'right', [0.7, 0, 3.4]], ['Dial', 'left', [-15.8, -4, 2]], ['Motion works', 'right', [2.4, 1.6, 1.3]], ['Bridges', 'left', [-14.6, -4.6, 1]],
    ['Upper tourbillon bridge', 'left', [-4.1, -2.4, 1.8], 'One minute tourbillon'], ['Twin barrels', 'right', [BARREL_1[0] + 5.4, BARREL_1[1] - 1.6, -0.6]], ['Going train', 'left', [THIRD[0] - 5.2, THIRD[1] - 1.2, -2.2]],
    ['Mainplate', 'left', [-15.4, -4, -3]], ['Crown', 'right', [21.5, 0, -1]], ['Rear bridge', 'left', [-14.6, -5.4, -4]], ['Winding works', 'right', [14.6, -1.2, -4.6]], ['Micro rotor', 'left', [-14.4, -0.4, -5.4]],
    ['Caseback', 'left', [-16.6, -5, -6.5]], ['Caseback screws', 'right', [15.4, 6.9, -8]],
  ]);
  if (view === 'cage') return make([
    ['Upper tourbillon bridge', 'left'], ['Balance wheel and timing screws', 'left', [-3.4, 0.4, 0.9]], ['Escape wheel', 'left', [ESCAPE_ARBOR[0] - 1.2, ESCAPE_ARBOR[1], -0.7]], ['Titanium cage frame', 'left'], ['Fixed wheel', 'left', [-2.7, 0.6, -1.5]],
    ['Breguet hairspring', 'right'], ['Pallet fork', 'right'], ['Cage pinion', 'right'], ['Tourbillon cock', 'right'],
  ]);
  if (view === 'beat') return make([
    ['Escape wheel', 'right', [ESCAPE_ARBOR[0] + 0.2, ESCAPE_ARBOR[1] - 0.86, -0.62], 'Escape wheel\n15 teeth'], ['Pallet fork', 'left', [...inCage(middle(EXIT_STONE)), -0.55], 'Ruby pallet stone'],
    ['Balance staff', 'left', [0.28, -0.25, -0.3], 'Impulse jewel'], ['Fixed wheel', 'right', [2.5, -1.4, -1.5], 'Fixed wheel\n96 teeth, never turns'],
  ]);
  return [];
}

/* ---------- X ray analysis ---------- */

const UP = new Vector3(0, 1, 0);
const between = (a, b, ra) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + ((b[0] - a[0]) * ra) / d, a[1] + ((b[1] - a[1]) * ra) / d]; };
const cagePoint = (p) => [p[0] + TOURBILLON[0], p[1] + TOURBILLON[1]];

/** Running clearances, measured from the same layout the parts are built from. */
export const CLEARANCES = [
  ['Minute hand to crystal', Z.crystal[0] - Z.minuteHand[1] - 0.12],
  ['Hour hand to minute hand', Z.minuteHand[0] - Z.hourHand[1]],
  ['Subdial hands to hour hand', Z.hourHand[0] - Z.subHands[1]],
  ['Cage to dial opening', R.dialAperture - R.cage],
  ['Balance screws to cage pillar', R.cageArm - 0.27 - R.balanceScrews],
  ['Centre wheel to third wheel', Z.centerWheel[0] - Z.thirdWheel[1]],
];

export class Analysis {
  constructor(studio) {
    this.studio = studio; this.group = new Group(); studio.root.add(this.group); this.group.renderOrder = 20;
    this.show = { forces: true, friction: true, clearance: true };
    const rb = pitchRadius(T.barrel, M.barrel), rc = pitchRadius(T.center, M.center), rt = pitchRadius(T.third, M.third), rf = pitchRadius(T.fixed, M.fixed);
    // [name, layer whose explosion it follows, point, tangent direction of push, force key, z]
    const mesh = (name, a, b, ra, z, key, turn, follow) => { const p = between(a, b, ra), d = Math.atan2(b[1] - a[1], b[0] - a[0]) + (turn * Math.PI) / 2; return { name, p, dir: new Vector3(Math.cos(d), Math.sin(d), 0), z, key, follow }; };
    this.meshes = [
      mesh('Barrel to centre pinion', BARREL_1, CENTER, rb, -1.14, 'barrel', 1, 'Twin barrels'), mesh('Barrel to centre pinion', BARREL_2, CENTER, rb, -1.14, 'barrel', 1, 'Twin barrels'),
      mesh('Centre wheel to third pinion', CENTER, THIRD, rc, -1.86, 'center', -1, 'Going train'), mesh('Third wheel to cage pinion', THIRD, TOURBILLON, rt, -2.25, 'third', 1, 'Going train'),
      { name: 'Escape pinion on fixed wheel', cage: true, local: [(ESCAPE_ARBOR[0] / DIST.cageEscape) * rf, (ESCAPE_ARBOR[1] / DIST.cageEscape) * rf], turn: 1, z: -1.55, key: 'fixed' },
      { name: 'Escape tooth on ruby stone', cage: true, tooth: true, z: -0.7, key: 'escape' },
    ];
    const shaft = new CylinderGeometry(0.1, 0.1, 1, 12).translate(0, 0.5, 0), tip = new ConeGeometry(0.3, 0.8, 20).translate(0, -0.4, 0), root = new CircleGeometry(0.2, 24);
    this.arrows = this.meshes.map((info) => {
      const g = new Group(), mat = new MeshBasicMaterial({ color: '#8fc1ff', transparent: true, depthTest: false, toneMapped: false, side: DoubleSide }), parts = [shaft, tip, root].map((x) => new Mesh(x, mat));
      for (const o of parts) { o.renderOrder = 30; g.add(o); } g.userData = { info, mat, shaft: parts[0], tip: parts[1] }; this.group.add(g); return g;
    });
    // Clearance: the free ring between something that sweeps and the wall it must miss
    const band = (inner, outer, z, cageOnly) => {
      const m = new Mesh(new RingGeometry(inner, outer, 96), new MeshBasicMaterial({ color: '#7fd0ff', transparent: true, opacity: 0, depthTest: false, side: DoubleSide, toneMapped: false }));
      m.renderOrder = 29; m.userData = { z, cageOnly }; this.group.add(m); return m;
    };
    this.bands = [band(R.cage, R.dialAperture, Z.cageBridge[1], false), band(R.balanceScrews, R.cageArm - 0.27, Z.balance[1], true)];
    // Friction: pivots, sized by the load each arbor carries
    const pivot = (p, z, load, cage) => ({ p, z, load, cage });
    this.pivots = [pivot(BARREL_1, 0.9, 1), pivot(BARREL_2, 0.9, 1), pivot(CENTER, 0.9, 0.8), pivot(THIRD, 0.9, 0.55), pivot(TOURBILLON, -2.9, 0.45), pivot([0, 0], 1.7, 0.4, true), pivot(ESCAPE_ARBOR, -0.05, 0.32, true), pivot(PALLET_ARBOR, -0.05, 0.28, true)];
    this.rings = this.pivots.map((v) => {
      const g = new Group(), r = 0.35 + v.load * 0.5, mat = (o) => new MeshBasicMaterial({ color: '#ff5d8f', transparent: true, opacity: o, depthTest: false, side: DoubleSide, toneMapped: false });
      const core = new Mesh(new CircleGeometry(r * 0.35, 24), mat(0.9)), wave = new Mesh(new RingGeometry(r * 0.88, r, 40), mat(0.7));
      for (const o of [core, wave]) o.renderOrder = 31; g.add(core, wave); g.userData = { wave, v }; this.group.add(g); return g;
    });
  }
  update(sim, clock) {
    const s = this.studio, k = s.xray; this.group.visible = k > 0.02; if (!this.group.visible) return;
    const f = trainForces(sim.reserve).force, beat = s.view === 'beat' || s.view === 'cage' || s.view === 'macro', spin = sim.angles.cage, c = Math.cos(spin), n = Math.sin(spin), scale = beat ? 0.34 : 1;
    const ez = (name) => { const l = s.layers.find((x) => x.name === name); return l ? l.group.position.z : 0; };
    const cz = s.cage.group.position.z, cageOnly = s.mode === 'cage', apart = s.cageExplode > 0.05;
    this.arrows.forEach((a) => {
      const { info: m, mat, shaft, tip } = a.userData; a.visible = this.show.forces && !(cageOnly && (!m.cage || apart)) && !(m.tooth && s.view !== 'beat'); if (!a.visible) return;
      let p = m.p, dir = m.dir, z = m.z;
      if (m.cage) {
        const turn = ([x, y]) => cagePoint([x * c - y * n, x * n + y * c]), local = m.tooth ? LOCK_POINTS[sim.psi > 0 ? 'entry' : 'exit'] : m.local, hub = m.tooth ? turn(ESCAPE_ARBOR) : TOURBILLON;
        p = turn(local); const d = Math.atan2(p[1] - hub[1], p[0] - hub[0]) - Math.PI / 2; dir = new Vector3(Math.cos(d), Math.sin(d), 0); z += cz;
      } else z += ez(m.follow);
      const len = (2.6 + 0.8 * Math.log10(Math.max(f[m.key], 1e-4) / 0.008)) * scale; // logarithmic: the train spans three decades
      a.position.set(p[0], p[1], z); a.quaternion.setFromUnitVectors(UP, dir); shaft.scale.set(scale, Math.max(0.05, len - 0.75 * scale), scale); tip.position.y = len; tip.scale.setScalar(scale); a.children[2].scale.setScalar(scale);
      mat.opacity = k * (sim.reserve > 0 ? 1 : 0.15);
      const at = a.userData.at ??= a.position.clone(); at.lerp(a.position, m.tooth ? Math.min(1, sim.speed < 0.05 ? 0.2 : 0.02) : 1); // at full speed the label rests between the stones
    });
    for (const m of this.bands) {
      m.visible = this.show.clearance && s.view !== 'beat' && !(cageOnly && (!m.userData.cageOnly || apart));
      m.position.set(TOURBILLON[0], TOURBILLON[1], m.userData.z + cz); m.material.opacity = 0.42 * k;
    }
    const wave = (clock * 0.9) % 1;
    this.rings.forEach((g) => {
      const { v } = g.userData; g.visible = this.show.friction && !(cageOnly && (!v.cage || apart)); if (!g.visible) return;
      let p = v.p, z = v.z; if (v.cage) { p = cagePoint([v.p[0] * c - v.p[1] * n, v.p[0] * n + v.p[1] * c]); z += cz; } else if (v.p === TOURBILLON) z += cz; else z += ez('Bridges');
      g.position.set(p[0], p[1], z); g.scale.setScalar(beat ? 0.42 : 1); g.userData.wave.scale.setScalar(0.8 + wave * 0.9); g.userData.wave.material.opacity = (1 - wave) * 0.8 * k; g.children[0].material.opacity = 0.9 * k;
    });
  }
  /** Labels for the visible arrows, for the same leader line layout the part names use. */
  tags() {
    const v = new Vector3();
    return this.arrows.filter((a, i) => i !== 1 && a.visible).map((a) => ({ key: a.userData.info.key, side: 'right', text: `0 N\n${a.userData.info.name}`, at: () => this.studio.projectWorld(this.group.localToWorld(v.copy(a.userData.at))) }));
  }
}
