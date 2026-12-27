(function () {
  'use strict';

  /* Set this to the address that receives bookings (a JSON POST).
     While it is empty the form works end to end but sends nothing, and says so. */
  var BOOKING_ENDPOINT = '';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var root = document.documentElement;
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Hero log ---------- */
  var hero = $('.hero'), canvas = $('.log');
  var log = !calm && window.Embers ? Embers.live(canvas, hero) : null;
  if (log) {
    canvas.classList.add('lit');
    new IntersectionObserver(function (e) { e[0].isIntersecting && !document.hidden ? log.play() : log.pause(); }).observe(hero);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) log.pause(); else if (hero.getBoundingClientRect().bottom > 0) log.play();
    });
  }

  /* ---------- Bar: corners on the first screen, a bar after that ---------- */
  var bar = $('.bar'), flyers = $$('.fly');
  function place() {
    bar.classList.add('measure');
    var w = root.clientWidth, h = window.innerHeight, wide = w >= 1024 && h >= 640;
    var edge = parseFloat(getComputedStyle(bar).paddingLeft);
    flyers.forEach(function (el) {
      var r = el.getBoundingClientRect(), to = el.dataset.to, x = r.left, y = r.top;
      if (wide) {
        x = /left/.test(to) ? edge : /right/.test(to) ? w - edge - r.width : (w - r.width) / 2;
        y = /bottom/.test(to) ? h - 24 - r.height : r.top;
      }
      el.style.setProperty('--dx', (x - r.left) + 'px');
      el.style.setProperty('--dy', (y - r.top) + 'px');
    });
    void bar.offsetWidth;
    bar.classList.remove('measure');
  }
  place();
  addEventListener('resize', place);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);

  /* ---------- Reveals ---------- */
  var seen = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -12% 0px' });
  $$('.rv, .shot').forEach(function (el) { seen.observe(el); });

  /* Words that catch as you read down to them. Screen readers get the sentence whole. */
  var ignite = $('.ignite'), words = [];
  if (!calm) {
    var text = ignite.textContent, line = document.createElement('span'), full = document.createElement('span');
    full.textContent = text; full.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)';
    line.setAttribute('aria-hidden', 'true');
    text.split(/( +)/).forEach(function (t) {
      if (!t.trim()) { line.append(t); return; }
      var s = document.createElement('span'); s.className = 'w'; s.textContent = t; line.append(s); words.push(s);
    });
    ignite.textContent = ''; ignite.append(full, line);
  }

  /* ---------- Scroll progress: one rAF-throttled read ---------- */
  var wide = $('.wide'), room = $('.room'), lit = 0, queued = false;
  function clamp(n) { return n < 0 ? 0 : n > 1 ? 1 : n; }
  function smooth(n) { return n * n * (3 - 2 * n); }
  function onScroll() {
    queued = false;
    var h = window.innerHeight;
    root.classList.toggle('at-hero', window.scrollY < h * 0.12);
    if (calm) return;
    var r = ignite.getBoundingClientRect();
    if (lit < words.length && r.top < h) {
      var n = Math.ceil(clamp((h * 0.84 - r.top) / (r.height + h * 0.22)) * words.length);
      for (; lit < n; lit++) words[lit].classList.add('hot');
    }
    r = wide.getBoundingClientRect();
    if (r.top < h && r.bottom > 0) wide.style.setProperty('--p', smooth(clamp((h - r.top) / (h * 0.85))));
    r = room.getBoundingClientRect();
    if (r.top < h && r.bottom > 0) room.style.setProperty('--p', smooth(clamp((-r.top + h * 0.08) / (h * 1.05))));
  }
  addEventListener('scroll', function () { if (!queued) { queued = true; requestAnimationFrame(onScroll); } }, { passive: true });
  if (!calm) { wide.style.setProperty('--p', 0); room.style.setProperty('--p', 0); }
  onScroll();

  /* Current section in the bar */
  var links = $$('.links a');
  var spy = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var a = links.find(function (l) { return l.hash === '#' + e.target.id; });
      if (e.isIntersecting) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  links.forEach(function (l) { spy.observe($(l.hash)); });

  /* ---------- Menu tabs and plates ---------- */
  var tabs = $$('[role=tab]'), plates = $$('.plates img');
  function show(name) {
    var next = plates.find(function (p) { return p.dataset.name === name; }), now = $('.plates .on');
    if (!next || next === now) return;
    next.loading = 'eager';
    plates.forEach(function (p) { p.classList.remove('was'); });
    now.classList.replace('on', 'was');
    next.classList.add('on');
  }
  function select(tab, focus) {
    tabs.forEach(function (t) {
      var on = t === tab, panel = document.getElementById(t.getAttribute('aria-controls'));
      t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
      panel.classList.toggle('on', on);
      if (on) show(panel.dataset.img);
    });
    if (focus) tab.focus();
    tab.scrollIntoView({ block: 'nearest', inline: 'center', behavior: calm ? 'auto' : 'smooth' });
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { select(t); });
    t.addEventListener('keydown', function (e) {
      var to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault(); select(tabs[(to + tabs.length) % tabs.length], true);
    });
  });
  $$('.dishes').forEach(function (list) {
    $$('li', list).forEach(function (li, i) {
      li.style.setProperty('--i', i);
      var pick = function () { show(li.dataset.img || list.dataset.img); };
      li.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') pick(); });
      li.addEventListener('click', pick);
    });
  });

  /* Drink photographs follow the pointer, sitting above the row so its text stays readable */
  $$('[data-peek]').forEach(function (li) {
    li.addEventListener('pointermove', function (e) {
      var r = li.getBoundingClientRect();
      li.style.setProperty('--x', Math.min(Math.max(e.clientX - r.left, 132), r.width * 0.4) + 'px');
      li.style.setProperty('--y', (e.clientY - r.top) * 0.25 + 'px');
    });
  });

  /* ---------- Dialogs ---------- */
  var sheet = $('.sheet'), burger = $('.burger'), drawer = $('.drawer');
  function lock() { root.style.overflow = sheet.open || drawer.open ? 'hidden' : ''; }
  burger.addEventListener('click', function () { sheet.showModal(); burger.setAttribute('aria-expanded', 'true'); lock(); });
  sheet.addEventListener('click', function (e) { if (e.target.closest('a') || e.target === sheet) sheet.close(); });
  sheet.addEventListener('close', function () { burger.setAttribute('aria-expanded', 'false'); lock(); });
  var shut = document.createElement('button');
  shut.type = 'button'; shut.className = 'x'; shut.setAttribute('aria-label', 'Close menu');
  shut.style.cssText = 'position:absolute;top:12px;right:12px;margin:0';
  shut.addEventListener('click', function () { sheet.close(); });
  sheet.prepend(shut);

  /* ---------- Booking ---------- */
  var form = $('#book'), done = $('#done'), days = $('#days'), times = $('#times'), out = $('#guests');
  var mode = 'table', guests = 2;
  var SLOTS = ['17:30', '18:00', '18:30', '19:00', '19:30', '20:00', '20:30', '21:00', '21:30'];
  function clock(s) { var p = s.split(':'); return (p[0] - 12) + ':' + p[1] + ' PM'; }
  function key(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function fmt(d, o) { return d.toLocaleDateString('en-GB', o); }

  function openDays(n) { // Dinner runs Wednesday to Sunday
    var list = [], d = new Date(), last = d.getHours() * 60 + d.getMinutes() > 21 * 60;
    d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + (last ? 1 : 0));
    while (list.length < n) { if (d.getDay() === 0 || d.getDay() > 2) list.push(new Date(d)); d.setDate(d.getDate() + 1); }
    return list;
  }
  function pick(name, value, id, html, title) {
    return '<label class="pick"><input type="radio" name="' + name + '" value="' + value + '" id="' + id + '"' + (title ? ' aria-label="' + title + '"' : '') + '><span>' + html + '</span></label>';
  }
  function build() {
    var kept = (form.elements.date || {}).value;
    days.innerHTML = openDays(15).map(function (d) {
      return pick('date', key(d), 'd-' + key(d), fmt(d, { weekday: 'short' }) + '<b>' + d.getDate() + '</b>' + fmt(d, { month: 'short' }), fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }));
    }).join('');
    if (!times.children.length) times.innerHTML = SLOTS.map(function (s) { return pick('time', s, 's-' + s.replace(':', ''), clock(s)); }).join('');
    ($('input[value="' + kept + '"]', days) || $('input', days)).checked = true;
    refresh();
  }
  function chosen() { var v = form.elements.date.value.split('-'); return new Date(v[0], v[1] - 1, v[2]); }
  function refresh() {
    var now = new Date(), today = form.elements.date.value === key(now), max = mode === 'room' ? 14 : 8;
    $$('input', times).forEach(function (i) {
      var p = i.value.split(':');
      i.disabled = today && p[0] * 60 + +p[1] < now.getHours() * 60 + now.getMinutes() + 30;
      if (i.disabled) i.checked = false;
    });
    guests = Math.min(Math.max(guests, 1), max);
    out.textContent = guests;
    $('[data-step="-1"]').disabled = guests === 1;
    $('[data-step="1"]').disabled = guests === max;
    $('#sum').textContent = summary();
  }
  function summary() {
    var t = form.elements.time.value;
    return guests + (guests === 1 ? ' guest, ' : ' guests, ') + fmt(chosen(), { weekday: 'short', day: 'numeric', month: 'short' }) + (t ? ', ' + clock(t) : '');
  }
  function open(kind) {
    if (sheet.open) sheet.close();
    if (kind !== mode) guests = kind === 'room' ? 10 : 2;
    mode = kind;
    $('#d-title').textContent = kind === 'room' ? 'The Ember Room' : 'Reserve a Table';
    form.hidden = false; form.style.display = ''; done.hidden = true;
    build(); drawer.showModal(); lock();
  }
  $$('[data-book]').forEach(function (b) { b.addEventListener('click', function () { open(b.dataset.book); }); });
  drawer.addEventListener('click', function (e) { if (e.target === drawer || e.target.closest('[data-close]')) drawer.close(); });
  drawer.addEventListener('close', lock);
  $$('[data-step]').forEach(function (b) { b.addEventListener('click', function () { guests += +b.dataset.step; refresh(); }); });

  function flag(id, bad) {
    var input = document.getElementById(id);
    $('#e-' + id).hidden = !bad;
    if (input) input.setAttribute('aria-invalid', bad);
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
    var data = { type: mode, guests: guests, date: f.date.value, time: f.time.value, name: f.name.value.trim(), email: f.email.value.trim(), notes: f.notes.value.trim() };
    $('#e-send').hidden = true; button.disabled = true; button.textContent = 'Sending';
    (BOOKING_ENDPOINT
      ? fetch(BOOKING_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }).then(function (r) { if (!r.ok) throw new Error(r.status); })
      : new Promise(function (ok) { setTimeout(ok, 600); })
    ).then(function () {
      $('#done-title').textContent = 'Thank you, ' + data.name.split(/\s+/)[0] + '.';
      $('#done-sum').textContent = (mode === 'room' ? 'The Ember Room: ' : '') + summary();
      $('#done-note').textContent = BOOKING_ENDPOINT
        ? 'We have your request and will confirm by email to ' + data.email + '.'
        : 'This is a preview, so nothing has been sent and no table is held. To book, call +44 (0)131 555 0194 or email hello@cinderedinburgh.co.uk.';
      form.reset(); form.style.display = 'none'; done.hidden = false; done.focus();
    }).catch(function () { $('#e-send').hidden = false; })
      .then(function () { button.disabled = false; button.textContent = 'Request booking'; });
  });
})();
