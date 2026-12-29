import { clamp, lerp, smooth, damp } from './env.js'
import { cut, EDGE, PLEATS } from './cut.js'

const RATIO = .8            // scroll pixels per pixel of sheet
const PLEAT_OPEN = 1.09     // width of a pleat pair relative to one face

// The folded sheet. Seen from above it is a polyline: creases alternate between z = 0 and a depth
// that is zero in the middle of the window and grows towards both sides.
export function strip() {
  const root = document.documentElement, stage = document.querySelector('.stage'), track = document.querySelector('.track')
  const floor = document.querySelector('.floor path'), svg = document.querySelector('.floor'), tags = document.querySelector('.tags'), btn = document.querySelector('.fold-btn')
  root.classList.add('fold')
  const cutout = cut(), P = cutout.panels, N = P.length
  const off = new AbortController(), on = (t, k, f, o = {}) => t.addEventListener(k, f, { signal: off.signal, ...o })

  // Rest width: what a panel takes up when it is open.
  let u = 7, V = 1440, H = 700, M = 60, rest = 0, heroEnd = 0
  const place = () => { rest = 0; for (const p of P) { p.r = p.kind ? p.w * PLEAT_OPEN / 2 : p.w; p.a = rest; rest += p.r; if (p.kind) heroEnd = rest } }
  const cr = Array.from({ length: N + 1 }, () => ({ x: 0, z: 0 }))

  let s = 0, sTo = 0, sMin = 0, sMax = 1, vel = 0, q = 0, qTo = 0, mx = 0, open = 0, shut = 0, shutTo = 0, hov = -1, noise = 0
  let raf = 0, last = 0, idle = 0

  // Lay out the polyline for focus position f (rest units), then slide it so f sits at the middle, or the ends at the margins.
  function lay(f, still) {
    const speed = still ? 0 : Math.abs(vel), zone = V * .31 * (1 - clamp(speed * .00016, 0, .55)), ramp = V * .3
    const tug = clamp(speed * .00011, 0, .3), closed = still ? 0 : 1 - open, flat = still ? 0 : shut
    const bend = at => Math.max(smooth(zone, zone + ramp, Math.abs(at - f) * u), tug, closed)
    const loud = p => (p && p.home.id === 'sound' && !p.still ? noise * .5 : 0)
    cr[0].x = 0; cr[0].z = 0
    for (let i = 0; i < N; i++) {
      const p = P[i], n = P[i + 1], c = cr[i + 1], back = i % 2 // crease i+1 is a valley when i is odd
      const lid = 1 - Math.max(p.hover, n ? n.hover : 0)
      if (p.kind) {
        const m = p.kind === 'a' ? 1 - q : q, w = p.w * u, wide = lerp(.15, PLEAT_OPEN - .15, m), e = lerp(bend(p.a + p.r / 2), 1, flat)
        c.x = cr[i].x + w * wide * (1 - .72 * e) * lerp(1, .6, flat); c.z = back ? -w * .42 * Math.min(1, .5 + e) : 0
        continue
      }
      const w = p.w * u, lim = (n && !n.kind ? Math.min(n.w, p.w) : p.w) * u
      const e0 = bend(p.a + p.r), beat = still ? 0 : Math.max(loud(p), loud(n)), e = lerp(e0 > .5 ? e0 - beat : e0 + beat * .5, lid, flat)
      c.z = back ? -lim * Math.sin(1.31 * e) : 0
      const dz = c.z - cr[i].z
      c.x = cr[i].x + Math.sqrt(Math.max(w * w * .03, w * w - dz * dz)) * lerp(1, .4, flat * (1 - p.hover))
    }
    // Where is f now?
    let i = 0; while (i < N - 1 && P[i].a + P[i].r < f) i++
    const p = P[i], at = lerp(cr[i].x, cr[i + 1].x, clamp((f - p.a) / p.r))
    return { at, width: cr[N].x }
  }

  function measure() {
    V = innerWidth; H = innerHeight - 128; u = H / 100; M = V * .035
    // The pleats fill the first window whatever its shape, leaving the next fold just in sight.
    const W = clamp((V - M - 66) / u - P[0].w, 84, 190) / PLEAT_OPEN
    for (const p of P) if (p.kind) { p.w = W / PLEATS; p.el.style.setProperty('--pw', p.w); p.fig.style.setProperty('--sx', p.k * p.w); p.fig.style.setProperty('--sw2', W) }
    place()
    // Travel starts with the cover at the left margin and ends with the back cover at the right one.
    const find = (lo, hi, ok) => { for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (ok(m)) hi = m; else lo = m } return hi }
    sMin = find(0, rest * .2, f => lay(f, 1).at > V / 2 - M)
    sMax = find(rest * .8, rest, f => { const l = lay(f, 1); return l.width - l.at < V / 2 - M })
    track.style.height = (sMax - sMin) * u * RATIO + innerHeight + 'px'
    svg.setAttribute('viewBox', `0 0 ${V} ${innerHeight}`)
    edges(); read(true); wake()
  }
  const toScroll = f => (clamp(f, sMin, sMax) - sMin) * u * RATIO
  const read = snap => { sTo = clamp(sMin + scrollY / (u * RATIO), sMin, sMax); if (snap) s = sTo }

  function edges() {
    let name = '', x = 0
    for (const p of P) {
      if (!p.edge) { name = ''; continue }
      if (p.spread.dataset.edge !== name) { name = p.spread.dataset.edge; x = 2 * u }
      const t = p.edge.firstChild, b = document.createElement('b')
      b.textContent = p === P[0] ? '' : name + ' / '; t.replaceChildren(b, EDGE.repeat(5)); t.style.transform = `translateX(${x}px)`; x -= p.w * u
    }
  }

  // Perspective of the stage, repeated here for the shadow on the floor.
  const proj = (x, z) => { const d = H * 2.4, k = d / (d - z), oy = innerHeight * .24; return [V / 2 + (x - V / 2) * k, oy + (30 + H - oy) * k] }

  function draw() {
    const l = lay(s), k = lerp(1, Math.min(1, (V - 2 * M - 70) / l.width), shut)
    const left = lerp(V / 2 - l.at, M, shut)
    const x0 = shut || open < 1 ? lerp(M, left, shut ? 1 : open) : left
    let d = ''
    const sx = H * .1, sz = H * .13
    for (let i = 0; i < N; i++) {
      const p = P[i], a = cr[i], b = cr[i + 1], dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz), w = p.w * u
      const X = x0 + a.x * k, seen = X < V + 300 && x0 + b.x * k > -300
      p.x = X; p.x2 = x0 + b.x * k
      if (seen || p.seen !== false) {
        const flat = Math.abs(dz) < .4
        p.el.style.transform = `translate3d(${(flat && k === 1 ? Math.round(X) : X).toFixed(2)}px,${((1 - k) * H).toFixed(2)}px,${(a.z * k).toFixed(2)}px) rotateY(${(-Math.atan2(dz, dx)).toFixed(4)}rad) scale(${((len + .7) / w * k).toFixed(4)},${k.toFixed(4)})`
        // Light comes from the left: faces turning away darken, faces turning towards it stay white.
        const t = dz / len, dark = t < 0 ? -t * (p.kind ? .3 : .16) : t * (p.kind ? .62 : .5)
        p.sh.style.opacity = dark.toFixed(3)
      }
      p.seen = seen
      if (seen) {
        const q1 = proj(X, a.z * k), q2 = proj(p.x2, b.z * k), q3 = proj(p.x2 + sx * k, b.z * k + sz * k), q4 = proj(X + sx * k, a.z * k + sz * k)
        d += 'M' + [q1, q2, q3, q4].map(v => v[0].toFixed(1) + ' ' + v[1].toFixed(1)).join('L') + 'Z'
      }
    }
    floor.setAttribute('d', d)
    if (shut > .01) label()
  }

  // Section names over the folded-up sheet.
  const names = []
  for (const p of P) { const n = p.kind ? null : p.spread.dataset.edge; if (n && names.at(-1)?.n !== n) names.push({ n, p }) }
  for (const m of names) { m.el = document.createElement('span'); m.el.textContent = m.n; tags.append(m.el) }
  function label() {
    let far = -99
    const y = 30 + H * (1 - Math.min(1, (V - 2 * M - 70) / cr[N].x))
    for (const m of names) { const x = m.p.x; m.el.style.transform = `translate(${x.toFixed(1)}px,${(y - 40).toFixed(1)}px) rotate(-38deg)`; m.el.style.visibility = x - far < 30 ? 'hidden' : ''; if (x - far >= 30) far = x }
  }

  function tick(now) {
    raf = 0
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now
    const was = s
    s = damp(s, sTo, 9, dt); if (Math.abs(s - sTo) < .01) s = sTo
    vel = damp(vel, (s - was) * u / dt, 10, dt); if (Math.abs(vel) < 1) vel = 0
    // The pleats answer to the pointer, and turn over on their own as they are pulled past.
    const pass = smooth(sMin, heroEnd * .98, s)
    q = damp(q, clamp(pass * 1.05 + qTo * (1 - pass)), 7, dt)
    open = open < 1 ? Math.min(1, damp(open, 1.02, 4.2, dt)) : 1
    shut = damp(shut, shutTo, 8, dt); if (Math.abs(shut - shutTo) < .002) shut = shutTo
    let busy = 0
    P.forEach((p, i) => { const to = shutTo && i === hov ? 1 : 0; p.hover = damp(p.hover, to, 11, dt); if (Math.abs(p.hover - to) > .003) busy = 1; else p.hover = to })
    draw(); mark()
    root.style.setProperty('--q', q.toFixed(3)); grade()
    const goal = clamp(pass * 1.05 + qTo * (1 - pass))
    if (busy || s !== sTo || vel || open < 1 || shut !== shutTo || noise > .004 || Math.abs(q - goal) > .002) idle = 0; else idle++
    if (idle < 3) raf = requestAnimationFrame(tick)
  }
  const wake = () => { idle = 0; if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick) } }

  // The name on the cover is copied down as the portrait takes over.
  const h1 = document.getElementById('h1'), GR = ['', 'g10', 'g20', 'g35', 'g50', 'g70', 'g100']; let gr = -1
  function grade() { const g = open < .97 ? Math.round((1 - open) * 6) : Math.round(clamp((q - .1) / .8) * 6); if (g !== gr) { gr = g; h1.className = GR[g] } }

  // Which section is in the middle?
  const links = [...document.querySelectorAll('.bar a[href^="#"]')]; let cur
  const NAV = { lab: '#lab', zines: '#zines', garments: '#garments', sound: '#sound', order: '#order' }
  function mark() {
    const i = P.findIndex(p => p.a + p.r > s), p = P[i]
    let id = p.home.id; if (id === 'lab' && p.spread.dataset.edge === 'Issue 04') id = 'zines'
    if (id === cur) return; cur = id
    for (const a of links) if (a.hash === NAV[id]) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current')
  }

  // Travel
  let landing = false
  let ride = 0
  function go(f, ms) {
    cancelAnimationFrame(ride)
    const from = scrollY, to = toScroll(f), t0 = performance.now(); ms ??= clamp(420 + Math.abs(to - from) * .09, 420, 1500)
    const step = now => { const t = clamp((now - t0) / ms), k = t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2; scrollTo(0, lerp(from, to, k)); if (t < 1) ride = requestAnimationFrame(step) }
    ride = requestAnimationFrame(step)
  }
  const panelOf = el => P.find(p => p.el.contains(el)) || P.find(p => p.home === el || p.spread === el || (el.contains && el.contains(p.el)))
  // Put the start of a block a little left of the middle, so what follows it is open too.
  const focusOf = el => { const p = panelOf(el); if (!p) return sMin; const x = parseFloat(el.style?.getPropertyValue('--x')); return p.a + (x ? clamp(x - p.from, 0, p.w) : 0) + (V * .5 - V * .14) / u }
  const visit = (hash, ms) => { let el = hash === '#top' || hash === '#sheet' ? P[0].home : document.getElementById(hash.slice(1)); if (!el) return false; fold(false); go(el === P[0].home ? sMin : focusOf(el.querySelector('[data-land]') || el), ms)
    // Move the keyboard along with the sheet.
    const to = hash === '#sheet' ? document.getElementById('sheet') : el.querySelector('h1,h2,h3') || el; to.tabIndex = -1; landing = true; to.focus({ preventScroll: true }); landing = false
    return true
  }
  on(document, 'click', e => {
    const a = e.target.closest?.('a[href^="#"]'); if (!a || e.metaKey || e.ctrlKey) return
    if (a.matches('[data-archive]')) { e.preventDefault(); return fold(true) }
    if (visit(a.hash)) { e.preventDefault(); try { history.replaceState(null, '', a.hash) } catch {} }
  })
  on(window, 'scroll', () => { read(); if (shutTo && Math.abs(sTo - s) * u > 40) fold(false); wake() }, { passive: true })
  // A sideways swipe on a trackpad pulls the sheet as well.
  on(window, 'wheel', e => { cancelAnimationFrame(ride); if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && !e.ctrlKey) { e.preventDefault(); scrollBy(0, e.deltaX) } }, { passive: false })
  on(window, 'resize', measure)
  on(document, 'focusin', e => {
    const p = P.find(p => p.el.contains(e.target)); if (!p || landing || !e.target.matches(':focus-visible')) return
    const box = e.target.getBoundingClientRect(); if (box.left > V * .1 && box.right < V * .9) return
    fold(false); go(p.a + p.r / 2, 380)
  })

  // Pointer: pleats, and pulling the sheet by hand.
  let drag = null, pulled = 0
  on(document, 'click', e => { if (performance.now() - pulled < 60) { e.preventDefault(); e.stopImmediatePropagation() } }, { capture: true })
  on(stage, 'pointermove', e => {
    mx = e.clientX / V
    if (e.pointerType !== 'touch') qTo = smooth(.34, .9, mx)
    if (drag) {
      const dx = e.clientX - drag.x
      if (!drag.on && Math.abs(dx) > 6) { drag.on = true; root.classList.add('pull'); stage.setPointerCapture(e.pointerId) }
      if (drag.on) { scrollTo(0, drag.y - dx * RATIO * 1.15); drag.v = lerp(drag.v, e.movementX, .4) }
    }
    if (shutTo) { const t = e.target.closest('.pn'); const h = t ? P.findIndex(p => p.el === t) : -1; if (h !== hov) hov = h }
    wake()
  })
  on(stage, 'pointerdown', e => {
    if (e.button || shutTo || e.target.closest('input,select,textarea,.wave')) return
    if (e.pointerType !== 'touch' && e.target.closest('p,h1,h3,li,td,th,caption,a,button,label,legend,pre')) return
    drag = { x: e.clientX, y: scrollY, v: 0 }; cancelAnimationFrame(ride)
  })
  for (const k of ['pointerup', 'pointercancel']) on(stage, k, () => {
    if (!drag) return
    if (drag.on) { root.classList.remove('pull'); pulled = performance.now(); if (Math.abs(drag.v) > 4) go(sMin + (scrollY - drag.v * 14) / (u * RATIO), 700) }
    drag = null
  })

  function fold(v) {
    if (!!shutTo === v) return
    shutTo = v ? 1 : 0; hov = -1; root.classList.toggle('shut', v); btn.setAttribute('aria-pressed', v); btn.textContent = v ? 'Open it out' : 'Fold it up'; wake()
  }
  on(btn, 'click', () => fold(!shutTo))
  on(stage, 'click', e => { if (!shutTo || drag?.on) return; const t = e.target.closest('.pn'); if (!t) return; e.preventDefault(); const p = P.find(p => p.el === t); fold(false); go(p.kind ? sMin : p.a + p.r / 2, 900) })
  on(document, 'keydown', e => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d || e.altKey || e.metaKey || e.ctrlKey || e.target.closest('input,select,textarea,.wave')) return
    e.preventDefault(); scrollBy(0, d * V * .22)
  })
  on(document, 'keydown', e => { if (e.key === 'Escape' && shutTo) { fold(false); btn.focus() } })

  measure()
  document.fonts?.ready.then(() => { edges(); wake() })
  if (location.hash.length > 1 && visit(location.hash, 1)) { read(true); open = 1 }
  return {
    noise(v) { noise = v; wake() },
    visit,
    remove() { off.abort(); cancelAnimationFrame(raf); cancelAnimationFrame(ride); cutout.remove(); root.classList.remove('fold', 'shut', 'pull'); tags.textContent = ''; h1.className = ''; track.style.height = '' }
  }
}
