import { ELEMENTS, ECLIPSES, PLACES, COUNTRIES, ZONES, PLANETS, STARS } from './data.js';
import { circumstances, local, obscuration, clock, minSec, percent, axisPoint, distanceKm, bearing, nearestCentre, toDate, sunAltAz, elementsAt } from './eclipse.js';
import { createStage, LUXOR, clamp, smooth, mix, skyDir } from './stage.js';
import { phaseSVG } from './phase.js';
import { chart } from './chart.js';
import { createAudio } from './audio.js';
import { poster } from './poster.js';

const $ = id => document.getElementById(id), root = document.documentElement, body = document.body;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const C = circumstances(LUXOR.lat, LUXOR.lon), S = 1 / 3600, M = 1 / 60;
LUXOR.max = C.max;

// ---------------------------------------------------------------- facts in the text
{
  const d = minSec(C.seconds), cairo = T => clock(T, LUXOR.zone, false);
  let g0, g1; for (let T = -2; T < 2.2; T += 1 / 600) if (axisPoint(T)) { g0 ??= T; g1 = T; }
  const f = { dur: `${d.m} minutes ${+d.s} seconds`, durshort: d.text, c1: cairo(C.c1), c4: cairo(C.c4), count: ECLIPSES.length, g0: clock(g0, 'UTC', false), g1: clock(g1, 'UTC', false) };
  for (const e of document.querySelectorAll('[data-f]')) e.textContent = f[e.dataset.f];
}

let stage = null;
try { stage = createStage($('stage')); } catch (e) { console.error(e); }
if (!stage) root.classList.add('no-gl');
$('stage').addEventListener('webglcontextlost', () => dropStage('The graphics context was lost.'));

// ---------------------------------------------------------------- the director
// Each key pins a moment and a camera to a point in the scroll.
const when = x => { let a = C.c1, b = C.c2; for (let i = 0; i < 40; i++) { const m = (a + b) / 2, l = local(LUXOR.lat, LUXOR.lon, m); if (obscuration(l.sep, l.k) < x) a = m; else b = m; } return a; };
const KEYS = [
  // [section, fraction of its height, T, sun radius, wide, ground, filter, dim]
  ['b-hero', .0, C.c1 - 6 * M, .37, 0, 0, 1], ['b-hero', .45, C.c1 - 4 * M, .37, 0, 0, 1],
  ['b-first', .4, C.c1 + 4 * M, .40, 0, 0, 1], ['b-first', .9, C.c1 + 13 * M, .40, 0, 0, 1],
  ['b-thirds', .55, when(.67), .40, 0, 0, 1],
  ['b-look', .04, when(.68), .40, 0, 0, 1], ['b-look', .25, when(.70), .40, 0, 1, 0], ['b-look', .82, when(.86), .40, 0, 1, 0], ['b-look', .98, when(.93), .40, 0, 0, 1],
  ['b-wrong', .45, C.c2 - 78 * S, .40, 0, 0, 1], ['b-wrong', .8, C.c2 - 44 * S, .40, 0, 0, 1],
  ['b-ring', .12, C.c2 - 17 * S, .41, 0, 0, 0], ['b-ring', .34, C.c2 - 4.5 * S, .42, 0, 0, 0], ['b-ring', .56, C.c2 - .6 * S, .42, 0, 0, 0], ['b-ring', .72, C.c2 + 1.5 * S, .42, 0, 0, 0], ['b-ring', .95, C.c2 + 13 * S, .44, 0, 0, 0],
  ['b-total', .35, C.c2 + 45 * S, .46, 0, 0, 0], ['b-total', .8, C.c2 + 80 * S, .46, 0, 0, 0],
  ['b-wide', .28, C.c2 + 112 * S, 'W', 1, 0, 0], ['b-wide', .72, C.c3 - 75 * S, 'W', 1, 0, 0], ['b-wide', .97, C.c3 - 38 * S, .44, 0, 0, 0],
  ['b-end', .28, C.c3 - 12 * S, .42, 0, 0, 0], ['b-end', .5, C.c3 - .8 * S, .42, 0, 0, 0], ['b-end', .62, C.c3 + 1.2 * S, .42, 0, 0, 0], ['b-end', .8, C.c3 + 9 * S, .42, 0, 0, 0], ['b-end', .97, C.c3 + 60 * S, .41, 0, 0, 1],
  ['b-back', .5, C.c3 + 44 * M, .38, 0, 0, 1], ['b-back', .84, C.c4 - 3 * M, .37, 0, 0, 1], ['b-back', 1.0, C.c4 + 2 * M, .37, 0, 0, 1, 0],
];
// [section, fraction, T, camera lat, lon, distance, zoom, path visible]
const GKEYS = [
  ['s-land', .1, -1.62, 26, -34, 4.4, 2.9, 0], ['s-land', .45, -1.5, 29, -26, 4.2, 3.3, 1], ['s-land', .85, -1.22, 32, -8, 3.8, 3.7, 1],
  ['s-fast', .4, -.05, 25, 29, 3.2, 3.75, 1], ['s-fast', .7, .15, 24, 34, 3.2, 3.75, 1],
  ['s-ten', .45, 1.0, 14, 46, 3.6, 3.7, 1], ['s-ten', .85, 1.75, 8, 58, 4.2, 3.3, 1],
];
const WIDE = .2626 * 9 / 90; // the Sun is drawn nine times too big in the all-sky view, whose radius is 90 degrees
let W = 0, H = 0, asp = 1, side = true, keys = [], gkeys = [], copies = [], marks = {};
function measure() {
  W = innerWidth; H = innerHeight; asp = W / H; side = asp > 1.05;
  const top = el => el.getBoundingClientRect().top + scrollY;
  const place = k => { const e = $(k[0]); return top(e) + k[1] * e.offsetHeight; };
  // On an upright screen the text rests at the bottom, so everything drawn is sized to the room above it.
  const m = Math.min(W, H) / 2, gap = side ? 0 : parseFloat(getComputedStyle($('b-first').firstElementChild).bottom), rests = {};
  const rest = id => rests[id] ??= id === 'b-hero' ? top($('b-hero').querySelector('h1')) : H - gap - $(id).firstElementChild.offsetHeight;
  copies = side ? [] : [...document.querySelectorAll('.beat:not(.hero) .copy')].map(e => ({ e, rest: H - gap - e.offsetHeight })); if (side) document.querySelectorAll('.beat .copy').forEach(e => { e.style.opacity = ''; });
  const fit = k => {
    if (side) return k[3] === 'W' ? { R: WIDE * .80, cx: asp - 1, cy: .015 } : { R: k[3], cx: asp * .48, cy: .02 };
    const room = rest(k[0]);
    if (k[3] === 'W') { const r = clamp((room - 112) / 2 / m, .5, .82); return { R: WIDE * r, cx: 0, cy: (H / 2 - 78) / m - r }; }
    const lens = k[6] ? 1.36 : 1.06;
    return { R: Math.min(k[3] * 1.22, (room - 20) / 2 / lens / m), cx: 0, cy: (H / 2 - Math.min(H * .265, (room + 20) / 2)) / m };
  };
  keys = KEYS.map(k => ({ y: place(k), T: k[2], ...fit(k), wide: k[4], ground: k[5], lens: k[6], dim: k[7] ?? 1 }));
  gkeys = GKEYS.map(k => ({ y: place(k), T: k[2], lat: k[3], lon: k[4], dist: k[5], zoom: side ? k[6] : Math.min(k[6] * .92, (rest(k[0]) - 18 - H * .265) / m * Math.sqrt(k[5] ** 2 - 1)), path: k[7] }));
  marks = { shadow: top($('shadow')), place: top($('place')), fit: top($('fit')), coda: top($('coda')), end: root.scrollHeight };
  if (stage) scale();
  $('ticks')?.remove();
}
const span = (list, y) => { let i = 0; while (i < list.length - 1 && list[i + 1].y <= y) i++; const a = list[i], b = list[Math.min(i + 1, list.length - 1)], t = a === b ? 0 : clamp((y - a.y) / (b.y - a.y)); return [a, b, t, t * t * (3 - 2 * t)]; };
const centre = () => side ? [asp * .48, .02] : [0, H * .235 / (Math.min(W, H) / 2)];

function skyState(y) {
  const [a, b, t, e] = span(keys, y), wide = mix(a.wide, b.wide, e);
  return { T: mix(a.T, b.T, t), R: Math.exp(mix(Math.log(a.R), Math.log(b.R), e)), wide, ground: mix(a.ground, b.ground, e), lensOn: mix(a.lens, b.lens, smooth(.2, .8, t)), dim: mix(a.dim, b.dim, t), cx: mix(a.cx, b.cx, e), cy: mix(a.cy, b.cy, e) };
}

// ---------------------------------------------------------------- resolution follows the frame rate
let q = 1, slow = 0, fast = 0;
function scale() { const d = Math.min(devicePixelRatio || 1, 2) * q; stage.size(Math.round(W * d), Math.round(H * d)); }
function pace(ms) {
  if (ms > 200) return;
  if (ms > 24) { fast = 0; if (++slow > 14 && q > .4) { q = Math.max(.4, q * .82); slow = 0; scale(); } }
  else { slow = Math.max(0, slow - 1); if (ms < 12 && ++fast > 240 && q < 1) { q = Math.min(1, q * 1.1); fast = 0; scale(); } }
}

// ---------------------------------------------------------------- labels over the canvas
const labels = $('labels'), tag = (cls, text) => { const s = document.createElement('span'); s.className = cls; s.textContent = text; labels.append(s); return s; };
const skyTags = [
  ...PLANETS.filter(p => p.alt > 5).map(p => ({ d: skyDir(p.az, p.alt), e: tag('sky', p.name), dx: p.name === 'Venus' ? 14 : p.name === 'Jupiter' ? 13 : 12, dy: p.name === 'Venus' ? -22 : 6 })),
  ...STARS.filter(s => ['Sirius', 'Capella', 'Regulus', 'Betelgeuse', 'Rigel', 'Arcturus', 'Procyon'].includes(s[4])).map(s => ({ d: skyDir(s[0], s[1]), e: tag('sky', s[4]), dx: 11, dy: 5, left: s[4] === 'Regulus', minor: s[4] !== 'Sirius' })),
  ...[['North', 0], ['East', 90], ['South', 180], ['West', 270]].map(([n, az]) => ({ d: skyDir(az, -4.5), e: tag('rim', n), rim: true })),
];
const cityTags = ['Luxor', 'Tangier', 'Jeddah', 'Sfax', 'Sana\u2019a', 'Benghazi', 'Bosaso', 'Oran'].map(n => { const p = PLACES.find(q => q[0] === n); return { lat: p[3], lon: p[4], e: tag(n === 'Tangier' ? 'city flip' : 'city', n), name: n }; });
const youTag = { e: tag('city on', ''), lat: 0, lon: 0 };
const shadowTag = tag('spot', '');
const put = (s, x, y, a) => { s.style.opacity = a.toFixed(2); if (a > .01) s.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; };
const toPx = ([x, y]) => { const m = Math.min(W, H) / 2; return [W / 2 + x * m, H / 2 - y * m]; };
const hideAll = list => list.forEach(l => { if (l.e.style.opacity !== '0') l.e.style.opacity = '0'; });

function placeSkyTags(v, s) {
  const a = smooth(.75, 1, s.wide) * v.cor;
  for (const l of skyTags) {
    const [x, y] = toPx(v.project(l.d)); if (l.minor && (!side || H < 520)) { put(l.e, 0, 0, 0); continue; }
    if (l.rim) put(l.e, x - l.e.offsetWidth / 2, y - 7, a * .85); else put(l.e, l.left ? x - l.dx - l.e.offsetWidth : x + l.dx, y - l.dy - (l.left ? 9 : 0), a);
  }
}

// ---------------------------------------------------------------- the filter you hold
const lens = { x: -2, y: .8, vx: 0, vy: 0, px: 0, py: 0, seen: -1e9 };
addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const m = Math.min(W, H) / 2; lens.px = (e.clientX - W / 2) / m; lens.py = (H / 2 - e.clientY) / m; lens.seen = performance.now(); }, { passive: true });
function moveLens(sun, R, dt, now) {
  const held = now - lens.seen < 2600, tx = held ? lens.px : sun[0], ty = held ? lens.py : sun[1], k = held ? 95 : 26, c = held ? 17 : 9.5;
  if (calm && !held) { lens.x = tx; lens.y = ty; } else for (let i = 0, h = Math.min(dt, .05) / 4; i < 4; i++) { lens.vx += ((tx - lens.x) * k - lens.vx * c) * h; lens.vy += ((ty - lens.y) * k - lens.vy * c) * h; lens.x += lens.vx * h; lens.y += lens.vy * h; }
  return [lens.x, lens.y, R * 1.28];
}

// ---------------------------------------------------------------- instrument strip
const hud = $('hud'), hudTo = T => clamp((T - C.c1) / (C.c4 - C.c1));
$('bar').style.left = hudTo(C.c2) * 100 + '%'; $('bar').style.width = (hudTo(C.c3) - hudTo(C.c2)) * 100 + '%';
let lastHud = '';
function drawHud(T, v) {
  const t = clock(T, LUXOR.zone), cov = obscuration(v.l.sep, v.l.k), p = cov >= 1 ? 100 : Math.min(99.9, cov * 100), txt = p >= 99 && p < 100 ? p.toFixed(1) + '%' : Math.floor(p) + '%';
  if (t + txt === lastHud) return; lastHud = t + txt;
  $('clock').textContent = t; $('pct').textContent = txt;
  $('phase').style.left = hudTo(T) * 100 + '%'; $('phase').innerHTML = `<circle r="14.5" fill="#090a17"/>` + phaseSVG(v.l, 10);
}

// ---------------------------------------------------------------- your place
const all = PLACES.map(p => ({ name: p[0], arabic: p[1], country: COUNTRIES[p[2]], lat: p[3], lon: p[4], zone: ZONES[p[5]] }));
const label = p => p.name === p.country ? p.name : `${p.name}, ${p.country}`;
const zoneName = z => { if (z === 'UTC') return 'UTC'; try { return new Intl.DateTimeFormat('en-GB', { timeZone: z, timeZoneName: 'long' }).formatToParts(toDate(0)).find(x => x.type === 'timeZoneName').value; } catch { return z; } };
let you = null, yc = null;
const G = { T: .09, lat: 22, lon: 30, dist: 3.4, zoom: 3.3, cx: 0, cy: 0, path: 1, dim: 1, vx: 0, vy: 0, user: false };
const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const round = km => km < 30 ? Math.round(km) : km < 1000 ? Math.round(km / 5) * 5 : Math.round(km / 50) * 50;

function choose(p, fly = true) {
  you = { ...p, zoneName: zoneName(p.zone) }; yc = circumstances(p.lat, p.lon);
  const out = $('result'), add = (t, cls, text) => { const e = document.createElement(t); if (cls) e.className = cls; e.textContent = text; out.append(e); return e; };
  out.replaceChildren();
  const n = add('div', 'name', label(p)); if (p.arabic) { const a = document.createElement('span'); a.lang = 'ar'; a.dir = 'rtl'; a.textContent = p.arabic; n.append(a); }
  const near = yc.total ? null : nearestCentre(p), t = T => clock(T, p.zone, false);
  if (yc.total) {
    const s = minSec(yc.seconds), best = yc.seconds > 370;
    add('div', 'big', s.m ? s.text : `${+s.s} seconds`);
    add('p', '', `of total darkness, starting at ${clock(yc.c2, p.zone)}. The Sun will be ${Math.round(yc.sun.alt)}° up, in the ${COMPASS[Math.round(yc.sun.az / 45) % 8]}. ${best ? 'Nowhere gets much more than this.' : yc.seconds < 150 ? 'You are near the edge of the path. Move towards its middle and it lasts longer.' : 'Stay where you are.'}`);
  } else if (yc.seen) {
    const pc = percent(yc.covered);
    add('div', 'big no', `${pc}% covered`);
    add('p', '', `${+pc > 90 ? `Even at ${pc}% the day only dims. The corona never shows, and the filter stays on throughout.` : 'A partial eclipse. It won’t get dark, and the filter stays on.'} The path of totality passes ${round(near.km).toLocaleString('en-GB')} km to the ${COMPASS[Math.round(bearing(p, near) / 45) % 8]}.`);
  } else {
    add('div', 'big no', 'Nothing');
    add('p', '', `The Moon’s shadow misses you, or the Sun is down when it happens. The nearest totality is ${round(near.km).toLocaleString('en-GB')} km to the ${COMPASS[Math.round(bearing(p, near) / 45) % 8]}.`);
  }
  if (yc.seen) {
    const ul = document.createElement('ol'); ul.className = 'phases';
    ul.innerHTML = [['First bite', yc.c1], ['Dark', yc.total ? yc.c2 + 1 / 3600 : null], ['Deepest', yc.max], ['Light', yc.total ? yc.c3 - 1 / 3600 : null], ['Last bite', yc.c4]].filter(r => r[1] !== null).map(([name, T]) => {
      const l = local(p.lat, p.lon, name === 'First bite' ? T + .06 : name === 'Last bite' ? T - .06 : T), s = sunAltAz(p.lat, p.lon, T);
      return `<li><svg viewBox="-22 -22 44 44" aria-hidden="true">${s.alt < -.6 ? '<path d="M-18 4H18M-12 10H12" stroke="#fff" stroke-width="2" opacity=".5"/>' : phaseSVG(l, 14, s.q * 57.2958)}</svg><b>${t(T)}</b>${s.alt < -.6 ? 'Sun down' : name}</li>`;
    }).join('');
    out.append(ul); add('p', '', `Times are ${you.zoneName}.`).style.fontSize = '16px';
  }
  if (!yc.total) { const b = add('button', 'btn', 'Move me to totality'); b.type = 'button'; b.onclick = () => { const q = nearestCentre(p); let best = null; for (const c of all.slice(0, 20)) { const d = distanceKm(q, c); if (!best || d < best.d) best = { d, c }; } choose(best.d < 350 ? best.c : at(q.lat, q.lon)); }; }
  $('city').value = ''; $('city').placeholder = label(p);
  for (const b of $('chips').children) b.setAttribute('aria-pressed', b.textContent === p.name);
  if (fly) { G.user = true; Object.assign(G, { to: { lat: clamp(p.lat, -70, 70) * .85, lon: p.lon, T: yc.seen ? yc.max : .09 } }); stop(); }
  Object.assign(youTag, { lat: p.lat, lon: p.lon }); youTag.e.textContent = p.name;
  coda();
  try { localStorage.setItem('totality-place', JSON.stringify(p)); } catch {}
}
const at = (lat, lon) => {
  let best = null; for (const c of all) { const d = distanceKm({ lat, lon }, c); if (!best || d < best.d) best = { d, c }; }
  if (best.d < 25) return best.c;
  return { name: `${Math.abs(lat).toFixed(1)}° ${lat < 0 ? 'S' : 'N'}, ${Math.abs(lon).toFixed(1)}° ${lon < 0 ? 'W' : 'E'}`, country: best.d < 600 ? `${round(best.d)} km from ${best.c.name}` : 'far from anywhere', arabic: '', lat, lon, zone: best.d < 300 ? best.c.zone : 'UTC' };
};
{
  $('cities').append(...all.map(p => { const o = document.createElement('option'); o.value = label(p); return o; }));
  const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f\u2019']/g, '').toLowerCase().trim();
  const find = v => { v = plain(v); return v && (all.find(p => plain(label(p)) === v) || all.find(p => plain(p.name) === v)); };
  const go = loose => { const v = $('city').value, p = find(v) || (loose && plain(v).length > 1 && all.find(p => plain(p.name).startsWith(plain(v)))); if (p) { choose(p); $('city').blur(); } };
  $('city').addEventListener('input', () => { if (all.some(p => label(p) === $('city').value)) go(); });
  $('city').addEventListener('change', () => go(true));
  $('city').addEventListener('keydown', e => { if (e.key === 'Enter') go(true); });
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone, home = all.find(p => p.zone === zone);
  const chips = ['Luxor', 'Tarifa', 'Tangier', 'Sfax', 'Mecca'].map(n => all.find(p => p.name === n)); if (home && !chips.includes(home)) chips.push(home);
  $('chips').append(...chips.map(p => { const b = document.createElement('button'); b.type = 'button'; b.textContent = p.name; b.onclick = () => choose(p); return b; }));
}

// ---------------------------------------------------------------- turning the globe
const pad = $('pad'); let drag = null, playing = false;
pad.addEventListener('pointerdown', e => { if (e.target.closest('.time, .zoom')) return; drag = { x: e.clientX, y: e.clientY, moved: 0 }; pad.setPointerCapture(e.pointerId); G.to = null; G.user = true; });
pad.addEventListener('pointermove', e => {
  if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY;
  const k = 57.3 * Math.sqrt(G.dist ** 2 - 1) / G.zoom / (Math.min(W, H) / 2) * .8; G.vx = -dx * k; G.vy = e.pointerType === 'touch' ? 0 : dy * k; G.lon += G.vx; G.lat = clamp(G.lat + G.vy, -80, 80);
});
pad.addEventListener('pointerup', e => {
  if (drag && drag.moved < 8 && stage) { const m = Math.min(W, H) / 2, p = stage.globeView(G).pick((e.clientX - W / 2) / m, (H / 2 - e.clientY) / m); if (p) choose(at(p.lat, p.lon), false); }
  drag = null;
});
pad.addEventListener('pointercancel', () => { drag = null; });
pad.addEventListener('keydown', e => { const d = { ArrowLeft: [0, -6], ArrowRight: [0, 6], ArrowUp: [5, 0], ArrowDown: [-5, 0] }[e.key]; if (!d || e.target !== pad) return; e.preventDefault(); G.to = null; G.user = true; G.lat = clamp(G.lat + d[0], -80, 80); G.lon += d[1]; });
const zoom = f => { G.zoom = clamp(G.zoom * f, 2, 14); G.user = true; }; $('zin').onclick = () => zoom(1.35); $('zout').onclick = () => zoom(1 / 1.35);
const stop = () => { playing = false; $('play').classList.remove('on'); $('play').setAttribute('aria-label', 'Play the shadow’s crossing'); };
$('play').onclick = () => { if (playing) return stop(); playing = true; G.to = G.to && { ...G.to, T: undefined }; if (G.T > 1.9) G.T = -1.7; $('play').classList.add('on'); $('play').setAttribute('aria-label', 'Pause'); };
$('when').addEventListener('input', e => { stop(); if (G.to) G.to.T = undefined; G.T = +e.target.value; G.user = true; });

function globeFrame(y, dt, now) {
  const r = pad.getBoundingClientRect(), m = Math.min(W, H) / 2, px = [(r.left + r.width / 2 - W / 2) / m, (H / 2 - (r.top + r.height * .495)) / m];
  const inPlace = smooth(marks.place - H * .45, marks.place + H * .42, y);
  if (inPlace < .02) G.user = false;
  const [a, b, t, e] = span(gkeys, y), c = centre();
  const auto = { T: mix(a.T, b.T, t), lat: mix(a.lat, b.lat, e), lon: mix(a.lon, b.lon, e), dist: mix(a.dist, b.dist, e), zoom: mix(a.zoom, b.zoom, e), path: mix(a.path, b.path, e) };
  const fitz = Math.min(r.width, r.height) / 2 / m;
  const rest = { T: yc?.seen ? yc.max : .09, lat: 24, lon: you ? clamp(you.lon, -20, 60) * .4 + 12 : 24, dist: 3.4, zoom: 2.62 * fitz, path: 1 };
  if (!G.user) { for (const k in auto) G[k] = mix(auto[k], rest[k], inPlace); }
  else {
    if (G.to) { const f = calm ? 1 : 1 - Math.exp(-dt * 3.4); let dl = ((G.to.lon - G.lon) % 360 + 540) % 360 - 180; G.lon += dl * f; G.lat += (G.to.lat - G.lat) * f; if (G.to.T !== undefined) G.T += (G.to.T - G.T) * f; }
    else if (!drag) { G.lon += G.vx; G.lat = clamp(G.lat + G.vy, -80, 80); G.vx *= .93; G.vy *= .93; }
    G.dist += (3.4 - G.dist) * .1; if (playing) { G.T += dt * .16; if (G.T > 2.3) stop(); }
  }
  if (playing && !G.user) { G.user = true; }
  G.cx = mix(c[0] * (side ? .92 : 1), px[0], inPlace); G.cy = mix(c[1], px[1], inPlace) ;
  if (inPlace > .98) { G.cx = px[0]; G.cy = px[1]; }
  G.dim = smooth(marks.shadow, marks.shadow + H * .4, y); G.time = now / 1000;
  const v = stage.globe(G);
  const on = G.dim * (G.path > .5 ? 1 : 0);
  // Labels go down in order of importance; one that would land on another waits its turn.
  const taken = [], place = (tag, x, y, a) => {
    const w = tag.offsetWidth, h = tag.offsetHeight, hit = a > .01 && (x < 4 || x + w > W - 4 || taken.some(r => x < r[2] + 6 && x + w > r[0] - 18 && y < r[3] + 1 && y + h > r[1] - 1));
    if (a > .01 && !hit) taken.push([x, y, x + w, y + h]);
    put(tag, x, y, hit ? 0 : a);
  };
  { const p = v.project(youTag.lat, youTag.lon), [x, yy] = toPx(p); place(youTag.e, x + 14, yy - 8, you && p[2] > .01 ? smooth(.4, .7, inPlace) : 0); }
  { const s = axisPoint(G.T); if (s && inPlace < .3) {
    const p = v.project(s.lat, s.lon), [x, yy] = toPx(p), kmh = Math.round(speed(G.T) / 10) * 10;
    shadowTag.textContent = `${clock(G.T, 'UTC', false)} UTC` + (kmh ? `, ${kmh.toLocaleString('en-GB')} km/h` : '');
    place(shadowTag, clamp(x - shadowTag.offsetWidth / 2, 6, W - 6 - shadowTag.offsetWidth), yy + (side ? 40 : -52), p[2] > .06 ? on * (1 - inPlace * 3) : 0);
  } else put(shadowTag, 0, 0, 0); }
  for (const l of cityTags) { const p = v.project(l.lat, l.lon), [x, yy] = toPx(p), mine = inPlace > .5 && you && distanceKm(you, l) < 60; place(l.e, l.name === 'Tangier' ? x - 13 - l.e.offsetWidth : x + 13, yy - 8, !mine ? on * .95 * smooth(.1, .25, p[2]) : 0); }
  if (inPlace > .1) { $('when').value = G.T; $('whenout').textContent = clock(G.T, 'UTC', false) + ' UTC'; }
}
const speed = T => { const a = axisPoint(T - .004), b = axisPoint(T + .004); return a && b ? distanceKm(a, b) / .008 : 0; };

// ---------------------------------------------------------------- sit through it
const stay = { on: false, t: 0 }, LEAD = 14;
const CAPS = [[-14, 'The last of the Sun.'], [1, 'You can look now.'], [9, 'The pink edge is the chromosphere. In a few seconds the Moon will cover it.'], [24, ''], [40, 'Those long streamers follow the Sun’s magnetic field, millions of kilometres into space.'], [62, ''], [78, 'Give your eyes a minute. The Moon’s face is lit by daylight bouncing off the Earth.'], [100, ''], [122, 'Turn around. It’s sunset in every direction.'], [142, 'The bright point right beside the Sun is Venus. Mercury is to the right, Jupiter to the left.'], [166, 'Listen to it.'], [180, ''], [222, 'The brighter horizon is where daylight will come from.'], [244, ''], [268, 'Back to the Sun.'], [282, ''], [318, 'One minute left.'], [332, ''], [352, 'Watch the right-hand edge.'], [372, 'When the bead appears, look away.'], [383, 'That’s it. The next one this long is in 2114.']];
function stayState() {
  const s = stay.t, D = C.seconds, w = smooth(108, 142, s) * (1 - smooth(D - 128, D - 98, s)), f = side ? .45 : .60;
  const m = side ? [0, .06] : [0, .12];
  return { T: C.c2 + s * S, R: Math.exp(mix(Math.log(mix(f, f * 1.12, smooth(0, 90, s))), Math.log(WIDE * (side ? .78 : .86)), w)), wide: w, ground: 0, lensOn: 0, dim: 1 - smooth(D + 13, D + 17, s), cx: m[0], cy: mix(m[1], side ? .04 : .3, w) };
}
$('stay').onclick = async () => {
  stay.on = true; stay.t = -LEAD; body.classList.add('staying'); $('stayui').hidden = false; $('leave').focus({ preventScroll: true });
  stay.sound = audio.on; await audio.toggle(true); soundUi();
};
function leave() { if (!stay.on) return; stay.on = false; body.classList.remove('staying'); $('stayui').hidden = true; if (!stay.sound) audio.toggle(false).then(soundUi); setTimeout(() => $('stay').focus({ preventScroll: true }), 80); }
$('leave').onclick = leave; addEventListener('keydown', e => { if (e.key === 'Escape') leave(); });
let capNow = null;
function stayText() {
  const left = Math.floor(C.seconds - Math.max(0, stay.t)), c = CAPS.filter(c => c[0] <= stay.t).pop()?.[1] ?? '';
  $('stayleft').textContent = left > 0 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : '';
  if (c !== capNow) { capNow = c; const e = $('staycap'); e.style.opacity = 0; setTimeout(() => { if (capNow === c) { e.textContent = c; e.style.opacity = c ? 1 : 0; } }, calm ? 0 : 700); }
}

// ---------------------------------------------------------------- sound
const audio = createAudio();
const soundUi = () => { $('sound').setAttribute('aria-pressed', audio.on); $('sound').lastElementChild.textContent = audio.on ? 'Sound on' : 'Sound off'; };
$('sound').onclick = async () => { await audio.toggle(); soundUi(); };

// ---------------------------------------------------------------- the coincidence
{
  const SUN = 695700 / 151828283;
  // a flat corona: three nested petals
  $('d-cor').innerHTML = [[178, 1, .30], [172, .62, .5], [167, .3, 1]].map(([r, a, o]) => {
    const rays = [[-.42, 118, .30], [2.62, 132, .27], [.35, 44, .22], [1.05, 26, .2], [1.62, 20, .13], [2.0, 30, .14], [3.3, 62, .2], [4.0, 34, .2], [4.5, 22, .12], [4.92, 30, .13], [5.35, 24, .14]];
    const p = []; for (let i = 0; i < 360; i++) { const t = i / 360 * Math.PI * 2, v = r + a * Math.max(...rays.map(([c, h, w]) => { const d = Math.abs(((t - c) % 6.28319 + 9.42478) % 6.28319 - 3.14159) / w; return h * Math.exp(-(d ** 1.25) * 1.5); })); p.push((v * Math.cos(t)).toFixed(1) + ' ' + (v * Math.sin(t)).toFixed(1)); }
    return `<path opacity="${o}" d="M${p.join('L')}Z"/>`;
  }).join('');
  const draw = () => {
    const d = +$('dist').value, k = 1737.4 / d / SUN; $('d-moon').setAttribute('r', (150 * k).toFixed(2)); $('d-cor').style.opacity = k > 1.0035 ? 1 : 0;
    $('distout').textContent = `${d.toLocaleString('en-GB')} km away`;
    const pc = Math.abs(k - 1) * 100;
    $('fitout').textContent = pc < .35 ? 'A perfect fit. Totality would last an instant.' : k > 1 ? `Total. The Moon covers the Sun with ${pc < 1 ? 'under 1' : Math.round(pc)}% to spare.` : `Annular. A ring of Sun is left showing, and it never gets dark.`;
  };
  $('dist').addEventListener('input', draw); draw();
}
chart($('chart'), $('table'), $('tip'));

// ---------------------------------------------------------------- last word
function coda() {
  const p = you || { ...all.find(p => p.name === 'Luxor') }, c = yc || C, target = c.total ? c.c2 : c.max;
  const dayNo = ms => { const f = new Intl.DateTimeFormat('en-CA', { timeZone: p.zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(ms); return Date.parse(f) / 864e5; };
  const n = dayNo(toDate(target)) - dayNo(Date.now());
  $('days').textContent = n > 0 ? n : n === 0 ? 'Today' : '';
  $('daysu').textContent = n > 1 ? 'days to get under it' : n === 1 ? 'day to get under it' : n === 0 ? 'Look up.' : 'The next this long is in 2114.';
  const date = new Intl.DateTimeFormat('en-GB', { timeZone: p.zone, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(toDate(target)).replace(',', '');
  $('codawhere').textContent = c.total ? `Totality reaches ${p.name} at ${clock(target, p.zone, false)} on ${date}.` : c.seen ? `${p.name} only gets a partial eclipse. For totality you’ll need to travel.` : `There’s nothing to see from ${p.name}. You’ll need to travel.`;
}
let saver = null; window.claude?.use?.('downloads').then(d => { saver = d; if (!d) $('poster').hidden = true; });
$('poster').onclick = async () => {
  const say = t => { $('saved').textContent = t; }, p = you, name = `totality-2027-${p.name.normalize('NFD').replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase()}.png`;
  say('Printing…');
  try {
    const blob = await poster(stage, p, yc);
    if (saver) await saver.save({ filename: name, data: blob });
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
    say(`Saved a poster for ${p.name}.`);
  } catch (e) { say('The poster wasn’t saved. Try again if you still want it.'); }
};

// ---------------------------------------------------------------- the numbers
{
  const row = (n, c, dp) => `<tr><th scope="row">${n}</th>${[0, 1, 2, 3].map(i => `<td>${c[i] === undefined ? '' : (c[i] < 0 ? '−' : '') + Math.abs(c[i]).toFixed(dp)}</td>`).join('')}</tr>`;
  $('elements').innerHTML = `<thead><tr><th></th><th scope="col">1</th><th scope="col">× T</th><th scope="col">× T²</th><th scope="col">× T³</th></tr></thead><tbody>` + [['x', ELEMENTS.x, 7], ['y', ELEMENTS.y, 7], ['d', ELEMENTS.d, 6], ['μ', ELEMENTS.mu, 6], ['l₁', ELEMENTS.l1, 7], ['l₂', ELEMENTS.l2, 7], ['tan f₁', [ELEMENTS.tf1], 7], ['tan f₂', [ELEMENTS.tf2], 7]].map(r => row(...r)).join('') + '</tbody>';
}

// ---------------------------------------------------------------- every frame
let pos = null, last = 0, wNow = 0, hold = 0; const head = document.querySelector('header'), navs = [...document.querySelectorAll('header nav a')];
let faded = -1;
function setWeight(day) { const w = Math.round(mix(230, 700, clamp(day * 1.1)) / 5) * 5; if (w !== wNow) { wNow = w; root.style.setProperty('--w', w); } }
let warmAt = performance.now() + 1500;
function frame(now) {
  requestAnimationFrame(frame);
  try {
    if (stage && now > warmAt) { warmAt = Infinity; stage.warm({ T: C.max, R: .4, wide: 1, cx: 0, cy: 0, time: 0, still: true }, { ...G, time: 0 }); }
    tick(now);
  } catch (e) { if (!stage) throw e; dropStage(e); }
}
function tick(now) {
  const dt = Math.min(.1, (now - last) / 1000 || .016), raw = now - last; last = now;
  const target = scrollY + H / 2; pos = pos === null || calm || Math.abs(target - pos) > H * 3 ? target : pos + (target - pos) * (1 - Math.exp(-dt * 8));
  if (stay.on) {
    stay.t += Math.min(.25, raw / 1000); if (stay.t > C.seconds + 17) return leave();
    stayText(); const s = { ...stayState(), time: now / 1000, still: calm, earth: 1.35 * smooth(45, 110, stay.t) * (1 - smooth(C.seconds - 20, C.seconds - 5, stay.t)) };
    if (stage) { const v = stage.sky(s); placeSkyTags(v, s); hideAll([...cityTags, youTag]); shadowTag.style.opacity = 0; audio.update({ day: v.day, cor: v.cor, wide: s.wide }); pace(raw); }
    return;
  }
  const y0 = scrollY, covered = y0 >= marks.fit - 2 && y0 + H <= marks.coda + 2 || y0 >= marks.coda + $('coda').offsetHeight;
  const inSky = pos < marks.shadow, under = y0 + 40;
  if (y0 !== faded) { faded = y0; for (const c of copies) { const t = c.e.getBoundingClientRect().top; if (t > -H && t < H) c.e.style.opacity = smooth(c.rest - H * .2, c.rest - 16, t).toFixed(2); } }
  head.classList.toggle('dark', under > marks.fit && under < marks.coda);
  const sec = under + H * .4 < marks.shadow ? 0 : under + H * .4 < marks.place ? 1 : under + H * .4 < marks.fit ? 2 : under + H * .4 < $('century').offsetTop + $('shadow').parentElement.offsetTop ? 3 : under + H * .4 < marks.coda ? 4 : -1;
  if (sec !== hold) { hold = sec; navs.forEach((a, i) => i === sec ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); }
  hud.classList.toggle('off', pos > marks.shadow - H * .25);
  if (!stage) { const s = skyState(pos), l = local(LUXOR.lat, LUXOR.lon, s.T); if (inSky) drawHud(s.T, { l }); return; }
  if (covered) { hideAll([...skyTags, ...cityTags, youTag, { e: shadowTag }]); audio.update({ day: .9, cor: 0, wide: 0 }); return; }
  if (y0 + H > marks.coda) {
    const R = .60 * (side ? 1 : 1.12), rise = clamp((marks.coda - y0) / H, -1, 1) * H / (Math.min(W, H) / 2);
    const s = { T: C.max, R, wide: 0, ground: 0, lensOn: 0, dim: 1, cx: 0, cy: -rise, time: now / 1000, still: calm, earth: 0 };
    const v = stage.sky(s); hideAll([...skyTags, ...cityTags, youTag, { e: shadowTag }]); audio.update({ day: v.day, cor: v.cor, wide: 1 });
  } else if (inSky) {
    const s = { ...skyState(pos), time: calm ? 3 : now / 1000, still: calm, side };
    s.earth = smooth(C.c2 + 25 * S, C.c2 + 85 * S, s.T) * (1 - smooth(C.c3 - 25 * S, C.c3 - 8 * S, s.T));
    const sv = stage.skyView(s); s.lens = moveLens(sv.sun, s.R, dt, now); if (s.lensOn < .99) s.lens[1] -= (1 - s.lensOn) ** 2 * 1.6 * Math.max(1, 1 / asp); if (s.lensOn > .02) s.lensOn = Math.min(1, s.lensOn * 3); else s.lensOn = 0;
    const v = stage.sky(s); setWeight(s.ground > .5 ? .9 : v.day); placeSkyTags(v, s); hideAll([...cityTags, youTag, { e: shadowTag }]); drawHud(s.T, v);
    audio.update({ day: v.day, cor: v.cor, wide: s.wide });
  } else { hideAll(skyTags); globeFrame(pos, dt, now); audio.update({ day: .45, cor: .28, wide: 1 }); }
  pace(raw);
}
function dropStage(e) { console.error(e); stage = null; root.classList.add('no-gl'); hideAll([...skyTags, ...cityTags, youTag, { e: shadowTag }]); }

{
  let saved = null; try { saved = JSON.parse(localStorage.getItem('totality-place')); } catch {}
  choose(saved && isFinite(saved.lat) && isFinite(saved.lon) && saved.zone ? saved : all.find(p => p.name === 'Luxor'), false);
}
const ro = new ResizeObserver(() => { measure(); }); ro.observe(body);
addEventListener('resize', measure); document.fonts?.ready.then(measure);
measure(); requestAnimationFrame(frame);
setInterval(coda, 60000);
window.totality = { ready: true, stay, KEYS, marks: () => marks, get keys() { return keys; }, get gkeys() { return gkeys; } };
