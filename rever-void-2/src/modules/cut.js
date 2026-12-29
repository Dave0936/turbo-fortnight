// Cuts the flat spreads into panels. A block that crosses a fold is copied into every panel it touches;
// the original stays in the first one and the copies are hidden from assistive tech.
const num = (el, k) => parseFloat(el.style.getPropertyValue(k)) || 0
const EDGE = 'Drop 04 / Void Rever // Nothing is forever // Now shipping worldwide / Online 24/7 / Untitled 04 // Bye bye / '

export function cut() {
  const undo = [], panels = []
  let run = 0
  for (const spread of document.querySelectorAll('.spread')) {
    const items = [...spread.children].filter(e => e.classList.contains('it')), folds = spread.dataset.folds.split(',').map(Number)
    const home = spread.closest('section, footer')
    let from = 0, first = panels.length
    const add = (w, kind = '') => {
      const el = document.createElement('div'); el.className = 'pn ' + kind; el.style.setProperty('--pw', w)
      const p = { el, w, kind, from, at: run, home, spread, e: 0, hover: 0 }
      panels.push(p); spread.append(el); from += w; run += w; return p
    }
    folds.forEach(w => add(w))

    for (const it of items) {
      if (it.matches('[data-pleats]')) { pleat(it, add); undo.push(() => spread.append(it)); it.remove(); continue }
      const x = num(it, '--x'), w = num(it, '--w'), tilt = it.classList.contains('loose') ? 3 : 0
      const mark = document.createComment(''); it.before(mark)
      const hit = panels.slice(first).filter(p => !p.kind && x + w + tilt > p.from + .05 && x - tilt < p.from + p.w - .05)
      hit.forEach((p, i) => {
        const e = i ? it.cloneNode(true) : it
        if (i) { e.setAttribute('aria-hidden', 'true'); e.inert = true; e.removeAttribute('id'); for (const c of e.querySelectorAll('[id]')) c.removeAttribute('id'); for (const c of e.querySelectorAll('img')) c.alt = '' }
        e.style.setProperty('--o', p.from); p.el.append(e)
      })
      if (it.matches('.bg')) for (const p of hit) p.el.classList.add(it.matches('.ink') ? 'dark' : 'pink')
      if (it.matches('[data-still]')) hit[0].still = true
      undo.push(() => { it.style.removeProperty('--o'); mark.replaceWith(it) })
    }
  }
  const total = run
  // One line of small print runs along the top edge of the whole sheet.
  for (const p of panels) {
    p.sh = document.createElement('i'); p.sh.className = 'sh'; p.el.append(p.sh)
    if (p.kind) continue
    const e = document.createElement('span'); e.className = 'edge'; e.setAttribute('aria-hidden', 'true'); e.append(document.createElement('span')); p.el.insertBefore(e, p.sh); p.edge = e
  }
  return { panels, total, remove() { undo.reverse().forEach(f => f()); panels.forEach(p => p.el.remove()) } }
}

// Two photographs sliced into the left and right faces of ten pleats, so the picture depends on where you stand.
export const PLEATS = 10
function pleat(src, add) {
  const [a, b] = src.querySelectorAll('figure'), W = num(src, '--w'), f = W / PLEATS
  for (let i = 0; i < PLEATS * 2; i++) {
    const p = add(f, i % 2 ? 'b' : 'a'), fig = (i % 2 ? b : a).cloneNode(true), k = i >> 1
    if (k) for (const m of fig.querySelectorAll('img')) m.alt = ''
    if (k) fig.setAttribute('aria-hidden', 'true')
    fig.classList.add('slice'); p.el.append(fig); p.fig = fig; p.k = k
  }
}
export { EDGE }
