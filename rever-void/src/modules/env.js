const mq = matchMedia('(prefers-reduced-motion: reduce)')
export const reduced = () => mq.matches
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
export const lerp = (a, b, t) => a + (b - a) * t
export const outExpo = t => (t >= 1 ? 1 : 1 - 2 ** (-10 * t))

// Run once, when the element is about to enter the viewport.
export function near(el, fn, margin = '600px') {
  const io = new IntersectionObserver(es => {
    if (es.some(e => e.isIntersecting)) { io.disconnect(); fn() }
  }, { rootMargin: margin })
  io.observe(el)
}

export async function loaded(img) {
  img.loading = 'eager'
  if (!img.complete || !img.naturalWidth) await new Promise((ok, no) => { img.onload = ok; img.onerror = no })
  return img
}

// WebGL may only read images the browser counts as same-origin. In a sandboxed frame they are not,
// so ask for a CORS copy; if that is refused too, the caller falls back to plain CSS.
export async function readable(img) {
  await loaded(img)
  const c = document.createElement('canvas').getContext('2d')
  c.canvas.width = c.canvas.height = 1
  try { c.drawImage(img, 0, 0, 1, 1); c.getImageData(0, 0, 1, 1); return img } catch {
    const copy = new Image()
    copy.crossOrigin = 'anonymous'; copy.src = img.currentSrc
    return loaded(copy)
  }
}
