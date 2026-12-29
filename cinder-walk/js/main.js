(function () {
  'use strict';

  /* Set this to the address that receives bookings (a JSON POST).
     While it is empty the form works end to end but sends nothing, and says so. */
  var BOOKING_ENDPOINT = '';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var root = document.documentElement, live = root.classList.contains('live');
  var small = matchMedia('(max-width: 760px)'), narrow = matchMedia('(max-width: 1000px)'), hover = matchMedia('(hover: hover) and (pointer: fine)');
  var clamp = function (v, a, b) { return Math.min(Math.max(v, a), b); };
  var mix = function (a, b, t) { return a + (b - a) * t; };
  var span = function (v, a, b) { return clamp((v - a) / (b - a), 0, 1); };
  var ease = function (p) { return p * p * (3 - 2 * p); };
  var SETTLE = 'cubic-bezier(.16, 1, .3, 1)', SWING = 'cubic-bezier(.62, .02, .12, 1)';
  function play(e, frames, ms, wait, curve) { return e.animate(frames, { duration: ms, delay: wait || 0, easing: curve || SETTLE, fill: 'backwards' }); }
  function rise(list, wait, step, by) { list.forEach(function (e, i) { play(e, [{ opacity: 0, translate: '0 ' + (by || 16) + 'px' }, { opacity: 1, translate: '0 0' }], 1000, wait + i * step); }); }
  function spring(s, k, goal, w, dt) { // Critically damped: builds up, glides, settles, never bounces
    var v = s['v' + k], d = s[k] - goal, t = (v + w * d) * dt, e = Math.exp(-w * dt);
    s[k] = goal + (d + t) * e; s['v' + k] = (v - w * t) * e;
  }

  /* ---------- Doors ---------- */
  function swing(leaf, wait) { leaf.dataset.open = ''; play(leaf, [{ transform: 'perspective(1500px) rotateY(0deg)' }, { transform: 'perspective(1500px) rotateY(90deg)' }], 2100, wait, SWING).onfinish = function () { leaf.style.visibility = 'hidden'; }; leaf.style.transform = 'perspective(1500px) rotateY(90deg)'; }

  /* ---------- The walk ----------
     Each act is a tall section with a screen that stays put. Scrolling carries you up to the doorway,
     through it, and on into the room. js/rooms.js draws the rooms. */
  var LIGHT = { dining: [1, .47, .16], cellar: [.95, .58, .24], ember: [1, .5, .2] };
  var WALL = [69 / 255, 7 / 255, 12 / 255];
  // Even steps at first, then the pace eases so the last stretch grows at a steady rate
  function dolly(q, end, stop) { var L = 6, v = 17, turn = (end - v / L) / v; q *= turn + Math.log(v / L / stop) / L; return q < turn ? v * q : end - v / L * Math.exp(-L * (q - turn)); }
  var acts = $$('.act').map(function (e) { return { e: e, key: e.dataset.act, stage: $('.stage', e), wall: $('.wall', e), door: $('.door', e), leaf: $('.leaf', e), text: $$('.words, .ask', e), p: 0, vp: 0, opened: 0, ready: false }; });
  var scene = null, canvas = null, home = null, fine = 1, slow = 0, eye = { x: 0, y: 0, vx: 0, vy: 0, gx: 0, gy: 0 }, running = false, last = 0, drawn = 0, started = performance.now();
  var NEEDS = { dining: ['dining-room', 'hearth'], cellar: ['cellar'], ember: ['ember-room'] };

  function flat() { root.classList.remove('walk'); acts.forEach(function (a) { a.wall.style.transform = ''; a.text.forEach(function (t) { t.style.opacity = ''; }); a.stage.classList.remove('lit'); }); if (canvas) canvas.remove(); scene = null; }
  function measure() {
    acts.forEach(function (a) {
      a.wall.style.transform = 'none'; var s = a.stage.getBoundingClientRect(), d = a.door.getBoundingClientRect();
      a.W = a.stage.clientWidth; a.H = a.stage.clientHeight; a.d = [d.left - s.left, d.top - s.top, d.right - s.left, d.bottom - s.top]; a.kEnd = Math.max(a.W / (d.width || 1), a.H / (d.height || 1)) * 1.15; a.size = 0;
      a.wall.style.transform = '';
    });
    home = null;
  }
  function enter(a, q) { // How the wall comes towards you: at a steady walking pace, from a slow first step
    var e = Math.pow(q, 1.45), k = 1 / (1 - (1 - 1 / a.kEnd) * e), m = ease(Math.min(1, e * 1.15)), dx = (a.d[0] + a.d[2]) / 2, dy = (a.d[1] + a.d[3]) / 2;
    var cx = mix(dx, a.W / 2, m), cy = mix(dy, a.H / 2, m), w = (a.d[2] - a.d[0]) / 2 * k, h = (a.d[3] - a.d[1]) / 2 * k;
    return { k: k, x: cx - dx * k, y: cy - dy * k, box: [cx - w, cy - h, cx + w, cy + h] };
  }
  function seen(a, b) { return [Math.max(0, b[0]), Math.max(0, b[1]), Math.min(a.W, b[2]), Math.min(a.H, b[3])]; }
  function draw(a, time) {
    var p = a.p, main = a.key === 'dining', q = span(p, 0, main ? .2 : .5), g = enter(a, q), box = seen(a, g.box), inside = q >= 1;
    var fade = 1 - ease(span(g.k, 1.15, 2.1));
    a.wall.style.transform = 'translate3d(' + g.x.toFixed(2) + 'px,' + g.y.toFixed(2) + 'px,0) scale(' + g.k.toFixed(4) + ')';
    a.text.forEach(function (t) { t.style.opacity = fade.toFixed(3); t.style.pointerEvents = fade < .5 ? 'none' : ''; });
    if (!scene || !a.ready) return;
    if (home !== a) { a.stage.insertBefore(canvas, a.stage.firstChild); home = a; scene.size(a.W, a.H, Math.min(devicePixelRatio || 1, small.matches ? 2 : 1.6) * fine); }
    a.stage.classList.add('lit');
    var lit = ease(span(time - a.opened, .35, 2.3)) * (a.opened ? 1 : 0), sway = [eye.x * .05 + Math.sin(time * .37) * .007, eye.y * .03 + Math.sin(time * .29 + 1) * .005], phone = a.W < a.H;
    scene.clear([.05, .014, .014]);
    if (box[2] > box[0] && box[3] > box[1]) {
      if (main) {
        var t = dolly(span(p, .13, .8), 8.3, .3), cam = scene.camera('dining-room', { box: box, t: t, look: [sway[0] * (1 - t / 9), sway[1] * (1 - t / 9)], focus: [.505, .47] });
        var u = scene.where('dining-room', cam, .479, .425, 8.3), v = scene.where('dining-room', cam, .537, .52, 8.3), hw = v[0] - u[0], on = ease(span(hw / Math.max(a.W, a.H * .85), .12, .34)), whole = p > .8 || u[0] < -hw * .22 && v[0] > a.W + hw * .22 && u[1] < -hw * .22 && v[1] > a.H + hw * .22;
        var hearth = scene.camera('hearth', { box: (function () { var s = clamp(hw * 1.5 / a.W, .55, 1), cx = mix((u[0] + v[0]) / 2, a.W / 2, span(s, .55, 1)), cy = mix((u[1] + v[1]) / 2, a.H / 2, span(s, .55, 1)); return [cx - a.W / 2 * s, cy - a.H / 2 * s, cx + a.W / 2 * s, cy + a.H / 2 * s]; })(), t: .36 * ease(span(p, .62, 1.05)), look: [sway[0] * .5, sway[1] * .5], focus: phone ? [.34, .6] : [.5, .655], zoom: 1.05 });
        if (on > 0) scene.room('hearth', hearth, { time: time, clip: seen(a, [u[0] - 2, u[1] - 2, v[0] + 2, v[1] + 2]) });
        if (!whole) scene.room('dining-room', cam, { time: time, clip: box, dim: 1.18 * lit, alpha: 1 - ease(span(p, .7, .8)), hole: on > 0 ? { box: [u[0], u[1], v[0], v[1]], on: on, far: 6.2, edge: hw * .2 } : null });
      } else {
        var room = a.key === 'cellar' ? 'cellar' : 'ember-room', w = span(p, .24, 1), far = a.key === 'cellar' ? 1.25 : 1.1;
        scene.room(room, scene.camera(room, { box: box, t: far * (w * .72 + ease(w) * .28), look: [sway[0], sway[1] + (a.key === 'cellar' ? .1 * (1 - ease(span(p, 0, .8))) : 0)], focus: a.key === 'cellar' ? (phone ? [.5, .47] : [.5, .5]) : [.53, .5] }), { time: time, clip: box, dim: mix(1.1, 1, q) * lit });
      }
    }
    if (!inside) scene.wall({ door: g.box, wall: WALL, light: LIGHT[a.key], floor: g.box[3], glow: lit, unit: g.k * (small.matches ? .72 : clamp(a.W / 1280, .8, 1.5)), beam: small.matches && main ? .5 : .95, time: time });
    if (main && a.there !== p > .84) { a.there = p > .84; a.fire.classList.toggle('on', a.there); current(a.there ? '#kitchen' : '#top'); }
  }
  function frame(now) {
    var dt = Math.min(.25, (now - last) / 1000), any = false; last = now;
    spring(eye, 'x', eye.gx, 3, dt); spring(eye, 'y', eye.gy, 3, dt);
    acts.forEach(function (a) {
      var r = a.e.getBoundingClientRect(), goal = clamp(-r.top / (r.height - a.H), 0, 1), near = r.top < innerHeight * 2.2 && r.bottom > -innerHeight * 1.2;
      if (near && !a.asked) ask(a);
      if (r.top >= innerHeight || r.bottom <= 0) { a.p = goal; a.vp = 0; return; }
      any = true; spring(a, 'p', goal, 6.5, dt);
      if (Math.abs(a.p - goal) < 1e-5 && Math.abs(a.vp) < 1e-4) { a.p = goal; a.vp = 0; }
      if (!a.opened && a !== acts[0] && r.top < innerHeight * .42) { a.opened = now / 1000; swing(a.leaf); }
      var still = a.vp === 0 && now / 1000 - a.opened > 3;
      if (!still || now - drawn > 31) { drawn = now; draw(a, now / 1000); }
    });
    // On a slower device, draw fewer pixels rather than fewer frames
    slow = dt > .024 && dt < .2 ? slow + 1 : Math.max(0, slow - 2); if (slow > 40 && fine > .56) { fine *= .82; slow = 0; home = null; }
    if (any && !document.hidden) requestAnimationFrame(frame); else running = false;
  }
  function wake() { if (running || !root.classList.contains('walk')) return; running = true; last = performance.now(); requestAnimationFrame(frame); }
  function ask(a) {
    a.asked = true;
    NEEDS[a.key].reduce(function (wait, n) { return wait.then(function () { return scene.load(n); }); }, Promise.resolve()).then(function () {
      a.ready = true; wake();
      var next = acts.filter(function (x) { return !x.asked; })[0]; // Fetch the rooms further on while nothing else is happening
      if (next) setTimeout(function () { (window.requestIdleCallback || setTimeout)(function () { if (!next.asked && scene) ask(next); }); }, 1200);
    }).catch(function (e) { if (window.console) console.warn('Rooms are shown flat:', e.message); flat(); });
  }
  if (root.classList.contains('walk')) {
    try {
      canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true'); scene = new Cinder.Stage(canvas); acts[0].fire = $('.f-text', acts[0].e);
      canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); flat(); });
      measure(); addEventListener('scroll', wake, { passive: true }); document.addEventListener('visibilitychange', wake);
      var wide = innerWidth, tall = innerHeight; addEventListener('resize', function () { if (innerWidth === wide && small.matches && Math.abs(innerHeight - tall) < 140) return; wide = innerWidth; tall = innerHeight; if (scene) { measure(); wake(); } });
      if (document.fonts) document.fonts.ready.then(function () { if (scene) measure(); });
      if (hover.matches) addEventListener('pointermove', function (e) { eye.gx = e.clientX / innerWidth * 2 - 1; eye.gy = 1 - e.clientY / innerHeight * 2; }, { passive: true });
      acts.forEach(function (a) { a.wall.addEventListener('focusin', function () { if (a.p > .06 && a.wall.querySelector(':focus-visible')) scrollTo({ top: a.e.offsetTop, behavior: 'smooth' }); }); });
      wake();
    } catch (e) { flat(); }
  }

  /* ---------- Opening: the lights are on inside, and the door swings back ---------- */
  function begin() {
    root.classList.remove('wait'); var a = acts[0]; a.opened = performance.now() / 1000 + .15;
    if (!live) return;
    if (scrollY > innerHeight * .5) { a.leaf.style.visibility = 'hidden'; a.opened -= 9; return; }
    swing(a.leaf, 150); rise([$('.hero .label'), $('.hero h1'), $('.hero .sub'), $('.hero .acts')], 420, 130, 30);
  }
  if (live) {
    var go = false, start = function () { if (!go) { go = true; begin(); } };
    var img = $('.hero img'); Promise.all([document.fonts ? document.fonts.load('700 100px "Grenze Gotisch"') : 0, img.complete ? 0 : new Promise(function (ok) { img.onload = img.onerror = ok; })]).then(start, start); setTimeout(start, 1600);
    if (!root.classList.contains('walk')) new IntersectionObserver(function (es, me) { es.forEach(function (x) { if (x.isIntersecting) { me.unobserve(x.target); swing($('.leaf', x.target)); } }); }, { rootMargin: '0px 0px -30%' }).observe(acts[1].door), new IntersectionObserver(function (es, me) { if (es[0].isIntersecting) { me.disconnect(); swing(acts[2].leaf); } }, { rootMargin: '0px 0px -30%' }).observe(acts[2].door);

    var lift = $$('.story .big, .facts div, .m-head > *, .notes .big, .pours li, .gather > *, .chair > *, .foot address');
    lift.forEach(function (e) { e.classList.add('up'); });
    var see = new IntersectionObserver(function (es) {
      var n = 0; es.forEach(function (x) { if (!x.isIntersecting) return; see.unobserve(x.target); x.target.style.transitionDelay = n++ * 90 + 'ms'; x.target.classList.add('on', 'open'); var l = $('.leaf', x.target); if (l) l.classList.add('open'); });
    }, { rootMargin: '0px 0px -16%' });
    lift.concat($$('.pic')).forEach(function (e) { see.observe(e); });
  }

  /* ---------- The menu: fourteen plates in a turning ring ---------- */
  var hall = $('#hall'), ring = $('#ring'), dishes = $$('.dish'), tabs = $$('[role=tab]'), N = dishes.length, STEP = 360 / N, turn = { a: 0, va: 0, goal: 0 }, P = 1, on = null, spinning = false, tick = 0;
  var plates = dishes.map(function (d, i) {
    var e = document.createElement('div'), src = 'img/dishes/' + d.dataset.img + '-s.webp'; e.className = 'pl'; e.dataset.i = i;
    e.innerHTML = '<img src="' + src + '" srcset="' + src + ' 480w, img/dishes/' + d.dataset.img + '.webp 720w" sizes="(max-width: 760px) 70vw, 33vw" alt="" loading="lazy" draggable="false"><img class="rf" src="' + src + '" alt="" loading="lazy" draggable="false">';
    ring.appendChild(e); return e;
  });
  function wrap(d) { return ((d + 180) % 360 + 360) % 360 - 180; }
  function place() {
    var R = P * 2.5, f = P * 2.6;
    plates.forEach(function (e, i) {
      var d = wrap(i * STEP - turn.a), r = d * Math.PI / 180, z = R * (1 - Math.cos(r)), s = f / (f + z), near = Math.exp(-Math.pow(d / 17, 2));
      e.style.transform = 'translate3d(' + (R * Math.sin(r) * s).toFixed(2) + 'px,' + (-P * .8 * (1 - s)).toFixed(2) + 'px,0) scale(' + (s * (1 + .1 * near) * .98).toFixed(4) + ')';
      e.style.filter = 'brightness(' + (.16 + .4 * Math.pow((1 + Math.cos(r)) / 2, 2) + .5 * near).toFixed(3) + ')'; e.style.zIndex = Math.round(s * 100);
    });
  }
  function whirl(now) {
    var dt = Math.min(.05, (now - tick) / 1000); tick = now;
    if (!grip) spring(turn, 'a', turn.goal, 5.2, dt); else spring(turn, 'a', grip.goal, 22, dt);
    if (!grip && Math.abs(turn.a - turn.goal) < .02 && Math.abs(turn.va) < .05) { turn.a = turn.goal; turn.va = 0; spinning = false; } else requestAnimationFrame(whirl);
    place();
  }
  function spin() { if (!live) { turn.a = turn.goal; return place(); } if (!spinning) { spinning = true; tick = performance.now(); requestAnimationFrame(whirl); } }
  function choose(i, quiet) {
    i = (i % N + N) % N; var d = dishes[i], panel = d.closest('.panel');
    turn.goal += wrap(i * STEP - turn.goal); on = i;
    dishes.forEach(function (x) { x.classList.toggle('on', x === d); $('button', x).setAttribute('aria-pressed', x === d); });
    $$('.panel').forEach(function (x) { x.classList.toggle('on', x === panel); });
    tabs.forEach(function (t) { var yes = t.getAttribute('aria-controls') === panel.id; t.setAttribute('aria-selected', yes); t.tabIndex = yes ? 0 : -1; if (yes && small.matches && !quiet) t.parentNode.scrollTo({ left: t.offsetLeft - t.parentNode.offsetLeft - 20, behavior: live ? 'smooth' : 'auto' }); });
    if (!quiet) spin();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { choose(dishes.indexOf($('.dish', document.getElementById(t.getAttribute('aria-controls'))))); });
    t.addEventListener('keydown', function (e) { var n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key]; if (n === undefined) return; e.preventDefault(); t = tabs[(n + tabs.length) % tabs.length]; t.focus(); t.click(); t = tabs[i]; });
  });
  dishes.forEach(function (d, i) { $('button', d).addEventListener('click', function () { choose(i); }); });
  $$('[data-turn]').forEach(function (b) { b.addEventListener('click', function () { choose(on + +b.dataset.turn); }); });
  var grip = null;
  hall.addEventListener('pointerdown', function (e) { if (e.button || e.target.closest('.turn')) return; grip = { id: e.pointerId, x: e.clientX, from: turn.a, goal: turn.a, moved: 0, hit: e.target.closest('.pl') }; });
  addEventListener('pointermove', function (e) {
    if (!grip || e.pointerId !== grip.id) return; var dx = e.clientX - grip.x; if (!grip.moved && Math.abs(dx) < 6) return;
    if (!grip.moved) { grip.moved = 1; hall.classList.add('drag'); try { hall.setPointerCapture(e.pointerId); } catch (x) {} }
    grip.goal = grip.from - dx / P * 24; if (live) spin(); else { turn.a = grip.goal; place(); }
  });
  function drop(e) {
    if (!grip || e.pointerId !== grip.id) return; var g = grip; grip = null; hall.classList.remove('drag');
    if (g.moved) { var to = turn.a + clamp(turn.va * .22, -STEP * 2.4, STEP * 2.4); var was = Math.round(g.from / STEP), next = Math.round(to / STEP), gone = turn.a - g.from; if (next === was && Math.abs(gone) > STEP * .16) next += gone > 0 ? 1 : -1; turn.goal = turn.a; choose(next); } else if (e.type === 'pointerup' && g.hit) choose(+g.hit.dataset.i);
  }
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  function fit() { P = plates[0].offsetWidth || 1; place(); }
  addEventListener('resize', fit); fit(); choose(0, true);
  if (live) { // The ring glides round to the first plate as you arrive
    turn.a = -STEP * 3.2; place();
    new IntersectionObserver(function (es, me) { if (es[0].isIntersecting) { me.disconnect(); spin(); } }, { threshold: .3 }).observe(hall);
  }

  /* ---------- Bar and small-screen menu ---------- */
  var bar = $('.bar'), more = $('.more'), before = scrollY, links = $$('#nav a');
  function menu(open) { root.classList.toggle('open', open); more.setAttribute('aria-expanded', open); root.style.overflow = open ? 'hidden' : ''; }
  more.addEventListener('click', function () { var o = !root.classList.contains('open'); menu(o); if (o && live) rise(links, 60, 70, 40); });
  links.concat($('.brand')).forEach(function (a) { a.addEventListener('click', function () { menu(false); }); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && root.classList.contains('open')) { menu(false); more.focus(); } });
  narrow.addEventListener('change', function () { menu(false); });
  addEventListener('scroll', function () {
    var y = scrollY, over = acts.some(function (a) { var r = a.e.getBoundingClientRect(); return r.top <= 0 && r.bottom > 70 && root.classList.contains('walk'); });
    if (Math.abs(y - before) > 6) { bar.classList.toggle('away', y > before && y > 200); before = y; } bar.classList.toggle('solid', !over && y > 40);
  }, { passive: true });
  function current(id) { links.forEach(function (a) { if (a.hash === id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }); }
  var spy = new IntersectionObserver(function (es) { es.forEach(function (x) { if (x.isIntersecting) current({ story: '#kitchen', menu: '#menu', act: x.target.id === 'top' && acts[0].there ? '#kitchen' : '#' + x.target.id, notes: '#cellar', gather: '#private' }[x.target.classList[0]]); }); }, { rootMargin: '-50% 0px -49.9%' });
  $$('main > .act, main > section').forEach(function (e) { spy.observe(e); });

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
  var drawer = $('.book'), form = $('#book'), done = $('#done'), days = $('#days'), times = $('#times'), out = $('#guests'), stub = $('#stub');
  var kind = 'table', guests = 2;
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
    $('#sum').textContent = summary();
  }
  function summary() {
    var t = form.elements.time.value;
    return guests + (guests === 1 ? ' guest, ' : ' guests, ') + fmt(day(form.elements.date.value), { weekday: 'short', day: 'numeric', month: 'short' }) + (t ? ', ' + clock(t) : '');
  }
  function open(k) {
    if (leaving) { leaving.onfinish = null; drawer.close(); settle(); } // Asked for again on its way out
    if (k !== kind) guests = k === 'room' ? 10 : 2;
    kind = k; menu(false);
    $('#d-title').textContent = k === 'room' ? 'The Ember Room' : 'Reserve a Table';
    form.style.display = ''; done.hidden = true;
    build(); drawer.showModal(); root.style.overflow = 'hidden';
    if (live) {
      play(form, [{ opacity: 0, transform: 'perspective(1600px) translateY(70px) rotateX(-9deg)' }, { opacity: 1, transform: 'none' }], 950);
      rise($$('header, .field', form), 160, 55, 18); play(stub, [{ rotate: '7deg', transformOrigin: '0 100%' }, { rotate: '0deg', transformOrigin: '0 100%' }], 1300, 160);
    }
    var on = $('input:checked', days); days.scrollLeft = on.parentNode.offsetLeft - days.offsetLeft - 4;
  }
  $$('[data-book]').forEach(function (b) { b.addEventListener('click', function () { open(b.dataset.book); }); });
  var leaving = null;
  function shut() {
    if (leaving) return; if (!live) return drawer.close();
    drawer.classList.add('leaving');
    leaving = drawer.animate({ opacity: [1, 0], translate: ['0 0', '0 40px'] }, { duration: 320, easing: 'cubic-bezier(.6, 0, .9, .6)', fill: 'forwards' });
    leaving.onfinish = function () { drawer.close(); };
  }
  drawer.addEventListener('click', function (e) { if (e.target === drawer || e.target.closest('[data-close]')) shut(); });
  drawer.addEventListener('cancel', function (e) { e.preventDefault(); shut(); });
  function settle() { root.style.overflow = ''; drawer.classList.remove('leaving'); if (leaving) leaving.cancel(); leaving = null; }
  drawer.addEventListener('close', function () { if (!drawer.open) settle(); });
  $$('[data-step]').forEach(function (b) { b.addEventListener('click', function () { var up = +b.dataset.step; guests += up; refresh(); if (live) play(out, [{ opacity: 0, translate: '0 ' + up * 40 + '%' }, { opacity: 1, translate: '0 0' }], 600); }); });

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
      var show = function () { form.reset(); form.style.display = 'none'; done.hidden = false; done.focus(); if (live) { play(done, [{ opacity: 0, translate: '0 30px' }, { opacity: 1, translate: '0 0' }], 700); rise($$('h2, p, .btn', done), 0, 70, 22); } };
      if (!live) return show();
      // The stub tears off along the holes and drops
      var down = small.matches;
      stub.animate(down ? [{ transform: 'none', transformOrigin: '0 0' }, { transform: 'rotate(4deg) translateY(10px)', transformOrigin: '0 0', offset: .3, easing: 'cubic-bezier(.5, 0, .9, .6)' }, { transform: 'rotate(9deg) translateY(120%)', transformOrigin: '0 0' }]
        : [{ transform: 'none', transformOrigin: '0 100%' }, { transform: 'rotate(5deg) translateX(8px)', transformOrigin: '0 100%', offset: .35, easing: 'cubic-bezier(.5, 0, .9, .6)' }, { transform: 'rotate(16deg) translate(60px, 110vh)', transformOrigin: '0 100%' }], { duration: 1000, easing: 'cubic-bezier(.3, 0, .2, 1)', fill: 'forwards' }).id = 'tear';
      return new Promise(function (ok) { setTimeout(function () { show(); stub.getAnimations().forEach(function (a) { a.cancel(); }); ok(); }, 900); });
    }).catch(function () { $('#e-send').hidden = false; })
      .then(function () { button.disabled = false; button.textContent = 'Request booking'; });
  });
})();
