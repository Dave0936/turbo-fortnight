// The whole eclipse lives in the Besselian elements below.
// They describe the Moon's shadow as a cone moving across a plane through the
// centre of the Earth, as polynomials in T = hours since 10:00 UT.
// tools/build-data.mjs derives them; everything on the page is computed from them.

import { ELEMENTS } from './data.js';

const D = Math.PI / 180;
const F = 1 / 298.257223563;          // WGS84 flattening
const E2 = 2 * F - F * F;
const poly = (c, t) => c.reduceRight((a, v) => a * t + v, 0);

export const EPOCH = Date.UTC(2027, 7, 2, 10, 0, 0);
export const toT = ms => (ms - EPOCH) / 3600e3;
export const toDate = T => new Date(EPOCH + T * 3600e3);

export function elementsAt(T, b = ELEMENTS) {
  return {
    x: poly(b.x, T), y: poly(b.y, T), d: poly(b.d, T) * D, mu: poly(b.mu, T) * D,
    l1: poly(b.l1, T), l2: poly(b.l2, T), tf1: b.tf1, tf2: b.tf2,
  };
}

// Observer's position in the fundamental plane, and the Moon's offset from the Sun.
export function local(lat, lon, T, b = ELEMENTS) {
  const e = elementsAt(T, b), ph = lat * D;
  const C = 1 / Math.sqrt(1 - E2 * Math.sin(ph) ** 2);
  const rc = C * Math.cos(ph), rs = C * (1 - E2) * Math.sin(ph);
  const H = e.mu + lon * D;
  const sd = Math.sin(e.d), cd = Math.cos(e.d), ch = Math.cos(H);
  const xi = rc * Math.sin(H), eta = rs * cd - rc * sd * ch, zeta = rs * sd + rc * cd * ch;
  const u = e.x - xi, v = e.y - eta, m = Math.hypot(u, v);
  const L1 = e.l1 - zeta * e.tf1, L2 = e.l2 - zeta * e.tf2;
  const rSun = (L1 + L2) / 2, k = (L1 - L2) / (L1 + L2);
  return { u, v, m, L1, L2, zeta, H, e, k, east: u / rSun, north: v / rSun, sep: m / rSun };
}

// Fraction of the Sun's area hidden, for a separation and Moon/Sun ratio in solar radii.
export function obscuration(sep, k) {
  if (sep >= 1 + k) return 0;
  if (sep <= Math.abs(k - 1)) return k >= 1 ? 1 : k * k;
  const a = Math.acos((sep * sep + 1 - k * k) / (2 * sep));
  const c = Math.acos((sep * sep + k * k - 1) / (2 * sep * k));
  return (a - Math.sin(2 * a) / 2 + k * k * (c - Math.sin(2 * c) / 2)) / Math.PI;
}

// Altitude and azimuth of the Sun, degrees.
export function sunAltAz(lat, lon, T) {
  const e = elementsAt(T), H = e.mu + lon * D, ph = lat * D;
  const sa = Math.sin(ph) * Math.sin(e.d) + Math.cos(ph) * Math.cos(e.d) * Math.cos(H);
  const az = Math.atan2(-Math.cos(e.d) * Math.sin(H),
    Math.sin(e.d) * Math.cos(ph) - Math.cos(e.d) * Math.cos(H) * Math.sin(ph));
  return { alt: Math.asin(sa) / D, az: (az / D + 360) % 360, q: Math.atan2(Math.sin(H), Math.tan(ph) * Math.cos(e.d) - Math.sin(e.d) * Math.cos(H)) };
}

function bisect(f, a, b) {
  let fa = f(a);
  if (fa * f(b) > 0) return null;
  for (let i = 0; i < 50; i++) {
    const m = (a + b) / 2, fm = f(m);
    if (fa * fm <= 0) b = m; else { a = m; fa = fm; }
  }
  return (a + b) / 2;
}

// Contact times (hours from EPOCH) and what is seen from one place on Earth.
export function circumstances(lat, lon, b = ELEMENTS) {
  const sep = T => local(lat, lon, T, b).m;
  let tm = 0, best = 9;
  for (let t = -3.2; t <= 3.2; t += 0.04) { const m = sep(t); if (m < best) { best = m; tm = t; } }
  let lo = tm - 0.04, hi = tm + 0.04;
  for (let i = 0; i < 60; i++) {
    const p = lo + (hi - lo) / 3, q = hi - (hi - lo) / 3;
    if (sep(p) < sep(q)) hi = q; else lo = p;
  }
  tm = (lo + hi) / 2;
  const outer = t => { const l = local(lat, lon, t, b); return l.m - l.L1; };
  const inner = t => { const l = local(lat, lon, t, b); return l.m - Math.abs(l.L2); };
  const at = local(lat, lon, tm, b);
  const c1 = bisect(outer, tm - 2.2, tm), c4 = bisect(outer, tm, tm + 2.2);
  const c2 = bisect(inner, tm - 0.2, tm), c3 = bisect(inner, tm, tm + 0.2);
  const sun = sunAltAz(lat, lon, tm);
  const seen = c1 !== null && (sun.alt > -0.6
    || sunAltAz(lat, lon, c1).alt > -0.6 || sunAltAz(lat, lon, c4).alt > -0.6);
  return {
    c1, c2, max: tm, c3, c4, sun, seen,
    total: c2 !== null && at.L2 < 0 && sun.alt > -0.6,
    seconds: c2 !== null ? (c3 - c2) * 3600 : 0,
    magnitude: (at.L1 - at.m) / (at.L1 + at.L2),
    covered: obscuration(at.sep, at.k), at,
  };
}

// Where the axis of the shadow meets the ground, or null when it misses the Earth.
export function axisPoint(T, b = ELEMENTS) {
  const e = elementsAt(T, b);
  const r1 = Math.sqrt(1 - E2 * Math.cos(e.d) ** 2);
  const y1 = e.y / r1, B2 = 1 - e.x * e.x - y1 * y1;
  if (B2 < 0) return null;
  const B = Math.sqrt(B2);
  const s1 = Math.sin(e.d) / r1, c1 = Math.sqrt(1 - E2) * Math.cos(e.d) / r1;
  const sinp = y1 * c1 + B * s1;
  const H = Math.atan2(e.x, B * c1 - y1 * s1);
  const lat = Math.atan(Math.tan(Math.asin(sinp)) / Math.sqrt(1 - E2)) / D;
  let lon = (H - e.mu) / D;
  lon = ((lon + 540) % 360 + 360) % 360 - 180;
  return { lat, lon };
}

export function distanceKm(a, b) {
  const p = a.lat * D, q = b.lat * D, dl = (b.lon - a.lon) * D;
  const h = Math.sin((q - p) / 2) ** 2 + Math.cos(p) * Math.cos(q) * Math.sin(dl / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function bearing(a, b) {
  const p = a.lat * D, q = b.lat * D, dl = (b.lon - a.lon) * D;
  return (Math.atan2(Math.sin(dl) * Math.cos(q),
    Math.cos(p) * Math.sin(q) - Math.sin(p) * Math.cos(q) * Math.cos(dl)) / D + 360) % 360;
}

// The nearest point on the centre line, where totality lasts longest locally.
export function nearestCentre(p) {
  let best = null;
  for (let T = -1.8; T <= 1.8; T += 1 / 240) {
    const q = axisPoint(T);
    if (!q) continue;
    const km = distanceKm(p, q);
    if (!best || km < best.km) best = { ...q, km, T };
  }
  return best;
}

const pad = (n, w = 2) => String(n).padStart(w, '0');
export function clock(T, zone = 'UTC', seconds = true) {
  const o = { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };
  if (seconds) o.second = '2-digit';
  return new Intl.DateTimeFormat('en-GB', o).format(toDate(T));
}
// 99.6 stays 99.6: rounding a deep partial eclipse up to 100 would be a lie.
export const percent = f => f > .985 ? (Math.floor(Math.min(f, .999) * 1000) / 10).toFixed(1) : String(Math.round(f * 100));
export function minSec(s) {
  s = Math.round(s);
  return { m: Math.floor(s / 60), s: pad(s % 60), text: `${Math.floor(s / 60)} min ${pad(s % 60)} s` };
}
