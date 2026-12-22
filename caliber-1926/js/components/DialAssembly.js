/** Guilloche dial, applied numerals, subdials, moon and the five heat blued hands. */
import { Group, Mesh, PlaneGeometry } from '../../vendor/three.module.min.js';
import { TAU, TOURBILLON } from '../kinematics.js';
import { R, Z } from '../layout.js';
import { both, box, capsule, circle, cut, grow, sector, trace, union } from '../sdf.js';
import { dialPrint, SUBDIAL, RESERVE, reserveAngle } from '../artwork.js';
import { Layer, Mesher, METAL, FIN } from './parts.js';

const FULL = [-16.8, -16.8, 16.8, 16.8];
const sub = (r) => circle(SUBDIAL.at[0], SUBDIAL.at[1], r);
/** Moon window: the upper half of a disc with two humps that hide the moon at its new phase. */
const moonWindow = (() => {
  const [x, y] = SUBDIAL.at;
  return cut(both(circle(x, y + 0.1, 2.45), (px, py) => y + 0.12 - py), circle(x - 1.28, y - 0.02, 1.06), circle(x + 1.28, y - 0.02, 1.06));
})();
const reserveField = both(circle(RESERVE.at[0], RESERVE.at[1], RESERVE.r), sector(RESERVE.at[0], RESERVE.at[1], (RESERVE.from + RESERVE.to) / 2, (RESERVE.to - RESERVE.from) / 2 + 0.05));

/** Roman figures from strokes: thick, thin and serifs. */
const HEIGHT = 2.2;
const GLYPH = {
  I: [0.66, (x) => [box(x, 0, 0.17, HEIGHT / 2), ...serif(x, 0.34)]],
  V: [1.42, (x) => [stroke(x - 0.52, HEIGHT / 2, x + 0.02, -HEIGHT / 2, 0.17), stroke(x + 0.52, HEIGHT / 2, x + 0.02, -HEIGHT / 2, 0.07), box(x - 0.5, HEIGHT / 2 - 0.05, 0.34, 0.05), box(x + 0.5, HEIGHT / 2 - 0.05, 0.26, 0.05)]],
  X: [1.42, (x) => [stroke(x - 0.5, HEIGHT / 2, x + 0.5, -HEIGHT / 2, 0.17), stroke(x + 0.5, HEIGHT / 2, x - 0.5, -HEIGHT / 2, 0.07), ...[-1, 1].flatMap((s) => [box(x - 0.5, s * (HEIGHT / 2 - 0.05), 0.31, 0.05), box(x + 0.5, s * (HEIGHT / 2 - 0.05), 0.31, 0.05)])]],
};
function serif(x, w) { return [box(x, HEIGHT / 2 - 0.05, w, 0.05), box(x, -HEIGHT / 2 + 0.05, w, 0.05)]; }
function stroke(x0, y0, x1, y1, w) { return both(capsule(x0, y0, x1, y1, w), (x, y) => Math.abs(y) - HEIGHT / 2); }
function numeral(text) {
  const total = [...text].reduce((a, ch) => a + GLYPH[ch][0], 0); let x = -total / 2; const parts = [];
  for (const ch of text) { const [w, make] = GLYPH[ch]; parts.push(...make(x + w / 2)); x += w; }
  return trace(union(...parts), [-total / 2 - 0.3, -HEIGHT / 2 - 0.2, total / 2 + 0.3, HEIGHT / 2 + 0.2], 0.03);
}

/** Faceted hand: half width against distance from the axis, with a raised spine. */
function hand(m, sections, z0, z1, color = METAL.bluedBright) {
  const up = (a, b) => { const L = Math.hypot(...a) * 1; return L ? a.map((v) => v / L) : b; };
  for (let i = 0; i < sections.length - 1; i++) for (const s of [1, -1]) {
    const [ya, wa] = sections[i], [yb, wb] = sections[i + 1], h = z1 - z0, w = (wa + wb) / 2 || 0.01;
    const n = up([s * h, 0, w * 1.1]);
    const put = (x, y, z, q) => m.vert(x, y, z, q[0], q[1], q[2], color, FIN.polish);
    const face = [put(0, ya, z1, n), put(s * wa, ya, z0 + h * 0.35, n), put(s * wb, yb, z0 + h * 0.35, n), put(0, yb, z1, n)];
    const side = [s * 1, 0, 0], edge = [put(s * wa, ya, z0 + h * 0.35, side), put(s * wa, ya, z0, side), put(s * wb, yb, z0, side), put(s * wb, yb, z0 + h * 0.35, side)];
    const back = [0, 0, -1], under = [put(s * wa, ya, z0, back), put(0, ya, z0, back), put(0, yb, z0, back), put(s * wb, yb, z0, back)];
    for (const q of [face, edge, under]) s > 0 ? m.quad(...q) : m.quad(q[3], q[2], q[1], q[0]);
  }
  return m;
}
const boss = (m, r, bore, z0, z1, color = METAL.bluedBright) => m.lathe([[bore, z0], [r, z0], [r, z1 - 0.05], [r - 0.05, z1], [bore + 0.02, z1], [bore, z1 - 0.02], [bore, z0]], { color, seg: 40 });

export class DialAssembly {
  constructor(now = new Date()) {
    this.dial = this.buildDial();
    this.hands = this.buildHands();
    this.layers = [this.hands, this.dial];
    this.setCalendar(now);
  }

  buildDial() {
    const L = new Layer('Dial', { stack: 24, label: 'Guilloché dial' });
    const m = new Mesher(), [z0, z1] = Z.dial, silver = { color: METAL.silver, bottom: FIN.perlage };
    const aperture = circle(TOURBILLON[0], TOURBILLON[1], R.dialAperture);
    const seconds = circle(TOURBILLON[0], TOURBILLON[1], 6.2);
    // Three zones share one plane: barleycorn centre, brushed chapter ring, and the flange.
    const inner = cut(circle(0, 0, 11.35), grow(seconds, 0), sub(SUBDIAL.r), reserveField, circle(0, 0, 0.55));
    m.plate(trace(inner, [-11.8, -11.8, 11.8, 11.8], 0.08), z0, z1, { ...silver, top: FIN.guilloche, bevel: 0.02 });
    const outer = cut(circle(0, 0, R.dial), circle(0, 0, 11.35), seconds);
    m.plate(trace(outer, FULL, 0.1), z0, z1, { ...silver, top: FIN.opaline, bevel: 0.02 });
    m.plate(trace(cut(circle(0, 0, 11.62), circle(0, 0, 11.32), grow(seconds, 0.02)), [-12, -12, 12, 12], 0.06), z1 - 0.05, z1 + 0.06, { color: METAL.silver, top: FIN.polish, bevel: 0.05 }); // polished step between the zones
    m.plate(trace(cut(seconds, aperture), [-6.6, -15, 6.6, -1.8], 0.06), z0, z1 + 0.01, { ...silver, top: FIN.opaline, bevelTop: 0.015, bevelBottom: 0.02 });
    m.at(TOURBILLON, 0, () => m.lathe([[R.dialAperture - 0.02, z0], [R.dialAperture + 0.14, z0], [R.dialAperture + 0.14, z1 + 0.05], [R.dialAperture + 0.07, z1 + 0.09], [R.dialAperture - 0.02, z1 - 0.05], [R.dialAperture - 0.02, z0]], { color: METAL.rhodium, seg: 128 }));
    m.plate(trace(cut(sub(SUBDIAL.r), moonWindow), [SUBDIAL.at[0] - 4.4, SUBDIAL.at[1] - 4.4, SUBDIAL.at[0] + 4.4, SUBDIAL.at[1] + 4.4], 0.05), z0, z1 - 0.06, { ...silver, top: FIN.azure, centre: SUBDIAL.at, bevelTop: 0.03, bevelBottom: 0.02 });
    m.plate(trace(cut(sub(SUBDIAL.r - 0.06), sub(SUBDIAL.r - 1.02)), [SUBDIAL.at[0] - 4.4, SUBDIAL.at[1] - 4.4, SUBDIAL.at[0] + 4.4, SUBDIAL.at[1] + 4.4], 0.05), z1 - 0.08, z1 - 0.02, { color: METAL.silver, top: FIN.opaline, bevel: 0.015 });
    m.plate(trace(reserveField, [-13.6, 0, -3, 10.4], 0.05), z0, z1 - 0.06, { ...silver, top: FIN.sunburst, centre: RESERVE.at, bevelTop: 0.03, bevelBottom: 0.02 });
    // Applied numerals, tops outward. The cage takes the place of VI.
    const names = { 12: 'XII', 1: 'I', 2: 'II', 3: 'III', 4: 'IIII', 5: 'V', 7: 'VII', 8: 'VIII', 9: 'IX', 10: 'X', 11: 'XI' };
    for (const [h, text] of Object.entries(names)) {
      const a = Math.PI / 2 - (h / 12) * TAU, r = 13.2;
      m.at([r * Math.cos(a), r * Math.sin(a)], a - Math.PI / 2, () => m.plate(numeral(text), z1 - 0.02, Z.numerals[1], { color: METAL.rose, top: FIN.satin, bevelTop: 0.05, bevelBottom: 0, wall: FIN.polish }));
    }
    for (const [x, y] of [[-9, -11], [9, -11], [0, 14.2]]) m.rod([x, y], 0.34, z0 - 0.5, z0, { color: METAL.steel }); // dial feet
    L.mesh(m);
    // Moon: enamel disc behind the window, two moons, one turn in 59 days
    const moon = new Mesher(), [m0, m1] = Z.moonDisc;
    moon.rod([0, 0], 2.62, m0, m1, { color: METAL.night, top: FIN.enamel, seg: 64, chamfer: 0.02 });
    for (const s of [1, -1]) moon.rod([0, s * 1.42], 0.72, m1 - 0.02, m1 + 0.05, { color: METAL.gold, top: FIN.satin, seg: 40, chamfer: 0.02 });
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 70; i++) { const a = rnd() * TAU, r = 0.7 + 1.7 * Math.sqrt(rnd()), p = [r * Math.cos(a), r * Math.sin(a)]; if ([1, -1].every((s) => Math.hypot(p[0], p[1] - s * 1.42) > 0.82)) moon.rod(p, 0.028 + rnd() * 0.03, m1 - 0.01, m1 + 0.02, { color: METAL.gold, seg: 5, chamfer: 0.004 }); }
    this.moonDisc = new Group(); this.moonDisc.position.set(SUBDIAL.at[0], SUBDIAL.at[1], 0); L.group.add(this.moonDisc);
    L.mesh(moon, L.set.metal, this.moonDisc);
    const span = 33.2, print = new Mesh(new PlaneGeometry(span, span), L.set.decal(dialPrint(span, 4096)));
    print.position.z = z1 + 0.018; print.receiveShadow = true; L.group.add(print);
    L.anchor = [-16, 1, z1];
    return L;
  }

  buildHands() {
    const L = new Layer('Hands', { stack: 28.5, label: 'Heat blued hands' });
    const make = (build, at = [0, 0]) => { const m = new Mesher(); build(m); const x = L.mesh(m); x.position.set(at[0], at[1], 0); return x; };
    const [h0, h1] = Z.hourHand, [m0, m1] = Z.minuteHand, [s0, s1] = Z.subHands;
    this.hour = make((m) => { hand(m, [[0.7, 0.2], [2.2, 0.2], [2.9, 0.42], [4.3, 0.62], [6.2, 0.46], [9.3, 0.03]], h0, h1); boss(m, 1.05, 0.44, h0, h1); });
    this.minute = make((m) => { hand(m, [[0.6, 0.17], [4.4, 0.18], [5.6, 0.36], [7.6, 0.5], [10.2, 0.36], [14.45, 0.025]], m0, m1); boss(m, 0.86, 0.2, m0, m1); m.lathe([[0, m1 + 0.12], [0.2, m1 + 0.1], [0.34, m1 + 0.02], [0.34, m1 - 0.02], [0, m1 - 0.02]].reverse(), { color: METAL.rhodium, seg: 32 }); });
    this.reserve = make((m) => { hand(m, [[-0.7, 0.14], [0.4, 0.13], [1.4, 0.21], [4.1, 0.02]], s0, s1); boss(m, 0.36, 0.1, s0, s1); m.rod([0, 0], 0.16, Z.dial[1] - 0.2, s1 + 0.05, { color: METAL.rhodium }); }, RESERVE.at);
    this.date = make((m) => { hand(m, [[-0.75, 0.14], [0.4, 0.11], [1.3, 0.2], [2.95, 0.02]], s0, s1); boss(m, 0.36, 0.1, s0, s1); m.rod([0, 0], 0.16, Z.dial[1] - 0.2, s1 + 0.05, { color: METAL.rhodium }); }, SUBDIAL.at);
    L.anchor = [6, 1.5, h1];
    return L;
  }

  /** Date and moon follow the reader's own calendar. */
  setCalendar(d) {
    this.day = d.getDate() - 1 + d.getHours() / 24;
    const synodic = 29.530588853, age = (((d.getTime() / 86400000 - 10962.76) % synodic) + synodic) % synodic; // new moon 6 Jan 2000
    this.moonAge = age;
    this.date.rotation.z = -(Math.floor(this.day) / 31) * TAU;
    this.moonDisc.rotation.z = Math.PI / 2 + Math.PI / 2 - (age / synodic) * Math.PI - Math.PI / 2; // full moon stands at the top
  }

  update(sim) {
    this.hour.rotation.z = sim.hands.hour;
    this.minute.rotation.z = sim.hands.minute;
    this.reserve.rotation.z = reserveAngle(sim.reserve) - Math.PI / 2;
  }
}
