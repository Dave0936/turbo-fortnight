// The smallest WebGL set-up that draws one full-canvas quad.
const VERT = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0.,1.);}'

export function quad(canvas, frag) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' })
  if (!gl) return null
  const prog = gl.createProgram()
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, 'precision highp float;varying vec2 v;' + frag]]) {
    const s = gl.createShader(type)
    gl.shaderSource(s, src); gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return null }
    gl.attachShader(prog, s)
  }
  gl.linkProgram(prog); gl.useProgram(prog)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)
  const p = gl.getAttribLocation(prog, 'p')
  gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0)
  const loc = {}
  const u = n => (loc[n] ??= gl.getUniformLocation(prog, n))
  let unit = 0

  const texture = (src, name) => {
    const t = gl.createTexture(), n = unit++
    gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t)
    for (const [k, val] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, val)
    if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src)
    gl.uniform1i(u(name), n)
    return n
  }
  const resize = (max = 1.75) => {
    const d = Math.min(devicePixelRatio || 1, max), w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d)
    if (!w || !h) return d
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h) }
    return d
  }
  return { gl, u, texture, resize, draw: () => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) }
}

// object-fit: cover as a uv transform (scale.xy, offset.xy).
export function cover(img, w, h, fx = 0.5, fy = 0.5) {
  const ia = img.naturalWidth / img.naturalHeight, ca = w / h
  const sx = ca < ia ? ca / ia : 1, sy = ca < ia ? 1 : ia / ca
  return [sx, sy, (1 - sx) * fx, (1 - sy) * fy]
}
