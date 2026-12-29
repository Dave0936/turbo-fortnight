import { clamp, damp, smooth } from './env.js'

// Phones: the sheet hangs down the page and unfolds upwards out of the bottom edge as it is read.
// Nothing changes size in the layout, so the page scrolls normally and text is flat where you read it.
export function column() {
  const root = document.documentElement, strip = document.querySelector('.strip'), off = new AbortController(), o = { signal: off.signal, passive: true }
  root.classList.add('hang')
  const leaves = [...strip.querySelectorAll('.it')].filter(e => getComputedStyle(e).display !== 'none' && !e.hidden).map(el => ({ el }))
  const pl = document.querySelector('[data-pleats]'), figs = [...pl.querySelectorAll('figure')], N = 8, faces = []
  for (let i = 0; i < N * 2; i++) {
    const d = document.createElement('div'), f = figs[i % 2].cloneNode(true); d.className = 'face'; d.setAttribute('aria-hidden', 'true')
    for (const m of f.querySelectorAll('img')) m.alt = ''
    f.style.left = `${-(i >> 1) * 100}%`; f.style.width = N * 100 + '%'
    const s = document.createElement('i'); d.append(f, s); pl.append(d); faces.push({ d, s })
  }
  pl.classList.add('cut')
  const h1 = document.getElementById('h1'), GR = ['', 'g10', 'g20', 'g35', 'g50', 'g70', 'g100']
  let H = 1, max = 1, raf = 0, last = 0, q = 1, touch = 0, PW = 1, PT = 0, PH = 1, first = true

  function measure() {
    H = innerHeight; for (const l of leaves) l.el.style.transform = ''
    const y = scrollY; for (const l of leaves) { const b = l.el.getBoundingClientRect(); l.t = b.top + y; l.h = b.height; l.was = '' }
    max = root.scrollHeight - H; PW = pl.clientWidth; PH = pl.clientHeight; PT = leaves.find(l => l.el === pl).t; wake()
  }
  function tick(now) {
    raf = 0
    const dt = Math.min(.05, (now - last) / 1000 || .016), y = scrollY; last = now
    const to = clamp(smooth(PT * .25, PT + PH * .45, y) + touch); q = damp(q, to, first ? 3 : 9, dt); if (Math.abs(q - to) < .02) first = false
    const w = PW / (N * 1.12), drop = PW * .022; let x = 0
    faces.forEach(({ d, s }, i) => {
      const m = i % 2 ? q : 1 - q, k = .1 + m * .92
      d.style.width = w + 'px'; d.style.transform = `matrix(${k + .01},${(i % 2 ? -drop : drop) / w},0,1,${x},${i % 2 ? drop : 0})`; x += k * w
      s.style.opacity = i % 2 ? .45 * (1 - m) + .05 : .3 * (1 - m)
    })
    h1.className = GR[Math.round(clamp((q - .1) / .8) * 6)]

    // Leaves below the reading area fold away, alternately back and forward.
    const end = clamp((max - y) / (H * .5))
    let lost = 0, z = 0
    strip.style.perspectiveOrigin = `50% ${y + H * .35}px`
    leaves.forEach((l, i) => {
      const top = l.t - y - lost
      let tf = ''
      if (l.t + l.h > y && top < H * 1.3 && i) {
        const e = smooth(H * .56, H * 1.02, top) * end, n = leaves[i + 1], lim = Math.min(l.h, n ? n.h : l.h, H * .6)
        const z2 = z < 0 ? 0 : -lim * Math.sin(1.2 * e), dz = z2 - z, hy = Math.sqrt(Math.max(l.h * l.h * .05, l.h * l.h - dz * dz))
        if (Math.abs(dz) > .5) { tf = `translate3d(0,${-lost}px,${z}px) rotateX(${Math.atan2(dz, hy)}rad)`; l.shade = Math.abs(dz) / l.h * (dz < 0 ? .5 : .25) } else if (lost > .5) tf = `translate3d(0,${-lost}px,0)`
        lost += l.h - hy; z = Math.abs(z2) < .5 ? 0 : z2
      }
      if (tf !== l.was) { l.el.style.transform = tf; l.el.style.setProperty('--shade', tf ? (l.shade || 0).toFixed(3) : 0); l.was = tf }
    })
    if (Math.abs(q - to) > .003) wake()
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(tick) }
  addEventListener('scroll', wake, o); addEventListener('resize', measure, o)
  pl.addEventListener('pointermove', e => { touch = clamp((e.clientX / PW - .15) / .7) * (1 - smooth(0, PT, scrollY) * .5); wake() }, o)
  new ResizeObserver(measure).observe(strip)
  measure()
  return { noise() {}, remove() { off.abort(); cancelAnimationFrame(raf); root.classList.remove('hang'); pl.classList.remove('cut'); faces.forEach(f => f.d.remove()); leaves.forEach(l => { l.el.style.transform = '' }); h1.className = '' } }
}
