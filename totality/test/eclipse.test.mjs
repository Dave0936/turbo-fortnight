// Run from this folder's parent: node --test
// Checks the page's own maths against published predictions for 2027 August 2.
import test from 'node:test';
import assert from 'node:assert/strict';
import { circumstances, local, axisPoint, obscuration, clock, percent, nearestCentre, distanceKm, sunAltAz } from '../js/eclipse.js';
import { ECLIPSES, PLACES, ZONES } from '../js/data.js';

const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: got ${a}, expected ${b} within ${tol}`);

test('greatest eclipse (EclipseWise: 6m22.64s, magnitude 1.0790, path 257.7 km)', () => {
  const c = circumstances(25.5, 33.2);
  near(c.seconds, 382.64, 1, 'duration');
  near(c.at.k, 1.079, 0.001, 'Moon/Sun ratio');
  near(2 * Math.abs(c.at.L2) * 6378.137 / Math.sin(c.sun.alt * Math.PI / 180), 257.7, 1.5, 'path width');
  assert.equal(clock(c.max, 'UTC', false), '10:06');
});

test('greatest duration (NASA: 6m23.2s near 26.8N 31.1E)', () => near(circumstances(26.8, 31.1).seconds, 383.2, 1, 'duration'));

test('cities (published durations)', () => {
  for (const [name, lat, lon, s, tol] of [['Luxor', 25.6872, 32.6396, 380, 3], ['Tangier', 35.7595, -5.834, 290, 3], ['Cadiz', 36.527, -6.2886, 166, 5], ['Jeddah', 21.4858, 39.1925, 358, 4]])
    near(circumstances(lat, lon).seconds, s, tol, name);
});

test('Cairo and London are partial, New York sees nothing', () => {
  assert.equal(circumstances(30.0444, 31.2357).total, false);
  const l = circumstances(51.5, -0.12); assert.ok(!l.total && l.seen); near(l.covered, .42, .02, 'London');
  assert.equal(circumstances(40.7, -74).seen, false);
});

test('totality really is total, and only between second and third contact', () => {
  const c = circumstances(25.6872, 32.6396), cov = T => { const l = local(25.6872, 32.6396, T); return obscuration(l.sep, l.k); };
  assert.equal(cov(c.max), 1); assert.ok(cov(c.c2 - 2 / 3600) < 1); assert.ok(cov(c.c3 + 2 / 3600) < 1); assert.equal(cov(c.c2 + 1 / 3600), 1);
});

test('the centre line is where the eclipse is central', () => {
  for (const T of [-1.4, -.5, 0, .7, 1.5]) { const p = axisPoint(T); near(local(p.lat, p.lon, T).m, 0, 1e-5, `offset at ${T}`); }
});

test('"nearest totality" leads to totality', () => {
  for (const p of PLACES) { const q = nearestCentre({ lat: p[3], lon: p[4] }); assert.ok(circumstances(q.lat, q.lon).total, p[0]); }
});

test('nothing lasts longer than 2027 until 2114', () => {
  assert.equal(ECLIPSES[0][0], '2027-08-02');
  assert.equal(ECLIPSES.find(e => e[1] > ECLIPSES[0][1])[0], '2114-06-03');
  near(ECLIPSES.at(-1)[1], 392, 2, '2114');
});

test('a partial eclipse is never rounded up to 100%', () => { assert.equal(percent(.9996), '99.9'); assert.equal(percent(.42), '42'); });

test('every time zone is one browsers know', () => { for (const z of ZONES) assert.ok(clock(0, z)); });
