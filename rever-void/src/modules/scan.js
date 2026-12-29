import { quad, cover } from './gl.js'
import { readable, clamp, lerp } from './env.js'

// The hero is photocopier glass. A lamp travels down and prints the next original over the last.
// Move the pointer while it travels and you drag the paper: each row keeps the offset it was
// scanned at, so the path of the hand ends up in the print.
const ROWS = 256, PASS = 1700
const FRAG = `
uniform sampler2D A,B,O;uniform float bar,lit;uniform vec4 fa,fb;uniform vec2 res;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){
  vec4 o=texture2D(O,vec2(v.y,.5));
  bool n=v.y<bar;
  vec2 uv=v;uv.x+=((n?o.r:o.g)-.5)*.6;
  vec3 c=n?texture2D(A,uv*fa.xy+fa.zw).rgb:texture2D(B,uv*fb.xy+fb.zw).rgb;
  vec2 px=floor(v*res/1.5);
  c=(c-.5)*1.14+.52+(h(px)-.5)*.13;
  c+=step(.9965,h(vec2(px.x,3.)))*.09;
  float d=abs(v.y-bar);
  c+=lit*(exp(-d*150.)*1.1+exp(-d*22.)*.28*step(bar,v.y));
  gl_FragColor=vec4(c,1.);
}`

export function scan({ reduced }) {
  const fig = document.querySelector('[data-scan]'), canvas = fig.querySelector('canvas')
  const btn = document.querySelector('.scan-btn'), glass = fig.parentElement
  const imgs = [fig.querySelector('.scan-a'), fig.querySelector('.scan-b')]
  let face = 0 // which original is on top

  const label = () => { btn.textContent = face ? 'Scan the group' : 'Scan the portrait' }
  const plain = () => { face ^= 1; fig.classList.toggle('show-b', !!face); label() }
  label()
  if (reduced()) { btn.addEventListener('click', plain); return }

  Promise.all(imgs.map(readable)).then(tex => {
    const q = quad(canvas, FRAG)
    if (!q) { btn.addEventListener('click', plain); return }
    const { gl, u } = q
    const units = [q.texture(tex[0], 'A'), q.texture(tex[1], 'B')], rowUnit = q.texture(null, 'O')
    const rows = new Uint8Array(ROWS * 4).fill(128)
    let front = 0, bar = 1, t0 = 0, raf = 0, last = 0, x = 0, x0 = 0, soft = 0, inside = false, dwell = 0, moved = 0

    const draw = () => {
      const d = q.resize(1.5), w = canvas.width, h = canvas.height
      const fit = [cover(tex[0], w, h, .5, .14), cover(tex[1], w, h, .5, .47)]
      gl.uniform1i(u('A'), units[front]); gl.uniform1i(u('B'), units[front ^ 1])
      gl.uniform4fv(u('fa'), fit[front]); gl.uniform4fv(u('fb'), fit[front ^ 1])
      gl.uniform2f(u('res'), w / d, h / d)
      gl.uniform1f(u('bar'), bar); gl.uniform1f(u('lit'), bar < 1.02 && raf ? 1 : 0)
      gl.activeTexture(gl.TEXTURE0 + rowUnit)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, ROWS, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, rows)
      q.draw()
    }
    const tick = now => {
      raf = requestAnimationFrame(tick)
      const p = clamp((now - t0) / PASS, 0, 1.03), row = Math.min(ROWS, Math.floor(p * ROWS))
      soft = lerp(soft, x - x0, .22)
      const off = front ? clamp(soft * .12, -.04, .04) : clamp(soft, -.28, .28) // go easy on the face
      for (let i = last; i < row; i++) rows[i * 4] = Math.round((off / .6 + .5) * 255)
      last = row; bar = p
      if (p >= 1.03) { cancelAnimationFrame(raf); raf = 0; bar = 1.03; if (front || (inside && now - moved < 1500)) dwell = setTimeout(pass, 800) }
      draw()
    }
    const pass = () => {
      if (raf) return
      clearTimeout(dwell); dwell = 0
      front ^= 1; face = front; label()
      for (let i = 0; i < ROWS; i++) { rows[i * 4 + 1] = rows[i * 4]; rows[i * 4] = 128 }
      last = 0; soft = 0; x0 = x; bar = 0; t0 = performance.now()
      raf = requestAnimationFrame(tick)
    }

    bar = 1.03; draw(); fig.classList.add('gl')
    new ResizeObserver(() => { if (!raf) draw() }).observe(canvas)

    btn.addEventListener('click', () => { inside = false; pass() })
    // It keeps scanning while the hand keeps moving, then rests on the group.
    glass.addEventListener('pointermove', e => {
      x = e.clientX / innerWidth; moved = performance.now()
      if (inside && !raf && !dwell) pass()
    })
    glass.addEventListener('pointerenter', e => {
      if (e.pointerType === 'touch') return
      x = e.clientX / innerWidth; inside = true; moved = performance.now(); pass()
    })
    glass.addEventListener('pointerleave', () => { inside = false })
    // One pass on arrival, so the glass is seen working before it is touched.
    setTimeout(() => { if (!raf && !dwell && scrollY < innerHeight / 2) pass() }, 900)
  }).catch(() => btn.addEventListener('click', plain))
}
