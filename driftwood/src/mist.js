// Drifting mist over the hero photograph. Pointer movement wipes it away like
// breath on a window, and scrolling rolls it back in until the page is all mist.
const FRAG = `
precision mediump float;
uniform vec2 uRes; uniform float uTime, uClear, uRoll, uTop; uniform sampler2D uTrail;
float hash(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0., a = .5; for(int i=0;i<5;i++){ v += a*noise(p); p = p*2.03 + 7.1; a *= .5; } return v; }
void main(){
  vec2 uv = gl_FragCoord.xy / uRes; float y = 1. - uv.y; float asp = uRes.x / uRes.y;
  vec2 p = vec2(uv.x * asp, y * 1.7) * 1.5;
  float w = fbm(p + vec2(uTime * .05, uTime * -.018));
  float n = fbm(p * 1.25 + w * 1.35 + vec2(uTime * .035, 0.));
  float bank = (1. - smoothstep(uTop - .02, uTop + .24, y + (n - .5) * .34)) * .95;
  float wisp = smoothstep(.42, .82, n) * .62 * (1. - smoothstep(uTop + .16, 1., y));
  float d = max(bank, wisp);
  float wipe = texture2D(uTrail, uv).r * smoothstep(uTop - .01, uTop + .13, y);
  d *= 1. - wipe;
  d = mix(1., d, smoothstep(0., 1., uClear * 1.7 - n * .8));
  float e = 1.35 - uRoll * 1.75;
  d = max(d, smoothstep(e, e + .38, y + (n - .5) * .4) * step(.001, uRoll));
  d = mix(d, 1., smoothstep(.8, 1., uRoll));
  vec3 c = vec3(.8745, .898, .8745);
  gl_FragColor = vec4(c * d, d);
}`;

export function createMist(canvas, stage, headline, still) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }'));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a'); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(['uRes', 'uTime', 'uClear', 'uRoll', 'uTop'].map(k => [k, gl.getUniformLocation(pr, k)]));

  // Wipe marks live in a small 2D canvas that fades as the glass fogs up again.
  const trail = Object.assign(document.createElement('canvas'), { width: 160, height: 90 });
  const tx = trail.getContext('2d'); tx.fillStyle = '#000'; tx.fillRect(0, 0, 160, 90);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  for (const [k, v] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]);

  const state = { clear: still ? 1 : 0, roll: 0, wiped: 0 };
  let top = .4, on = true, last = null, f = 0;
  const size = () => {
    const r = stage.getBoundingClientRect();
    canvas.width = Math.round(r.width * .5); canvas.height = Math.round(r.height * .5);
    gl.viewport(0, 0, canvas.width, canvas.height);
    top = (headline.getBoundingClientRect().bottom - r.top) / r.height;
    if (still) draw(4000);
  };
  const wipe = (x, y) => {
    const r = stage.getBoundingClientRect(), px = (x - r.left) / r.width * 160, py = (y - r.top) / r.height * 90;
    const from = last || [px, py], dist = Math.hypot(px - from[0], py - from[1]), steps = Math.max(1, Math.ceil(dist / 3));
    for (let i = 1; i <= steps; i++) {
      const a = from[0] + (px - from[0]) * i / steps, b = from[1] + (py - from[1]) * i / steps;
      const g = tx.createRadialGradient(a, b, 0, a, b, 15); g.addColorStop(0, 'rgba(255,255,255,.34)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      tx.fillStyle = g; tx.fillRect(a - 15, b - 15, 30, 30);
    }
    last = [px, py]; state.wiped += dist;
  };
  const draw = t => {
    if (!still && ++f % 3 === 0) { tx.fillStyle = 'rgba(0,0,0,.016)'; tx.fillRect(0, 0, 160, 90); }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, trail);
    gl.uniform2f(u.uRes, canvas.width, canvas.height); gl.uniform1f(u.uTime, t / 1000);
    gl.uniform1f(u.uClear, state.clear); gl.uniform1f(u.uRoll, state.roll); gl.uniform1f(u.uTop, top);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const loop = t => { if (on) draw(t); requestAnimationFrame(loop); };
  new ResizeObserver(size).observe(stage); size();
  new IntersectionObserver(([e]) => { on = e.isIntersecting; }).observe(stage);
  if (!still) requestAnimationFrame(loop);
  return { state, wipe, lift: () => { last = null; }, size };
}
