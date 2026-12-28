(function () {
  'use strict';

  /* Set this to the address that receives bookings (a JSON POST).
     While it is empty the form works end to end but sends nothing, and says so. */
  var BOOKING_ENDPOINT = '';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var root = document.documentElement;
  var still = matchMedia('(prefers-reduced-motion: reduce)'), small = matchMedia('(max-width: 760px)');
  var clamp = function (v, a, b) { return Math.min(Math.max(v, a), b); };

  /* ---------- Movement ----------
     Nothing starts or stops dead. A move runs through two springs in a row, so it gathers, glides and
     settles; caught half way, it carries its speed into whatever comes next. */
  var SETTLE = 'cubic-bezier(.16, 1, .3, 1)';
  function spring(s, k, goal, w, dt) {
    var v = s['v' + k], d = s[k] - goal, t = (v + w * d) * dt, e = Math.exp(-w * dt);
    s[k] = goal + (d + t) * e; s['v' + k] = (v - w * t) * e;
  }
  function body(x, y) { return { x: x, y: y, l: 0, vx: 0, vy: 0, vl: 0 }; }
  function copy(to, from) { ['x', 'y', 'l', 'vx', 'vy', 'vl'].forEach(function (k) { to[k] = from[k]; }); }
  function play(e, frames, ms, wait, curve) { return e.animate(frames, { duration: ms, delay: wait || 0, easing: curve || SETTLE, fill: 'backwards' }); }
  function setDown(e, wait, turn) { // A plate lowered onto the cloth
    play(e, [{ scale: 1.3, translate: '-8px -20px' }, { scale: 1, translate: '0 0' }], 1300, wait);
    play(e, [{ rotate: (turn || -9) + 'deg' }, { rotate: '0deg' }], 1700, wait);
    play(e, { opacity: [0, 1] }, 420, wait, 'ease-out');
  }
  function rise(list, wait, step, by) { list.forEach(function (e, i) { play(e, [{ opacity: 0, translate: '0 ' + (by || 16) + 'px' }, { opacity: 1, translate: '0 0' }], 900, wait + i * step); }); }

  /* ---------- A table you can move around, lit by a candle you can move too ---------- */
  function Table(view, o) {
    var world = $('.world', view), candle = $('.candle', view), glow = $('.glow', view), flame = $('.candle i', view);
    var things = $$('.dish, .thing', view), tags = $$('.tag', view), self = this;
    var W, H, w, h, cam = body(0, 0), lead = body(0, 0), light = body(0, 0), wick = body(0, 0), lean = body(0, 0);
    var to = null, glide = true, pace = 10, goal = null, held = false, lift = 0, sunk = 0, tagged = 0, running = 0, last = 0, rest = 0, hold = null;
    cam.z = 1; self.on = true; self.cam = cam;
    things.forEach(function (e) { e._s = $('.plate i', e); e._p = $('.plate img', e); e._i = $('.plate i:last-child', e); });

    function limits(c) { // Never look past the edge of the cloth by more than a hand
      var give = o.give(w, h), hw = w / 2 / c.z, hh = h / 2 / c.z;
      var fit = function (v, half, size, g) { return size + 2 * g < 2 * half ? size / 2 : clamp(v, half - g, size - half + g); };
      return { x: fit(c.x, hw, W, give[0]), y: fit(c.y, hh, H, give[1]), z: c.z, l: Math.log(c.z) };
    }
    function draw() {
      var z = cam.z * (1 - lift) * (1 + sunk * .05);
      world.style.transform = 'translate3d(' + (w / 2 - cam.x * z + lean.x).toFixed(2) + 'px,' + (h / 2 - cam.y * z + lean.y + sunk * h * .16).toFixed(2) + 'px,0) scale(' + z.toFixed(4) + ')';
      if (tags.length && Math.abs(tagged - cam.z) > .0008) { tagged = cam.z; tags.forEach(function (e) { e.style.scale = (1 / tagged).toFixed(4); }); } // Labels stay one size
    }
    function shine() {
      candle.style.translate = glow.style.translate = light.x.toFixed(1) + 'px ' + light.y.toFixed(1) + 'px';
      var fast = Math.hypot(light.vx, light.vy) * cam.z, a = Math.atan2(light.vy, light.vx).toFixed(3); // The flame trails behind
      flame.style.transform = fast < 4 ? '' : 'translate(' + clamp(-light.vx * cam.z * .011, -13, 13).toFixed(1) + 'px,' + clamp(-light.vy * cam.z * .011, -13, 13).toFixed(1) + 'px) rotate(' + a + 'rad) scaleX(' + (1 + Math.min(fast * .0005, .5)).toFixed(3) + ') rotate(' + -a + 'rad)';
      things.forEach(function (e) {
        var dx = e._x - light.x, dy = e._y - light.y, d = Math.hypot(dx, dy) || 1, r = e._r;
        var reach = clamp(d * .055, 5, 30) * clamp(r / 130, .5, 1.3);
        e._s.style.translate = (dx / d * reach).toFixed(1) + 'px ' + (dy / d * reach).toFixed(1) + 'px';
        e._p.style.opacity = (1 - clamp((d - r - 120) / o.fall, 0, .45)).toFixed(3);
        e._i.style.opacity = clamp(1.1 - (d - r) / o.fall, .12, 1).toFixed(3);
        e._i.style.rotate = Math.atan2(-dy, -dx).toFixed(3) + 'rad';
      });
    }
    function tick(t) {
      var dt = clamp((t - last) / 1000, .001, .05), busy = false; last = t;
      if (goal) {
        if (held) { spring(light, 'x', goal.x, 24, dt); spring(light, 'y', goal.y, 24, dt); copy(wick, light); }
        else ['x', 'y'].forEach(function (k) { spring(wick, k, goal[k], 6.5, dt); spring(light, k, wick[k], 9.5, dt); });
        if (!(hold && hold.what === 'candle') && Math.hypot(goal.x - light.x, goal.y - light.y) < .4 && Math.hypot(light.vx, light.vy) < 5) { light = body(goal.x, goal.y); goal = null; held = false; }
        shine(); busy = true;
      }
      if (to && !(hold && hold.moved)) {
        ['x', 'y', 'l'].forEach(function (k) {
          if (glide) { spring(lead, k, to[k], pace, dt); spring(cam, k, lead[k], pace, dt); } else spring(cam, k, to[k], pace, dt);
        });
        cam.z = Math.exp(cam.l);
        if (Math.hypot(to.x - cam.x, to.y - cam.y) * cam.z < .3 && Math.hypot(cam.vx, cam.vy) * cam.z < 5 && Math.abs(to.l - cam.l) < .0006) { copy(cam, body(to.x, to.y)); cam.l = to.l; cam.z = to.z; to = null; }
        busy = true;
      }
      var high = to && glide && !small.matches ? Math.min(Math.hypot(cam.vx, cam.vy) * cam.z * .000055, .1) : 0; // Long trips draw back a little on the way
      lift += (high - lift) * (1 - Math.exp(-9 * dt)); if (lift < .0004) lift = high ? lift : 0; else busy = true;
      if (lean.tx !== undefined) {
        spring(lean, 'x', lean.tx, 3.6, dt); spring(lean, 'y', lean.ty, 3.6, dt);
        if (Math.hypot(lean.tx - lean.x, lean.ty - lean.y) > .1 || Math.hypot(lean.vx, lean.vy) > .5) busy = true;
      }
      draw();
      running = busy ? requestAnimationFrame(tick) : 0;
      if (!running) rest = setTimeout(function () { view.classList.remove('moving'); }, 260);
    }
    function run() { if (!running) { clearTimeout(rest); last = performance.now(); view.classList.add('moving'); running = requestAnimationFrame(tick); } }

    self.fly = function (x, y, z, now) {
      if (!to || !glide) copy(lead, cam);
      to = limits({ x: x, y: y, z: z || cam.z }); glide = true;
      pace = clamp(11.5 - Math.hypot(to.x - cam.x, to.y - cam.y) * cam.z / 520, 9, 11.5);
      if (now || still.matches) { copy(cam, body(to.x, to.y)); cam.l = to.l; cam.z = to.z; to = null; lift = 0; draw(); } else run();
    };
    self.carry = function (x, y, now) { // Take the candle somewhere
      if (now || still.matches) { light = body(x, y); goal = null; shine(); } else { if (!goal) copy(wick, light); held = false; goal = { x: x, y: y }; run(); }
    };
    self.sink = function (v) { if (v !== sunk) { sunk = v; if (!running) draw(); } }; // Falls away as the page scrolls past
    self.serve = function (quick) { // The candle catches, and plates are set down outwards from it
      view.classList.remove('unlit'); if (still.matches) return;
      view.classList.add('kindle'); setTimeout(function () { view.classList.remove('kindle'); }, 3200);
      var near = function (e) { return Math.hypot(e._x - light.x, e._y - light.y) * cam.z; };
      things.slice().sort(function (a, b) { return near(a) - near(b); }).forEach(function (e, i) {
        var wait = (quick ? 60 : 320) + Math.min(i, 9) * (quick ? 45 : 95), tag = $('.tag', e);
        setDown($('.plate', e), wait, i % 2 ? 8 : -10); if (tag) rise($$('.name, .price', tag), wait + 420, 70, 10);
      });
    };
    self.size = function () { return { w: w, h: h, W: W, H: H }; };
    self.measure = function () {
      if (!self.on) return;
      w = view.clientWidth; h = view.clientHeight; W = world.offsetWidth; H = world.offsetHeight;
      things.forEach(function (e) { e._x = e.offsetLeft + e.offsetWidth / 2; e._y = e.offsetTop + e.offsetHeight / 2; e._r = e.offsetWidth / 2; if (e.classList.contains('dish')) { e._y = e.offsetTop + e._r; } });
      var c = o.candle(W, H, small.matches); self.carry(c[0], c[1], true); o.start(self, true);
    };

    var raw = { x: 0, y: 0 };
    function stretch(v, edge, most) { var d = v - edge, m = most / cam.z; return !d || !m ? edge : edge + Math.sign(d) * m * (1 - 1 / (Math.abs(d) * .55 / m + 1)); } // The cloth gives, then pulls back
    view.addEventListener('pointerdown', function (e) {
      if (!self.on || e.button || e.target.closest('.set, .btn')) return;
      hold = { id: e.pointerId, x: e.clientX, y: e.clientY, what: e.target.closest('.candle') ? 'candle' : 'cloth', moved: false, trail: [] };
    });
    addEventListener('pointermove', function (e) {
      if (!hold || e.pointerId !== hold.id) return;
      if (!hold.moved) {
        if (Math.hypot(e.clientX - hold.x, e.clientY - hold.y) < 5) return;
        hold.moved = true; hold.from = hold.x; view.classList.add('drag');
        if (hold.what === 'cloth') { hold.x = e.clientX; hold.y = e.clientY; to = null; raw.x = cam.x; raw.y = cam.y; cam.vx = cam.vy = cam.vl = 0; if (o.moved) o.moved(); }
        else { held = true; raw.x = light.x; raw.y = light.y; }
        try { view.setPointerCapture(hold.id); } catch (_) {}
      }
      raw.x += (hold.what === 'candle' ? 1 : -1) * (e.clientX - hold.x) / cam.z; raw.y += (hold.what === 'candle' ? 1 : -1) * (e.clientY - hold.y) / cam.z;
      hold.x = e.clientX; hold.y = e.clientY;
      hold.trail.push([e.timeStamp, e.clientX, e.clientY]); while (e.timeStamp - hold.trail[0][0] > 90) hold.trail.shift();
      if (hold.what === 'candle') {
        raw.x = clamp(raw.x, 0, W); raw.y = clamp(raw.y, 0, H);
        if (still.matches) { light = body(raw.x, raw.y); shine(); } else { goal = { x: raw.x, y: raw.y }; run(); }
      } else {
        var in_ = limits({ x: raw.x, y: raw.y, z: cam.z }); cam.x = stretch(raw.x, in_.x, 130); cam.y = stretch(raw.y, in_.y, small.matches ? 0 : 130);
        if (!running) draw();
      }
    });
    function drop(e) {
      if (!hold || e.pointerId !== hold.id) return;
      var was = hold; hold = null; view.classList.remove('drag');
      if (!was.moved) return;
      if (e.type === 'pointerup') { view._quiet = true; setTimeout(function () { view._quiet = false; }, 0); }
      if (was.what === 'candle') return;
      var a = was.trail[0], b = was.trail[was.trail.length - 1], span = b[0] - a[0]; // Let go: it runs on at the speed of the hand
      if (!still.matches && span > 8 && e.timeStamp - b[0] < 60) { cam.vx = -(b[1] - a[1]) / span * 1000 / cam.z; cam.vy = small.matches ? 0 : -(b[2] - a[2]) / span * 1000 / cam.z; }
      var end = { x: cam.x + cam.vx * .32, y: cam.y + cam.vy * .32, z: cam.z };
      if (o.dropped && o.dropped(end.x, was.from - was.x)) return;
      to = limits(end); glide = false; pace = Math.hypot(to.x - end.x, to.y - end.y) < 1 ? 1 / .32 : 7; run();
    }
    addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
    view.addEventListener('click', function (e) { if (view._quiet) { e.preventDefault(); e.stopPropagation(); } }, true);
    view.addEventListener('dragstart', function (e) { e.preventDefault(); });
    view.addEventListener('wheel', function (e) { // Sideways only: up and down always scrolls the page
      if (!self.on || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault(); var from = to || cam; to = limits({ x: from.x + e.deltaX / cam.z, y: from.y, z: cam.z });
      if (still.matches) { cam.x = to.x; to = null; draw(); } else { glide = false; pace = 16; run(); }
    }, { passive: false });
    if (o.lean) view.addEventListener('pointermove', function (e) { // The view leans a little towards the hand
      if (e.pointerType !== 'mouse' || still.matches) return;
      lean.tx = (.5 - e.clientX / w) * o.lean; lean.ty = (.5 - e.clientY / h) * o.lean * .7; run();
    });
    self.measure();
  }

  /* ---------- Opening ---------- */
  var heroView = $('.hero');
  var hero = new Table(heroView, {
    fall: 2000, lean: 34, give: function (w, h) { return [w * .2, h * .16]; },
    candle: function (W, H, s) { // Set it down near its usual place, but never on the words or a plate
      var r = s ? 32 : 48, home = s ? [W * .5, H * .85] : [W * .345, H * .845], best = null, o = $('.world', heroView).getBoundingClientRect();
      var words = $$('.h-text > :not(.acts), .acts > *', heroView).map(function (e) { var b = e.getBoundingClientRect(); return [b.left - o.left, b.top - o.top, b.right - o.left, b.bottom - o.top]; });
      var plates = $$('.thing', heroView);
      for (var i = 10; i <= 90; i += 1) for (var j = 20; j <= 92; j += 1) {
        var x = W * i / 100, y = H * j / 100, clear = 14;
        words.forEach(function (b) { clear = Math.min(clear, Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - y, 0, y - b[3])) - r); });
        plates.forEach(function (e) { clear = Math.min(clear, Math.hypot(e._x - x, e._y - y) - e._r - r); });
        var cost = Math.hypot(x - home[0], y - home[1]) + (14 - clear) * 40;
        if (!best || cost < best[2]) best = [x, y, cost];
      }
      return best;
    },
    start: function (t, now) { var s = t.size(); t.fly(s.W / 2, s.H / 2, 1, now); }
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { hero.measure(); thumbs(); });
  hero.serve();
  heroView.addEventListener('click', function (e) {
    var t = e.target.closest('[data-dish]'); if (!t) return;
    mode('table'); menu.scrollIntoView(); pick($('#d-' + t.dataset.dish));
  });

  /* ---------- Menu ---------- */
  var menu = $('#menu'), view = $('#table'), dishes = $$('.dish'), courses = $$('.course'), tabs = $$('[data-go]'), now = 'small', from = '';

  function least(t) { var s = t.size(); return small.matches ? Math.min(s.w / 392, 1) : clamp(Math.min(s.w / s.W, (s.h - 90) / s.H), .3, 1); }
  var SPOT = { small: [905, 735, 220, 351], coals: [1862, 700, 648, 380], sides: [850, 1000, 1084, 296], sweet: [1790, 1180, 1420, 400] };
  function spot(id) { var p = SPOT[id || 'small']; return small.matches ? [p[2], p[3]] : [p[0], p[1]]; }
  function see(id, at) { // Bring a course, or the whole table, into view above the tabs
    var s = table.size(), b = [0, 0, s.W, s.H], under = 0, bar = small.matches ? 0 : 84;
    if (id) {
      var c = $('[data-course=' + id + ']'); b = [1e9, $('h3', c).offsetTop, -1e9, -1e9]; under = 84;
      $$('.dish', c).forEach(function (d) { b = [Math.min(b[0], d._x - d._r - 50), Math.min(b[1], d._y - d._r), Math.max(b[2], d._x + d._r + 50), Math.max(b[3], d._y + d._r)]; });
    }
    var z = small.matches || !id ? least(table) : clamp(Math.min(s.w / (b[2] - b[0]), (s.h - bar - under - 24) / (b[3] - b[1])), .5, 1);
    var spare = s.h - bar - under - (b[3] - b[1]) * z;
    table.fly((b[0] + b[2]) / 2, b[1] + (s.h - spare) / 2 / z, z, at);
    if (id && !at) table.carry.apply(null, spot(id));
    steps();
  }
  var table = new Table(view, {
    fall: 1700, give: function () { return small.matches ? [10, 0] : [60, 90]; },
    candle: function () { return spot(now); },
    moved: function () { from = now; choose(''); steps(); },
    dropped: function (x, far) { // On a phone each course is one screen: settle on the nearest
      if (!small.matches) return false;
      var mid = function (c) { var d = $$('.dish', c); return (Math.min.apply(null, d.map(function (e) { return e._x; })) + Math.max.apply(null, d.map(function (e) { return e._x; }))) / 2; };
      var c = courses.slice().sort(function (a, b) { return Math.abs(mid(a) - x) - Math.abs(mid(b) - x); })[0], id = c.dataset.course;
      if (id === from && Math.abs(far) > 48) id = (courses[courses.indexOf(c) + Math.sign(far)] || c).dataset.course; // A clear swipe always turns the page
      choose(id); see(now); return true;
    },
    start: function (t, at) { if (table) see(now, at); }
  });

  function choose(id) {
    now = id; unpick();
    tabs.forEach(function (t) { t.setAttribute('aria-pressed', t.dataset.go === id); });
    courses.forEach(function (c) { c.classList.toggle('now', c.dataset.course === id); });
    view.classList.toggle('chosen', !!id); thumbs();
  }
  tabs.forEach(function (t) { t.addEventListener('click', function () { choose(now === t.dataset.go && (!small.matches || !table.on) ? '' : t.dataset.go); if (table.on) { frame(); see(now); } }); });
  $$('.mode, .tabs').forEach(function (g) { g.classList.add('slide'); });
  choose('small');

  function thumbs() { // The marker slides to the chosen button
    $$('.slide').forEach(function (g) {
      var b = $('[aria-pressed=true]', g); g.classList.toggle('none', !b); if (!b) return;
      g.style.setProperty('--tx', b.offsetLeft + 'px'); g.style.setProperty('--tw', b.offsetWidth + 'px'); g.style.setProperty('--ty', b.offsetTop + 'px'); g.style.setProperty('--th', b.offsetHeight + 'px');
    });
  }
  function frame() { if (view.clientHeight + 88 <= innerHeight) view.scrollIntoView({ block: 'nearest' }); }
  function unpick() { view.classList.remove('picked'); dishes.forEach(function (d) { d.classList.remove('on'); $('button', d).setAttribute('aria-expanded', 'false'); }); }
  function pick(d) {
    choose(''); d.classList.add('on'); view.classList.add('picked'); $('button', d).setAttribute('aria-expanded', 'true');
    frame(); table.fly(d._x, d._y + 50, small.matches ? least(table) : 1.15); steps();
    table.carry.apply(null, spot(d.closest('.course').dataset.course));
  }
  dishes.forEach(function (d) {
    var b = $('button', d);
    d.addEventListener('click', function () {
      if (!table.on) return;
      if (d.classList.contains('on')) unpick(); else pick(d);
    });
    b.addEventListener('focus', function () { if (table.on && b.matches(':focus-visible') && !view.classList.contains('drag')) table.fly(d._x, d._y + 40); });
  });
  view.addEventListener('click', function (e) { if (table.on && !e.target.closest('.dish, .set, .candle')) unpick(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && table.on) unpick(); });

  var served = still.matches; // The table waits in the dark until you reach it
  if (!served) view.classList.add('unlit');
  new IntersectionObserver(function (es, me) {
    if (!es[0].isIntersecting) return;
    me.disconnect(); if (!served) { served = true; table.serve(); }
  }, { threshold: small.matches ? .3 : .25 }).observe(view);

  var aim = 1;
  function steps() { $('[data-zoom="-1"]').disabled = aim <= least(table) + .01; $('[data-zoom="1"]').disabled = aim >= 1.39; view.classList.toggle('far', table.on && !small.matches && aim < .58); }
  var fly = table.fly; table.fly = function (x, y, z, at) { if (z) aim = z; fly(x, y, z || aim, at); };
  see(now, true);
  $$('[data-zoom]').forEach(function (b) { b.addEventListener('click', function () { if (b.dataset.zoom < 0) unpick(); aim = clamp(aim * (b.dataset.zoom > 0 ? 1.35 : 1 / 1.35), least(table), 1.4); table.fly(table.cam.x, table.cam.y, aim); steps(); }); });

  function mode(m) {
    var list = m === 'list'; if (list === !table.on) return;
    $$('[data-mode]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.mode === m); });
    choose(''); menu.classList.toggle('list', list); view.classList.remove('far'); table.on = !list;
    served = true; view.classList.remove('unlit'); thumbs();
    if (!list) { table.measure(); table.serve(true); }
    else if (!still.matches) { play($('.world', view), [{ opacity: 0, translate: '0 48px' }, { opacity: 1, translate: '0 0' }], 1000); rise($$('.course h3, .dish', view), 120, 20, 14); }
  }
  $$('[data-mode]').forEach(function (b) { b.addEventListener('click', function () { mode(b.dataset.mode); }); });

  var wide = innerWidth;
  addEventListener('resize', function () { // Phones resize when the address bar slides away: ignore height alone
    if (innerWidth === wide && small.matches) return;
    wide = innerWidth; hero.measure(); table.measure(); thumbs();
  });

  /* ---------- Header ---------- */
  var top = $('.top'), more = $('.more'), links = $$('.top nav a');
  function fold(v) { top.classList.toggle('open', v); more.setAttribute('aria-expanded', v); }
  more.addEventListener('click', function () { fold(!top.classList.contains('open')); });
  links.forEach(function (a) { a.addEventListener('click', function () { fold(false); }); });
  document.addEventListener('click', function (e) { if (!e.target.closest('.top')) fold(false); });
  top.addEventListener('keydown', function (e) { if (e.key === 'Escape' && top.classList.contains('open')) { fold(false); more.focus(); } });
  var where = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var a = links.filter(function (l) { return l.hash === '#' + e.target.id; })[0];
      if (e.isIntersecting) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  }, { rootMargin: '-50% 0px -50% 0px' });
  $$('main > section[id]').forEach(function (s) { where.observe(s); });

  /* ---------- The long table lays itself for fourteen ---------- */
  var long = $('.long');
  $$('i', long).forEach(function (e, i) { e.style.setProperty('--n', i % 7); e.style.setProperty('--k', i < 7 ? i : 20 - i); });
  new IntersectionObserver(function (es, me) { if (es[0].isIntersecting) { long.classList.add('laid'); me.disconnect(); } }, { threshold: .35 }).observe(long);

  /* ---------- The rest of the page, by candlelight ---------- */
  var seen = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var passed = !e.isIntersecting && e.boundingClientRect.bottom < 0;
      if (!e.isIntersecting && !passed) return;
      seen.unobserve(e.target); e.target._held.cancel(); if (!passed) e.target._cue(e.target);
    });
  }, { rootMargin: '0px 0px -12% 0px' });
  function cue(list, act) { // Held back until it comes into view, then plays once
    list.forEach(function (e, i) {
      e._held = e.animate({ opacity: [0, 0] }, { duration: 1, fill: 'both' }); e._held.pause();
      e._cue = function () { act(e, i); }; seen.observe(e);
    });
  }
  function lines(e) { // The text, line by line, as the browser has broken it
    var walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), out = [], y = null, r = document.createRange(), n, m, end = 0;
    while ((n = walk.nextNode())) {
      for (var re = /[\u2014\u2013-]|[^\s\u2014\u2013-]+/g; (m = re.exec(n.data));) { // A line can also break at a dash
        r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
        var b = r.getClientRects()[0]; if (!b) continue;
        if (y === null || Math.abs(b.top - y) > b.height * .5) { out.push(m[0]); y = b.top; } else out[out.length - 1] += (m.index === end ? '' : ' ') + m[0];
        end = m.index + m[0].length;
      }
      end -= n.data.length;
    }
    return out;
  }
  function speak(e, big) {
    var kept = e.innerHTML, set = lines(e).map(function (t) { var o = document.createElement('span'), i = document.createElement('span'); o.className = 'ln'; i.textContent = t; o.appendChild(i); return o; }), end;
    e.innerHTML = ''; e.classList.toggle('big', big); set.forEach(function (o) { e.appendChild(o); });
    set.forEach(function (o, i) {
      end = big ? play(o.firstChild, [{ translate: '0 130%', rotate: '2.5deg' }, { translate: '0 0', rotate: '0deg' }], 1350, i * 110)
        : play(o.firstChild, [{ opacity: 0, translate: '0 22px' }, { opacity: 1, translate: '0 0' }], 1100, 120 + i * 70);
    });
    end.onfinish = end.oncancel = function () { e.innerHTML = kept; e.classList.remove('big'); };
  }
  function kindle(f, i) { // Light spreads across the photograph
    f.classList.add('bylight'); f.style.setProperty('--ox', [24, 72, 38][i % 3] + '%'); f.style.setProperty('--oy', [78, 66, 84][i % 3] + '%');
    f.animate({ '--lit': ['0%', '150%'] }, { duration: 2100, easing: 'cubic-bezier(.4, 0, .3, 1)' }).onfinish = function () { f.classList.remove('bylight'); };
    play($('img', f), { scale: [1.34, 1.14] }, 2600);
  }
  if (!still.matches && root.animate) {
    cue($$('main h2, .chair h2'), function (e) { speak(e, true); });
    cue($$('.lead'), function (e) { speak(e, false); });
    cue($$('main .label').filter(function (e) { return !e.closest('.pours'); }), function (e) { rise([e], 0, 0, 12); });
    cue($$('.facts > div'), function (e, i) { setDown(e, i * 130, i % 2 ? 7 : -7); });
    cue($$('.pours li'), function (li, i) { setDown($('.round', li), small.matches ? 0 : i * 150, i % 2 ? 8 : -8); rise($$('.label, h3, p:not(.label), b', li), (small.matches ? 0 : i * 150) + 380, 70, 14); });
    var photos = $$('main figure, .chair figure'); photos.forEach(function (f) { f.classList.add('deep'); }); cue(photos, kindle);
    $('.foot').classList.add('sew');
    new IntersectionObserver(function (es, me) { if (es[0].isIntersecting) { $('.foot').classList.add('sewn'); me.disconnect(); } }).observe($('.foot'));

    // Photographs sit a little behind the page, and the opening table falls away beneath it
    $$('.round').forEach(function (e) { if (!e.classList.contains('r3')) { e.classList.add('deep'); photos.push(e); } });
    var roll = { y: scrollY, vy: 0 }, rolling = 0, was = 0, spots = [];
    var survey = function () { spots = photos.map(function (f) { var b = f.getBoundingClientRect(); return { e: $('img', f), at: b.top + scrollY + b.height / 2, h: b.height }; }); start(); };
    var move = function (t) {
      spring(roll, 'y', scrollY, 13, clamp((t - was) / 1000, .001, .05)); was = t;
      var vh = innerHeight;
      spots.forEach(function (s) { var c = (s.at - roll.y - vh / 2) / ((vh + s.h) / 2); if (Math.abs(c) < 1.15) s.e.style.translate = '0 ' + (clamp(c, -1, 1) * -.065 * s.h).toFixed(1) + 'px'; });
      hero.sink(clamp(roll.y / vh, 0, 1));
      rolling = Math.abs(roll.y - scrollY) > .2 || Math.abs(roll.vy) > 2 ? requestAnimationFrame(move) : 0;
    };
    var start = function () { if (!rolling) { was = performance.now(); rolling = requestAnimationFrame(move); } };
    addEventListener('scroll', start, { passive: true });
    new ResizeObserver(survey).observe(document.body);
  }
  var awake = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle('near', e.isIntersecting); }); });
  $$('.view').forEach(function (v) { awake.observe(v); }); // Flames rest while out of sight

  /* ---------- Dates and times ---------- */
  var SLOTS = ['17:30', '18:00', '18:30', '19:00', '19:30', '20:00', '20:30', '21:00', '21:30'];
  function clock(s) { var p = s.split(':'); return (p[0] - 12) + ':' + p[1] + ' PM'; }
  function key(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function day(k) { var v = k.split('-'); return new Date(v[0], v[1] - 1, v[2]); }
  function fmt(d, o) { return d.toLocaleDateString('en-GB', o); }
  function gone(k, slot) { // Too late to book for tonight
    var n = new Date(), p = slot.split(':');
    return k === key(n) && p[0] * 60 + +p[1] < n.getHours() * 60 + n.getMinutes() + 30;
  }
  function openDays(n) { // Dinner runs Wednesday to Sunday
    var list = [], d = new Date(), late = d.getHours() * 60 + d.getMinutes() > 21 * 60;
    d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + (late ? 1 : 0));
    while (list.length < n) { if (d.getDay() === 0 || d.getDay() > 2) list.push(new Date(d)); d.setDate(d.getDate() + 1); }
    return list;
  }

  /* ---------- Booking ---------- */
  var drawer = $('.book'), form = $('#book'), done = $('#done'), days = $('#days'), times = $('#times'), out = $('#guests'), plan = $('#plan');
  var kind = 'table', guests = 2;
  function lay() { // Set a place for each guest: a round table to eight, the long one beyond
    var big = kind === 'room', r = small.matches ? 47 : 57, half = Math.ceil(guests / 2), gap = small.matches ? 44 : 46;
    plan.style.setProperty('--tw', big ? Math.max(half * gap + 40, 168) + 'px' : (small.matches ? '140px' : '168px'));
    $$('i', plan).forEach(function (e, i) {
      var x, y;
      if (big) { var row = i < half ? 0 : 1, n = row ? guests - half : half, c = row ? i - half : i; x = (c - (n - 1) / 2) * gap; y = (row ? 1 : -1) * (r - 10); }
      else { var a = -Math.PI / 2 + i * 2 * Math.PI / guests; x = guests === 1 ? 0 : Math.cos(a) * r; y = guests === 1 ? r : Math.sin(a) * r; }
      e.classList.toggle('in', i < guests);
      if (i < guests) { e.style.setProperty('--px', x.toFixed(1) + 'px'); e.style.setProperty('--py', y.toFixed(1) + 'px'); }
    });
  }
  function radio(name, value, id, html, title) {
    return '<label class="pick"><input type="radio" name="' + name + '" value="' + value + '" id="' + id + '"' + (title ? ' aria-label="' + title + '"' : '') + '><span>' + html + '</span></label>';
  }
  function build() {
    var kept = (form.elements.date || {}).value;
    days.innerHTML = openDays(15).map(function (d) {
      return radio('date', key(d), 'd-' + key(d), fmt(d, { weekday: 'short' }) + '<b>' + d.getDate() + '</b>' + fmt(d, { month: 'short' }), fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }));
    }).join('');
    if (!times.children.length) times.innerHTML = SLOTS.map(function (s) { return radio('time', s, 's-' + s.replace(':', ''), clock(s)); }).join('');
    ($('input[value="' + kept + '"]', days) || $('input', days)).checked = true;
    refresh();
  }
  function refresh() {
    var date = form.elements.date.value, max = kind === 'room' ? 14 : 8;
    $$('input', times).forEach(function (i) { i.disabled = gone(date, i.value); if (i.disabled) i.checked = false; });
    guests = clamp(guests, 1, max); out.textContent = guests;
    $('[data-step="-1"]').disabled = guests === 1; $('[data-step="1"]').disabled = guests === max;
    $('#sum').textContent = summary(); lay();
  }
  function summary() {
    var t = form.elements.time.value;
    return guests + (guests === 1 ? ' guest, ' : ' guests, ') + fmt(day(form.elements.date.value), { weekday: 'short', day: 'numeric', month: 'short' }) + (t ? ', ' + clock(t) : '');
  }
  function open(k) {
    if (leaving) { leaving.onfinish = null; drawer.close(); settle(); } // Asked for again on its way out
    if (k !== kind) guests = k === 'room' ? 10 : 2;
    kind = k; fold(false);
    $('#d-title').textContent = k === 'room' ? 'The Ember Room' : 'Reserve a Table';
    form.hidden = false; form.style.display = ''; done.hidden = true;
    build(); drawer.showModal(); root.style.overflow = 'hidden';
    if (!still.matches) {
      play(drawer, [{ translate: '0 ' + (small.matches ? '100%' : '56px') }, { translate: '0 0' }], small.matches ? 800 : 950);
      if (!small.matches) play(drawer, { opacity: [0, 1] }, 220, 0, 'ease-out');
      rise($$('header, .col > *, footer', form), 140, 45, 18);
    }
    var on = $('input:checked', days); days.scrollLeft = on.parentNode.offsetLeft - days.offsetLeft - 4;
  }
  $$('[data-book]').forEach(function (b) { b.addEventListener('click', function () { open(b.dataset.book); }); });
  var leaving = null;
  function shut() {
    if (leaving) return; if (still.matches || !drawer.animate) return drawer.close();
    drawer.classList.add('leaving');
    leaving = drawer.animate([{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '0 ' + (small.matches ? '40%' : '20px') }], { duration: 280, easing: 'cubic-bezier(.5, 0, .9, .4)', fill: 'forwards' });
    leaving.onfinish = function () { drawer.close(); };
  }
  drawer.addEventListener('click', function (e) { if (e.target === drawer || e.target.closest('[data-close]')) shut(); });
  drawer.addEventListener('cancel', function (e) { e.preventDefault(); shut(); });
  function settle() { root.style.overflow = ''; drawer.classList.remove('leaving'); if (leaving) leaving.cancel(); leaving = null; }
  drawer.addEventListener('close', function () { if (!drawer.open) settle(); });
  $$('[data-step]').forEach(function (b) { b.addEventListener('click', function () { var up = +b.dataset.step; guests += up; refresh(); if (!still.matches) play(out, [{ opacity: 0, translate: '0 ' + up * 55 + '%' }, { opacity: 1, translate: '0 0' }], 500); }); });

  function flag(id, bad) {
    var input = document.getElementById(id);
    $('#e-' + id).hidden = !bad;
    if (input && input.matches('input')) input.setAttribute('aria-invalid', bad);
    return bad;
  }
  var rules = {
    time: function () { return !form.elements.time.value; },
    name: function () { return !form.elements.name.value.trim(); },
    email: function () { return !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.elements.email.value.trim()); }
  };
  form.addEventListener('change', function (e) { if (e.target.type === 'radio') { refresh(); if (e.target.name === 'time') flag('time', false); } });
  form.addEventListener('focusout', function (e) { if (rules[e.target.id] && e.target.value) flag(e.target.id, rules[e.target.id]()); });
  form.addEventListener('input', function (e) { if (rules[e.target.id] && !rules[e.target.id]()) flag(e.target.id, false); });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var bad = Object.keys(rules).filter(function (id) { return flag(id, rules[id]()); });
    if (bad.length) { (bad[0] === 'time' ? $('input:not(:disabled)', times) : document.getElementById(bad[0])).focus(); return; }
    var button = $('[type=submit]', form), f = form.elements;
    var data = { type: kind, guests: guests, date: f.date.value, time: f.time.value, name: f.name.value.trim(), email: f.email.value.trim(), notes: f.notes.value.trim() };
    $('#e-send').hidden = true; button.disabled = true; button.textContent = 'Sending';
    (BOOKING_ENDPOINT
      ? fetch(BOOKING_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }).then(function (r) { if (!r.ok) throw new Error(r.status); })
      : new Promise(function (ok) { setTimeout(ok, 600); })
    ).then(function () {
      $('#done-title').textContent = 'Thank you, ' + data.name.split(/\s+/)[0] + '.';
      $('#done-sum').textContent = (kind === 'room' ? 'The Ember Room: ' : '') + summary();
      $('#done-note').textContent = BOOKING_ENDPOINT
        ? 'We have your request and will confirm by email to ' + data.email + '.'
        : 'This is a preview, so nothing has been sent and no table is held. To book, call +44 (0)131 555 0194 or email hello@cinderedinburgh.co.uk.';
      form.reset(); form.style.display = 'none'; done.hidden = false; done.focus(); if (!still.matches) rise($$('h2, p, .btn', done), 40, 80, 18);
    }).catch(function () { $('#e-send').hidden = false; })
      .then(function () { button.disabled = false; button.textContent = 'Request booking'; });
  });
})();
