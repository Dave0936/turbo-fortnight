/* Photographs you can walk into.
   Each room is one photo plus a small depth picture (img/depth/NAME.webp) made by tools/rooms.py.
   The photo is stretched over its own depth, cut where near things end, and a filled-in copy sits behind the cuts. */
(function () {
  'use strict';
  var ROOMS = { // w, h: photo size. far: how many times further the back is than the front. eye: where you are walking to, as a share of the photo
    'dining-room': { w: 1344, h: 756, far: 9, eye: [.503, .475] },
    'hearth': { w: 864, h: 1152, far: 3.2, eye: [.3, .6] },
    'cellar': { w: 864, h: 1152, far: 8, eye: [.55, .47] },
    'ember-room': { w: 1344, h: 756, far: 7, eye: [.52, .53] }
  };
  var ROOM_VS = '#version 300 es\nin vec3 a;uniform vec3 eye;uniform vec4 view;uniform vec2 size,off;out vec2 uv;out float far,near;' +
    'void main(){float w=a.z-eye.z;vec2 q=a.xy*a.z-eye.xy;uv=vec2(a.x/size.x+.5,.5-a.y);far=a.z;near=w;' +
    'gl_Position=vec4((q-off*w)*view.xy+view.zw*w,0.,w);}';
  var ROOM_FS = '#version 300 es\nprecision highp float;uniform sampler2D tex,edge;uniform vec4 hole;uniform vec3 cut;uniform vec2 size;uniform float alpha,time,dim,soft,open,shade;in vec2 uv;in float far,near;out vec4 o;' +
    'float n(float x){return sin(x*7.1)*.4+sin(x*11.7+1.3)*.35+sin(x*23.9+4.)*.25;}' +
    'void main(){vec2 jx=dFdx(uv)*size,jy=dFdy(uv)*size;float even=2.*abs(jx.x*jy.y-jx.y*jy.x)/(dot(jx,jx)+dot(jy,jy)+1e-12);' + // 1 where the photo keeps its shape, 0 where it is pulled into streaks
    'float a=alpha*smoothstep(.04,.2,near);if(open>0.)a*=mix(1.,smoothstep(.35,.75,texture(edge,uv).r),open);' +
    'if(cut.x>0.){vec2 p=gl_FragCoord.xy;vec2 d=min(p-hole.xy,hole.zw-p);a*=1.-cut.x*smoothstep(0.,cut.z,min(d.x,d.y))*step(cut.y,far);}' +
    'if(a<.004)discard;vec3 c=texture(tex,uv,soft+1.6*smoothstep(.7,.1,near)).rgb;' +
    'float lit=smoothstep(.3,.95,c.r)*smoothstep(.08,.45,c.r-c.b);' + // Flames and what they light
    'c*=1.+lit*.13*n(time+floor(uv.x*5.)*3.1+floor(uv.y*4.)*1.7);' +
    'c*=mix(1.,smoothstep(.12,1.05,near)*(.2+.8*smoothstep(.02,.28,even)),shade);' + // What you brush past falls into shadow
    'o=vec4(c*dim*a,a);}';
  var WALL_VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  var WALL_FS = 'precision highp float;uniform vec4 door;uniform vec3 wall,light;uniform vec2 res;uniform float floorY,alpha,glow,unit,time,throw_;' +
    'float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}' +
    'float v(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}' +
    'void main(){vec2 p=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y);vec2 lo=door.xy,hi=door.zw;' +
    'vec2 o=max(lo-p,p-hi);float d=length(max(o,0.)),in_=max(o.x,o.y);float jamb=unit*9.;' +
    'float a=alpha*smoothstep(-.7,.7,in_+jamb);if(a<.003)discard;' +
    'float w=hi.x-lo.x,tall=hi.y-lo.y,fl=1.+.035*sin(time*6.3)+.03*sin(time*10.1+1.);' +
    'vec3 c=wall;' +
    'float g=exp(-d/(.05*w+unit*26.))*.30+exp(-d/(w*.42+unit*70.))*.26;' +
    'float below=smoothstep(-1.,1.,p.y-floorY);' +
    'vec2 q=(p-(lo+hi)*.5)/unit;float grain=v(q*.013+9.)*.45+v(q*.034+vec2(q.y*.01,3.))*.3+v(q*.11)*.15+v(q*vec2(.31,.29))*.1;' +
    'float top=smoothstep(0.,150.*res.y/900.,p.y);' + // The wall starts as the plain page colour, so the join is invisible
    'vec3 up=c*mix(1.,.86+.28*grain,top)+top*light*g*glow*fl*(.62+.76*grain)*smoothstep(0.,1.,w/(unit*60.));' +
    // The floor: the doorway throws its light forward, wider and softer as it goes
    'float k=max(0.,(p.y-floorY)/max(unit*220.,1.)),mid=(lo.x+hi.x)*.5,half_=w*.5*(1.+k*.75),edge=unit*(5.+k*70.);' +
    'float beam=smoothstep(half_+edge,half_-edge,abs(p.x-mid-k*w*.04))*exp(-k*1.05);' +
    'vec3 dn=c*(.62-.2*exp(-k*9.))+light*beam*throw_*glow*fl*(.5+.3*v(vec2(q.x*.02,q.y*.3)))*smoothstep(0.,1.,w/(unit*60.));' +
    'c=mix(up,dn,below);' +
    // The thickness of the wall, seen inside the opening
    'if(in_<0.){float s=clamp(1.+in_/jamb,0.,1.);c=wall*.34+light*glow*.55*(1.-s)*fl;if(o.y>o.x&&p.y<(lo.y+hi.y)*.5)c=wall*.2;}' +
    'c+=(h(p+fract(time))-.5)*.012;gl_FragColor=vec4(c*a,a);}';

  function program(gl, vs, fs) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (s) { var o = gl.createShader(s[0]); gl.shaderSource(o, s[1]); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); });
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
    var u = {}; for (var i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { var k = gl.getActiveUniform(p, i).name; u[k] = gl.getUniformLocation(p, k); }
    return { p: p, u: u };
  }
  var packed = null;
  /* Opened as a file, or inside a locked-down frame, a script may not read pictures. js/files.js carries copies it may read. */
  function unpack() {
    return packed || (packed = new Promise(function (ok, no) { var s = document.createElement('script'); s.src = 'js/files.js'; s.onload = function () { window.CINDER_FILES ? ok(window.CINDER_FILES) : no(new Error('files')); }; s.onerror = function () { no(new Error('files')); }; document.head.appendChild(s); }));
  }
  function readable(img) { var c = document.createElement('canvas'); c.width = c.height = 1; var x = c.getContext('2d'); x.drawImage(img, 0, 0, 1, 1); try { x.getImageData(0, 0, 1, 1); return true; } catch (e) { return false; } }
  function open(src) {
    return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { (i.decode ? i.decode() : Promise.resolve()).then(function () { ok(i); }, function () { ok(i); }); }; i.onerror = function () { no(new Error(src)); }; i.src = src; });
  }
  function picture(src) {
    if (packed) return unpack().then(function (f) { return open(f[src]); });
    return open(src).then(function (i) { return readable(i) ? i : unpack().then(function (f) { return open(f[src]); }); });
  }
  function texture(gl, img) {
    var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function pixels(img) { var c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; var x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); return x.getImageData(0, 0, c.width, c.height); }

  /* One surface: points in space, and triangles sorted from the back to the front */
  function surface(gl, px, row, gw, gh, r) {
    var a = new Float32Array(gw * gh * 3), low = Math.sqrt(1 / r.far), asp = r.w / r.h, cells = (gw - 1) * (gh - 1), i, x, y, n = 0;
    for (y = 0; y < gh; y++) for (x = 0; x < gw; x++, n += 3) {
      i = ((y + row) * px.width + x) * 4; var q = ((px.data[i] << 4) | (px.data[i + 1] >> 4)) / 4095, s = low + q * (1 - low);
      a[n] = (x / (gw - 1) - .5) * asp; a[n + 1] = .5 - y / (gh - 1); a[n + 2] = 1 / (s * s);
    }
    // Sort by distance with one counting pass: 1024 steps from far to near
    var step = new Uint16Array(cells), count = new Uint32Array(1025), idx = new Uint32Array(cells * 6);
    for (y = 0, n = 0; y < gh - 1; y++) for (x = 0; x < gw - 1; x++, n++) {
      i = (y * gw + x) * 3 + 2; var far = Math.max(a[i], a[i + 3], a[i + gw * 3], a[i + gw * 3 + 3]);
      step[n] = Math.min(1023, Math.floor((1 - far / r.far) * 1023.9)); count[step[n] + 1]++;
    }
    for (i = 0; i < 1024; i++) count[i + 1] += count[i];
    for (n = 0; n < cells; n++) { var o = count[step[n]]++ * 6; i = Math.floor(n / (gw - 1)) * gw + n % (gw - 1); idx[o] = i; idx[o + 1] = idx[o + 3] = i + 1; idx[o + 2] = idx[o + 5] = i + gw; idx[o + 4] = i + gw + 1; }
    var vb = gl.createBuffer(), ib = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    return { v: vb, i: ib, n: idx.length, z: a, gw: gw, gh: gh };
  }

  function Stage(canvas) {
    var gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
    if (!gl) throw new Error('no webgl');
    var about = gl.getExtension('WEBGL_debug_renderer_info'), name = String(gl.getParameter(about ? about.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name)) throw new Error('no graphics hardware'); // It would crawl: the still version is better
    var room = program(gl, ROOM_VS, ROOM_FS), wall = program(gl, WALL_VS, WALL_FS), quad = gl.createBuffer(), rooms = {}, self = this, W = 1, H = 1, R = 1;
    gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enableVertexAttribArray(0);
    this.gl = gl; this.has = function (n) { return !!rooms[n]; };
    this.load = function (n) {
      var r = ROOMS[n];
      return Promise.all([picture('img/' + n + '.webp'), picture('img/depth/' + n + '.webp'), picture('img/depth/' + n + '-back.webp'), picture('img/depth/' + n + '-cut.webp')]).then(function (i) {
        var px = pixels(i[1]), gw = px.width, gh = px.height / 2;
        rooms[n] = { r: r, tex: texture(gl, i[0]), back: texture(gl, i[2]), edge: texture(gl, i[3]), front: surface(gl, px, 0, gw, gh, r), plate: surface(gl, px, gh, gw, gh, r) };
        return self;
      });
    };
    this.size = function (w, h, ratio) { W = w; H = h; R = ratio; canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); };
    this.clear = function (c) { gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(c[0], c[1], c[2], 1); gl.clear(gl.COLOR_BUFFER_BIT); };
    /* How far away the photo is at a point */
    this.depth = function (n, x, y) { var f = rooms[n].plate; return f.z[(Math.round(y * (f.gh - 1)) * f.gw + Math.round(x * (f.gw - 1))) * 3 + 2]; };
    /* Work out the camera for a room seen through box b (left, top, right, bottom in CSS px) */
    this.camera = function (n, o) {
      var r = ROOMS[n], b = o.box, asp = r.w / r.h, bw = b[2] - b[0], bh = b[3] - b[1], S = Math.max(bw / asp, bh) * (o.zoom || 1.03);
      var fx = o.focus ? o.focus[0] - .5 : 0, fy = o.focus ? .5 - o.focus[1] : 0, mx = Math.max(0, asp / 2 - bw / 2 / S), my = Math.max(0, .5 - bh / 2 / S);
      fx = Math.min(mx, Math.max(-mx, fx * asp)); fy = Math.min(my, Math.max(-my, fy));
      var ex = (r.eye[0] - .5) * asp, ey = .5 - r.eye[1], t = o.t || 0, px = (o.look || [0, 0])[0], py = (o.look || [0, 0])[1];
      return { S: S, f: [fx, fy], c: [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], t: t, eye: [ex * t + px, ey * t + py, t], asp: asp, look: [px, py] };
    };
    /* Where a point of the photo lands on the screen, in CSS px */
    this.where = function (n, cam, x, y, z) {
      z = z || this.depth(n, x, y); var u = (x - .5) * cam.asp, v = .5 - y, w = Math.max(.02, z - cam.t);
      return [((u * z - cam.eye[0]) / w - cam.f[0]) * cam.S + cam.c[0], cam.c[1] - ((v * z - cam.eye[1]) / w - cam.f[1]) * cam.S];
    };
    this.room = function (n, cam, o) {
      var k = rooms[n], u = room.u, b = o.clip; if (!k) return;
      gl.useProgram(room.p);
      if (b) { var x = Math.max(0, Math.floor(b[0] * R)), y = Math.max(0, Math.floor((H - b[3]) * R)), x1 = Math.min(canvas.width, Math.ceil(b[2] * R)), y1 = Math.min(canvas.height, Math.ceil((H - b[1]) * R)); if (x1 <= x || y1 <= y) return; gl.enable(gl.SCISSOR_TEST); gl.scissor(x, y, x1 - x, y1 - y); }
      gl.uniform3fv(u.eye, cam.eye); gl.uniform4f(u.view, cam.S * 2 / W, cam.S * 2 / H, cam.c[0] / W * 2 - 1, 1 - cam.c[1] / H * 2); gl.uniform2fv(u.off, cam.f); gl.uniform2f(u.size, cam.asp, 1);
      gl.uniform1f(u.alpha, o.alpha === undefined ? 1 : o.alpha); gl.uniform1f(u.time, o.time || 0); gl.uniform1f(u.dim, o.dim === undefined ? 1 : o.dim); gl.uniform1f(u.soft, o.soft || 0); gl.uniform1f(u.shade, Math.min(1, cam.t * 1.6));
      var h = o.hole; gl.uniform3f(u.cut, h ? h.on : 0, h ? h.far : 0, (h ? h.edge : 1) * R); if (h) gl.uniform4f(u.hole, h.box[0] * R, (H - h.box[3]) * R, h.box[2] * R, (H - h.box[1]) * R);
      gl.uniform1i(u.tex, 0); gl.uniform1i(u.edge, 1); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, k.edge); gl.activeTexture(gl.TEXTURE0);
      var open = Math.min(1, Math.max(0, (cam.t - .02) / .25));
      [[k.plate, k.back, 0], [k.front, k.tex, open]].forEach(function (s) {
        gl.uniform1f(u.open, s[2]);
        gl.bindTexture(gl.TEXTURE_2D, s[1]); gl.bindBuffer(gl.ARRAY_BUFFER, s[0].v); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, s[0].i); gl.drawElements(gl.TRIANGLES, s[0].n, gl.UNSIGNED_INT, 0);
      });
      gl.disable(gl.SCISSOR_TEST);
    };
    this.wall = function (o) {
      var u = wall.u, d = o.door; gl.useProgram(wall.p); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.uniform4f(u.door, d[0] * R, d[1] * R, d[2] * R, d[3] * R); gl.uniform3fv(u.wall, o.wall); gl.uniform3fv(u.light, o.light); gl.uniform2f(u.res, canvas.width, canvas.height);
      gl.uniform1f(u.floorY, o.floor * R); gl.uniform1f(u.alpha, o.alpha === undefined ? 1 : o.alpha); gl.uniform1f(u.glow, o.glow === undefined ? 1 : o.glow); gl.uniform1f(u.unit, (o.unit || 1) * R); gl.uniform1f(u.time, o.time || 0); gl.uniform1f(u.throw_, o.beam === undefined ? 1 : o.beam);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }
  window.Cinder = { Stage: Stage, ROOMS: ROOMS };
})();
