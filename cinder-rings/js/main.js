(function () {
  'use strict';

  /* Set this to the address that receives bookings (a JSON POST).
     While it is empty the form works end to end but sends nothing, and says so. */
  var BOOKING_ENDPOINT = '';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var root = document.documentElement, dock = $('.dock'), sheet = $('.sheet'), drawer = $('.book');

  /* ---------- Arrivals: marks draw themselves ring by ring, words follow ---------- */
  $$('.words').forEach(function (w) { $$(':scope > :not(.mark)', w).forEach(function (e, i) { e.style.setProperty('--i', i + 1); }); });
  $$('.dishes, .pours, .facts').forEach(function (l) { Array.prototype.forEach.call(l.children, function (e, i) { e.style.setProperty('--i', i); }); });
  var seen = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('go'); seen.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -12% 0px' });
  $$('.words, .facts > div, .dishes li, .pours li, .tall, .block > .pic, .f-brand').forEach(function (e) { seen.observe(e); });

  /* ---------- Dock: the booking button arrives when the booking card has gone ---------- */
  new IntersectionObserver(function (es) {
    var here = es[es.length - 1].isIntersecting;
    dock.classList.toggle('home', here);
    if (here) fold();
  }, { rootMargin: '0px 0px -88px 0px' }).observe($('.window .quick'));

  var links = $$('.dock nav a');
  var where = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var a = links.filter(function (l) { return l.hash === '#' + e.target.id; })[0];
      if (e.isIntersecting) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  }, { rootMargin: '-50% 0px -50% 0px' });
  $$('main > section[id]').forEach(function (s) { where.observe(s); });

  function fold(refocus) { if (!dock.classList.contains('open')) return; dock.classList.remove('open'); if (refocus) $('.d-book').focus(); }
  $('.d-book').addEventListener('click', function () {
    if (matchMedia('(max-width: 820px), (max-height: 500px)').matches) return open('table');
    dock.classList.add('open'); $('select', dock).focus({ preventScroll: true });
  });
  $('.d-close').addEventListener('click', function () { fold(true); });
  dock.addEventListener('keydown', function (e) { if (e.key === 'Escape') fold(true); });

  /* ---------- Menu ---------- */
  var tabs = $$('[role=tab]'), chip = $('.chip');
  function mark() {
    var t = $('[role=tab][aria-selected=true]'), s = chip.style;
    s.setProperty('--x', t.offsetLeft + 'px'); s.setProperty('--y', t.offsetTop + 'px');
    s.setProperty('--w', t.offsetWidth + 'px'); s.setProperty('--h', t.offsetHeight + 'px');
  }
  function select(tab, focus) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).classList.toggle('on', on);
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
  mark();
  addEventListener('resize', mark);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(mark);

  /* ---------- Navigation sheet ---------- */
  function lock() { root.style.overflow = sheet.open || drawer.open ? 'hidden' : ''; }
  $('.d-more').addEventListener('click', function () { sheet.showModal(); lock(); });
  sheet.addEventListener('click', function (e) { if (e.target === sheet || e.target.closest('nav a, [data-shut]')) sheet.close(); });
  sheet.addEventListener('close', lock);

  /* ---------- Dates and times ---------- */
  var SLOTS = ['17:30', '18:00', '18:30', '19:00', '19:30', '20:00', '20:30', '21:00', '21:30'];
  function clock(s) { var p = s.split(':'); return (p[0] - 12) + ':' + p[1] + ' PM'; }
  function key(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function day(k) { var v = k.split('-'); return new Date(v[0], v[1] - 1, v[2]); }
  function fmt(d, o) { return d.toLocaleDateString('en-GB', o); }
  function gone(k, slot) { // Too late to book for tonight
    var now = new Date(), p = slot.split(':');
    return k === key(now) && p[0] * 60 + +p[1] < now.getHours() * 60 + now.getMinutes() + 30;
  }
  function openDays(n) { // Dinner runs Wednesday to Sunday
    var list = [], d = new Date(), last = d.getHours() * 60 + d.getMinutes() > 21 * 60;
    d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + (last ? 1 : 0));
    while (list.length < n) { if (d.getDay() === 0 || d.getDay() > 2) list.push(new Date(d)); d.setDate(d.getDate() + 1); }
    return list;
  }

  /* ---------- Quick booking: the opening card and the dock share one choice ---------- */
  var want = { guests: 2, date: key(openDays(1)[0]), time: '19:30' };
  function fill() {
    var options = function (list) { return list.map(function (o) { return '<option value="' + o[0] + '"' + (o[2] ? ' disabled' : '') + '>' + o[1] + '</option>'; }).join(''); };
    if (gone(want.date, want.time)) want.time = SLOTS.filter(function (s) { return !gone(want.date, s); })[0];
    var lists = {
      guests: [1, 2, 3, 4, 5, 6, 7, 8].map(function (n) { return [n, n]; }),
      date: openDays(15).map(function (d) { return [key(d), fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })]; }),
      time: SLOTS.map(function (s) { return [s, clock(s), gone(want.date, s)]; })
    };
    $$('[data-want]').forEach(function (s) { s.innerHTML = options(lists[s.dataset.want]); s.value = want[s.dataset.want]; });
    var d = day(want.date), t = clock(want.time).split(' ');
    $('.tiles [data-show=date]').innerHTML = d.getDate() + '<small>' + fmt(d, { weekday: 'long' }) + '<br>' + fmt(d, { month: 'long' }) + '</small>';
    $('.tiles [data-show=time]').innerHTML = t[0] + '<small>' + t[1] + '</small>';
    $('.strip [data-show=guests]').textContent = $('output[data-show=guests]').textContent = want.guests;
    $('.strip [data-show=date]').textContent = fmt(d, { weekday: 'short', day: 'numeric', month: 'short' });
    $('.strip [data-show=time]').textContent = clock(want.time);
    $('[data-more="-1"]').disabled = want.guests === 1;
    $('[data-more="1"]').disabled = want.guests === 8;
  }
  $$('[data-want]').forEach(function (s) { s.addEventListener('change', function () { want[s.dataset.want] = s.dataset.want === 'guests' ? +s.value : s.value; fill(); }); });
  $$('[data-more]').forEach(function (b) { b.addEventListener('click', function () { want.guests += +b.dataset.more; fill(); }); });
  $$('.quick').forEach(function (q) { q.addEventListener('submit', function (e) { e.preventDefault(); open('table', want); fold(); }); });
  fill();

  /* ---------- Booking ---------- */
  var form = $('#book'), done = $('#done'), days = $('#days'), times = $('#times'), out = $('#guests');
  var mode = 'table', guests = 2;
  function pick(name, value, id, html, title) {
    return '<label class="pick"><input type="radio" name="' + name + '" value="' + value + '" id="' + id + '"' + (title ? ' aria-label="' + title + '"' : '') + '><span>' + html + '</span></label>';
  }
  function build(choice) {
    var kept = choice ? choice.date : (form.elements.date || {}).value;
    days.innerHTML = openDays(15).map(function (d) {
      return pick('date', key(d), 'd-' + key(d), fmt(d, { weekday: 'short' }) + '<b>' + d.getDate() + '</b>' + fmt(d, { month: 'short' }), fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }));
    }).join('');
    if (!times.children.length) times.innerHTML = SLOTS.map(function (s) { return pick('time', s, 's-' + s.replace(':', ''), clock(s)); }).join('');
    ($('input[value="' + kept + '"]', days) || $('input', days)).checked = true;
    if (choice) { $('input[value="' + choice.time + '"]', times).checked = true; flag('time', false); }
    refresh();
  }
  function refresh() {
    var date = form.elements.date.value, max = mode === 'room' ? 14 : 8;
    $$('input', times).forEach(function (i) { i.disabled = gone(date, i.value); if (i.disabled) i.checked = false; });
    guests = Math.min(Math.max(guests, 1), max);
    out.textContent = guests;
    $('[data-step="-1"]').disabled = guests === 1;
    $('[data-step="1"]').disabled = guests === max;
    $('#sum').textContent = summary();
  }
  function summary() {
    var t = form.elements.time.value;
    return guests + (guests === 1 ? ' guest, ' : ' guests, ') + fmt(day(form.elements.date.value), { weekday: 'short', day: 'numeric', month: 'short' }) + (t ? ', ' + clock(t) : '');
  }
  function open(kind, choice) {
    if (sheet.open) sheet.close();
    if (choice) guests = choice.guests;
    else if (kind !== mode) guests = kind === 'room' ? 10 : 2;
    mode = kind;
    $('#d-title').textContent = kind === 'room' ? 'The Ember Room' : 'Reserve a Table';
    form.hidden = false; form.style.display = ''; done.hidden = true;
    build(choice); drawer.showModal(); lock();
    var on = $('input:checked', days); days.scrollLeft = on.parentNode.offsetLeft - days.offsetLeft - 4;
    if (choice) form.elements.name.focus({ preventScroll: true });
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
