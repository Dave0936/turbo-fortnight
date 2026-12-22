/** The parts of the page around the canvas: navigation, tagline, gear table, force chart and the plan drawing. */
import { TAU, DEG, TEETH as T, HOURS_PER_BARREL_TURN, RATIO, CAGE_STEP, ESCAPE_STEP, CAGE_PERIOD, trainForces, NOMINAL_AMPLITUDE, ESCAPE_ARBOR, PALLET_ARBOR, ESCAPE_RADIUS, pitchRadius, MODULE } from './kinematics.js';
import { R } from './layout.js';
import { $, $$ } from './ui.js';

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs, parent, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text) e.textContent = text; parent?.append(e); return e; };

/* ---------- Navigation ---------- */

export function bindNav() {
  const nav = $('#nav'), burger = $('.burger'), set = (open) => { nav.classList.toggle('open', open); burger.setAttribute('aria-expanded', open); document.documentElement.style.overflow = open ? 'hidden' : ''; };
  burger.addEventListener('click', () => set(!nav.classList.contains('open')));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('open')) { set(false); burger.focus(); } });
}
export function markNav(id) { for (const a of $$('#nav nav a')) { if (a.hash === `#${id}`) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); } }

/* ---------- Reveals ---------- */

export function bindReveals() {
  const els = $$('.try > h2, .try li, .kin h2, .kin .lead, .kin .scroll, .load, .faq h2, .faq details, .last > *');
  const io = new IntersectionObserver((rows) => { for (const r of rows) if (r.isIntersecting) { r.target.classList.add('in'); io.unobserve(r.target); } }, { rootMargin: '0px 0px -8% 0px' });
  for (const e of els) { e.classList.add('rise'); io.observe(e); }
}
/** Words light one at a time as the line climbs through the middle of the screen. */
export function tagline() {
  const p = $('#tagline'), words = p.textContent.trim().split(/\s+/); p.textContent = '';
  const spans = words.map((w, i) => { const s = document.createElement('span'); s.textContent = w; p.append(s, i < words.length - 1 ? ' ' : ''); if (w.endsWith('.') && i < words.length - 1) p.append(document.createElement('br')); return s; });
  return (H) => { const r = p.getBoundingClientRect(); if (r.top > H || r.bottom < 0) return; const n = ((H * 0.78 - r.top) / (H * 0.5)) * words.length; spans.forEach((s, i) => s.classList.toggle('lit', i < n)); };
}

/* ---------- Gear table ---------- */

const span = (s) => (s >= 3600 ? `${s / 3600} ${s === 3600 ? 'hour' : 'hours'}` : s > 60 ? `${s / 60} minutes` : `${s} seconds`);
const degrees = (r) => { const d = r / DEG; return `${d < 0.01 ? d.toFixed(4) : d < 1 ? Number(d.toFixed(4)) : Math.round(d)}°`; };

export function gearTable(sim) {
  const third = CAGE_PERIOD * RATIO.cagePerThird, centre = third * RATIO.thirdPerCenter;
  const rows = [
    ['Barrel', `${T.barrel} teeth into a pinion of ${T.centerPinion}`, HOURS_PER_BARREL_TURN * 3600, 48, (s) => s.angles.barrel],
    ['Centre wheel', `${T.center} teeth into a pinion of ${T.thirdPinion}`, centre, 40, (s) => s.angles.center],
    ['Third wheel', `${T.third} teeth into the cage pinion of ${T.cagePinion}`, third, 38, (s) => s.angles.third],
    ['Cage', `Escape pinion of ${T.escapePinion} around a fixed wheel of ${T.fixed}`, CAGE_PERIOD, 3, (s) => s.angles.cage],
    ['Escape wheel', `${T.escape} teeth, two beats to each`, CAGE_PERIOD / RATIO.escapePerCage, T.escape, (s) => s.angles.escape, ESCAPE_STEP, 'inside the cage'],
    ['Balance', 'Impulse jewel in the pallet fork', 0.25, 1, (s) => s.theta, 2 * NOMINAL_AMPLITUDE, 'out and back'],
  ];
  const body = $('#gears tbody'), icons = [];
  for (const [name, drive, seconds, teeth, angle, step, note] of rows) {
    const tr = document.createElement('tr'), th = document.createElement('th'), cells = [drive, span(seconds), degrees(step ?? (TAU / seconds) / 8)].map((t) => { const td = document.createElement('td'); td.textContent = t; return td; });
    th.scope = 'row'; const s = svg('svg', { viewBox: '-20 -20 40 40', 'aria-hidden': 'true' }, th), g = svg('g', { fill: 'none', stroke: '#224488' }, s);
    if (name === 'Cage') { svg('circle', { r: 17, 'stroke-width': 1.6 }, g); for (let i = 0; i < 3; i++) svg('line', { x2: 17 * Math.sin((i * TAU) / 3), y2: -17 * Math.cos((i * TAU) / 3), 'stroke-width': 2.4 }, g); }
    else if (name === 'Balance') { svg('circle', { r: 16, 'stroke-width': 3 }, g); svg('line', { y1: -15, y2: 15, 'stroke-width': 2 }, g); svg('circle', { cy: -6, r: 1.8, fill: '#C71585', stroke: 'none' }, g); }
    else { const c = TAU * 17.2; svg('circle', { r: 17.2, 'stroke-width': 3.6, 'stroke-dasharray': `${(c / teeth) * 0.42} ${(c / teeth) * 0.58}` }, g); svg('circle', { r: 14.6, 'stroke-width': 1.8 }, g); for (let i = 0; i < 5; i++) svg('line', { x2: 14 * Math.sin((i * TAU) / 5), y2: -14 * Math.cos((i * TAU) / 5), 'stroke-width': 1.6 }, g); }
    svg('circle', { r: 2.4, fill: '#224488', stroke: 'none' }, g); th.append(name);
    if (note) { const n = document.createElement('small'); n.textContent = ` ${note}`; cells[1].append(n); }
    tr.append(th, ...cells); body.append(tr); icons.push([g, angle]);
  }
  return () => { for (const [g, angle] of icons) g.setAttribute('transform', `rotate(${((-angle(sim) / DEG) % 360).toFixed(3)})`); };
}

/* ---------- Tooth force, on a log axis from 0.1 mN to 10 N ---------- */

export const newtons = (v) => (v <= 0 ? '0 N' : v >= 0.1 ? `${v.toFixed(2)} N` : `${(v * 1000).toFixed(v < 0.01 ? 2 : 1)} mN`);
export function forceChart(sim) {
  const host = $('#load'), at = (v) => `${Math.max(0, Math.min(100, ((Math.log10(Math.max(v, 1e-9)) + 4) / 5) * 100)).toFixed(2)}%`;
  const names = { barrel: 'Barrel to centre pinion', center: 'Centre wheel to third pinion', third: 'Third wheel to cage pinion', fixed: 'Escape pinion on fixed wheel', escape: 'Escape tooth on pallet stone' };
  const rows = Object.entries(names).map(([key, name]) => {
    const row = document.createElement('div'), label = document.createElement('span'), plot = document.createElement('div'), dot = document.createElement('i'), value = document.createElement('b');
    row.className = 'row'; label.textContent = name; plot.append(dot); row.append(label, plot, value); host.append(row); return { key, dot, value };
  });
  const axis = document.createElement('div'), ticks = document.createElement('div'); axis.className = 'row axis'; axis.setAttribute('aria-hidden', 'true');
  for (const [v, t] of [[1e-3, '1 mN'], [1e-2, '10 mN'], [0.1, '100 mN'], [1, '1 N']]) { const e = document.createElement('em'); e.textContent = t; e.style.left = at(v); ticks.append(e); }
  axis.append(document.createElement('span'), ticks, document.createElement('b')); host.append(axis);
  return () => { const f = trainForces(sim.reserve).force; for (const r of rows) { r.dot.style.left = at(f[r.key]); r.value.textContent = newtons(f[r.key]); } };
}

/* ---------- Plan drawing behind the exploded cage ---------- */

/** Drawn at true scale from the layout, centred on the free part of the stage. */
export function blueprint(W, H, inset) {
  const el = $('#blueprint'); el.removeAttribute('viewBox'); el.replaceChildren();
  const w = W - inset.l - inset.r, h = H - inset.t - inset.b, cx = inset.l + w / 2, cy = inset.t + h / 2, S = Math.min(w, h) / 11.6;
  const grid = svg('g', { class: 'grid' }, el); for (let x = cx % (S * 2); x < W; x += S * 2) svg('line', { x1: x, x2: x, y1: 0, y2: H }, grid); for (let y = cy % (S * 2); y < H; y += S * 2) svg('line', { y1: y, y2: y, x1: 0, x2: W }, grid);
  const g = svg('g', { transform: `translate(${cx} ${cy})` }, el), c = (r, x = 0, y = 0, cls = '') => svg('circle', { r: r * S, cx: x * S, cy: -y * S, class: cls }, g);
  c(R.dialAperture, 0, 0, 'dash'); c(R.cage); c(R.balanceRim); c(R.balanceRim - 0.35); c(pitchRadius(T.fixed, MODULE.fixed), 0, 0, 'dash'); c(ESCAPE_RADIUS, ...ESCAPE_ARBOR); c(0.3, ...PALLET_ARBOR); c(0.3);
  for (let i = 0; i < 3; i++) { const a = (i * TAU) / 3 + TAU / 12; svg('line', { x1: Math.cos(a) * 0.3 * S, y1: -Math.sin(a) * 0.3 * S, x2: Math.cos(a) * R.cage * S, y2: -Math.sin(a) * R.cage * S }, g); }
  const far = R.dialAperture * S + 40; svg('line', { x1: -far, x2: far, class: 'dash' }, g); svg('line', { y1: -far, y2: far, class: 'dash' }, g);
  if (W < 900) return;
  const x = 16, b = 14; [[`Cage ⌀ ${(R.cage * 2).toFixed(1)} mm`, x, h / 2 - b - 40], [`Balance ⌀ ${(R.balanceRim * 2).toFixed(1)} mm`, x, h / 2 - b - 20], [`${(CAGE_STEP / DEG).toFixed(2)}° each beat, 480 beats a turn`, x, h / 2 - b]].forEach(([t, px, py]) => svg('text', { x: px - w / 2, y: py }, g, t));
}
