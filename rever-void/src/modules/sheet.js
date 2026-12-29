import { near } from './env.js'

// A chisel-nib marker on the supplement. Touch draws only after a pen is tapped, so the page still scrolls.
export function sheet() {
  const root = document.querySelector('[data-sheet]'), c = root.querySelector('canvas'), pens = document.querySelectorAll('[data-pen]')
  const INK = { lime: '#c6f21a', ink: '#121110' }
  let pen = 'lime', armed = false, from = null, ctx

  const size = () => {
    const d = Math.min(devicePixelRatio || 1, 2), keep = c.width ? c.cloneNode() : null
    if (keep) keep.getContext('2d').drawImage(c, 0, 0)
    c.width = root.clientWidth * d; c.height = root.clientHeight * d
    ctx = c.getContext('2d')
    if (keep?.width) ctx.drawImage(keep, 0, 0, c.width, c.height)
  }
  near(root, () => { size(); new ResizeObserver(() => { if (Math.abs(c.width / c.height - root.clientWidth / root.clientHeight) > .02 || c.width < root.clientWidth) size() }).observe(root) })

  const at = e => { const b = c.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * c.width, (e.clientY - b.top) / b.height * c.height] }
  const nib = (a, b) => {
    const s = c.width * (pen === 'lime' ? .016 : .011), nx = s * .82, ny = -s * .57
    ctx.fillStyle = INK[pen]
    ctx.beginPath()
    ctx.moveTo(a[0] - nx, a[1] - ny); ctx.lineTo(a[0] + nx, a[1] + ny); ctx.lineTo(b[0] + nx, b[1] + ny); ctx.lineTo(b[0] - nx, b[1] - ny)
    ctx.closePath(); ctx.fill()
    ctx.lineWidth = s * .55; ctx.strokeStyle = INK[pen]; ctx.lineCap = 'round'
    for (const p of [a, b]) { ctx.beginPath(); ctx.moveTo(p[0] - nx, p[1] - ny); ctx.lineTo(p[0] + nx, p[1] + ny); ctx.stroke() }
  }
  c.addEventListener('pointerdown', e => {
    if (e.button || !ctx || (e.pointerType === 'touch' && !armed)) return
    from = at(e); c.setPointerCapture(e.pointerId); nib(from, from)
  })
  c.addEventListener('pointermove', e => {
    if (!from) return
    for (const ev of e.getCoalescedEvents?.() ?? [e]) { const p = at(ev); nib(from, p); from = p }
  })
  for (const t of ['pointerup', 'pointercancel']) c.addEventListener(t, () => { from = null })
  for (const b of pens) b.addEventListener('click', () => {
    pen = b.dataset.pen; armed = true; c.style.touchAction = 'none'; c.classList.toggle('ink', pen === 'ink')
    for (const o of pens) o.setAttribute('aria-pressed', o === b)
  })
  document.querySelector('[data-wipe]').addEventListener('click', () => {
    ctx?.clearRect(0, 0, c.width, c.height); armed = false; c.style.touchAction = ''
  })
}
