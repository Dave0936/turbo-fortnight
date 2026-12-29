import { clamp } from './env.js'

const TRACKS = [
  { kind: 'drum', name: 'Riso drum', dur: 24 },
  { kind: 'light', name: 'Strip light', dur: 20 },
  { kind: 'overlock', name: 'Overlocker', dur: 20 },
  { kind: 'bye', name: 'Bye bye', dur: 32 }
]
const time = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

// onLevel gets the loudness of what is playing, 0 to 1, so the sheet can move with it.
export function deck(onLevel) {
  const root = document.querySelector('[data-deck]'), play = root.querySelector('.play'), mute = root.querySelector('.mute')
  const strip = root.querySelector('.wave'), cv = strip.querySelector('canvas'), clock = root.querySelector('.time'), list = document.querySelector('.tracks ol')
  let cur = 0, pos = 0, playing = false, muted = false, raf = 0, src = null, startAt = 0
  let ac, out, an, level = 0, peak = .08, buf = new Float32Array(1024), drag = null, worker

  const rows = TRACKS.map((t, i) => {
    const li = document.createElement('li'), b = document.createElement('button'), n = document.createElement('span'), d = document.createElement('span')
    b.type = 'button'; n.textContent = t.name; d.textContent = time(t.dur); b.append(n, d); li.append(b); list.append(li)
    b.addEventListener('click', () => { if (i === cur && playing) stop(); else { if (i !== cur) select(i); start() } })
    return b
  })

  // Audio is made in a worker the first time a track is needed. Some embeds forbid workers; then it is made here.
  const render = i => (TRACKS[i].ready ||= new Promise(ok => {
    const t = TRACKS[i]
    t.done = d => { if (t.data) return; t.data = d; if (i === cur) wave(); ok(d) }
    const here = async () => { const { synth } = await import('./synth.js'); TRACKS.forEach((t, id) => { if (t.done && !t.data) t.done(synth({ id, kind: t.kind, dur: t.dur })) }) }
    if (worker === null) return here()
    try {
      worker ||= Object.assign(new Worker(new URL('./synth.worker.js', import.meta.url), { type: 'module' }), {
        onmessage: ({ data }) => TRACKS[data.id].done(data),
        onerror: e => { e.preventDefault(); worker = null; here() }
      })
      worker.postMessage({ id: i, kind: t.kind, dur: t.dur })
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
    if (!raf) raf = requestAnimationFrame(tick)
  }
  function stop() { playing = false; silence(); ui() }
  function select(i) { silence(); cur = i; pos = 0; render(i); ui(); wave() }

  // Scrubbing plays short grains at the speed of the hand.
  const grain = (at, speed) => {
    const t = TRACKS[cur]; if (!t.data) return
    graph(); ac.resume()
    const g = ac.createGain(), s = ac.createBufferSource(), n = ac.currentTime, d = .09
    s.buffer = buffer(t); s.playbackRate.value = clamp(Math.abs(speed), .25, 3)
    g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(.8, n + .015); g.gain.linearRampToValueAtTime(0, n + d)
    s.connect(g); g.connect(an); s.start(n, clamp(at, 0, t.dur - .2)); s.stop(n + d)
    if (!raf) raf = requestAnimationFrame(tick)
  }
  const seek = p => { pos = clamp(p, 0, TRACKS[cur].dur - .01); wave(); aria() }
  const jump = e => {
    const b = strip.getBoundingClientRect(), p = (e.clientX - b.left) / b.width * TRACKS[cur].dur, now = performance.now()
    const v = (p - pos) / Math.max(.016, (now - drag.t) / 1000); drag.t = now
    seek(p)
    if (now - drag.g > 45) { drag.g = now; grain(p, v / 4) }
  }
  strip.addEventListener('pointerdown', e => {
    if (e.button) return
    const was = playing; if (was) { silence(); playing = false }
    drag = { was, t: performance.now(), g: 0 }; strip.setPointerCapture(e.pointerId); render(cur); jump(e)
  })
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

  function aria() {
    strip.setAttribute('aria-valuemax', TRACKS[cur].dur); strip.setAttribute('aria-valuenow', Math.round(pos))
    strip.setAttribute('aria-valuetext', `${time(pos)} of ${time(TRACKS[cur].dur)}, ${TRACKS[cur].name}`); clock.textContent = `${time(pos)} / ${time(TRACKS[cur].dur)}`
  }
  function ui() {
    play.textContent = playing ? 'Pause' : 'Play'; play.setAttribute('aria-label', `${playing ? 'Pause' : 'Play'} ${TRACKS[cur].name}`)
    rows.forEach((b, i) => { if (i === cur) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current') }); aria()
  }
  // The waveform is a strip of paper too: loud stretches are tall pleats, and the part already heard is lit.
  function wave() {
    const d = Math.min(devicePixelRatio || 1, 2), w = Math.round(strip.offsetWidth * d), h = Math.round(strip.offsetHeight * d)
    if (!w) return
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h }
    const c = cv.getContext('2d'), pk = TRACKS[cur].data?.peaks, n = 2 * Math.round(w / (13 * d)), sw = w / n, head = pos / TRACKS[cur].dur * w
    const tall = i => { if (!pk) return h * .12; const a = Math.floor(i / (n + 1) * pk.length), b = Math.floor((i + 1) / (n + 1) * pk.length); let m = 0; for (let k = a; k < b; k++) m = Math.max(m, pk[k]); return h * (.1 + .88 * m) }
    c.clearRect(0, 0, w, h)
    const band = (lit, from, to) => {
      c.save(); c.beginPath(); c.rect(from, 0, to - from, h); c.clip()
      for (let i = 0; i < n; i++) {
        const a = tall(i), b = tall(i + 1), x = i * sw, sag = i % 2 ? [h * .035, 0] : [0, h * .035]
        c.fillStyle = lit ? (i % 2 ? '#d9a9bf' : '#ffffff') : (i % 2 ? '#3a3638' : '#5d585b')
        c.beginPath(); c.moveTo(x, (h - a) / 2 + sag[0]); c.lineTo(x + sw + .6, (h - b) / 2 + sag[1]); c.lineTo(x + sw + .6, (h + b) / 2 - sag[1]); c.lineTo(x, (h + a) / 2 - sag[0]); c.fill()
      }
      c.restore()
    }
    band(false, head, w); band(true, 0, head)
    c.fillStyle = '#ff5fa2'; c.fillRect(clamp(head - 2 * d, 0, w - 4 * d), 0, 4 * d, h)
  }
  function tick() {
    raf = 0
    let l = 0
    if (an) { an.getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v; l = Math.sqrt(s / buf.length) }
    if (playing && src) { pos = clamp(ac.currentTime - startAt, 0, TRACKS[cur].dur); wave(); if (Math.round(pos) !== +strip.getAttribute('aria-valuenow')) aria() }
    peak = Math.max(peak * .9995, l, .05); level += (l - level) * (l > level ? .55 : .14)
    onLevel(level < .002 ? 0 : clamp(level / peak))
    if (playing || drag || level > .002) raf = requestAnimationFrame(tick)
  }

  new IntersectionObserver((es, io) => { if (es.some(e => e.isIntersecting)) { io.disconnect(); render(0) } }, { rootMargin: '400px' }).observe(root)
  new ResizeObserver(wave).observe(strip)
  ui()
}
