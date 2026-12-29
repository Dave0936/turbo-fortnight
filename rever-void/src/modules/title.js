import { clamp, lerp } from './env.js'

// REVER and VOID share one fixed measure. The slashes are the boundary: move it and one word
// takes width from the other. Widths in ems were measured from Archivo Black at -.03em.
const W = [62, 70, 80, 90, 100, 112, 125]
const R = [2.312, 2.597, 2.948, 3.304, 3.658, 4.025, 4.424]
const V = [1.721, 1.917, 2.159, 2.404, 2.648, 2.885, 3.144]
const FREE = 6.23 - 0.77 // measure minus slashes and their gaps

const at = (x, xs, ys) => {
  let i = 1
  while (i < xs.length - 1 && x > xs[i]) i++
  return lerp(ys[i - 1], ys[i], (x - xs[i - 1]) / (xs[i] - xs[i - 1]))
}

export function title({ reduced }) {
  const hero = document.querySelector('.hero')
  const r = hero.querySelector('.t-r'), v = hero.querySelector('.t-v')
  const wide = matchMedia('(min-width:761px)')
  const min = R[0], max = FREE - V[0]
  let cur = 2.948, goal = cur, raf = 0

  const paint = () => {
    raf = 0
    cur = lerp(cur, goal, 0.14)
    r.style.fontStretch = at(cur, R, W).toFixed(2) + '%'
    v.style.fontStretch = clamp(at(FREE - cur, V, W), 62, 125).toFixed(2) + '%'
    if (Math.abs(goal - cur) > 0.002) raf = requestAnimationFrame(paint)
  }
  const go = g => { goal = clamp(g, min, max); raf ||= requestAnimationFrame(paint) }

  hero.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' || !wide.matches || reduced()) return
    go(lerp(min, max, e.clientX / innerWidth))
  })
  wide.addEventListener('change', () => { if (!wide.matches) { cancelAnimationFrame(raf); raf = 0; r.style.fontStretch = v.style.fontStretch = '' } })
}
