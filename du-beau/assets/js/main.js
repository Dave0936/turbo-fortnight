/* Du Beau home page behaviour. Progressive enhancement: without this file the
   page still reads, links and books; it just shows a still of the hair. */
(function () {
  'use strict';

  var root = document.documentElement;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)');
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var TAN = Math.tan(16.5 * Math.PI / 180); // the lean of the slash in the logo

  /* ------------------------------------------------------------- Shades
     Each is root, mid, tip, shine (for the hair) plus the colour of the word in the headline. */
  var SHADES = {
    brunette: { hair: [[12, 8, 7], [50, 31, 23], [112, 76, 56], [255, 222, 194]] },
    copper:   { hair: [[46, 8, 3], [186, 62, 18], [250, 146, 70], [255, 236, 208]], text: '#f99a58', word: 'copper' },
    rose:     { hair: [[56, 8, 28], [206, 62, 110], [255, 150, 176], [255, 238, 240]], text: '#ff9cb8', word: 'rose' },
    violet:   { hair: [[22, 6, 46], [98, 40, 170], [186, 130, 245], [244, 232, 255]], text: '#c79cf5', word: 'violet' },
    teal:     { hair: [[2, 26, 34], [10, 112, 124], [92, 214, 206], [232, 255, 250]], text: '#66d6ce', word: 'teal' },
    platinum: { hair: [[58, 50, 42], [172, 158, 138], [238, 228, 210], [255, 252, 244]], text: '#f0e6d4', word: 'platinum' }
  };
  var shade = 'copper';

  /* --------------------------------------------------------------- Hair
     One greyscale image holds two maps of the same lock: top half is light and
     shadow, bottom half is the direction each strand runs. A small shader turns
     that into any shade, on either side of the slash, with a sheen that slides
     along the strands.  */
  var VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FRAG = [
    'precision highp float;',
    'uniform sampler2D map;uniform vec2 res,off,size;uniform float seam,sheen;',
    'uniform vec3 a0,a1,a2,a3,b0,b1,b2,b3;',
    'vec3 tint(float s,float t,vec3 r,vec3 m,vec3 h,vec3 w){',
    '  float k=clamp(s*1.1,0.,1.);',
    '  vec3 c=k<.5?mix(r,m,k*2.):mix(m,h,k*2.-1.);',
    '  c*=clamp(s*4.,0.,1.);',
    '  float d=(t-sheen)/.075,e=(t-sheen-.13)/.16;',
    '  return c*.92+exp(-d*d)*pow(s,1.25)*w*.42+exp(-e*e)*pow(s,1.2)*h*.24;}',
    'void main(){',
    '  vec2 px=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y);',
    '  vec2 uv=clamp((px-off)/size,vec2(.001),vec2(.999));',
    '  float s=texture2D(map,vec2(uv.x,uv.y*.5)).r;',
    '  float t=texture2D(map,vec2(uv.x,.5+uv.y*.5)).r*2.-1.;',
    '  s=max(0.,s-.012);',
    '  float side=smoothstep(-.7,.7,px.x-seam+(px.y-res.y*.5)*' + TAN.toFixed(5) + ');',
    '  vec3 c=mix(tint(s,t,a0,a1,a2,a3),tint(s,t,b0,b1,b2,b3),side);',
    '  float m=max(c.r,max(c.g,c.b));',
    '  if(m>1.)c=mix(c/m,vec3(1.),min(.55,(m-1.)*.5));', // bright strands go pale instead of drifting to yellow
    '  gl_FragColor=vec4(vec3(.0588,.0510,.0471)+c,1.);}'
  ].join('\n');

  var hair = (function () {
    var cv = document.createElement('canvas');
    var gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true });
    if (!gl) return null;
    var sh = function (type, src) { var o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return o; };
    var pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var u = {};
    ['res', 'off', 'size', 'seam', 'sheen', 'a0', 'a1', 'a2', 'a3', 'b0', 'b1', 'b2', 'b3'].forEach(function (n) { u[n] = gl.getUniformLocation(pr, n); });
    var ratio = 1;

    return {
      load: function (img) {
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        ratio = img.naturalWidth / (img.naturalHeight / 2);
      },
      /* opts: a, b = palettes left and right of the seam; seam in px; sheen */
      draw: function (target, opts) {
        var w = target.width, h = target.height;
        if (!w || !h) return;
        if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
        gl.viewport(0, 0, w, h);
        var sw = Math.max(w, h * ratio), ox = (w - sw) / 2, oy = (h - sw / ratio) / 2; // object-fit: cover
        gl.uniform2f(u.res, w, h);
        gl.uniform2f(u.off, ox, oy);
        gl.uniform2f(u.size, sw, sw / ratio);
        gl.uniform1f(u.seam, opts.seam);
        gl.uniform1f(u.sheen, opts.sheen);
        for (var i = 0; i < 4; i++) {
          gl.uniform3f(u['a' + i], opts.a[i][0] / 255, opts.a[i][1] / 255, opts.a[i][2] / 255);
          gl.uniform3f(u['b' + i], opts.b[i][0] / 255, opts.b[i][1] / 255, opts.b[i][2] / 255);
        }
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        target.getContext('2d').drawImage(cv, 0, 0);
      }
    };
  })();

  /* --------------------------------------------------------------- Hero */
  var hero = $('[data-hero]'), stage = $('[data-hero-canvas]'), slash = $('[data-slash]');
  var portrait = window.matchMedia('(max-width: 860px), (max-aspect-ratio: 1/1)');
  var REST = .53, last = 0;
  var S = { pos: REST, x: 1.25, sheen: .5, sheenTo: .74, ready: false, dragging: false };
  var from = SHADES.copper.hair, mix = 1, palette = from; // palette eases between shades
  var frame = 0;

  function fit(c, cap) {
    var d = Math.min(window.devicePixelRatio || 1, cap), w = Math.round(c.clientWidth * d), h = Math.round(c.clientHeight * d);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  }
  function blend(a, b, k) { return a.map(function (c, i) { return c.map(function (v, j) { return v + (b[i][j] - v) * k; }); }); }

  function place(x) { hero.style.setProperty('--x', (x * hero.clientWidth).toFixed(1) + 'px'); }

  function tick(now) {
    var dt = Math.min(.05, last ? (now - last) / 1000 : .016); // seconds, so the pace is the same on any screen
    frame = 0; last = now;
    if (!S.ready) return;
    var gone = clamp(window.scrollY / (hero.offsetHeight || 1), 0, 1);
    var goal = S.pos + (-.35 - S.pos) * clamp(gone * 1.25, 0, 1); // scrolling away finishes the colour
    var lag = still.matches || S.dragging ? 1 : 1 - Math.exp(-5.2 * dt);
    S.x += (goal - S.x) * lag;
    S.sheen += (S.sheenTo + gone * .12 - S.sheen) * (still.matches ? 1 : 1 - Math.exp(-4.4 * dt));
    if (mix < 1) { mix = still.matches ? 1 : Math.min(1, mix + dt * 2.4); palette = blend(from, SHADES[shade].hair, 1 - Math.pow(1 - mix, 3)); }
    place(S.x);
    if (gone < 1) hair.draw(stage, { a: SHADES.brunette.hair, b: palette, seam: S.x * stage.width, sheen: S.sheen });
    if (Math.abs(goal - S.x) > .0004 || Math.abs(S.sheenTo + gone * .12 - S.sheen) > .001 || mix < 1) ask(); else last = 0;
  }
  function ask() { if (!frame) frame = requestAnimationFrame(tick); }

  function setPos(v) {
    S.pos = clamp(v, .04, .96);
    slash.setAttribute('aria-valuenow', Math.round(S.pos * 100));
    slash.setAttribute('aria-valuetext', Math.round((1 - S.pos) * 100) + '% ' + SHADES[shade].word);
    ask();
  }

  slash.addEventListener('pointerdown', function (e) {
    if (e.button) return;
    S.dragging = true; slash.setPointerCapture(e.pointerId);
  });
  slash.addEventListener('pointermove', function (e) {
    if (!S.dragging) return;
    var r = hero.getBoundingClientRect();
    setPos((e.clientX - r.left + (e.clientY - r.top - r.height / 2) * TAN) / r.width);
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { slash.addEventListener(n, function () { S.dragging = false; }); });
  slash.addEventListener('keydown', function (e) {
    var step = { ArrowLeft: -.04, ArrowDown: -.04, ArrowRight: .04, ArrowUp: .04, PageDown: -.15, PageUp: .15 }[e.key];
    if (step) { e.preventDefault(); setPos(S.pos + step); }
    if (e.key === 'Home') { e.preventDefault(); setPos(.04); }
    if (e.key === 'End') { e.preventDefault(); setPos(.96); }
  });
  hero.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse' || still.matches) return;
    S.sheenTo = .60 + .26 * (e.clientX / window.innerWidth); ask();
  });

  /* -------------------------------------------------------- Shade picker */
  var word = $('[data-shade-word]');
  function setShade(name) {
    from = palette; mix = 0; shade = name;
    root.style.setProperty('--shade-hi', SHADES[name].text);
    word.textContent = SHADES[name].word;
    setPos(S.pos);
  }
  $$('[data-shades] input').forEach(function (r) {
    r.addEventListener('change', function () { if (r.checked) setShade(r.value); });
    if (r.checked && r.value !== 'copper') setTimeout(function () { setShade(r.value); }); // restored by the browser on reload
  });

  function layout() { if (!S.ready) return; fit(stage, 1.75); ask(); }

  function loadHair() {
    var tall = portrait.matches, big = window.innerWidth * (window.devicePixelRatio || 1) > 1500;
    var base = 'assets/img/' + (tall ? 'hair-tall-900' : big ? 'hair-wide-2000' : 'hair-wide-1400');
    var img = new Image(), tried = false;
    img.onload = function () {
      hair.load(img);
      if (!S.ready) { S.ready = true; if (still.matches) S.x = S.pos; }
      layout();
    };
    img.onerror = function () { if (!tried) { tried = true; img.src = base + '.webp'; } else root.classList.add('no-gl'); };
    img.src = base + '.avif';
  }

  if (hair) {
    loadHair();
    portrait.addEventListener('change', function () { S.pos = REST; loadHair(); });
    window.addEventListener('resize', layout);
    window.addEventListener('scroll', ask, { passive: true });
  } else {
    root.classList.add('no-gl');
  }

  /* ------------------------------------------------------------- Header */
  var top = $('[data-top]'), dock = $('[data-dock]');
  function onScroll() {
    var y = window.scrollY;
    top.classList.toggle('is-solid', y > 24);
  }
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* The call and book bar stands in whenever the hero's own buttons are off screen */
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { dock.classList.toggle('is-up', !es[es.length - 1].isIntersecting); }).observe($('.hero__cta'));
  } else { dock.classList.add('is-up'); }

  var toggle = $('[data-nav-toggle]'), nav = $('#nav');
  function menu(open) {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? 'Close' : 'Menu';
    nav.classList.toggle('is-open', open);
    document.body.style.overflow = open ? 'hidden' : '';
  }
  toggle.addEventListener('click', function () { menu(toggle.getAttribute('aria-expanded') !== 'true'); });
  nav.addEventListener('click', function (e) { if (e.target.closest('a')) menu(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) { menu(false); toggle.focus(); }
  });

  /* ------------------------------------ Photos open along the slash, once */
  var seen = $$('[data-cut], [data-hours]');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
    }, { threshold: .2 });
    seen.forEach(function (el) { io.observe(el); });
  } else { seen.forEach(function (el) { el.classList.add('is-in'); }); }

  /* Today, by the salon's clock. Worded as usual hours, since it can't know about holidays. */
  try {
    var now = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'long' }).format(new Date());
    var row = $$('[data-hours] tr').filter(function (tr) { return $('th', tr).textContent === now; })[0];
    if (row) row.classList.add('is-today');
    $('[data-today]').textContent = row ? 'Usually ' + $('td span', row).textContent.replace('–', ' to ') + ' today' : 'Usually closed on ' + now + 's';
  } catch (e) { /* leave the plain timetable */ }
})();
