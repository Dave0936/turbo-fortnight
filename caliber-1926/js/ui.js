/**
 * The workbench: binds the control panel, crown, telemetry and scope to the simulation and studio.
 * It holds no physics. Every value shown is read back from the simulation.
 */
import { TAU, DEG, RESERVE_HOURS, LIFT_ANGLE, NOMINAL_AMPLITUDE } from './kinematics.js';
import { MODE_VIEW } from './studio.js';
import { CLEARANCES } from './overlay.js';

export const $ = (s, root = document) => root.querySelector(s);
export const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const CAMERA_MODE = { beauty: 'assembled', front: 'assembled', macro: 'assembled', rear: 'caseback', stack: 'exploded', ortho: 'exploded', cage: 'cage', beat: 'cage' };
const two = (n) => String(Math.floor(n)).padStart(2, '0');

/** Hours and minutes from the hands, seconds from the cage, which is the seconds hand. */
export function watchTime(sim) {
  const m = ((sim.minutes % 720) + 720) % 720, seconds = (((-sim.angles.cage / TAU) * 60) % 60 + 60) % 60;
  return `${Math.floor(m / 60) || 12}:${two(m % 60)}:${two(seconds)}`;
}

/** Size a canvas to its CSS box at device resolution and return a context scaled to CSS pixels. */
function fit(canvas) {
  const w = canvas.clientWidth, h = canvas.clientHeight, r = Math.min(window.devicePixelRatio || 1, 2);
  if (!w || !h) return null;
  if (canvas.width !== Math.round(w * r) || canvas.height !== Math.round(h * r)) { canvas.width = Math.round(w * r); canvas.height = Math.round(h * r); }
  const g = canvas.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h); return { g, w, h };
}

export class Bench {
  constructor({ studio, sim, tick, analysis }) {
    Object.assign(this, { studio, sim, tick, analysis });
    this.view = 'beauty'; this.explode = 1; this.active = false; this.xray = false; this.drift = false; this.speed = 1; this.stepTo = null;
    this.bindView(); this.bindTime(); this.bindCrown(); this.bindXray(); this.bindTabs();
    this.setCrown('wind');
  }

  /* ---------- View ---------- */

  bindView() {
    for (const i of $$('input[name=mode]')) i.addEventListener('change', () => this.show(MODE_VIEW[i.value]));
    for (const b of $$('[data-cam]')) b.addEventListener('click', () => (b.dataset.cam === 'free' ? this.free(!this.studio.reduced) : this.show(b.dataset.cam)));
    const slider = $('#explode');
    slider.addEventListener('input', () => {
      this.explode = slider.value / 100; $('#explodeOut').textContent = `${slider.value}%`;
      const mode = CAMERA_MODE[this.view];
      if (this.view === 'beat' || (mode !== 'exploded' && mode !== 'cage')) return this.show(mode === 'cage' ? 'cage' : 'stack', { keepSlider: true });
      this.pushExplode();
    });
    $('#zoomIn').addEventListener('click', () => this.studio.zoom(1.25)); $('#zoomOut').addEventListener('click', () => this.studio.zoom(0.8));
  }
  /** Hand the slider value to the studio, or to the camera move in progress. */
  pushExplode() {
    const key = CAMERA_MODE[this.view] === 'cage' ? 'cage' : 'explode', s = this.studio;
    if (s.tween) s.tween[key === 'cage' ? 'cageTo' : 'explodeTo'] = this.explode; else s[key === 'cage' ? 'cageExplode' : 'explode'] = this.explode;
  }
  show(view, { keepSlider = false, seconds } = {}) {
    const mode = CAMERA_MODE[view], spreads = mode === 'exploded' || (mode === 'cage' && view !== 'beat');
    if (spreads && !keepSlider && this.explode < 0.05) this.explode = 1; // an exploded view should arrive exploded
    this.view = view; this.drift = false;
    const amount = spreads ? this.explode : 0, slider = $('#explode');
    slider.value = Math.round(amount * 100); $('#explodeOut').textContent = `${slider.value}%`; $('#explodeRow').classList.toggle('off', !spreads);
    $(`input[name=mode][value=${mode}]`).checked = true; this.markCamera(view);
    if (this.active) this.studio.go(view, { seconds, ...(mode === 'cage' ? { cage: amount, explode: 0 } : { explode: amount, cage: 0 }) });
    this.xrayNotes();
  }
  markCamera(name) { for (const b of $$('[data-cam]')) { const on = b.dataset.cam === name; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } }
  /** Free orbit keeps whatever is on the bench and turns it slowly until a hand takes over. */
  free(drift = false) { this.drift = drift; this.markCamera('free'); }
  enter(seconds) { this.active = true; this.studio.xrayTo = this.xray ? 1 : 0; this.sim.crownMode = this.crownMode; this.show(this.view, { keepSlider: true, seconds }); }
  leave() { this.active = false; this.drift = false; this.studio.xrayTo = 0; this.stepTo = null; this.setCrown('wind'); if (this.sim.reserve < 1) this.sim.wind(12); }

  /* ---------- Time ---------- */

  bindTime() {
    for (const i of $$('input[name=speed]')) i.addEventListener('change', () => { this.speed = Number(i.value); });
    $('#play').addEventListener('click', () => this.togglePlay()); $('#run').addEventListener('click', () => this.togglePlay());
    $('#step').addEventListener('click', () => this.step());
    $('#sound').addEventListener('click', (e) => { const on = this.tick.toggle(); e.currentTarget.setAttribute('aria-pressed', on); e.currentTarget.textContent = on ? 'Sound on' : 'Sound off'; });
  }
  setSpeed(v) { this.speed = v; $(`input[name=speed][value="${v}"]`).checked = true; }
  togglePlay(on = !(this.sim.playing && this.stepTo === null)) { this.stepTo = null; this.sim.playing = on; this.syncPlay(); }
  syncPlay() {
    const on = this.sim.playing && this.stepTo === null, label = on ? 'Pause' : 'Play';
    $('#play').textContent = label; $('#play').setAttribute('aria-pressed', on); $('#run span').textContent = label; $('#run').setAttribute('aria-pressed', on);
  }
  /** Let exactly one tooth through, then hold with the balance at the end of its swing. */
  step() {
    if (this.crownMode === 'set') this.setCrown('wind');
    if (this.sim.reserve <= 0) this.sim.wind(8);
    if (this.sim.amplitude < LIFT_ANGLE) this.sim.amplitude = NOMINAL_AMPLITUDE * 0.95;
    this.stepTo = Math.floor(this.sim.beat) + 1.5; this.sim.playing = true; this.syncPlay();
  }
  /** Slow through the lift, brisk between beats. */
  easedRate() { return Math.abs(this.sim.theta) < LIFT_ANGLE * 0.62 ? 1 / 400 : 1 / 20; }
  rate(story) { return story === 'beat' ? this.easedRate() : this.stepTo !== null ? (this.view === 'beat' ? this.easedRate() : 0.1) : this.active ? this.speed : 1; }

  /* ---------- Crown ---------- */

  bindCrown() {
    for (const i of $$('input[name=crown]')) i.addEventListener('change', () => this.setCrown(i.value));
    const el = $('#crown'); let last = null;
    el.addEventListener('pointerdown', (e) => { last = e.clientX; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', (e) => { if (last === null) return; this.turn((e.clientX - last) / 12); last = e.clientX; });
    for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { last = null; });
    el.addEventListener('keydown', (e) => {
      const n = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key]; if (!n) return;
      e.preventDefault(); this.turn(this.crownMode === 'set' ? (n * TAU) / 34 : n * TAU * 0.375); // a minute, or an hour of reserve
    });
    const r = $('#reserve'); r.addEventListener('input', () => { this.sim.setReserve(Number(r.value)); });
    $('#localTime').addEventListener('click', () => { const d = new Date(), to = (d.getHours() % 12) * 60 + d.getMinutes(), now = ((this.sim.minutes % 720) + 720) % 720; this.setting = { left: ((to - now + 1080) % 720) - 360, t: 0 }; if (this.studio.reduced) { this.sim.turnCrown((this.setting.left / 34) * TAU); this.setting = null; } });
  }
  turn(rad) { this.setting = null; this.sim.turnCrown(rad); }
  setCrown(mode) {
    this.crownMode = this.sim.crownMode = mode; $(`input[name=crown][value=${mode}]`).checked = true; this.setting = null;
    const set = mode === 'set', el = $('#crown'); $('#localTime').hidden = !set; $('#reserveRow').hidden = set;
    $('#crownHint').textContent = set ? 'The balance is stopped. Drag to turn the hands.' : 'Drag right to wind. The click holds every tooth.';
    el.setAttribute('aria-label', set ? 'Turn the crown to set the hands' : 'Turn the crown to wind'); el.setAttribute('aria-valuemax', set ? 719 : RESERVE_HOURS);
  }
  drawCrown() {
    const f = fit($('#crownFace')); if (!f) return; const { g, w, h } = f, n = 44, R = w * 0.62, k = (((this.sim.crownAngle * 12) / R) % (TAU / n));
    for (let i = -n / 4 - 1; i <= n / 4 + 1; i++) {
      const a = (i * TAU) / n + k, b = a + (TAU / n) * 0.62; if (Math.cos(a) < 0.05) continue;
      const x = w / 2 + R * Math.sin(a), x2 = w / 2 + R * Math.sin(b), l = Math.cos(a) ** 1.4;
      g.fillStyle = `rgb(${50 + 150 * l}, ${32 + 104 * l}, ${26 + 84 * l})`; g.fillRect(x, 0, x2 - x, h);
      g.fillStyle = `rgba(255, 226, 200, ${0.55 * l})`; g.fillRect(x, 0, 1.5, h);
    }
  }

  /* ---------- X ray ---------- */

  bindXray() {
    const list = $('#clearances');
    for (const [name, mm] of CLEARANCES) { const row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = name; dd.textContent = `${mm.toFixed(2)} mm`; row.append(dt, dd); list.append(row); }
    $('#xray').addEventListener('change', (e) => this.setXray(e.target.checked));
    for (const i of $$('#xrayParts input')) i.addEventListener('change', () => { this.analysis.show[i.value] = i.checked; this.xrayNotes(); });
  }
  setXray(on) { this.xray = on; $('#xray').checked = on; if (this.active) this.studio.xrayTo = on ? 1 : 0; for (const i of $$('#xrayParts input')) i.disabled = !on; this.xrayNotes(); }
  xrayNotes() {
    $('#clearances').hidden = !(this.xray && this.analysis.show.clearance);
    $('#xrayHint').hidden = !(this.xray && this.view === 'cage' && this.explode > 0.05);
  }

  /* ---------- Phone tabs ---------- */

  bindTabs() { for (const t of $$('[data-tab]')) t.addEventListener('click', () => this.tab(t.dataset.tab)); }
  tab(name) {
    for (const t of $$('[data-tab]')) t.setAttribute('aria-selected', t.dataset.tab === name);
    for (const f of $$('[data-group]')) f.classList.toggle('on', f.dataset.group === name);
  }

  /* ---------- Keeping the bench as it was across a page update ---------- */

  state() { const s = this.sim; return { view: this.view, explode: this.explode, speed: this.speed, xray: this.xray, crown: this.crownMode, playing: s.playing && this.stepTo === null, beat: s.beat, setMinutes: s.setMinutes, reserve: s.reserve }; }
  restore(k) {
    if (!k || !(k.view in CAMERA_MODE)) return;
    Object.assign(this.sim, { beat: k.beat, setMinutes: k.setMinutes, reserve: k.reserve }); this.sim.derive();
    this.explode = k.explode; this.setSpeed(k.speed); this.setXray(k.xray); this.setCrown(k.crown); this.show(k.view, { keepSlider: true }); this.togglePlay(k.playing);
  }

  /* ---------- Every frame ---------- */

  advance(dt) {
    const { sim } = this;
    if (this.stepTo !== null && sim.beat >= this.stepTo) { sim.beat = this.stepTo; sim.playing = false; this.stepTo = null; this.syncPlay(); }
    if (this.setting) {
      const s = this.setting, part = Math.abs(s.left) < 0.02 ? s.left : s.left * Math.min(1, dt * 3.4); s.left -= part; sim.turnCrown((part / 34) * TAU); if (!s.left) this.setting = null;
    }
    if (this.drift && !this.studio.tween) this.studio.orbit.yaw += dt * 0.28;
  }
  /** Text is refreshed ten times a second; the scope and crown on every frame. */
  paint(now) {
    const { sim } = this; this.drawScope(); this.drawCrown();
    if (now - (this.last || 0) < 100) return; this.last = now;
    const t = sim.telemetry;
    $('#tAmp').textContent = Math.round(t.amplitude / DEG); $('#tHz').textContent = t.hz.toFixed(2); $('#tRpm').textContent = t.rpm.toFixed(3); $('#tRes').textContent = t.reserve.toFixed(1);
    $('#tPhase').textContent = sim.playing ? t.phase : 'Paused'; $('#tTime').textContent = watchTime(sim);
    const r = $('#reserve'), v = Math.round(sim.reserve * 2) / 2; if (Number(r.value) !== v) r.value = v; $('#reserveOut').textContent = `${sim.reserve.toFixed(1)} h`;
    const el = $('#crown'), set = this.crownMode === 'set', m = ((sim.minutes % 720) + 720) % 720;
    el.setAttribute('aria-valuenow', set ? Math.floor(m) : Math.round(sim.reserve)); el.setAttribute('aria-valuetext', set ? watchTime(sim).slice(0, -3) : `${sim.reserve.toFixed(1)} hours of reserve`);
  }
  /** One full oscillation. The shaded band is the 52 degree lift, where the balance touches the fork. */
  drawScope() {
    const f = fit($('#scope')); if (!f) return; const { g, w, h } = f, { sim } = this, mid = h / 2, ky = (h / 2 - 5) / (285 * DEG), lift = (LIFT_ANGLE / 2) * ky;
    g.fillStyle = '#2f3a4d'; g.fillRect(0, mid - lift, w, lift * 2);
    g.strokeStyle = '#8fb2f5'; g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath();
    for (let i = 0; i <= 90; i++) { const y = mid - sim.amplitude * Math.sin((i / 90) * TAU) * ky; if (i) g.lineTo((i / 90) * w, y); else g.moveTo(0, y); }
    g.stroke();
    const x = ((sim.beat % 2) / 2) * w; g.beginPath(); g.arc(Math.max(6, Math.min(w - 6, x)), mid - sim.theta * ky, 4.5, 0, TAU); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#181818'; g.stroke();
  }
}
