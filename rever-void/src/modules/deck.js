import { clamp, near, readable } from './env.js'
import { plateGL } from './plate.js'

const TRACKS = [
  { kind: 'drum', name: 'Riso drum', dur: 24 },
  { kind: 'light', name: 'Strip light', dur: 20 },
  { kind: 'overlock', name: 'Overlocker', dur: 20 },
  { kind: 'bye', name: 'Bye bye', dur: 32 }
]
const time = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

export function deck({ reduced }) {
  const root = document.querySelector('[data-deck]'), play = root.querySelector('.deck-play'), mute = root.querySelector('.deck-mute')
  const strip = root.querySelector('.strip'), cv = strip.querySelector('canvas'), list = document.querySelector('.tracks ol')
  const reels = ['l', 'r'].map(k => { const s = root.querySelector(`[data-reel=${k}]`); return { pack: s.querySelector('.pack'), hub: s.querySelector('g'), a: 0 } })
  let cur = 0, pos = 0, playing = false, muted = false, raf = 0, last = 0, src = null, startAt = 0
  let ac, out, an, level = 0, floor = 0, lastSwap = 0, buf = new Float32Array(1024), drag = null, worker
  let onLevel = () => {}

  const rows = TRACKS.map((t, i) => {
    const li = document.createElement('li'), b = document.createElement('button'), n = document.createElement('span'), d = document.createElement('span')
    b.type = 'button'; n.textContent = t.name; d.textContent = time(t.dur); b.append(n, d); li.append(b); list.append(li)
    b.addEventListener('click', () => { if (i === cur && playing) stop(); else { if (i !== cur) select(i); start() } })
    return b
  })

  // Audio is rendered in a worker the first time a track is needed.
  const render = i => (TRACKS[i].ready ||= new Promise(ok => {
    const job = { id: i, kind: TRACKS[i].kind, dur: TRACKS[i].dur }
    TRACKS[i].done = d => { if (TRACKS[i].data) return; TRACKS[i].data = d; if (i === cur) wave(); ok(d) }
    // Some embeds forbid workers. Then the same code runs on the page instead.
    const here = async () => { const { synth } = await import('./synth.js'); for (const t of TRACKS) if (t.done && !t.data) t.done(synth({ id: TRACKS.indexOf(t), kind: t.kind, dur: t.dur })) }
    if (worker === null) return here()
    try {
      worker ||= Object.assign(new Worker(new URL('./synth.worker.js', import.meta.url), { type: 'module' }), {
        onmessage: ({ data }) => TRACKS[data.id].done(data),
        onerror: e => { e.preventDefault(); worker = null; here() }
      })
      worker.postMessage(job)
    } catch { worker = null; here() }
  }))
  const graph = () => {
    if (ac) return
    ac = new AudioContext(); out = ac.createGain(); an = ac.createAnalyser(); an.fftSize = 1024
    out.gain.value = muted ? 0 : 1; an.connect(out); out.connect(ac.destination)
  }
  const buffer = t => t.buffer ||= (() => { const b = ac.createBuffer(1, t.data.out.length, t.data.sr); b.copyToChannel(t.data.out, 0); return b })()
  const silence = () => { if (src) { src.onended = null; try { src.stop() } catch {} src = null } }

  async function start() {
    graph(); ac.resume(); playing = true; ui()
    const i = cur; await render(i)
    if (!playing || i !== cur) return
    silence()
    const t = TRACKS[cur]
    if (pos >= t.dur - .05) pos = 0
    src = ac.createBufferSource(); src.buffer = buffer(t); src.connect(an)
    src.onended = () => { pos = 0; select((cur + 1) % TRACKS.length); start() }
    src.start(0, pos); startAt = ac.currentTime - pos
    run()
  }
  function stop() { playing = false; silence(); ui() }
  function select(i) { silence(); cur = i; pos = 0; render(i); ui(); wave(); hubs() }

  // A scrub plays short grains at the speed of the hand, as tape does over a head.
  const grain = (at, speed) => {
    const t = TRACKS[cur]; if (!t.data) return
    graph(); ac.resume()
    const g = ac.createGain(), s = ac.createBufferSource(), n = ac.currentTime, d = .09
    s.buffer = buffer(t); s.playbackRate.value = clamp(Math.abs(speed), .25, 3)
    g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(.8, n + .015); g.gain.linearRampToValueAtTime(0, n + d)
    s.connect(g); g.connect(an); s.start(n, clamp(at, 0, t.dur - .2)); s.stop(n + d)
  }
  const seek = p => { pos = clamp(p, 0, TRACKS[cur].dur - .01); wave(); hubs(); aria() }
  strip.addEventListener('pointerdown', e => {
    if (e.button) return
    const was = playing; if (was) { silence(); playing = false }
    drag = { was, t: performance.now(), g: 0 }; strip.setPointerCapture(e.pointerId); render(cur); jump(e)
  })
  const jump = e => {
    const b = strip.getBoundingClientRect(), p = (e.clientX - b.left) / b.width * TRACKS[cur].dur, now = performance.now()
    const v = (p - pos) / Math.max(.016, (now - drag.t) / 1000); drag.t = now
    for (const r of reels) r.a += (p - pos) * 140
    seek(p)
    if (now - drag.g > 45) { drag.g = now; grain(p, v / 4) }
  }
  strip.addEventListener('pointermove', e => { if (drag) jump(e) })
  for (const t of ['pointerup', 'pointercancel']) strip.addEventListener(t, () => { if (!drag) return; const { was } = drag; drag = null; if (was) start() })
  strip.addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[e.key]
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? TRACKS[cur].dur - 1 : d ? pos + d : null
    if (to === null) return
    e.preventDefault(); seek(to); if (playing) start()
  })
  play.addEventListener('click', () => (playing ? stop() : start()))
  mute.addEventListener('click', () => { muted = !muted; if (out) out.gain.setTargetAtTime(muted ? 0 : 1, ac.currentTime, .015); mute.setAttribute('aria-pressed', muted) })

  function aria() { strip.setAttribute('aria-valuemax', TRACKS[cur].dur); strip.setAttribute('aria-valuenow', Math.round(pos)); strip.setAttribute('aria-valuetext', `${time(pos)} of ${time(TRACKS[cur].dur)}, ${TRACKS[cur].name}`) }
  function ui() {
    root.classList.toggle('playing', playing); play.setAttribute('aria-label', `${playing ? 'Pause' : 'Play'} ${TRACKS[cur].name}`)
    rows.forEach((b, i) => { if (i === cur) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current') }); aria()
  }
  function hubs() {
    const p = pos / TRACKS[cur].dur
    // Tape moves from one pack to the other by area, so the radii follow a square root.
    const rad = k => Math.sqrt(46 ** 2 + (98 ** 2 - 46 ** 2) * k)
    reels[0].pack.setAttribute('r', rad(1 - p)); reels[1].pack.setAttribute('r', rad(p))
    if (!reduced()) for (const r of reels) r.hub.setAttribute('transform', `rotate(${(-r.a % 360).toFixed(1)})`)
  }
  function wave() {
    const d = Math.min(devicePixelRatio || 1, 2), w = Math.round(strip.clientWidth * d), h = Math.round(strip.clientHeight * d)
    if (!w) return
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h }
    const c = cv.getContext('2d'), pk = TRACKS[cur].data?.peaks, step = 5 * d, n = Math.floor(w / step), head = pos / TRACKS[cur].dur * w
    c.clearRect(0, 0, w, h)
    for (let i = 0; i < n; i++) {
      const v = pk ? pk[Math.floor(i / n * pk.length)] : .04, bh = Math.max(2 * d, v * h * .82), x = i * step
      c.fillStyle = x < head ? '#c6f21a' : '#8d8c88'; c.fillRect(x, (h - bh) / 2, 3 * d, bh)
    }
    c.fillStyle = '#fff'; c.fillRect(clamp(head - 1.5 * d, 0, w - 3 * d), 0, 3 * d, h)
  }
  function run() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick) } }
  function tick(now) {
    raf = 0
    const dt = Math.min(.05, (now - last) / 1000); last = now
    if (playing && src) {
      pos = clamp(ac.currentTime - startAt, 0, TRACKS[cur].dur); wave(); hubs(); if (Math.round(pos) !== +strip.getAttribute('aria-valuenow')) aria()
      const p = pos / TRACKS[cur].dur
      reels[0].a += dt * 90 / Math.sqrt(.22 + .78 * (1 - p)); reels[1].a += dt * 90 / Math.sqrt(.22 + .78 * p)
      an.getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v
      const l = Math.sqrt(s / buf.length); level += (l - level) * .35; floor += (l - floor) * .04
      onLevel(level, l > floor * 1.45 + .02 && now - lastSwap > 240 && (lastSwap = now))
    } else { level *= .86; onLevel(level, false) }
    if (playing || level > .003) raf = requestAnimationFrame(tick)
  }

  // Posters swap places on the hits, and the rehearsal photo is overprinted as the level rises.
  const box = document.querySelector('[data-panels]')
  const cells = Array.from({ length: 6 }, (_, i) => {
    const e = document.createElement('div'); e.style.setProperty('--sc', i % 3); e.style.setProperty('--sr', i / 3 | 0); return e
  })
  const seats = [0, 1, 2, 3, 4, 5], seat = () => cells.forEach((e, i) => { e.style.setProperty('--c', seats[i] % 3); e.style.setProperty('--r', seats[i] / 3 | 0) })
  const swap = () => { const a = Math.random() * 6 | 0, b = (a + 1 + (Math.random() * 5 | 0)) % 6; [seats[a], seats[b]] = [seats[b], seats[a]]; seat() }
  near(box, () => { seat(); box.append(...cells); box.classList.add('live') })

  const band = document.querySelector('[data-band]')
  let plate = null
  near(band, () => readable(band.querySelector('img')).then(i => { plate = plateGL(band.querySelector('canvas'), i, .5, .5); if (plate) band.classList.add('gl') }).catch(() => {}))
  onLevel = (l, hit) => {
    if (reduced()) return
    if (hit) swap()
    if (plate) { const k = clamp(l * 3.4, 0, 1); plate.s.tone = k; plate.s.cell = 4 + k * 7; plate.s.z = 1 + k * .05; plate.draw() }
  }

  near(root, () => { render(0); wave() })
  new ResizeObserver(wave).observe(strip)
  ui(); hubs()
}
