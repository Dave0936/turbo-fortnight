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

  /* ---------- A table you can move around, lit by a candle you can move too ---------- */
  function Table(view, o) {
    var world = $('.world', view), candle = $('.candle', view), glow = $('.glow', view);
    var things = $$('.dish, .thing', view), self = this;
    var W, H, w, h, cam = { x: 0, y: 0, z: 1 }, to = null, vel = { x: 0, y: 0 }, light = { x: 0, y: 0 }, goal = null, running = 0, last = 0;
    self.on = true; self.cam = cam; self.light = light;

    function limits(c) { // Never look past the edge of the cloth by more than a hand
      var give = o.give(w, h), hw = w / 2 / c.z, hh = h / 2 / c.z;
      var fit = function (v, half, size, g) { return size + 2 * g < 2 * half ? size / 2 : clamp(v, half - g, size - half + g); };
      c.x = fit(c.x, hw, W, give[0]); c.y = fit(c.y, hh, H, give[1]);
      return c;
    }
    function draw() {
      world.style.transform = 'translate(' + (w / 2 - cam.x * cam.z).toFixed(2) + 'px,' + (h / 2 - cam.y * cam.z).toFixed(2) + 'px) scale(' + cam.z.toFixed(4) + ')';
      world.style.setProperty('--iz', (1 / cam.z).toFixed(4));
    }
    function shine() {
      [candle, glow].forEach(function (e) { e.style.setProperty('--lx', light.x.toFixed(1) + 'px'); e.style.setProperty('--ly', light.y.toFixed(1) + 'px'); });
      things.forEach(function (e) {
        var dx = e._x - light.x, dy = e._y - light.y, d = Math.hypot(dx, dy) || 1, r = e._r, s = e.style;
        var reach = clamp(d * .055, 5, 30) * clamp(r / 130, .5, 1.3);
        s.setProperty('--sx', (dx / d * reach).toFixed(1) + 'px'); s.setProperty('--sy', (dy / d * reach).toFixed(1) + 'px');
        s.setProperty('--dk', clamp((d - r - 120) / o.fall, 0, .6).toFixed(3));
        s.setProperty('--rl', clamp(1.1 - (d - r) / o.fall, .12, 1).toFixed(3));
        s.setProperty('--a', Math.atan2(-dy, -dx).toFixed(3) + 'rad');
      });
    }
    function tick(t) {
      var dt = Math.min((t - last) / 16.7, 3); last = t;
      if (goal) {
        var g = 1 - Math.pow(.91, dt);
        light.x += (goal.x - light.x) * g; light.y += (goal.y - light.y) * g;
        if (Math.abs(goal.x - light.x) + Math.abs(goal.y - light.y) < 1) { light.x = goal.x; light.y = goal.y; goal = null; }
        shine();
      }
      if (to) {
        var k = 1 - Math.pow(.88, dt);
        cam.x += (to.x - cam.x) * k; cam.y += (to.y - cam.y) * k; cam.z += (to.z - cam.z) * k;
        if (Math.abs(to.x - cam.x) + Math.abs(to.y - cam.y) < .4 && Math.abs(to.z - cam.z) < .0008) { cam.x = to.x; cam.y = to.y; cam.z = to.z; to = null; }
      } else if (!(hold && hold.moved)) {
        cam.x -= vel.x * dt / cam.z; cam.y -= vel.y * dt / cam.z; vel.x *= Math.pow(.93, dt); vel.y *= Math.pow(.93, dt);
        limits(cam);
        if (Math.hypot(vel.x, vel.y) < .08) vel.x = vel.y = 0;
      }
      draw();
      running = to || goal || vel.x || vel.y ? requestAnimationFrame(tick) : 0;
      if (!running) view.classList.remove('moving');
    }
    function run() { if (!running) { last = performance.now(); view.classList.add('moving'); running = requestAnimationFrame(tick); } }

    self.fly = function (x, y, z, now) {
      to = limits({ x: x, y: y, z: z || cam.z }); vel.x = vel.y = 0;
      if (now || still.matches) { cam.x = to.x; cam.y = to.y; cam.z = to.z; to = null; draw(); } else run();
    };
    self.carry = function (x, y, now) { // Take the candle somewhere
      if (now || still.matches) { light.x = x; light.y = y; goal = null; shine(); } else { goal = { x: x, y: y }; run(); }
    };
    self.size = function () { return { w: w, h: h, W: W, H: H }; };
    self.measure = function () {
      if (!self.on) return;
      w = view.clientWidth; h = view.clientHeight; W = world.offsetWidth; H = world.offsetHeight;
      things.forEach(function (e) { e._x = e.offsetLeft + e.offsetWidth / 2; e._y = e.offsetTop + e.offsetHeight / 2; e._r = e.offsetWidth / 2; if (e.classList.contains('dish')) { e._y = e.offsetTop + e._r; } });
      var c = o.candle(W, H, small.matches); self.carry(c[0], c[1], true); o.start(self, true);
    };

    var hold = null;
    view.addEventListener('pointerdown', function (e) {
      if (!self.on || e.button || e.target.closest('.set, .btn')) return;
      hold = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: e.timeStamp, what: e.target.closest('.candle') ? 'candle' : 'cloth', moved: false, touch: e.pointerType === 'touch' };
      vel.x = vel.y = 0;
    });
    addEventListener('pointermove', function (e) {
      if (!hold || e.pointerId !== hold.id) return;
      if (!hold.moved) {
        if (Math.hypot(e.clientX - hold.sx, e.clientY - hold.sy) < 5) return;
        hold.moved = true; to = null; view.classList.add('drag');
        if (hold.what === 'cloth' && o.moved) o.moved();
        try { view.setPointerCapture(hold.id); } catch (_) {}
      }
      var dx = e.clientX - hold.x, dy = e.clientY - hold.y, dt = Math.max(e.timeStamp - hold.t, 1);
      hold.x = e.clientX; hold.y = e.clientY; hold.t = e.timeStamp;
      if (hold.what === 'candle') {
        goal = null; light.x = clamp(light.x + dx / cam.z, 0, W); light.y = clamp(light.y + dy / cam.z, 0, H); shine();
      } else {
        cam.x -= dx / cam.z; cam.y -= dy / cam.z; limits(cam); draw();
        vel.x = vel.x * .6 + dx / dt * 16.7 * .4; vel.y = vel.y * .6 + dy / dt * 16.7 * .4;
      }
    });
    function drop(e) {
      if (!hold || e.pointerId !== hold.id) return;
      var was = hold; hold = null; view.classList.remove('drag');
      if (!was.moved) return;
      if (e.type === 'pointerup') { view._quiet = true; setTimeout(function () { view._quiet = false; }, 0); }
      if (was.what === 'candle' || still.matches || e.timeStamp - was.t > 80) vel.x = vel.y = 0;
      if (was.what === 'cloth' && o.dropped && o.dropped(cam.x - vel.x * 12 / cam.z)) return;
      run();
    }
    addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
    view.addEventListener('click', function (e) { if (view._quiet) { e.preventDefault(); e.stopPropagation(); } }, true);
    view.addEventListener('dragstart', function (e) { e.preventDefault(); });
    view.addEventListener('wheel', function (e) { // Sideways only: up and down always scrolls the page
      if (!self.on || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault(); to = null; cam.x += e.deltaX / cam.z; limits(cam); draw();
    }, { passive: false });
    self.measure();
  }

  /* ---------- Opening ---------- */
  var heroView = $('.hero');
  var hero = new Table(heroView, {
    fall: 2000, give: function (w, h) { return [w * .2, h * .16]; },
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
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { hero.measure(); });
  requestAnimationFrame(function () { requestAnimationFrame(function () {
    heroView.classList.add('lighting'); heroView.classList.remove('unlit');
    setTimeout(function () { heroView.classList.remove('lighting'); }, 1900);
  }); });
  heroView.addEventListener('click', function (e) {
    var t = e.target.closest('[data-dish]'); if (!t) return;
    mode('table'); menu.scrollIntoView(); pick($('#d-' + t.dataset.dish));
  });

  /* ---------- Menu ---------- */
  var menu = $('#menu'), view = $('#table'), dishes = $$('.dish'), courses = $$('.course'), tabs = $$('[data-go]'), now = 'small';

  function least(t) { var s = t.size(); return small.matches ? Math.min(s.w / 392, 1) : clamp(Math.min(s.w / s.W, (s.h - 90) / s.H), .3, 1); }
  var SPOT = { small: [905, 735, 218, 400], coals: [1862, 700, 648, 380], sides: [850, 1000, 1084, 296], sweet: [1790, 1180, 1420, 400] };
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
    moved: function () { choose(''); steps(); },
    dropped: function (x) { // On a phone each course is one screen: settle on the nearest
      if (!small.matches) return false;
      var mid = function (c) { var d = $$('.dish', c); return (Math.min.apply(null, d.map(function (e) { return e._x; })) + Math.max.apply(null, d.map(function (e) { return e._x; }))) / 2; };
      var c = courses.slice().sort(function (a, b) { return Math.abs(mid(a) - x) - Math.abs(mid(b) - x); })[0];
      choose(c.dataset.course); see(now); return true;
    },
    start: function (t, at) { if (table) see(now, at); }
  });

  function choose(id) {
    now = id; unpick();
    tabs.forEach(function (t) { t.setAttribute('aria-pressed', t.dataset.go === id); });
    courses.forEach(function (c) { c.classList.toggle('now', c.dataset.course === id); });
    view.classList.toggle('chosen', !!id);
  }
  tabs.forEach(function (t) { t.addEventListener('click', function () { choose(now === t.dataset.go && (!small.matches || !table.on) ? '' : t.dataset.go); if (table.on) { frame(); see(now); } }); });
  choose('small');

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
  menu.addEventListener('keydown', function (e) { if (e.key === 'Escape') unpick(); });

  var aim = 1;
  function steps() { $('[data-zoom="-1"]').disabled = aim <= least(table) + .01; $('[data-zoom="1"]').disabled = aim >= 1.39; view.classList.toggle('far', table.on && !small.matches && aim < .58); }
  var fly = table.fly; table.fly = function (x, y, z, at) { if (z) aim = z; fly(x, y, z || aim, at); };
  see(now, true);
  $$('[data-zoom]').forEach(function (b) { b.addEventListener('click', function () { aim = clamp(aim * (b.dataset.zoom > 0 ? 1.35 : 1 / 1.35), least(table), 1.4); table.fly(table.cam.x, table.cam.y, aim); steps(); }); });

  function mode(m) {
    var list = m === 'list'; if (list === !table.on) return;
    $$('[data-mode]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.mode === m); });
    choose(''); menu.classList.toggle('list', list); view.classList.remove('far'); table.on = !list;
    if (!list) table.measure();
  }
  $$('[data-mode]').forEach(function (b) { b.addEventListener('click', function () { mode(b.dataset.mode); }); });

  var wide = innerWidth;
  addEventListener('resize', function () { // Phones resize when the address bar slides away: ignore height alone
    if (innerWidth === wide && small.matches) return;
    wide = innerWidth; hero.measure(); table.measure();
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
    if (k !== kind) guests = k === 'room' ? 10 : 2;
    kind = k; fold(false);
    $('#d-title').textContent = k === 'room' ? 'The Ember Room' : 'Reserve a Table';
    form.hidden = false; form.style.display = ''; done.hidden = true;
    build(); drawer.showModal(); root.style.overflow = 'hidden';
    var on = $('input:checked', days); days.scrollLeft = on.parentNode.offsetLeft - days.offsetLeft - 4;
  }
  $$('[data-book]').forEach(function (b) { b.addEventListener('click', function () { open(b.dataset.book); }); });
  drawer.addEventListener('click', function (e) { if (e.target === drawer || e.target.closest('[data-close]')) drawer.close(); });
  drawer.addEventListener('close', function () { root.style.overflow = ''; });
  $$('[data-step]').forEach(function (b) { b.addEventListener('click', function () { guests += +b.dataset.step; refresh(); }); });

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
      form.reset(); form.style.display = 'none'; done.hidden = false; done.focus();
    }).catch(function () { $('#e-send').hidden = false; })
      .then(function () { button.disabled = false; button.textContent = 'Request booking'; });
  });
})();
