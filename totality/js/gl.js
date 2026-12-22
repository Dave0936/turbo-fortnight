// The few lines of WebGL2 plumbing this page needs.

// Starts the compiler and returns at once, so the browser can build every program side by side.
// The result is checked the first time the program is used.
export function compile(gl, vs, fs) {
  const p = gl.createProgram(), shaders = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([type, src]) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, '#version 300 es\nprecision highp float;\nprecision highp int;\n' + src);
    gl.compileShader(s); gl.attachShader(p, s);
    return s;
  });
  gl.bindAttribLocation(p, 0, 'a');
  gl.linkProgram(p);
  let loc = null;
  const use = () => {
    if (!loc) {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(shaders.map(s => gl.getShaderInfoLog(s)).join('') || gl.getProgramInfoLog(p));
      loc = {};
      for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) {
        const u = gl.getActiveUniform(p, i);
        loc[u.name.replace('[0]', '')] = { at: gl.getUniformLocation(p, u.name), type: u.type };
      }
    }
    gl.useProgram(p);
  };
  // set({name: number | array}) picks the right uniform call from the declared type
  const set = o => {
    for (const k in o) {
      const u = loc[k]; if (!u) continue;
      const v = o[k];
      switch (u.type) {
        case gl.FLOAT: v.length !== undefined ? gl.uniform1fv(u.at, v) : gl.uniform1f(u.at, v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(u.at, v); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(u.at, v); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(u.at, v); break;
        case gl.FLOAT_MAT3: gl.uniformMatrix3fv(u.at, false, v); break;
        default: gl.uniform1i(u.at, v);
      }
    }
  };
  return { use, set };
}

export function quad(gl) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  return () => { gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES, 0, 3); };
}

export function texture(gl, unit, w, h, o = {}) {
  const t = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, t);
  const f = o.format || gl.RGBA;
  if (o.source) {
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !!o.flip);
    gl.texImage2D(gl.TEXTURE_2D, 0, o.internal || f, f, gl.UNSIGNED_BYTE, o.source);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  } else {
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, o.internal || f, w, h, 0, f, gl.UNSIGNED_BYTE, o.data || null);
  }
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (o.mip) {
    gl.generateMipmap(gl.TEXTURE_2D);
    const a = gl.getExtension('EXT_texture_filter_anisotropic');
    if (a) gl.texParameterf(gl.TEXTURE_2D, a.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  }
  return t;
}
