// Four machine loops, synthesised here so the page ships no audio files.
const SR = 22050, TAU = Math.PI * 2
let seed = 7
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1

const make = {
  // Riso drum: 40 turns a minute, paper feed, roller rumble, a jam every fourth turn.
  drum(t, i, m) {
    const c = t % 1.5, turn = Math.floor(t / 1.5), jam = turn % 4 === 3
    const n = rnd(); m.lp = (m.lp || 0) + (n - (m.lp || 0)) * .06; m.hp = n - (m.pn || 0); m.pn = n
    const thump = Math.sin(TAU * (48 + 70 * Math.exp(-c * 30)) * c) * Math.exp(-c * 9)
    const c2 = (c + 1.5 - .75) % 1.5, knock = Math.sin(TAU * 92 * c2) * Math.exp(-c2 * 26) * .6
    const f = c - .32, feed = f > 0 && f < .3 ? m.hp * Math.sin(f / .3 * Math.PI) ** 2 * .34 : 0
    const k = (c * 12) % 1, tick = jam && c > .7 ? m.hp * Math.exp(-k * 14) * .5 : 0
    return thump + knock + feed + tick + m.lp * (.8 + .5 * Math.sin(TAU * c / 1.5))
  },
  // Strip light: mains hum, a failing starter, glass ringing.
  light(t, i, m) {
    if (i % 1300 === 0) { const r = rnd(); m.g = r > .52 ? 0 : r > .2 ? .35 : 1; if (m.g !== m.was) m.hit = t; m.was = m.g }
    m.s = (m.s ?? 1) + (m.g - (m.s ?? 1)) * .02
    let h = 0
    for (const [k, a] of [[2, .5], [4, .3], [6, .22], [10, .14], [14, .1], [22, .07]]) h += Math.sin(TAU * 50 * k * t + Math.sin(t * .7 + k) * .6) * a
    const d = t - (m.hit ?? -9), ping = (Math.sin(TAU * 2310 * d) + .6 * Math.sin(TAU * 3470 * d)) * Math.exp(-d * 22) * .3
    return Math.tanh(h * 2.4) * m.s * .7 + ping + rnd() * .05 * m.s
  },
  // Overlocker: a foot on the pedal, needles speeding up and stopping dead.
  overlock(t, i, m) {
    const c = t % 5, on = c < 3.9, rate = on ? 5 + 17 * Math.min(1, c / 2.6) ** 1.6 : 0
    m.ph = (m.ph || 0) + rate / SR; const p = m.ph % 1, e = p / Math.max(rate, 1)
    const n = rnd(); m.bp = (m.bp || 0) * .72 + n * .28
    const needle = on ? (Math.sin(TAU * 410 * e) * Math.exp(-e * 90) + m.bp * Math.exp(-e * 60) * 1.3) : 0
    const motor = on ? Math.sin(TAU * rate * 9 * t % TAU) * .1 + Math.sin(m.ph * TAU * 8) * .3 : 0
    const s = c - 3.9, stop = s > 0 ? Math.sin(TAU * (120 - 60 * s) * s) * Math.exp(-s * 14) : 0
    return needle + motor + stop * 1.1
  },
  // Bye bye: a chord on worn tape that sags, drops out and runs down.
  bye(t, i, m) {
    const D = 32, sag = t > 26 ? Math.max(.12, 1 - ((t - 26) / 6) ** 1.5) : 1
    const wow = 1 + .006 * Math.sin(TAU * .55 * t) + .003 * Math.sin(TAU * 6.3 * t)
    if (i % 900 === 0) m.d = rnd() > 1.02 - t / D * .5 ? .12 : 1
    m.v = (m.v ?? 1) + ((m.d ?? 1) - (m.v ?? 1)) * .01
    let x = 0; m.p ||= [0, 0, 0, 0, 0, 0]
    ;[55, 55.4, 82.4, 110.6, 164.8, 130.8].forEach((f, k) => { m.p[k] += f * wow * sag / SR; x += ((m.p[k] % 1) * 2 - 1) * [.5, .5, .4, .3, .16, .2][k] })
    const cut = .03 + .05 * (.5 + .5 * Math.sin(t * .4)); m.a = (m.a || 0) + (x - (m.a || 0)) * cut; m.b = (m.b || 0) + (m.a - (m.b || 0)) * cut * 1.6
    return m.b * 1.8 * m.v * Math.min(1, t * 2) * (t > 30 ? (32 - t) / 2 : 1) + rnd() * (.015 + .05 * t / D)
  }
}

export function synth({ id, kind, dur }) {
  seed = 7 + id * 991
  const n = SR * dur, out = new Float32Array(n), mem = {}, bars = 480, peaks = new Float32Array(bars)
  let top = 0
  for (let i = 0; i < n; i++) { const v = Math.tanh(make[kind](i / SR, i, mem)); out[i] = v; if (Math.abs(v) > top) top = Math.abs(v) }
  const g = .8 / (top || 1), fade = SR * .01
  for (let i = 0; i < n; i++) {
    out[i] *= g * Math.min(1, i / fade, (n - i) / fade)
    const b = Math.floor(i / n * bars); peaks[b] = Math.max(peaks[b], Math.abs(out[i]))
  }
  return { id, sr: SR, out, peaks }
}
