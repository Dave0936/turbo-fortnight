(function () {
  'use strict';

  /* Set this to the address that receives bookings (a JSON POST).
     While it is empty the form works end to end but sends nothing, and says so. */
  var BOOKING_ENDPOINT = '';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var root = document.documentElement, live = root.classList.contains('live');
  var small = matchMedia('(max-width: 760px)'), hover = matchMedia('(hover: hover) and (pointer: fine)');
  var clamp = function (v, a, b) { return Math.min(Math.max(v, a), b); };
  var ease = function (p) { return p * p * (3 - 2 * p); };

  /* ---------- Movement ----------
     A cut has three beats: a flash, a held breath, then a slow, heavy slip. */
  var SETTLE = 'cubic-bezier(.16, 1, .3, 1)', FLASH = 'cubic-bezier(.55, 0, .35, 1)', PART = 'cubic-bezier(.55, 0, .1, 1)';
  var ANGLE = 24 * Math.PI / 180;
  function play(e, frames, ms, wait, curve) { return e.animate(frames, { duration: ms, delay: wait || 0, easing: curve || SETTLE, fill: 'backwards' }); }
  function rise(list, wait, step, by) { list.forEach(function (e, i) { play(e, [{ opacity: 0, translate: '0 ' + (by || 16) + 'px' }, { opacity: 1, translate: '0 0' }], 1000, wait + i * step); }); }
  function flash(e, ms, wait) {
    e.animate([{ opacity: 1, transform: e.dataset.at + ' translateX(-100%)' }, { opacity: 1, transform: e.dataset.at + ' translateX(85%)', offset: .92 }, { opacity: 0, transform: e.dataset.at + ' translateX(100%)' }], { duration: ms, delay: wait || 0, easing: FLASH });
  }
  function spring(s, k, goal, w, dt) {
    var v = s['v' + k], d = s[k] - goal, t = (v + w * d) * dt, e = Math.exp(-w * dt);
    s[k] = goal + (d + t) * e; s['v' + k] = (v - w * t) * e;
  }

  /* ---------- Lines of type ----------
     Headings arrive cut through the middle, and the two halves slide together. Longer text lifts line by line. */
  function lines(e) {
    var walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), r = document.createRange(), out = [], y = null, end = 0, n, m;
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
  function speak(e, cut, wait) {
    var kept = e.innerHTML, end; wait = wait || 0;
    var set = lines(e).map(function (t) {
      var o = document.createElement('span'); o.className = cut ? 'ln cut' : 'ln';
      for (var i = 0; i < (cut ? 2 : 1); i++) { var h = document.createElement('i'); h.textContent = t; if (i) h.setAttribute('aria-hidden', 'true'); o.appendChild(h); }
      return o;
    });
    e.innerHTML = ''; set.forEach(function (o) { e.appendChild(o); });
    set.forEach(function (o, i) {
      var at = wait + i * (cut ? 130 : 70);
      if (!cut) { end = play(o.firstChild, [{ opacity: 0, translate: '0 22px' }, { opacity: 1, translate: '0 0' }], 1100, at); return; }
      play(o, { opacity: [0, 1] }, 520, at, 'ease-out');
      play(o.firstChild, [{ translate: '-.26em 0' }, { translate: '0 0' }], 1400, at);
      end = play(o.lastChild, [{ translate: '.26em 0' }, { translate: '0 0' }], 1400, at);
    });
    end.onfinish = end.oncancel = function () { e.innerHTML = kept; };
  }

  /* ---------- Opening ---------- */
  var hero = $('.hero'), up = $('.half.up'), lo = $('.half.lo'), text = $('.h-text'), heat = $('.hero .heat'), beam = $('.hero .streak');
  beam.dataset.at = '';
  function strike() {
    root.classList.remove('wait');
    if (scrollY > innerHeight * .5) return;
    var CUT = 520, SLIP = CUT + 430, shut = { translate: '0 0' };
    play(hero, { opacity: [0, 1] }, 700, 0, 'ease-out');
    $$('.scene img', hero).forEach(function (i) { play(i, { scale: [1.07, 1] }, 2600); });
    flash(beam, 640, CUT - 260);
    [up, lo].forEach(function (h) { play(h, [shut, {}], 1700, SLIP, PART); });
    play(heat, { opacity: [0, 1] }, 300, SLIP - 60, 'linear');
    heat.animate({ filter: ['brightness(2.6) saturate(.5)', 'brightness(1) saturate(1)'] }, { duration: 3200, delay: SLIP, easing: 'ease-out', fill: 'backwards' });
    rise([$('.label', text)], SLIP - 160, 0, 12); speak($('h1', text), true, SLIP - 130); rise([$('.sub', text), $('.acts', text)], SLIP + 330, 110);
  }

  /* ---------- Scroll ----------
     One loop, a little behind the hand, and only while something is moving. */
  var act = $('.act'), fire = $('.fire'), fireImg = $('.fire img'), room = $('.room'), view = $('.r-view'), rUp = $('.shut.up'), rLo = $('.shut.lo'), rHeat = $('.r-view .heat'), rImg = $('.r-view > img');
  var tall = matchMedia('(min-height: 600px)'), mid = matchMedia('(min-height: 480px)');
  var joins = $$('.join').map(function (f) { return { e: f, a: $('.a', f), b: $('.b', f), g: $('.glint b', f), done: false }; });
  var bands = $$('.strip figure').map(function (f) { return { e: f, i: $('img', f) }; }), strip = $('.strip');
  var word = $$('.mark-big span'), wordBox = $('.mark-big'), fireOn = false, at = {}, roll = { y: 0, vy: 0 }, rolling = 0, was = 0;
  function spot(e) { var b = e.getBoundingClientRect(); return { top: b.top + scrollY, h: b.height, w: b.width }; }
  function survey() {
    var vh = innerHeight;
    at = { vh: vh, act: spot(act), room: spot(room), strip: spot(strip), word: spot(wordBox), hero: spot(hero) };
    joins.forEach(function (j) { j.at = spot(j.e); });
    at.t = Math.tan(ANGLE); at.W = at.hero.w; wake();
  }
  function frame(t) {
    spring(roll, 'y', scrollY, 14, clamp((t - was) / 1000, .001, .05)); was = t;
    var y = roll.y, vh = at.vh, p, q, s;
    // The opening parts along the cut
    if (tall.matches && y < at.act.top + at.act.h) {
      p = clamp((y - at.act.top) / (at.act.h - vh || 1), 0, 1); q = p < .02 ? 0 : Math.pow((p - .02) / .98, 1.35);
      var gone = p > .97;
      up.style.translate = 'calc(var(--rx) * -1) calc(var(--ry) * -1 - (var(--y1) + 90px) * ' + q.toFixed(4) + ')';
      lo.style.translate = 'var(--rx) calc(var(--ry) + (100cqh - var(--y0) + 90px) * ' + q.toFixed(4) + ')';
      text.style.translate = '0 calc((100cqh - var(--y0) + 90px) * ' + q.toFixed(4) + ')';
      heat.style.opacity = clamp(1 - q * 9, 0, 1); hero.style.visibility = gone ? 'hidden' : ''; fire.classList.toggle('seen', p > .015); text.inert = p > .4;
      fireImg.style.scale = (1.22 - .22 * ease(p)).toFixed(4);
      if (p > .42 && !fireOn) { fireOn = true; fire.classList.add('lit'); rise([$('.label', fire)], 0, 0, 12); speak($('h2', fire), true); }
    }
    // Photographs meet
    joins.forEach(function (j) {
      var c = j.at; if (y + vh < c.top - 200 || y > c.top + c.h + 200) return;
      p = clamp((y + vh - c.top) / (vh * .42 + c.h * .5), 0, 1); s = Math.pow(1 - p, 1.7) * Math.min(c.w * .42, 230);
      var x = (s * .9135).toFixed(1), z = (s * .4067).toFixed(1);
      j.a.style.translate = '-' + x + 'px -' + z + 'px'; j.b.style.translate = x + 'px ' + z + 'px';
      if (p === 1 && !j.done) { j.done = true; j.g.dataset.at = 'rotate(24deg)'; flash(j.g, 760); } else if (p < .7) j.done = false;
    });
    // Three bands close like shutters
    if (y + vh > at.strip.top - 100 && y < at.strip.top + at.strip.h) {
      bands.forEach(function (b, i) {
        p = clamp((y + vh - at.strip.top - i * vh * .07) / (vh * .3 + at.strip.h * .55), 0, 1); s = Math.pow(1 - p, 2) * (i % 2 ? -1 : 1);
        b.e.style.transform = small.matches ? 'translate(' + (s * 108).toFixed(2) + '%,' + (s * 108 * at.t * at.strip.w / b.e.offsetHeight).toFixed(2) + '%)' : 'translate(' + (-s * at.strip.h * 1.02 * at.t).toFixed(1) + 'px,' + (s * at.strip.h * 1.02).toFixed(1) + 'px)';
        b.i.style.scale = (1.16 - .16 * ease(p)).toFixed(4);
      });
    }
    // The curtains of the Ember Room
    if (mid.matches && y + vh > at.room.top && y < at.room.top + at.room.h) {
      p = clamp((y - at.room.top) / (at.room.h - vh || 1), 0, 1); q = ease(clamp(p / .86, 0, 1));
      var hint = clamp((y + vh - at.room.top) / vh, 0, 1) * 5, far = vh * .5 + at.W * .5 * at.t + 10;
      rUp.style.translate = '0 ' + (-hint - q * far).toFixed(1) + 'px'; rLo.style.translate = '0 ' + (hint + q * far).toFixed(1) + 'px';
      rHeat.style.opacity = clamp(1 - q * 12, 0, 1); rImg.style.scale = (1.2 - .2 * q).toFixed(4);
    }
    // The name, last of all
    if (y + vh > at.word.top) {
      p = clamp((y + vh - at.word.top) / at.word.h, 0, 1); s = Math.pow(1 - p, 1.5) * at.W * .3 + at.W * .006;
      word[0].style.translate = '-' + (s * .9135).toFixed(1) + 'px -' + (s * .4067).toFixed(1) + 'px'; word[1].style.translate = (s * .9135).toFixed(1) + 'px ' + (s * .4067).toFixed(1) + 'px';
    }
    rolling = Math.abs(roll.y - scrollY) > .2 || Math.abs(roll.vy) > 2 ? requestAnimationFrame(frame) : 0;
  }
  tall.addEventListener('change', function () { // Turned on its side: the opening lies flat
    if (!tall.matches) { [up, lo, text].forEach(function (e) { e.style.translate = ''; }); heat.style.opacity = hero.style.visibility = fireImg.style.scale = ''; text.inert = false; }
  });
  function wake() { if (!rolling) { was = performance.now(); rolling = requestAnimationFrame(frame); } }
  function cue(list, act) {
    var seen = new IntersectionObserver(function (es) { es.filter(function (e) { return e.isIntersecting; }).forEach(function (e, i) { seen.unobserve(e.target); act(e.target, i); }); }, { rootMargin: '0px 0px -12% 0px' });
    list.forEach(function (e) { seen.observe(e); });
  }
  if (live) {
    roll.y = scrollY; addEventListener('scroll', wake, { passive: true }); new ResizeObserver(survey).observe(document.body); addEventListener('resize', survey); survey();
    var first = $('.scene img'), go = function () { if (go) { go = null; strike(); } };
    Promise.all([first.decode().catch(function () {}), document.fonts ? document.fonts.load('300 40px "Alegreya Sans"').catch(function () {}) : 0]).then(function () { if (go) go(); });
    setTimeout(function () { if (go) go(); }, 1800);
    cue($$('main h2:not(#h-fire), .foot h2'), function (e) { speak(e, true); });
    cue($$('main .lead, .foot .lead'), function (e) { speak(e, false); });
    cue($$('.menu .label, .cellar .c-head .label, .r-text .label, .r-more .btn, .c-text .btn, .find address, .find .small'), function (e) { rise([e], 80, 0, 14); });
    cue($$('.facts > div, .pours li'), function (e, i) { rise($$('dt, dd, p, h3, b.price', e), i * 90, 50, 16); });
  }

  /* ---------- Navigation ---------- */
  var nav = $('#nav'), more = $('.more');
  function menu(on) { more.setAttribute('aria-expanded', on); nav.classList.toggle('open', on); root.style.overflow = on ? 'hidden' : ''; if (on && live) rise($$('a', nav), 260, 60, 40); }
  more.addEventListener('click', function () { menu(more.getAttribute('aria-expanded') !== 'true'); });
  nav.addEventListener('click', function (e) { if (e.target.closest('a')) menu(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && nav.classList.contains('open')) { menu(false); more.focus(); } });
  matchMedia('(max-width: 1020px)').addEventListener('change', function () { menu(false); });
  var parts = [['.act', '#kitchen'], ['.story', '#kitchen'], ['.menu', '#menu'], ['.cellar', '#cellar'], ['.private', '#private'], ['.foot', '']].map(function (p) { return { e: $(p[0]), to: p[1] }; });
  new IntersectionObserver(function () {
    var y = innerHeight * .5, now = parts.filter(function (p) { var b = p.e.getBoundingClientRect(); return b.top <= y && b.bottom > y; })[0];
    $$('a', nav).forEach(function (a) { if (now && now.to === a.getAttribute('href') && (now.to !== '#kitchen' || scrollY > innerHeight * .4)) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  }, { rootMargin: '-50% 0px -49% 0px' }).observe(parts[0].e);
  parts.slice(1).forEach(function (p) { new IntersectionObserver(mark, { rootMargin: '-50% 0px -49% 0px' }).observe(p.e); });
  function mark(es) {
    es.forEach(function (e) { if (!e.isIntersecting) return; var to = parts.filter(function (p) { return p.e === e.target; })[0].to; $$('a', nav).forEach(function (a) { if (to && a.getAttribute('href') === to) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }); });
  }

  /* ---------- Menu: every change of dish is a cut ---------- */
  var stage = $('#stage'), plate = $('#plate'), blade = $('.stage .streak'), trail = $('.trail path'), dishes = $$('.dish'), tabs = $$('[role=tab]'), marker = $('.mark'), now = null, cuts = 0, wish = 0;
  function face(d) {
    var over = 'over' in d.dataset, n = d.dataset.img, one = 'one' in d.dataset, f = document.createElement('div'), i = new Image();
    f.className = 'face'; i.alt = d.dataset.alt; i.draggable = false; i.decoding = 'async';
    if (!one) { i.sizes = '(max-width: 600px) ' + (over ? '112vw' : '94vw') + ', 700px'; i.srcset = 'img/dishes/' + n + '-s.webp ' + (over ? 576 : 480) + 'w, img/dishes/' + n + '.webp ' + (over ? 864 : 720) + 'w'; }
    i.src = 'img/dishes/' + n + '.webp'; f.appendChild(i); f.over = over; return f;
  }
  function clip(poly, x, y, nx, ny) { // Keep the part of a shape on one side of a line
    var out = [], side = function (p) { return (p[0] - x) * nx + (p[1] - y) * ny; };
    poly.forEach(function (a, i) {
      var b = poly[(i + 1) % poly.length], da = side(a), db = side(b);
      if (da >= 0) out.push(a);
      if ((da < 0) !== (db < 0)) { var t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    });
    return out;
  }
  function slice(cut, next) { // cut: a point on the plate and the direction of the blade, in parts of the stage
    var old = plate.firstChild, over = plate.classList.contains('over'), S = stage.clientWidth;
    plate.textContent = ''; plate.appendChild(next); plate.classList.toggle('over', !!next.over);
    if (!live || !old) return;
    if (cuts > 1) $$('.piece', stage).slice(0, 2).forEach(function (p) { p.remove(); });
    cuts++;
    var a = Math.atan2(cut.dy, cut.dx), nx = -Math.sin(a), ny = Math.cos(a), square = [[-20, -20], [120, -20], [120, 120], [-20, 120]], hold = cut.drawn ? 40 : 190;
    if (!cut.drawn) { blade.dataset.at = 'translate(' + (cut.x * S).toFixed(1) + 'px,' + (cut.y * S).toFixed(1) + 'px) rotate(' + a.toFixed(4) + 'rad)'; flash(blade, 300); }
    [-1, 1].forEach(function (way) {
      var p = document.createElement('div'), f = old.cloneNode(true); p.className = 'piece' + (over ? ' over' : ''); $('img', f).alt = '';
      p.style.clipPath = 'polygon(' + clip(square, cut.x * 100, cut.y * 100, nx * way, ny * way).map(function (v) { return v[0].toFixed(2) + '% ' + v[1].toFixed(2) + '%'; }).join(',') + ')';
      p.appendChild(f); stage.appendChild(p);
      var gap = way * S * .24, slip, sx = Math.cos(a) * (Math.cos(a) < 0 ? -1 : 1), sy = Math.sin(a) * (Math.cos(a) < 0 ? -1 : 1), lift = way * (ny < 0 ? -1 : 1);
      slip = lift * S * .74;
      p.animate([{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'translate(' + (nx * way * 5).toFixed(1) + 'px,' + (ny * way * 5).toFixed(1) + 'px)', offset: .16 }, { opacity: 1, offset: .74 },
        { opacity: 0, transform: 'translate(' + (nx * gap + sx * slip).toFixed(1) + 'px,' + (ny * gap + sy * slip).toFixed(1) + 'px) rotate(' + lift * 7 + 'deg)' }], { duration: 1150, delay: hold, easing: 'cubic-bezier(.5, 0, .25, 1)', fill: 'both' })
        .onfinish = function () { p.remove(); if (way > 0) cuts--; };
    });
    play(next, { opacity: [0, 1] }, 520, hold + 120, 'ease-out'); play(next, { scale: [.86, 1] }, 1500, hold + 120);
  }
  function serve(d, cut) {
    if (d === now) return;
    var turn = ++wish, f = face(d), was = now; now = d;
    dishes.forEach(function (o) { var on = o === d; o.classList.toggle('on', on); $('button', o).setAttribute('aria-pressed', on); });
    show(d.closest('.panel').id.slice(2), was);
    var ready = f.firstChild.decode ? f.firstChild.decode().catch(function () {}) : Promise.resolve();
    ready.then(function () { if (turn === wish) slice(cut || { x: .5, y: .5, dx: Math.cos(ANGLE), dy: Math.sin(ANGLE) }, f); });
  }
  function show(k, was) {
    tabs.forEach(function (t) { var on = t.id === 't-' + k; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; if (on) marker.style.transform = 'translateX(' + t.offsetLeft + 'px) scaleX(' + t.offsetWidth / 100 + ')'; });
    var p = $('#p-' + k); if (p.classList.contains('on')) return;
    $$('.panel').forEach(function (o) { o.classList.toggle('on', o === p); });
    if (live && was) rise($$('.dish', p), 60, 60, 26);
  }
  function step(by, cut) { serve(dishes[(dishes.indexOf(now) + by + dishes.length) % dishes.length], cut); }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { serve($('.dish', $('#' + t.getAttribute('aria-controls')))); });
    t.addEventListener('keydown', function (e) {
      var to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key]; if (to === undefined) return;
      e.preventDefault(); to = tabs[(to + tabs.length) % tabs.length]; to.focus(); to.click();
    });
  });
  dishes.forEach(function (d) {
    var dwell; d.addEventListener('click', function () {
      serve(d); var b = stage.getBoundingClientRect(); // On a phone, bring the plate back into sight
      if (b.top < -b.height * .3) scrollBy({ top: b.top - 72, behavior: live ? 'smooth' : 'auto' });
    });
    d.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse' && hover.matches) dwell = setTimeout(function () { serve(d); }, 140); });
    d.addEventListener('pointerleave', function () { clearTimeout(dwell); });
  });
  $$('[data-turn]').forEach(function (b) { b.addEventListener('click', function () { step(+b.dataset.turn); }); });

  // A stroke across the plate cuts along that very line
  var stroke = null, fading = 0;
  function pen(e) { var b = stage.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top, t: performance.now() }; }
  function ink() {
    var t = performance.now(), pts = stroke ? stroke.pts : fading.pts; while (pts.length && t - pts[0].t > 170) pts.shift();
    if (pts.length > 1) {
      var L = '', R = '', n = pts.length; pts.forEach(function (p, i) { var q = pts[Math.min(i + 1, n - 1)], o = pts[Math.max(i - 1, 0)], a = Math.atan2(q.y - o.y, q.x - o.x), w = 3.2 * i / n, c = Math.cos(a) * w, s = Math.sin(a) * w; if (i === n - 1) c = s = 0; L += (i ? 'L' : 'M') + (p.x - s).toFixed(1) + ' ' + (p.y + c).toFixed(1); R = 'L' + (p.x + s).toFixed(1) + ' ' + (p.y - c).toFixed(1) + R; });
      trail.setAttribute('d', L + R + 'Z');
    } else trail.setAttribute('d', '');
    if (stroke || pts.length) requestAnimationFrame(ink); else fading = 0;
  }
  stage.addEventListener('pointerdown', function (e) { if (e.button) return; var p = pen(e); stroke = { id: e.pointerId, from: p, pts: [p] }; stage.setPointerCapture(e.pointerId); if (!fading) requestAnimationFrame(ink); fading = stroke; });
  stage.addEventListener('pointermove', function (e) { if (stroke && e.pointerId === stroke.id) stroke.pts.push(pen(e)); });
  stage.addEventListener('pointerup', function (e) {
    if (!stroke || e.pointerId !== stroke.id) return;
    var a = stroke.from, b = pen(e), S = stage.clientWidth, dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy); stroke = null;
    if (len < 60) return;
    var off = ((S / 2 - a.x) * dy - (S / 2 - a.y) * dx) / len; if (Math.abs(off) > S * .47) return; // Missed the plate
    var k = clamp(((S / 2 - a.x) * dx + (S / 2 - a.y) * dy) / len, -S, S * 2);
    step(dx < 0 && Math.abs(dx) > Math.abs(dy) || Math.abs(dx) <= Math.abs(dy) || e.pointerType === 'mouse' ? 1 : -1, { x: (a.x + dx / len * k) / S, y: (a.y + dy / len * k) / S, dx: dx / len, dy: dy / len, drawn: true });
  });
  stage.addEventListener('pointercancel', function () { stroke = null; });
  serve(dishes[0]);
  addEventListener('resize', function () { var d = now; show(d.closest('.panel').id.slice(2)); }); if (document.fonts) document.fonts.ready.then(function () { show(now.closest('.panel').id.slice(2)); });
  new IntersectionObserver(function (es, me) { // Have the next plates ready before they are asked for
    if (!es[0].isIntersecting) return; me.disconnect(); (window.requestIdleCallback || setTimeout)(function () { dishes.forEach(function (d) { if (!('one' in d.dataset)) face(d); }); });
  }, { rootMargin: '30%' }).observe(stage);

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
  var drawer = $('.book'), form = $('#book'), done = $('#done'), days = $('#days'), times = $('#times'), out = $('#guests'), knives = $$('#knives i');
  var kind = 'table', guests = 2;
  var SLIT = 'polygon(0% 28%, 100% 72%, 100% 72%, 0% 28%)', FULL = 'polygon(0% -60%, 100% -16%, 100% 160%, 0% 116%)';
  function lay() { // One knife for each guest
    knives.forEach(function (e, i) { e.style.transitionDelay = i < guests ? Math.min(i * 28, 260) + 'ms' : '0ms'; e.classList.toggle('in', i < guests); });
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
    kind = k; menu(false);
    $('#d-title').textContent = k === 'room' ? 'The Ember Room' : 'Reserve a Table';
    form.hidden = false; form.style.display = ''; done.hidden = true;
    build(); drawer.showModal(); root.style.overflow = 'hidden';
    if (live) {
      play(drawer, { clipPath: [SLIT, FULL] }, 900, 0, PART);
      rise($$('header, .col > *, footer', form), 330, 45, 22);
    }
    var on = $('input:checked', days); days.scrollLeft = on.parentNode.offsetLeft - days.offsetLeft - 4;
  }
  $$('[data-book]').forEach(function (b) { b.addEventListener('click', function () { open(b.dataset.book); }); });
  var leaving = null;
  function shut() {
    if (leaving) return; if (!live) return drawer.close();
    drawer.classList.add('leaving');
    leaving = drawer.animate({ clipPath: [FULL, SLIT] }, { duration: 420, easing: 'cubic-bezier(.6, 0, .4, 1)', fill: 'forwards' });
    leaving.onfinish = function () { drawer.close(); };
  }
  drawer.addEventListener('click', function (e) { if (e.target === drawer || e.target.closest('[data-close]')) shut(); });
  drawer.addEventListener('cancel', function (e) { e.preventDefault(); shut(); });
  function settle() { root.style.overflow = ''; drawer.classList.remove('leaving'); if (leaving) leaving.cancel(); leaving = null; }
  drawer.addEventListener('close', function () { if (!drawer.open) settle(); });
  $$('[data-step]').forEach(function (b) { b.addEventListener('click', function () { var up = +b.dataset.step; guests += up; refresh(); if (live) play(out, [{ opacity: 0, translate: '0 ' + up * 55 + '%' }, { opacity: 1, translate: '0 0' }], 500); }); });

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
      form.reset(); form.style.display = 'none'; done.hidden = false; done.focus(); if (live) rise($$('h2, p, .btn', done), 40, 80, 18);
    }).catch(function () { $('#e-send').hidden = false; })
      .then(function () { button.disabled = false; button.textContent = 'Request booking'; });
  });
})();
