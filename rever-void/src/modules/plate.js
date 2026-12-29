import { quad, cover } from './gl.js'
import { near, readable, clamp, lerp, outExpo } from './env.js'

// Garment photographs. Choosing a spec enlarges that part of the photo the way a copier would:
// the lens bulges on the way in and the enlargement breaks into halftone.
const FRAG = `
uniform sampler2D T;uniform vec4 f;uniform vec2 res,c;uniform float z,b,tone,cell;
void main(){
  vec2 p=v-.5;float r=dot(p,p);
  p*=1.+b*(r-.35)*1.5;
  vec2 uv=clamp(c+p/z,0.,1.);
  vec3 col=texture2D(T,uv*f.xy+f.zw).rgb;
  float l=dot(col,vec3(.3,.59,.11));l=clamp((l-.5)*1.25+.54,0.,1.);
  vec2 q=v*res;float a=.384;q=vec2(q.x*cos(a)+q.y*sin(a),-q.x*sin(a)+q.y*cos(a))*3.14159/cell;
  float s=(sin(q.x)*sin(q.y)+1.)*.5;s=.06+.88*s;
  float k=clamp((l-s)*cell*.9+.5,0.,1.);
  vec3 dot3=mix(vec3(.07,.066,.063),vec3(.965,.965,.957),k);
  gl_FragColor=vec4(mix(col,dot3,tone),1.);
}`

export function plateGL(canvas, img, fx = .5, fy = .5) {
  const q = quad(canvas, FRAG)
  if (!q) return null
  q.texture(img, 'T')
  const { gl, u } = q
  const s = { x: .5, y: .5, z: 1, b: 0, tone: 0, cell: 5 }
  const draw = () => {
    const d = q.resize(), w = canvas.width, h = canvas.height, m = .5 / s.z
    s.cx = clamp(s.x, m, 1 - m); s.cy = clamp(s.y, m, 1 - m)
    gl.uniform4fv(u('f'), cover(img, w, h, fx, fy)); gl.uniform2f(u('res'), w / d, h / d); gl.uniform2f(u('c'), s.cx, s.cy)
    for (const k of ['z', 'b', 'tone', 'cell']) gl.uniform1f(u(k), s[k])
    q.draw()
  }
  draw()
  new ResizeObserver(draw).observe(canvas)
  return { s, draw }
}

export function plates({ reduced }) {
  for (const fig of document.querySelectorAll('[data-plate]')) {
    const canvas = fig.querySelector('canvas'), img = fig.querySelector('img'), arrow = fig.querySelector('.arrow')
    const specs = [...fig.parentElement.querySelectorAll('.spec button')]
    let p = null, raf = 0, from = null, held = null, current = null
    near(fig, () => readable(img).then(tex => { p = plateGL(canvas, tex); if (p) fig.classList.add('gl') }).catch(() => {}))

    const move = (goal, on) => {
      cancelAnimationFrame(raf)
      const t0 = performance.now(), dur = reduced() ? 1 : 750
      fig.classList.toggle('on', on)
      const step = now => {
        const t = clamp((now - t0) / dur, 0, 1), e = outExpo(t)
        for (const k of ['x', 'y', 'z', 'tone']) p.s[k] = lerp(from[k], goal[k], e)
        p.s.b = reduced() ? 0 : Math.sin(Math.min(1, e) * Math.PI) * -1.1
        p.draw()
        if (t < 1) raf = requestAnimationFrame(step)
      }
      if (on) {
        // Where the detail lands once the crop is clamped to the edge of the photo.
        const m = .5 / goal.z, cx = clamp(goal.x, m, 1 - m), cy = clamp(goal.y, m, 1 - m)
        const lx = ((goal.x - cx) * goal.z + .5) * 100, ly = ((goal.y - cy) * goal.z + .5) * 100
        const kind = arrow.className.match(/arrow-(\w+)/)[1]
        const tx = { ul: '3%', dl: '3%', ur: '-103%' }[kind], ty = { ul: '3%', dl: '-103%', ur: '3%' }[kind]
        arrow.style.left = lx + '%'; arrow.style.top = ly + '%'; arrow.style.transform = `translate(${tx},${ty})`
      }
      if (!p) { // no WebGL: the same crop as a CSS transform
        const m = .5 / goal.z, cx = clamp(goal.x, m, 1 - m), cy = clamp(goal.y, m, 1 - m)
        img.style.transform = on ? `scale(${goal.z}) translate(${(.5 - cx) * 100}%,${(.5 - cy) * 100}%)` : ''
        return
      }
      from = { ...p.s }; raf = requestAnimationFrame(step)
    }
    const show = b => {
      if (b === current) return
      current = b
      for (const o of specs) o.setAttribute('aria-pressed', o === b)
      if (b) move({ x: +b.dataset.x, y: +b.dataset.y, z: +b.dataset.z, tone: .92 }, true)
      else move({ x: .5, y: .5, z: 1, tone: 0 }, false)
    }
    for (const b of specs) {
      b.setAttribute('aria-pressed', 'false')
      b.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') show(b) })
      b.addEventListener('focus', () => { if (b.matches(':focus-visible')) show(b) })
      b.addEventListener('blur', () => { if (!held) show(null) })
      b.addEventListener('click', () => { held = held === b ? null : b; show(held) })
    }
    fig.parentElement.querySelector('.spec').addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') show(held) })
  }
}
