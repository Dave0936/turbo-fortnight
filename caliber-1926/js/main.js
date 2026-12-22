/** Page conductor: builds the watch, follows the scroll, and runs the frame loop. */
import { Studio } from './studio.js';
import { Simulation } from './simulation.js';
import { Labels, labelsFor, Analysis } from './overlay.js';
import { Tick } from './sound.js';
import { Bench, $, $$ } from './ui.js';
import { bindNav, markNav, bindReveals, tagline, gearTable, forceChart, newtons, blueprint } from './page.js';
import { jewels } from './components/parts.js';
import { TAU, TEETH, trainForces } from './kinematics.js';

const stage = $('#stage'), canvas = $('#watch'), film = $('.film'), body = document.body;
const chapters = $$('.chapter').map((el) => ({ el, view: el.dataset.view, id: el.id, copy: $('.copy', el) }));
const sections = $$('#kinematics, #questions');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const paint = () => new Promise((r) => { let done = false; const go = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(() => setTimeout(go)); setTimeout(go, 120); });

bindNav(); bindReveals();
const lightWords = tagline(), sim = new Simulation(), spin = gearTable(sim), drawForces = forceChart(sim);
drawForces();

let studio, bench, labels, forces, analysis, tick, W = 0, H = 0, active = null;
const firstBeat = Math.floor(sim.beat);

/* ---------- Layout ---------- */

const narrow = () => W < 900;
/** Free space for the watch in each chapter, in pixels from each edge. */
function insets(ch) {
  if (ch.view === 'bench') {
    const p = $('#panel'), t = $('#telemetry');
    return narrow() ? { l: 0, r: 0, t: t.offsetTop + t.offsetHeight, b: p.offsetHeight + 12 } : { l: 0, r: p.offsetWidth + 24, t: 84, b: t.offsetHeight + 28 };
  }
  const kids = [...ch.copy.children].map((k) => k.getBoundingClientRect());
  if (narrow()) return { l: 0, r: 0, t: 72, b: kids.at(-1).bottom - kids[0].top + 88 };
  const right = Math.max(...kids.map((k) => k.right));
  return ch.view === 'beauty' ? { l: W * 0.4, r: 0, t: 40, b: 0 } : { l: right + 16, r: 16, t: 84, b: 24 };
}
/** Edges where the picture gives way to text. Only close ups and phones need it. */
function clearGround(c) {
  const small = narrow(), text = c.view !== 'bench';
  canvas.style.setProperty('--cut-b', small && text ? `${Math.max(0, c.insets.b - 90)}px` : '-160px');
  canvas.style.setProperty('--cut-l', !small && c.view === 'beat' ? `${c.insets.l - 70}px` : '-160px');
}
function measure() {
  W = stage.clientWidth; H = stage.clientHeight; studio?.resize(W, H);
  for (const c of chapters) c.insets = insets(c);
  (narrow() ? $('[data-group=xray]') : $('.desk')).append($('#clearances')); // the readout sits beside the watch when there is room
  if (active) { studio.insetsTo = { ...active.insets }; clearGround(active); drawPlan(); }
}
const drawPlan = () => blueprint(W, H, active.view === 'cage' || active.view === 'bench' ? active.insets : chapters.find((c) => c.view === 'cage').insets);

/* ---------- Scroll ---------- */

const amount = (r, h) => smooth(((H * 0.4 - r.top) / (h - H + H * 0.4)) * 1.55); // spreads early, then holds
function follow() {
  const rects = chapters.map((c) => c.el.getBoundingClientRect());
  let now = chapters[0]; chapters.forEach((c, i) => { if (rects[i].top < H * 0.5) now = c; });
  const i = chapters.indexOf(now), spread = now.view === 'stack' || now.view === 'cage' ? amount(rects[i], rects[i].height) : 0;
  if (now !== active) {
    const first = !active; if (active?.view === 'bench') bench.leave();
    active = now; studio.insetsTo = { ...now.insets }; if (first) Object.assign(studio.insets, now.insets);
    body.classList.toggle('in-bench', now.view === 'bench'); clearGround(now); drawPlan();
    if (now.view === 'bench') bench.enter(first ? 0.01 : undefined);
    else studio.go(now.view, { instant: first, explode: now.view === 'stack' ? spread : 0, cage: now.view === 'cage' ? spread : 0 });
  }
  if (now.view === 'stack') { if (studio.tween) studio.tween.explodeTo = spread; else studio.explode = spread; }
  if (now.view === 'cage') { if (studio.tween) studio.tween.cageTo = spread; else studio.cageExplode = spread; }
  chapters.forEach((c, n) => { if (c.copy) { const r = rects[n]; c.copy.style.opacity = Math.min(n ? smooth(1.15 - r.top / (H * 0.7)) : 1, smooth((r.bottom - H * 0.3) / (H * 0.5))).toFixed(3); } });
  let id = active.view === 'bench' || active.view === 'beauty' ? '' : active.id; for (const s of sections) if (s.getBoundingClientRect().top < H * 0.5) id = s.id;
  if (film.getBoundingClientRect().bottom < H * 0.5 && !sections.some((s) => s.id === id)) id = '';
  if (id !== follow.id) markNav(follow.id = id);
}

/* ---------- Hands on the watch ---------- */

function bindCanvas() {
  const held = new Map(); let pinch = 0;
  const gap = () => { const [a, b] = [...held.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  canvas.addEventListener('pointerdown', (e) => { held.set(e.pointerId, { x: e.clientX, y: e.clientY }); canvas.setPointerCapture(e.pointerId); if (held.size === 2) pinch = gap(); });
  canvas.addEventListener('pointermove', (e) => {
    const p = held.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (held.size === 1) { if (dx || dy) { studio.drag(dx, dy); if (bench.active) bench.free(); } } else if (held.size === 2) { const d = gap(); if (pinch) studio.zoom(d / pinch); pinch = d; }
  });
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, (e) => { held.delete(e.pointerId); pinch = 0; if (!held.size) studio.release(); });
  canvas.addEventListener('wheel', (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); studio.zoom(Math.exp(-e.deltaY * 0.004)); }, { passive: false });
  canvas.addEventListener('keydown', (e) => {
    const m = { ArrowLeft: [-28, 0], ArrowRight: [28, 0], ArrowUp: [0, -28], ArrowDown: [0, 28] }[e.key];
    if (m) { studio.drag(...m); studio.release(); if (bench.active) bench.free(); } else if (e.key === '+' || e.key === '=') studio.zoom(1.2); else if (e.key === '-') studio.zoom(1 / 1.2); else return;
    e.preventDefault();
  });
}
/** Guided starts further down the page. */
function bindTries() {
  const jump = () => { $('#bench').scrollIntoView({ behavior: 'instant' }); follow(); };
  const run = {
    tooth() { bench.setXray(false); bench.tab('time'); bench.show('beat'); setTimeout(() => bench.step(), calm.matches ? 300 : 1900); },
    set() { bench.setXray(false); bench.setSpeed(1); bench.tab('crown'); bench.show('front'); sim.playing = true; bench.syncPlay(); setTimeout(() => bench.setCrown('set'), calm.matches ? 300 : 1900); },
    wind() { bench.setXray(false); bench.setSpeed(1); bench.tab('crown'); bench.setCrown('wind'); sim.setReserve(0); sim.playing = true; bench.syncPlay(); bench.show('rear'); $('#crown').focus({ preventScroll: true }); },
  };
  for (const b of $$('[data-try]')) b.addEventListener('click', () => { jump(); run[b.dataset.try](); });
}

/* ---------- Labels ---------- */

function drawTags() {
  const view = studio.view, small = narrow(), xray = studio.xray > 0.3 && analysis.show.forces, list = xray ? analysis.tags() : [];
  if (list.length) forces.set(list, `${view} ${list.map((t) => t.key)}`);
  forces.update(list.length > 0 && !studio.tween);
  if (list.length) { const f = trainForces(sim.reserve).force; for (const i of forces.items) { const t = newtons(f[i.key]), b = i.el.firstChild; if (b.textContent !== t) b.textContent = t; } }
  const apart = view === 'stack' || view === 'ortho' ? studio.explode > 0.62 : view === 'cage' ? studio.cageExplode > 0.62 : view === 'beat' && !studio.tween;
  const wanted = apart && !list.length && !(small && view !== 'cage' && view !== 'beat');
  if (wanted) labels.set(labelsFor(studio, view), view); labels.update(wanted && labels.key === view);
}
function ending() {
  const [title, note] = sim.reserve <= 0 ? ['It has run down', 'Wind it and it will start again.'] : sim.hacked ? ['You left the crown out', 'Push it in and the balance starts again.'] : !sim.playing ? ['You left it paused', 'Press play and it picks up from the same beat.'] : ['It is still running', ''];
  $('#lastTitle').textContent = title; $('#lastNote').textContent = note; $('#lastReserve').textContent = sim.reserve.toFixed(1);
}

/* ---------- Frame ---------- */

let last = 0, slowText = 0, clicked = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const gone = Math.max(0, (now - last) / 1000), dt = Math.min(gone, 0.05); last = now;
  follow(); lightWords(H);
  const story = active.view === 'bench' ? null : active.view; sim.speed = bench.rate(story);
  sim.step(sim.speed < 1 || bench.stepTo !== null ? dt : gone); // a hidden tab catches up, as a watch in a drawer would
  bench.advance(dt);
  if (tick.on) { if (sim.ticks > 0 && sim.ticks < 4) tick.beat(Math.floor(sim.beat) % 2, sim.speed); const teeth = Math.floor((sim.arbor / TAU) * TEETH.ratchet); if (teeth !== clicked && sim.winding) tick.click(); clicked = teeth; }
  const seen = film.getBoundingClientRect().bottom > 0;
  if (seen) {
    studio.update(sim, dt); analysis.update(sim, sim.clock); studio.render(); if (gone < 2) studio.tune(gone);
    drawTags(); body.classList.toggle('show-blueprint', studio.view === 'cage');
    if (active.view === 'bench') bench.paint(now);
    if (active.view === 'beat') for (const li of $$('#phases li')) li.classList.toggle('now', li.dataset.phase === sim.phaseName);
  } else spin();
  if (now - slowText > 250) { slowText = now; $('#beatCount').textContent = (Math.floor(sim.beat) - firstBeat).toLocaleString('en'); if (!seen) { drawForces(); ending(); } }
}

/* ---------- Start ---------- */

async function start() {
  try {
    studio = new Studio(canvas); studio.reduced = calm.matches; calm.addEventListener('change', () => { studio.reduced = calm.matches; });
    await document.fonts.load('500 20px "Geist Variable"'); // the dial is engraved in it
    await studio.build(async (name, part) => { $('#buildText').textContent = name; $('#buildBar').style.width = `${Math.round(part * 100)}%`; await paint(); });
  } catch (error) {
    console.error(error); body.classList.add('failed'); $('#buildText').textContent = 'This browser could not start WebGL, so here is a still picture. Turning on hardware acceleration usually fixes it.'; return;
  }
  $('#jewelCount').textContent = jewels.count;
  analysis = new Analysis(studio); labels = new Labels($('#tags'), studio); forces = new Labels($('#forces'), studio); tick = new Tick(); bench = new Bench({ studio, sim, tick, analysis });
  bindCanvas(); bindTries(); measure();
  const watch = new ResizeObserver(measure); watch.observe(stage); watch.observe($('#panel'));
  if (calm.matches) bench.togglePlay(false);
  const hot = window.claude?.hot; // present when hosted on claude.ai: a republish reloads the page
  hot?.snapshot?.(() => bench.state()); if (hot?.ready) hot.ready((k) => bench.restore(k)); else bench.restore(hot?.data);
  await studio.renderer.compileAsync(studio.scene, studio.camera);
  last = performance.now(); requestAnimationFrame((t) => { last = t; frame(t); body.classList.add('ready'); });
}
start();
export { studio, sim, bench };
