// Regenerates js/data.js. Needs: npm i astronomy-engine d3-celestial city-timezones world-atlas topojson-client
//   DEPS=/path/with/node_modules node tools/build-data.mjs
import { createRequire } from 'module';
import { writeFileSync, existsSync } from 'fs';
import { fit } from './bessel.mjs';
const require = createRequire(process.env.DEPS ? process.env.DEPS + '/' : import.meta.url);
const A = require('astronomy-engine');
const out = new URL('../js/data.js', import.meta.url);
const r = (v, n = 4) => +v.toFixed(n);

const el = fit(new Date(Date.UTC(2027, 7, 2, 10)));
const ELEMENTS = {};
for (const k in el) ELEMENTS[k] = Array.isArray(el[k]) ? el[k].map(v => +v.toPrecision(9)) : +el[k].toPrecision(8);
if (!existsSync(out)) writeFileSync(out, `export const ELEMENTS=${JSON.stringify(ELEMENTS)};`);
const { circumstances, sunAltAz, toDate, axisPoint, distanceKm, elementsAt } = await import('../js/eclipse.js');

// --- the sky over Luxor at mid-totality ------------------------------------
const LUX = { lat: 25.6872, lon: 32.6396 };
const mid = circumstances(LUX.lat, LUX.lon, ELEMENTS);
const t = A.MakeTime(toDate(mid.max)), obs = new A.Observer(LUX.lat, LUX.lon, 76);
const hor = (ra, dec) => { const h = A.Horizon(t, obs, ra, dec, null); return [r(h.azimuth, 2), r(h.altitude, 2)]; };
const PLANETS = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'].map(n => {
  const q = A.Equator(n, t, obs, true, true), [az, alt] = hor(q.ra, q.dec);
  return { name: n, az, alt, mag: r(A.Illumination(n, t).mag, 1), fromSun: r(A.AngleFromSun(n, t), 1) };
});
const names = require('d3-celestial/data/starnames.json');
const rot = A.Rotation_EQJ_EQD(t);
const STARS = [];
for (const f of require('d3-celestial/data/stars.6.json').features) {
  if (f.properties.mag > 4.3) continue;
  const [lon, dec] = f.geometry.coordinates;
  const v = A.RotateVector(rot, A.VectorFromSphere(new A.Spherical(dec, (lon + 360) % 360, 1), t));
  const e = A.EquatorFromVector(v), [az, alt] = hor(e.ra, e.dec);
  if (alt < 0) continue;
  const s = [az, alt, f.properties.mag, r(+f.properties.bv || 0, 2)];
  if (f.properties.mag < 1.45 && names[f.id]?.name) s.push(names[f.id].name);
  STARS.push(s);
}
STARS.sort((a, b) => a[2] - b[2]);

// --- every total eclipse from 2027 to 2114 ---------------------------------
const topo = require('topojson-client'), atlas = require('world-atlas/countries-50m.json');
const lands = topo.feature(atlas, atlas.objects.countries).features;
const inRing = (p, ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if (yi > p[1] !== yj > p[1] && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) c = !c; } return c; };
const country = p => lands.find(f => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).some(poly => inRing(p, poly[0]) && !poly.slice(1).some(h => inRing(p, h))))?.properties.name;
const long = { 'United States of America': 'United States', 'W. Sahara': 'Western Sahara', 'Dem. Rep. Congo': 'DR Congo', 'S. Sudan': 'South Sudan', 'Central African Rep.': 'Central African Republic', 'Eq. Guinea': 'Equatorial Guinea', 'Solomon Is.': 'Solomon Islands', 'Fr. Polynesia': 'French Polynesia', 'Papua New Guinea': 'Papua New Guinea', 'Bosnia and Herz.': 'Bosnia and Herzegovina', 'N. Mariana Is.': 'Northern Mariana Islands', 'Marshall Is.': 'Marshall Islands', 'Dominican Rep.': 'Dominican Republic', 'Turks and Caicos Is.': 'Turks and Caicos' };
// central line for any set of elements (spherical is plenty to name countries)
function line(b, date) {
  const seen = []; let sea = 0, n = 0;
  for (let T = -2.6; T <= 2.6; T += 1 / 90) {
    const e = elementsAt(T, b), B2 = 1 - e.x ** 2 - e.y ** 2; if (B2 < 0) continue;
    const B = Math.sqrt(B2), lat = Math.asin(e.y * Math.cos(e.d) + B * Math.sin(e.d)) * 57.29578;
    let lon = (Math.atan2(e.x, B * Math.cos(e.d) - e.y * Math.sin(e.d)) - e.mu) * 57.29578;
    lon = ((lon + 540) % 360 + 360) % 360 - 180; n++;
    const c = country([lon, lat]); if (!c) { sea++; continue; }
    const nm = c === 'France' && lon < -40 ? 'French Guiana' : long[c] || c; if (!seen.includes(nm)) seen.push(nm);
  }
  return seen;
}
// Point of greatest eclipse from the elements themselves, so both share one delta T.
function greatest(b) {
  let T = 0, m = 9;
  for (let k = -1.5; k < 1.5; k += 1 / 1200) { const e = elementsAt(k, b), h = Math.hypot(e.x, e.y); if (h < m) { m = h; T = k; } }
  return axisPoint(T, b) || { lat: 0, lon: 0 };
}
const ECLIPSES = [];
let g = A.SearchGlobalSolarEclipse(new Date(Date.UTC(2027, 0, 1)));
while (g.peak.date.getUTCFullYear() < 2115) {
  if (g.kind === 'total') {
    const ms = Math.round(g.peak.date.getTime() / 3600e3) * 3600e3;
    const b = fit(new Date(ms)), q = greatest(b), c = circumstances(q.lat, q.lon, b);
    if (c.seconds > 0) ECLIPSES.push([g.peak.date.toISOString().slice(0, 10), Math.round(c.seconds), line(b).slice(0, 9)]);
    else console.log('skipped', g.peak.date.toISOString(), c.seconds);
  }
  g = A.NextGlobalSolarEclipse(g.peak);
}

// --- places -----------------------------------------------------------------
const P = [ // name, arabic, country, lat, lon, zone
  ['Cádiz', '', 'Spain', 36.527, -6.2886, 'Europe/Madrid'], ['Tarifa', '', 'Spain', 36.0139, -5.606, 'Europe/Madrid'],
  ['Málaga', '', 'Spain', 36.7213, -4.4214, 'Europe/Madrid'], ['Gibraltar', '', 'Gibraltar', 36.1408, -5.3536, 'Europe/Gibraltar'],
  ['Ceuta', 'سبتة', 'Spain', 35.8894, -5.3213, 'Africa/Ceuta'], ['Tangier', 'طنجة', 'Morocco', 35.7595, -5.834, 'Africa/Casablanca'],
  ['Tétouan', 'تطوان', 'Morocco', 35.5785, -5.3684, 'Africa/Casablanca'], ['Oran', 'وهران', 'Algeria', 35.6971, -0.6308, 'Africa/Algiers'],
  ['Sfax', 'صفاقس', 'Tunisia', 34.7406, 10.7603, 'Africa/Tunis'], ['Benghazi', 'بنغازي', 'Libya', 32.1167, 20.0667, 'Africa/Tripoli'],
  ['Asyut', 'أسيوط', 'Egypt', 27.18, 31.1859, 'Africa/Cairo'], ['Sohag', 'سوهاج', 'Egypt', 26.557, 31.6948, 'Africa/Cairo'],
  ['Qena', 'قنا', 'Egypt', 26.1551, 32.716, 'Africa/Cairo'], ['Luxor', 'الأقصر', 'Egypt', 25.6872, 32.6396, 'Africa/Cairo'],
  ['Marsa Alam', 'مرسى علم', 'Egypt', 25.0676, 34.879, 'Africa/Cairo'], ['Jeddah', 'جدة', 'Saudi Arabia', 21.4858, 39.1925, 'Asia/Riyadh'],
  ['Mecca', 'مكة', 'Saudi Arabia', 21.4225, 39.8262, 'Asia/Riyadh'], ['Abha', 'أبها', 'Saudi Arabia', 18.2164, 42.5053, 'Asia/Riyadh'],
  ['Sana\u2019a', 'صنعاء', 'Yemen', 15.3694, 44.191, 'Asia/Aden'], ['Bosaso', 'بوصاصو', 'Somalia', 11.2842, 49.1816, 'Africa/Mogadishu'],
];
const have = new Set(P.map(p => p[0])), skip = new Set(['Banghazi', 'Makkah', 'Sanaa', 'Malaga', 'Cadiz', 'Tetouan']);
const fixC = { 'United States of America': 'United States', 'Congo (Kinshasa)': 'DR Congo', 'Congo (Brazzaville)': 'Congo' };
const more = require('city-timezones').cityMapping
  .filter(c => c.pop > 1.0e6 || (['ES', 'PT', 'MA', 'DZ', 'TN', 'LY', 'EG', 'IT', 'GR', 'GB', 'IE', 'FR', 'NO', 'SE', 'DK', 'NL', 'CH'].includes(c.iso2) && c.pop > 2.6e5))
  .filter(c => !have.has(c.city_ascii) && !skip.has(c.city_ascii)).sort((a, b) => b.pop - a.pop)
  .map(c => [c.city, '', fixC[c.country] || c.country, r(c.lat, 3), r(c.lng, 3), c.timezone]);
const zones = [...new Set([...P, ...more].map(c => c[5]))], ctr = [...new Set([...P, ...more].map(c => c[2]))];
const PLACES = [...P, ...more].map(c => [c[0], c[1], ctr.indexOf(c[2]), c[3], c[4], zones.indexOf(c[5])]);

const rows = (a) => '[\n' + a.map(x => ' ' + JSON.stringify(x)).join(',\n') + '\n]';
writeFileSync(out, `// Generated by tools/build-data.mjs. Do not edit by hand.

// Besselian elements, 2027 August 2, T0 = 10:00 UT, delta T = 69.2 s.
export const ELEMENTS = ${JSON.stringify(ELEMENTS, null, 1)};

// Sky over Luxor at mid-totality: azimuth, altitude, magnitude (degrees).
export const PLANETS = ${rows(PLANETS)};
// [azimuth, altitude, magnitude, B-V, name?]
export const STARS = ${rows(STARS)};

// Every total solar eclipse 2027-2114: [date, seconds of totality at greatest eclipse, countries on the centre line]
export const ECLIPSES = ${rows(ECLIPSES)};

export const COUNTRIES = ${JSON.stringify(ctr)};
export const ZONES = ${JSON.stringify(zones)};
// [name, arabic name, country index, latitude, longitude, time zone index]
export const PLACES = ${rows(PLACES)};
`);
console.log(PLANETS, 'sun', sunAltAz(LUX.lat, LUX.lon, mid.max), STARS.length, STARS.filter(s => s[4]).map(s => s.join(' ')));
console.log(ECLIPSES.length, ECLIPSES.sort((a, b) => b[1] - a[1]).slice(0, 8), PLACES.length);
