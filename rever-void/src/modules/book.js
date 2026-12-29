import { clamp, lerp, near, outExpo } from './env.js'

const url = n => `${import.meta.env.BASE_URL}images/zine/${n}.webp`
const PAGES = [
  ['cover', 'Cover of Issue 04: Hello, Nothing is rever, Forever, Anything is bye, For bye.'],
  ['p1', 'The word Nothing filling an orange page in black.'],
  ['p2', 'Halftone portrait, black on orange.'],
  ['p3', 'Halftone of friends on concrete stairs, left half.'],
  ['p4', 'Halftone of friends on concrete stairs, right half, with an orange overprint.'],
  ['p5', 'Halftone of a crouched figure in dark knitwear against an orange block.'],
  ['p6', 'The words Is rever above a halftone of the hoodie.'],
  ['p7', 'Halftone of the basement rehearsal, left half.'],
  ['p8', 'Halftone of the basement rehearsal, right half.'],
  ['p9', 'Back cover, black: For bye.']
]

export function book({ reduced }) {
  const el = document.querySelector('.book'), status = document.querySelector('.book-ctl .sr')
  const [back, next] = document.querySelectorAll('[data-turn]')
  const n = PAGES.length / 2
  const leaves = Array.from({ length: n }, (_, i) => {
    const leaf = document.createElement('div')
    leaf.className = 'leaf'
    for (const [name, alt] of [PAGES[i * 2], PAGES[i * 2 + 1]]) {
      const side = document.createElement('div'), img = new Image(840, 1190)
      img.alt = alt; img.draggable = false
      img.dataset.src = url(name)
      side.append(img); leaf.append(side)
    }
    el.append(leaf)
    return { leaf, a: i ? 0 : 1, raf: 0 }
  })
  el.insertAdjacentHTML('beforeend', '<i class="staple"></i><i class="staple"></i>')
  // The open spread and the leaf after it load on approach, the rest once the book is on screen.
  const waiting = [...el.querySelectorAll('[data-src]')], load = list => { for (const i of list) i.src = i.dataset.src }
  near(el, () => load(waiting.slice(1, 5)))
  near(el, () => load([waiting[0], ...waiting.slice(5)]), '-120px')

  let open = 1 // a copy lies open beside the cover
  const paint = () => {
    leaves.forEach(({ leaf, a }, i) => {
      leaf.style.setProperty('--a', a)
      leaf.style.setProperty('--shade', (Math.sin(a * Math.PI) * .35).toFixed(3))
      leaf.style.zIndex = a > .5 ? i + 1 : n - i
      const [front, rear] = leaf.children
      front.inert = a > .5 || (i > 0 && leaves[i - 1].a < .5)
      rear.inert = a < .5 || (i < n - 1 && leaves[i + 1].a > .5)
    })
    // Shut, the cover sits centred. Open, the spine does.
    const s = leaves[0].a, e = leaves[n - 1].a
    el.style.setProperty('--shift', (e - (1 - s)).toFixed(4))
    el.style.setProperty('--open', (s * (1 - e)).toFixed(3))
  }
  const say = () => {
    back.disabled = open === 0; next.disabled = open === n
    status.textContent = open === 0 ? 'Front cover' : open === n ? 'Back cover' : `Spread ${open} of ${n - 1}`
  }
  const to = (l, goal) => {
    cancelAnimationFrame(l.raf)
    const from = l.a, t0 = performance.now(), dur = reduced() ? 1 : 900
    const step = now => {
      const t = clamp((now - t0) / dur, 0, 1)
      l.a = lerp(from, goal, outExpo(t)); paint()
      if (t < 1) l.raf = requestAnimationFrame(step)
    }
    l.raf = requestAnimationFrame(step)
  }
  const turn = d => {
    const k = clamp(open + d, 0, n)
    if (k === open) return
    to(leaves[d > 0 ? open : open - 1], d > 0 ? 1 : 0)
    open = k; say()
  }
  back.addEventListener('click', () => turn(-1))
  next.addEventListener('click', () => turn(1))

  let drag = null
  el.addEventListener('pointerdown', e => {
    if (e.button) return
    const b = el.getBoundingClientRect(), right = e.clientX > b.left + b.width / 2
    const l = right ? leaves[open] : leaves[open - 1]
    drag = { x: e.clientX, w: b.width, right, l, moved: false }
    el.setPointerCapture(e.pointerId)
  })
  el.addEventListener('pointermove', e => {
    if (!drag?.l) return
    const dx = e.clientX - drag.x
    if (Math.abs(dx) > 5) drag.moved = true
    if (!drag.moved) return
    cancelAnimationFrame(drag.l.raf)
    drag.l.a = clamp((drag.right ? 0 : 1) - dx / (drag.w * .8), 0, 1); paint()
  })
  const drop = () => {
    if (!drag) return
    const { l, right, moved } = drag; drag = null
    if (!l) return
    const go = !moved || (right ? l.a > .22 : l.a < .78)
    if (go) turn(right ? 1 : -1); else to(l, right ? 0 : 1)
  }
  el.addEventListener('pointerup', drop)
  el.addEventListener('pointercancel', () => { if (drag?.l) to(drag.l, drag.right ? 0 : 1); drag = null })
  paint(); say()
}
