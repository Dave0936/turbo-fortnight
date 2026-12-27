/* The hero visual: the cut end of a charred oak log, drawn in a fragment shader.
   Cold and monochrome at rest. Heat follows the pointer, and one ember travels
   the rim once a minute, like a second hand. */
(function () {
  'use strict';

  var TRAIL = 10;

  var VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';

  var FRAG = [
    'precision highp float;',
    'uniform vec2 R;uniform float T;uniform vec4 H[' + TRAIL + '];uniform float Q;',
    'const float K=52.;const float PI2=6.2831853;',
    'float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    'vec2 h2(vec2 p){float n=h1(p);return vec2(n,h1(p+n+17.));}',
    'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}',
    'float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}',
    // Char cracks: a Voronoi pattern in log-polar space, so cracks run along the rays and the rings.
    'float crack(vec2 q){vec2 i=floor(q),f=fract(q);float a=9.,b=9.;',
    ' for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),c=i+g;c.x=mod(c.x,K);',
    '  float d=length(g+h2(c)*.84+.08-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return b-a;}',
    // x: height, y: crack distance, z: radius
    'vec3 wood(vec2 p){vec2 w=p+(fbm(p*2.6)-.5)*.07;float r=length(w)+1e-4;float th=atan(w.y,w.x);',
    ' float c=crack(vec2((th/PI2+.5)*K,log(r)*K/PI2*.5+fbm(p*9.)*.5));',
    ' float s=fract(r*44.+fbm(p*4.)*1.4);float ring=smoothstep(0.,.16,s)*(1.-smoothstep(.7,1.,s));',
    ' float ray=vn(vec2(th*90.,r*5.));float rim=smoothstep(.1,.42,r);',
    ' float h=smoothstep(0.,.3,c)*mix(.12,1.,rim)+ring*.2+ray*.1+fbm(p*70.)*.16;',
    ' return vec3(h,mix(1.,c,smoothstep(.05,.3,r)),r);}',
    'vec3 fire(float g){return vec3(.95,.17,.025)*g+vec3(1.,.5,.15)*g*g*g*.8;}',
    'void main(){',
    ' float land=step(R.y,R.x);float S=mix(R.x*1.36,R.y,land);vec2 p=(gl_FragCoord.xy-.5*R)/S;',
    ' float e=1.6/S;vec3 a=wood(p);float hx=wood(p+vec2(e,0.)).x,hy=wood(p+vec2(0.,e)).x;',
    ' vec3 n=normalize(vec3((a.x-hx)*1.5,(a.x-hy)*1.5,e*110.));',
    ' vec3 l=normalize(vec3(-.55,.62,.42));float dif=max(dot(n,l),0.);',
    ' float sp=pow(max(dot(n,normalize(l+vec3(0.,0.,1.))),0.),22.);',
    ' float edge=.615+.014*(fbm(vec2(atan(p.y,p.x)*7.,3.))-.5);float disc=smoothstep(.004,-.004,a.z-edge);',
    ' float bark=smoothstep(edge-.034,edge-.026,a.z);',
    ' float lit=.35+.65*smoothstep(.7,-.55,dot(p,vec2(.62,-.72)));',
    ' vec3 col=vec3(.15,.143,.136)*(dif*.72+.06)+vec3(.62,.6,.57)*sp*.24;',
    ' col*=smoothstep(0.,.1,a.y)*.86+.14;col*=mix(1.,.55,bark);col*=lit;',
    ' float heat=0.;for(int i=0;i<' + TRAIL + ';i++){vec2 d=p-H[i].xy;heat+=H[i].z*exp(-dot(d,d)/(H[i].w*H[i].w));}',
    ' heat=min(heat,1.35)*(.78+.44*fbm(p*5.+vec2(T*.22,-T*.31)));',
    ' float quiet=mix(Q,1.,smoothstep(.16,.44,length(p*vec2(.78,1.25))));',
    ' float vein=1.-smoothstep(0.,.03+.11*heat,a.y);vein*=.3+.95*smoothstep(.3,.62,fbm(p*19.+vec2(T*.05,0.)));',
    ' col+=fire(vein*heat*1.1)*quiet;col+=vec3(.3,.035,.005)*heat*heat*.3*quiet*(.5+a.x*.5);',
    ' col*=disc;col=col/(1.+col*.32);col=pow(col,vec3(.92));',
    ' col+=(h1(gl_FragCoord.xy+T)-.5)*.012*disc;gl_FragColor=vec4(col,1.);}'
  ].join('\n');

  function create(canvas, opts) {
    opts = opts || {};
    var gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power', preserveDrawingBuffer: !!opts.still });
    if (!gl) return null;
    function sh(type, src) {
      var s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : (console.warn(gl.getShaderInfoLog(s)), null);
    }
    var v = sh(gl.VERTEX_SHADER, VERT), f = sh(gl.FRAGMENT_SHADER, FRAG);
    if (!v || !f) return null;
    var pr = gl.createProgram();
    gl.attachShader(pr, v); gl.attachShader(pr, f); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, 'a');
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var u = { R: gl.getUniformLocation(pr, 'R'), T: gl.getUniformLocation(pr, 'T'), H: gl.getUniformLocation(pr, 'H[0]') || gl.getUniformLocation(pr, 'H'), Q: gl.getUniformLocation(pr, 'Q') };
    var heat = new Float32Array(TRAIL * 4);
    return {
      gl: gl, heat: heat,
      draw: function (t, quiet) {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(u.R, canvas.width, canvas.height);
        gl.uniform1f(u.T, t); gl.uniform1f(u.Q, quiet == null ? 0.3 : quiet);
        gl.uniform4fv(u.H, heat);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    };
  }

  /* Live version. Slot 0 is the clock ember; the rest are the pointer trail. */
  function live(canvas, host) {
    var r = create(canvas);
    if (!r) return null;
    var next = 1, last = null, running = false, raf = 0, scale = 1, slow = 0, prev = 0;

    function size() {
      var d = Math.min(window.devicePixelRatio || 1, 1.5) * scale;
      canvas.width = Math.max(2, Math.round(canvas.clientWidth * d));
      canvas.height = Math.max(2, Math.round(canvas.clientHeight * d));
    }
    function toP(x, y) {
      var b = canvas.getBoundingClientRect(), S = b.width >= b.height ? b.height : b.width * 1.36;
      return [(x - b.left - b.width / 2) / S, -(y - b.top - b.height / 2) / S];
    }
    function touch(ev) {
      var p = toP(ev.clientX, ev.clientY);
      if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < 0.045) return;
      last = p;
      r.heat.set([p[0], p[1], 0.92, 0.15], next * 4);
      next = next % (TRAIL - 1) + 1;
    }
    function frame(now) {
      raf = running ? requestAnimationFrame(frame) : 0;
      var dt = Math.min((now - prev) / 1000, 0.1); prev = now;
      for (var i = 1; i < TRAIL; i++) r.heat[i * 4 + 2] *= Math.exp(-dt * 0.85);
      var s = new Date(), a = (s.getSeconds() + s.getMilliseconds() / 1000) / 60 * Math.PI * 2;
      r.heat.set([Math.sin(a) * 0.53, Math.cos(a) * 0.53, 0.95, 0.135], 0);
      r.draw(now / 1000 % 1000);
      // Step the resolution down on slow GPUs rather than dropping frames.
      if (dt > 0.034) { if (++slow > 24 && scale > 0.5) { scale -= 0.25; slow = 0; size(); } } else slow = Math.max(0, slow - 1);
    }
    size();
    new ResizeObserver(size).observe(canvas);
    host.addEventListener('pointermove', touch, { passive: true });
    host.addEventListener('pointerdown', touch, { passive: true });
    return {
      play: function () { if (!running) { running = true; prev = performance.now(); raf = requestAnimationFrame(frame); } },
      pause: function () { running = false; cancelAnimationFrame(raf); }
    };
  }

  window.Embers = { create: create, live: live };
})();
