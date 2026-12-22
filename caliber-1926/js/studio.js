/** Renderer, lighting, camera rig and the four viewing modes. */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Vector3, Quaternion, Euler, DirectionalLight, PCFSoftShadowMap, ACESFilmicToneMapping,
  LineSegments, BufferGeometry, Float32BufferAttribute, LineDashedMaterial, MathUtils,
} from '../vendor/three.module.min.js';
import { studioEnvironment } from './materials.js';
import { TourbillonCage } from './components/TourbillonCage.js';
import { GearTrain } from './components/GearTrain.js';
import { Plates } from './components/Plates.js';
import { WindingWorks } from './components/WindingWorks.js';
import { DialAssembly } from './components/DialAssembly.js';
import { CaseAndCrown } from './components/CaseAndCrown.js';
import { TOURBILLON, THIRD, BARREL_1, BARREL_2, DEG } from './kinematics.js';

export const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const quat = (x, y, z, order = 'XYZ') => new Quaternion().setFromEuler(new Euler(x * DEG, y * DEG, z * DEG, order));
const STACK_UP = quat(-90, 0, 0); // dial faces the ceiling

/**
 * A view is a pose for the watch plus a framing: `frame` is the width and height in millimetres
 * that must fit in the free part of the screen, `target` is in movement coordinates.
 */
export const VIEWS = {
  beauty: { mode: 'assembled', pose: quat(-40, 0, -27), yaw: 0, pitch: 0, fov: 26, frame: [46, 47], target: [0, 0, 0] },
  front: { mode: 'assembled', pose: quat(0, 0, 0), yaw: 0, pitch: 0, fov: 18, frame: [47, 53], target: [1, 0, 0] },
  macro: { mode: 'assembled', pose: quat(-34, 0, -12), yaw: 0, pitch: 0, fov: 24, frame: [14.5, 14.5], target: [0, -8.4, 1] },
  rear: { mode: 'caseback', pose: quat(-20, 180, 16), yaw: 0, pitch: 0, fov: 26, frame: [41, 41], target: [0.6, -0.6, -5] },
  stack: { mode: 'exploded', pose: STACK_UP, yaw: 24, pitch: 21, fov: 14, frame: [58, 101], target: [0, 0, -1.4], explode: 1 },
  ortho: { mode: 'exploded', pose: STACK_UP, yaw: 24, pitch: 24, fov: 1.2, frame: [50, 102], target: [0, 0, -1.4], explode: 1 },
  cage: { mode: 'cage', pose: STACK_UP, yaw: 18, pitch: 25, fov: 16, frame: [15, 39], target: [0, -8.4, -0.6], cage: 1 },
  beat: { mode: 'cage', pose: quat(-32, 0, 155), yaw: 0, pitch: 0, fov: 24, frame: [7.4, 6.6], target: [0.35, -10.6, -0.7], cage: 0, ride: 1, only: ['Escape wheel', 'Pallet fork', 'Fixed wheel', 'Titanium cage frame', 'Balance staff'] },
};
export const MODE_VIEW = { assembled: 'beauty', caseback: 'rear', exploded: 'stack', cage: 'cage' };

export class Studio {
  constructor(canvas) {
    const small = Math.min(window.innerWidth, window.innerHeight) < 560;
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = PCFSoftShadowMap;
    this.renderer.setClearColor(0x000000, 0);
    this.scene = new Scene();
    this.scene.environment = studioEnvironment(this.renderer); this.scene.environmentIntensity = 0.95;
    this.camera = new PerspectiveCamera(26, 1, 1, 1000);
    this.root = new Group(); this.scene.add(this.root);

    this.key = new DirectionalLight('#fff4e6', 1.5); this.key.castShadow = true;
    this.key.shadow.mapSize.setScalar(small ? 1024 : 2048); this.key.shadow.bias = -0.0004; this.key.shadow.normalBias = 0.035; this.key.shadow.radius = 3;
    this.rim = new DirectionalLight('#dbe6ff', 0.5);
    this.scene.add(this.key, this.key.target, this.rim, this.rim.target);

    this.reduced = false; // no camera flights when the reader prefers reduced motion
    this.size = { w: 1, h: 1 }; this.maxRatio = 2; this.ratio = Math.min(window.devicePixelRatio || 1, this.maxRatio);
  }

  /** Build the movement part by part. `report` is awaited between parts so the page can paint. */
  async build(report = async () => {}) {
    const steps = [
      ['Cutting the escapement', () => { this.cage = new TourbillonCage(); }],
      ['Hobbing the going train', () => { this.train = new GearTrain(this.cage); }],
      ['Striping the bridges', () => { this.plates = new Plates(); }],
      ['Fitting the winding works', () => { this.winding = new WindingWorks(); }],
      ['Engraving the dial', () => { this.dial = new DialAssembly(); }],
      ['Closing the case', () => { this.case = new CaseAndCrown(); }],
    ];
    for (const [i, [name, make]] of steps.entries()) { await report(name, i / (steps.length + 1)); make(); }
    await report('Polishing', steps.length / (steps.length + 1));
    this.cage.stack = 5.4;
    this.root.add(this.cage.group);
    this.layers = [...this.case.layers, ...this.dial.layers, ...this.plates.layers, ...this.train.layers, ...this.winding.layers];
    for (const l of this.layers) this.root.add(l.group);
    this.all = [...this.layers, ...this.cage.layers];
    for (const l of this.all) { l.fade = 1; l.fadeTo = 1; }
    this.buildDropLines();

    this.insets = { l: 0, r: 0, t: 0, b: 0 }; this.insetsTo = { ...this.insets };
    this.explode = 0; this.cageExplode = 0; this.userZoom = 1; this.xray = 0; this.xrayTo = 0;
    this.orbit = { yaw: 0, pitch: 0 }; this.orbitVel = { yaw: 0, pitch: 0 };
    this.cam = this.resolve('beauty'); this.tween = null; this.view = 'beauty'; this.mode = 'assembled';
    this.applyVisibility(true); this.mark = 0; this.slow = 0;
    return this;
  }

  /* ---------- Views ---------- */

  resolve(name) {
    const v = VIEWS[name];
    return { pose: v.pose.clone(), yaw: v.yaw * DEG, pitch: v.pitch * DEG, fov: v.fov, w: v.frame[0], h: v.frame[1], target: new Vector3(...v.target), ride: v.ride || 0 };
  }
  /** Move to a named view with cubic easing. Explode values can be overridden by the caller's sliders. */
  go(name, { seconds = 1.7, explode, cage, instant = false } = {}) {
    const v = VIEWS[name];
    const to = this.resolve(name);
    to.explode = explode ?? v.explode ?? 0; to.cageExplode = cage ?? v.cage ?? 0;
    const from = this.snapshot();
    this.orbit.yaw = this.orbit.pitch = this.orbitVel.yaw = this.orbitVel.pitch = 0; this.userZoom = 1;
    this.view = name; this.mode = v.mode;
    this.applyVisibility();
    if (instant || this.reduced) { this.tween = null; this.applyState(to); this.applyVisibility(true); } else this.tween = { from, to, t: 0, seconds };
  }
  snapshot() {
    const c = this.cam;
    return { pose: c.pose.clone(), ride: c.ride, yaw: c.yaw + this.orbit.yaw, pitch: c.pitch + this.orbit.pitch, fov: c.fov, w: c.w / this.userZoom, h: c.h / this.userZoom, target: c.target.clone(), explode: this.explode, cageExplode: this.cageExplode };
  }
  applyState(s) {
    this.cam = { ride: s.ride, pose: s.pose.clone(), yaw: s.yaw, pitch: s.pitch, fov: s.fov, w: s.w, h: s.h, target: s.target.clone() };
    this.explode = s.explode; this.cageExplode = s.cageExplode;
  }
  applyVisibility(now = false) {
    const cageSet = new Set(this.cage.layers), only = VIEWS[this.view]?.only;
    for (const l of this.all) {
      let on = 1;
      if (this.mode === 'cage') on = cageSet.has(l) && (!only || only.includes(l.name)) ? 1 : 0;
      else if (l.name === 'Slate') on = this.mode === 'assembled' ? 1 : 0;
      else if (l.name === 'Case band') on = this.mode === 'exploded' ? 0 : 1;
      if (this.mode === 'exploded' && l.name === 'Case band') on = 0;
      l.fadeTo = on; if (now) l.fade = on;
    }
  }

  /* ---------- Orbit ---------- */

  drag(dx, dy) { const k = 0.0056; this.orbit.yaw -= dx * k; this.orbit.pitch += dy * k; this.orbitVel.yaw = -dx * k; this.orbitVel.pitch = dy * k; this.dragging = true; }
  release() { this.dragging = false; }
  zoom(f) { this.userZoom = MathUtils.clamp(this.userZoom * f, 0.6, 5); }

  /* ---------- Frame ---------- */

  resize(w, h) {
    if (!w || !h) return;
    this.size = { w, h };
    this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
  }
  /** Drop resolution before dropping frames, and climb back when there is room. */
  tune(dt) {
    this.slow = this.slow * 0.95 + dt * 0.05;
    if (++this.mark < 90) return;
    this.mark = 0;
    const max = Math.min(window.devicePixelRatio || 1, this.maxRatio);
    if (this.slow > 1 / 38 && this.ratio > 0.75) this.ratio = Math.max(0.75, this.ratio * 0.82);
    else if (this.slow < 1 / 57 && this.ratio < max) this.ratio = Math.min(max, this.ratio * 1.1); else return;
    this.resize(this.size.w, this.size.h);
  }

  update(sim, dt) {
    if (this.tween) {
      const tw = this.tween; tw.t = Math.min(1, tw.t + dt / tw.seconds); const k = easeInOutCubic(tw.t), { from: a, to: b } = tw, mix = MathUtils.lerp;
      this.applyState({
        pose: a.pose.clone().slerp(b.pose, k), yaw: mix(a.yaw, b.yaw, k), pitch: mix(a.pitch, b.pitch, k),
        fov: Math.exp(mix(Math.log(a.fov), Math.log(b.fov), k)), w: Math.exp(mix(Math.log(a.w), Math.log(b.w), k)), h: Math.exp(mix(Math.log(a.h), Math.log(b.h), k)),
        ride: mix(a.ride, b.ride, k), target: a.target.clone().lerp(b.target, k), explode: mix(a.explode, tw.explodeTo ?? b.explode, k), cageExplode: mix(a.cageExplode, tw.cageTo ?? b.cageExplode, k),
      });
      if (tw.t >= 1) this.tween = null;
    }
    if (!this.dragging) { // orbit keeps a little momentum
      const f = Math.exp(-dt * 4.5); this.orbit.yaw += this.orbitVel.yaw * f; this.orbit.pitch += this.orbitVel.pitch * f; this.orbitVel.yaw *= f; this.orbitVel.pitch *= f;
      if (Math.abs(this.orbitVel.yaw) + Math.abs(this.orbitVel.pitch) < 1e-5) this.orbitVel.yaw = this.orbitVel.pitch = 0;
    }
    const pitchMax = 1.45; this.orbit.pitch = MathUtils.clamp(this.orbit.pitch, -pitchMax - this.cam.pitch, pitchMax - this.cam.pitch);

    // Fades
    const rate = this.reduced ? 1 : Math.min(1, dt * 3.2);
    for (const l of this.all) {
      const d = l.fadeTo - l.fade; l.fade += Math.sign(d) * Math.min(Math.abs(d), rate);
      l.group.visible = l.fade > 0.001; l.set.fade = l.fade;
    }
    this.xray += (this.xrayTo - this.xray) * Math.min(1, dt * 7); if (Math.abs(this.xrayTo - this.xray) < 0.004) this.xray = this.xrayTo;
    const ghost = this.view === 'beat' ? 1 : 0; // see through the roller to the notch it drives
    if (this.xray !== this.xrayWas || ghost !== this.ghostWas) {
      this.xrayWas = this.xray; this.ghostWas = ghost;
      for (const l of this.all) l.set.setXray(this.xray, GLASSY[l.name] ?? 0.34);
      if (ghost) this.cage.escapement.roller.set.setXray(1, 0.16, true);
    }

    // Explosion
    const e = this.explode, c = this.cageExplode;
    for (const l of this.layers) l.group.position.z = l.stack * e;
    this.cage.group.position.z = this.cage.stack * e;
    for (const l of this.cage.layers) l.group.position.z = l.cage * c;
    this.updateDropLines();

    // Riding with the cage: turn the whole watch backwards so the escapement holds still in frame.
    this.spin = this.cam.ride ? Math.atan2(Math.sin(sim.angles.cage), Math.cos(sim.angles.cage)) * this.cam.ride : 0;
    this.root.quaternion.copy(this.cam.pose).multiply(this._q.setFromAxisAngle(this._z, -this.spin));
    this.placeCamera();
    // Gravity in the plane of the movement, for the winding rotor
    const down = this._down ??= new Vector3(), up = this._up ??= new Vector3();
    up.set(0, 1, 0).applyQuaternion(this.camera.quaternion);
    down.set(0, -1, 0).addScaledVector(up, -0.6).normalize().applyQuaternion(this._inv.copy(this.root.quaternion).invert());
    sim.gravity = [down.x, down.y];

    for (const part of [this.cage, this.train, this.winding, this.dial, this.case]) part.update(sim, dt);
  }
  _inv = new Quaternion(); _q = new Quaternion(); _z = new Vector3(0, 0, 1);

  placeCamera() {
    const { w: W, h: H } = this.size, I = this.insets, T = this.insetsTo;
    for (const k in I) I[k] += (T[k] - I[k]) * (this.reduced ? 1 : 0.12);
    const fw = Math.max(120, W - I.l - I.r), fh = Math.max(120, H - I.t - I.b), c = this.cam;
    const pxPerMm = Math.min(fw / c.w, fh / c.h) * this.userZoom, high = H / pxPerMm;
    const dist = high / 2 / Math.tan((c.fov * DEG) / 2), yaw = c.yaw + this.orbit.yaw, pitch = c.pitch + this.orbit.pitch;
    const t = this._t ??= new Vector3(); t.copy(c.target);
    if (this.spin) { const x = t.x - TOURBILLON[0], y = t.y - TOURBILLON[1], k = Math.cos(this.spin), n = Math.sin(this.spin); t.x = TOURBILLON[0] + x * k - y * n; t.y = TOURBILLON[1] + x * n + y * k; }
    t.applyQuaternion(this.root.quaternion);
    this.camera.position.set(t.x + dist * Math.sin(yaw) * Math.cos(pitch), t.y + dist * Math.sin(pitch), t.z + dist * Math.cos(yaw) * Math.cos(pitch));
    this.camera.up.set(0, 1, 0); this.camera.lookAt(t);
    const span = 75; this.camera.near = Math.max(dist * 0.05, dist - span); this.camera.far = dist + span * 1.6; this.camera.fov = c.fov;
    this.camera.setViewOffset(W, H, -(I.l - I.r) / 2, -(I.t - I.b) / 2, W, H); // also updates the projection
    this.camera.updateMatrixWorld();
    // Lights ride with the camera, so metal always answers the reader's hand.
    const q = this.camera.quaternion, reach = this.mode === 'exploded' ? 62 : this.mode === 'cage' ? 26 : 30;
    const put = (l, x, y, z) => { l.position.set(x, y, z).applyQuaternion(q).multiplyScalar(80).add(t); l.target.position.copy(t); l.target.updateMatrixWorld(); };
    put(this.key, -0.5, 0.72, 0.62); put(this.rim, 0.85, 0.1, 0.25);
    const s = this.key.shadow.camera;
    if (s.right !== reach) { s.left = s.bottom = -reach; s.right = s.top = reach; s.near = 1; s.far = 190; s.updateProjectionMatrix(); }
  }
  render() { this.renderer.render(this.scene, this.camera); }

  /* ---------- Centre lines that show how the stack drops together ---------- */

  buildDropLines() {
    const make = () => { const l = new LineSegments(new BufferGeometry(), new LineDashedMaterial({ color: '#aeb4ba', transparent: true, opacity: 0, dashSize: 1.5, gapSize: 0.6 })); l.frustumCulled = false; this.root.add(l); return l; };
    this.lines = make(); this.cageLines = make();
    const set = (line, pts) => { const p = []; for (const [x, y] of pts) p.push(x, y, -0.5, x, y, 0.5); line.geometry.setAttribute('position', new Float32BufferAttribute(p, 3)); };
    set(this.lines, [[0, 0], TOURBILLON, BARREL_1, BARREL_2, THIRD, [17.25, 7.6], [-17.25, 7.6], [14, -13], [-14, -13]]);
    set(this.cageLines, [[0, 0], [4.1, 2.4], [-4.1, 2.4]].map(([x, y]) => [x + TOURBILLON[0], y + TOURBILLON[1]]));
  }
  updateDropLines() {
    const go = (line, amount, half, mid) => {
      line.visible = amount > 0.02; line.material.opacity = amount * 0.5; if (!line.visible) return;
      const p = line.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, mid + (i % 2 ? half : -half) * amount); p.needsUpdate = true; line.computeLineDistances();
    };
    go(this.lines, this.mode === 'exploded' ? this.explode : 0, 44, -1); go(this.cageLines, this.mode === 'cage' ? this.cageExplode : 0, 17, -0.6);
    this.cageLines.material.dashSize = 0.7; this.cageLines.material.gapSize = 0.3;
  }

  /** Project a point from a layer to CSS pixels. */
  project(layer, local, out = new Vector3()) {
    out.set(local[0], local[1], local[2]); layer.group.localToWorld(out); return this.projectWorld(out);
  }
  projectWorld(out) {
    out.project(this.camera);
    return [(out.x * 0.5 + 0.5) * this.size.w, (-out.y * 0.5 + 0.5) * this.size.h, out.z];
  }
}

/** How much of each covering part stays visible in the X ray. */
const GLASSY = {
  Dial: 0.05, Bezel: 0.06, 'Case band': 0.05, Caseback: 0.06, 'Caseback screws': 0.08, Slate: 0.02, Bridges: 0.07, Mainplate: 0.07, 'Rear bridge': 0.07, Crown: 0.12,
};
