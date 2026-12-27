(function () {
  'use strict';

  /* Set this to the address that receives bookings (a JSON POST).
     While it is empty the form works end to end but sends nothing, and says so. */
  var BOOKING_ENDPOINT = '';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var root = document.documentElement;
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- The evening: the ground follows the section in the middle of the screen ---------- */
  var tint = $('meta[name=theme-color]');
  var dusk = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      root.dataset.ground = e.target.dataset.ground;
      tint.content = { slate: '#86939a', clay: '#b8795b', plum: '#4a3641', wine: '#3b121b', night: '#100c0b' }[root.dataset.ground];
    });
  }, { rootMargin: '-50% 0px -50% 0px' });
  $$('body [data-ground]').forEach(function (s) { dusk.observe(s); });

  /* ---------- Headlines rise a word at a time ---------- */
  $$('.stair').forEach(function (h) {
    var n = 0;
    $$(':scope > span', h).forEach(function (line) {
      var words = line.textContent.split(' ');
      line.textContent = '';
      words.forEach(function (t, i) {
        var w = document.createElement('span');
        w.className = 'w'; w.textContent = t; w.style.setProperty('--n', n++);
        if (i) line.append(' ');
        line.append(w);
      });
    });
  });
  var seen = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('go'); seen.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -14% 0px' });
  $$('.rv, .stair').forEach(function (el) { seen.observe(el); });

  /* ---------- Photographs that roll from one to the next ---------- */
  function roll(box, name) {
    var next = $('[data-name="' + name + '"]', box), now = $('.on', box);
    if (!next || next === now) return;
    next.loading = 'eager';
    $$('.was', box).forEach(function (i) { i.classList.remove('was'); });
    void box.offsetWidth;
    now.classList.replace('on', 'was');
    next.classList.add('on');
  }

  /* ---------- Menu ---------- */
  var tabs = $$('[role=tab]'), dot = $('.ember'), plates = $('.m-photo');
  function mark() {
    var t = $('[role=tab][aria-selected=true]');
    dot.style.setProperty('--x', t.offsetLeft + 'px');
    dot.style.setProperty('--y', t.offsetTop + t.offsetHeight - 10 + 'px');
  }
  function select(tab, focus) {
    tabs.forEach(function (t) {
      var on = t === tab, panel = document.getElementById(t.getAttribute('aria-controls'));
      t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
      panel.classList.toggle('on', on);
      if (on) roll(plates, panel.dataset.img);
    });
    mark();
    if (focus) tab.focus();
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
      var pick = function () { roll(plates, li.dataset.img || list.dataset.img); };
      li.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') pick(); });
      li.addEventListener('click', pick);
    });
  });
  mark();
  addEventListener('resize', mark);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(mark);

  /* ---------- The Ember Room: the candlelight leans towards the pointer ---------- */
  var candle = $('.candle');
  if (!calm) {
    candle.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var r = candle.getBoundingClientRect();
      candle.style.setProperty('--mx', (e.clientX - r.left) / r.width * 100 + '%');
      candle.style.setProperty('--my', (e.clientY - r.top) / r.height * 100 + '%');
    }, { passive: true });
    candle.addEventListener('pointerleave', function () { candle.style.removeProperty('--mx'); candle.style.removeProperty('--my'); });
  }

  /* ---------- Dialogs ---------- */
  var sheet = $('.nav'), drawer = $('.book'), lines = $('.lines');
  function lock() { root.style.overflow = sheet.open || drawer.open ? 'hidden' : ''; }
  lines.addEventListener('click', function () {
    var here = { clay: 'hearth', plum: 'ribeye', wine: 'cellar', night: 'ember-room' }[root.dataset.ground];
    if (here) roll($('.n-photo'), here);
    sheet.showModal(); lock();
  });
  sheet.addEventListener('click', function (e) { if (e.target.closest('nav a, [data-shut]')) sheet.close(); });
  sheet.addEventListener('close', lock);
  $$('.nav nav a').forEach(function (a) {
    ['pointerenter', 'focus'].forEach(function (t) { a.addEventListener(t, function () { roll($('.n-photo'), a.dataset.img); }); });
  });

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
    roll($('.b-photo'), kind);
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
