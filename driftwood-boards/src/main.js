import './style.css';
import Lenis from 'lenis';
import { initBooking } from './booking.js';

const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const calm = document.documentElement.classList.contains('calm');
const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); }, expo = t => t >= 1 ? 1 : 1 - 2 ** (-10 * clamp(t));
const wide = () => innerWidth > 800 && innerHeight > 520;
const make = (tag, cls, into) => { const e = document.createElement(tag); if (cls) e.className = cls; into?.append(e); return e; };

/* Scroll */
const lenis = calm || !fine ? null : new Lenis({ lerp: .1 });
const go = y => lenis ? lenis.scrollTo(y, { duration: 1.4, easing: expo }) : scrollTo({ top: y, behavior: calm ? 'auto' : 'smooth' });
const topOf = el => el.getBoundingClientRect().top + scrollY;
// How far a tall section has travelled while its inner frame is pinned.
const travel = el => { const r = el.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)); };
const near = el => { const r = el.getBoundingClientRect(); return r.bottom > -200 && r.top < innerHeight + 200; };
// Runs through n steps, resting on each one.
const rest = (p, n) => { const t = clamp(p) * n, i = Math.min(n - 1, Math.floor(t)); return i + smooth((t - i - .28) / .44); };

/* Cut a photo into a board: the slice stays in register with its neighbours. */
const slice = (el, img, W, H, x, y, fx = .5, fy = .5) => {
  const k = Math.max(W / img.w, H / img.h), w = img.w * k, h = img.h * k;
  Object.assign(el.style, { backgroundImage: `url("${img.src}")`, backgroundSize: `${w}px ${h}px`, backgroundPosition: `${(W - w) * fx - x}px ${(H - h) * fy - y}px` });
};
const photo = el => ({ src: el.currentSrc || el.src, w: +el.getAttribute('width'), h: +el.getAttribute('height') });

/* Find the letter width that makes a line exactly fill W at the wanted height. */
const fit = (el, W, size) => {
  const width = (s, d) => { el.style.fontSize = s + 'px'; el.style.fontStretch = d + '%'; return el.getBoundingClientRect().width; };
  const lo = width(size, 50), hi = width(size, 150);
  if (lo >= W) { size *= W / lo; width(size, 50); return { size, wdth: 50 }; }
  if (hi <= W) { size *= W / hi; width(size, 150); return { size, wdth: 150 }; }
  let a = 50, b = 150; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; width(size, m) > W ? b = m : a = m; }
  width(size, a); return { size, wdth: a };
};

const mouse = { x: -999, y: -999, on: false };
if (fine) addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true; }, { passive: true });

/* 01 Hero: one board per letter */
const hero = $('.hero'), wall = $('#wall'), l1 = $('#l1'), l2 = $('#l2');
const OFF = [.015, .07, -.03, .095, .03, -.04, .08, -.005, .055, -.02], ODD = { 0: 1, 6: 1 };
const word = l1.textContent; l1.innerHTML = [...word].map(c => `<span style="display:inline-block">${c}</span>`).join('');
let boards = [], wallH = 0, born = 0;
const buildHero = () => {
  const W = Math.round(wall.clientWidth), H = Math.round(wall.clientHeight); if (!W || !H) return; wallH = H;
  const a = fit(l1, W, H * (wide() ? .37 : .3)), b = fit(l2, W, H * (wide() ? .3 : .25));
  const left = l1.getBoundingClientRect().left, xs = $$('span', l1).map(s => Math.round(s.getBoundingClientRect().left - left)); xs[0] = 0; xs.push(W);
  const main = photo($('.wall__still')), odd = { ...photo($('.sign img')) };
  $$('.board', wall).forEach(e => e.remove());
  boards = [...word].map((c, i) => {
    const el = make('div', 'board', wall), x = xs[i], w = xs[i + 1] - x; el.style.left = x + 'px'; el.style.width = w + 'px';
    slice(make('div', 'board__photo', el), main, W, H, x, 0, .5, wide() ? .62 : .5);
    let wrong; if (ODD[i]) { wrong = make('div', 'board__odd', el); slice(wrong, odd, w * 2.4, H, w * .9, 0, .5, .4); }
    const one = make('span', '', el); one.textContent = c; one.style.cssText = `left:0;top:${H * .035 - a.size * .11}px;font-size:${a.size}px;font-stretch:${a.wdth}%`;
    const two = make('span', '', el); two.textContent = l2.textContent; two.style.cssText = `left:${-x}px;bottom:${H * .045 - b.size * .13}px;font-size:${b.size}px;font-stretch:${b.wdth}%`;
    return { el, x, w, wrong, near: boards[i]?.near || 0 };
  });
  wall.classList.add('is-built'); born ||= performance.now();
};
const runHero = now => {
  if (!near(hero)) return;
  const p = calm ? 1 : clamp(scrollY / Math.max(innerHeight * .4, hero.offsetHeight - innerHeight) * 1.25), r = wall.getBoundingClientRect(), over = mouse.on && mouse.y > r.top && mouse.y < r.bottom;
  boards.forEach((b, i) => {
    const mid = r.left + b.x + b.w / 2, want = over ? clamp(1 - Math.abs(mouse.x - mid) / (r.width * .24)) : 0; b.near += (want - b.near) * .09;
    const k = smooth(p * 1.7 - Math.abs(i - 4.5) * .13), hold = Math.max(k, smooth(b.near)), rise = calm ? 1 : expo((now - born - 120 - i * 75) / 1500);
    const gap = mix(wide() ? 5 : 2.5, 0, hold);
    b.el.style.transform = `translate3d(0,${(OFF[i] * wallH * (1 - hold) + (1 - rise) * wallH * 1.25).toFixed(2)}px,0)`;
    b.el.style.clipPath = gap < .05 ? 'none' : `inset(0 ${i === 9 ? 0 : gap}px 0 ${i ? gap : 0}px)`;
    if (b.wrong) b.wrong.style.clipPath = `inset(0 0 ${(hold * 100).toFixed(1)}% 0)`;
  });
};

/* 02 Cabins: a sign of three-sided slats */
const cabins = $('.cabins'), sign = $('#sign'), faces = $$('.face'), filters = $$('.filter button'), THEMES = ['tide', 'char', 'cedar', 'moss'];
let slats = [], state = -1;
const buildSign = () => {
  if (calm) return;
  const W = sign.clientWidth, H = sign.clientHeight, n = wide() ? 12 : 9, z = W / n / (2 * Math.sqrt(3)), cut = i => Math.round(i * W / n), imgs = $$('img', sign).map(photo);
  $$('.slat', sign).forEach(e => e.remove());
  slats = Array.from({ length: n }, (_, i) => {
    const el = make('div', 'slat', sign), x = cut(i); el.style.left = x + 'px'; el.style.width = cut(i + 1) - x + 'px';
    imgs.forEach((m, f) => { const s = make('i', '', el); slice(s, m, W, H, x, 0, .5, [.42, .7, .5][f]); s.style.transform = `rotateY(${f * 120}deg) translateZ(${z}px)`; });
    return { el, z, g: Math.floor(i / (n / 3)) };
  });
  sign.classList.add('is-built');
};
const angle = (g, s) => s === 0 ? -120 * g : -120 * (s - 1) - (g ? 360 : 0);
const runSign = () => {
  if (calm || !near(cabins)) return;
  const pos = rest(travel(cabins) * 1.04, 3), i = Math.min(2, Math.floor(pos)), f = pos - i, n = slats.length;
  slats.forEach((s, j) => { const t = smooth(f * 1.55 - j / n * .55); s.el.style.transform = `translateZ(${-s.z}px) rotateY(${mix(angle(s.g, i), angle(s.g, i + 1), t).toFixed(2)}deg)`; });
  const now = Math.round(pos); if (now === state) return; state = now;
  cabins.dataset.theme = THEMES[now]; faces.forEach((e, k) => e.classList.toggle('is-on', k === now)); filters.forEach((b, k) => b.setAttribute('aria-pressed', k === now));
};
const turnTo = s => go(topOf(cabins) + (cabins.offsetHeight - innerHeight) * (s / 3 + (s === 0 ? 0 : s === 3 ? -.03 : .03)));
filters.forEach(b => b.onclick = () => turnTo(+b.dataset.state));
sign.addEventListener('click', () => !calm && cabins.offsetHeight > innerHeight * 2 && turnTo((state + 1) % 4));

/* 03 Systems: the photo comes apart to make room for the explanation */
const run = $('.systems__run'), parts = $$('.part').map(el => ({ el, p: $('.part__photo', el) }));
const utility = { src: new URL('./images/c89a761e-51d1-5bf9-992a-c4f43ac506c9.jpg', document.baseURI).href, w: 1152, h: 864 };
const buildParts = () => parts.forEach((b, i) => {
  if (calm || !wide()) return b.p.removeAttribute('style');
  const box = b.el.getBoundingClientRect(), W = $('#parts').clientWidth; slice(b.p, utility, W, box.height, b.el.offsetLeft, 0, .5, .62);
});
const runParts = () => {
  if (calm || !wide() || !near(run)) return;
  const p = travel(run);
  parts.forEach((b, i) => { const t = smooth((p - .08 - i * .04) / .44), g = t * 5; b.p.style.transform = `translate3d(0,${(i % 2 ? -1 : 1) * t * 49}%,0)`; b.p.style.clipPath = `inset(0 ${i < 3 ? g : 0}px 0 ${i ? g : 0}px)`; });
};

/* 04 Rituals: boards stretch, and so do the letters */
const rituals = $('.rituals'), planks = $$('.plank'), row = $('#planks'), stretch = $('.stretch');
let open = -1;
const buildPlanks = () => { const on = !calm && wide(); planks.forEach(p => { p.style.width = ''; $('img', p).style.width = on ? row.clientWidth - shut() * 3 + 'px' : ''; if (!on) $('h3', p).style.fontStretch = ''; }); open = -1; };
const shut = () => Math.max(74, innerWidth * .078);
const runPlanks = () => {
  if (calm || !near(rituals)) return;
  if (!wide()) {
    planks.forEach(p => { const r = p.getBoundingClientRect(), t = smooth(1.25 - r.top / innerHeight * 1.3); $('h3', p).style.fontStretch = mix(50, 78, t) + '%'; });
    const r = stretch.getBoundingClientRect(); stretch.style.fontStretch = mix(50, 84, smooth(1.4 - r.top / innerHeight * 1.5)) + '%'; return;
  }
  const p = travel(rituals), pos = rest(p, 3), W = row.clientWidth, c = shut(), free = W - c * 4;
  planks.forEach((el, i) => {
    const share = clamp(1 - Math.abs(pos - i)); el.style.width = c + free * share + 'px'; $('h3', el).style.fontStretch = mix(50, 96, smooth(share * 1.6 - .6)) + '%';
  });
  stretch.style.fontStretch = mix(50, 150, p) + '%';
  const now = Math.round(pos); if (now !== open) { open = now; planks.forEach((el, i) => el.classList.toggle('is-open', i === now)); }
};
planks.forEach((el, i) => $('.plank__open', el).onclick = () => go(topOf(rituals) + (rituals.offsetHeight - innerHeight) * clamp(i / 3, .004, .996)));

/* 05 Setting: forest boards slide over the sea */
const joint = $('.joint__view'), range = $('#mix'), forest = $('.joint__forest'); let share = calm ? 50 : 4, aim = 50, held = false;
const setMix = v => { held = true; aim = clamp(v, 4, 96); range.value = Math.round(aim); };
range.addEventListener('input', () => setMix(+range.value));
joint.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) { const r = joint.getBoundingClientRect(); setMix(100 - (e.clientX - r.left) / r.width * 100); } });
const runJoint = () => {
  if (!near(joint)) return;
  if (!held && !calm) aim = mix(4, 50, smooth(1.15 - joint.getBoundingClientRect().top / innerHeight * 1.2));
  share += (aim - share) * (calm ? 1 : .12); forest.style.setProperty('--f', share.toFixed(2) + '%');
};

/* Section edges */
const HEIGHTS = [.35, .9, .55, 1, .2, .7, .45, .95, .3, .8, .5, .65];
const edges = calm ? [] : $$('main > section:not(.hero), .foot').map((s, k) => {
  const e = make('div', 'fringe'); e.setAttribute('aria-hidden', 'true'); s.prepend(e);
  return { s, bars: HEIGHTS.map((_, i) => ({ el: make('i', '', e), h: HEIGHTS[(i * 5 + k * 3) % 12] })) };
});
const runEdges = () => edges.forEach(({ s, bars }) => {
  const top = s.getBoundingClientRect().top; if (top < -10 || top > innerHeight * 1.2) return;
  const q = clamp((top / innerHeight - .12) / .75); bars.forEach(b => b.el.style.transform = `scaleY(${(b.h * smooth(q)).toFixed(3)})`);
});

/* Footer wordmark */
const mark = $('#mark'), letters = [...mark.textContent].map(c => { const s = document.createElement('span'); s.textContent = c; return s; });
mark.replaceChildren(...letters);
const buildMark = () => { mark.style.width = 'max-content'; fit(mark, mark.parentElement.clientWidth - 2 * parseFloat(getComputedStyle(mark.parentElement).paddingLeft), innerWidth * .27); };
const runMark = () => {
  if (calm || !near(mark)) return;
  const left = clamp((document.documentElement.scrollHeight - innerHeight - scrollY) / (innerHeight * .55)), h = mark.clientHeight;
  letters.forEach((s, i) => { s.style.transform = `translate3d(0,${(Math.abs(OFF[(i + 3) % 10]) * 6 * h * smooth(left)).toFixed(1)}px,0)`; });
};

/* Header takes the colour of whatever is beneath it */
const nav = $('#nav'), links = $$('.nav__links a:not(.btn)'), sections = $$('main > section, .foot');
const runNav = () => {
  let under = sections[0]; for (const s of sections) if (s.getBoundingClientRect().top <= 30) under = s;
  if (nav.dataset.theme !== under.dataset.theme) nav.dataset.theme = under.dataset.theme;
  links.forEach(a => a.getAttribute('href') === '#' + under.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
};
const toggle = $('.nav__toggle'), menu = on => { document.body.classList.toggle('is-menu', on); toggle.setAttribute('aria-expanded', on); toggle.textContent = on ? 'Close' : 'Menu'; };
toggle.onclick = () => menu(!document.body.classList.contains('is-menu'));
addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('is-menu')) { menu(false); toggle.focus(); } });

/* Booking and links */
const booking = initBooking();
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return; const t = document.getElementById(a.hash.slice(1)); if (!t) return;
  e.preventDefault(); menu(false); if (a.dataset.cabin) booking.setCabin(a.dataset.cabin);
  go(t.id === 'top' ? 0 : topOf(t) - parseFloat(getComputedStyle(t).scrollMarginTop)); history.replaceState(null, '', a.hash);
  if (a.classList.contains('skip')) { t.tabIndex = -1; t.focus({ preventScroll: true }); }
});

/* Cursor: a chalk line that names what a surface does */
const cursor = $('.cursor'), tip = $('.cursor b'), at = { x: 0, y: 0 };
const runCursor = () => {
  if (!fine || !mouse.on) return; at.x += (mouse.x - at.x) * .22; at.y += (mouse.y - at.y) * .22;
  cursor.style.transform = `translate3d(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px,0) skewX(${clamp((at.x - mouse.x) * .16, -28, 28).toFixed(1)}deg)`;
};
if (fine) document.addEventListener('pointerover', e => {
  const t = e.target.closest('[data-cursor]'); cursor.classList.toggle('is-on', mouse.on); cursor.classList.toggle('is-label', !!t && !calm); if (t) tip.textContent = t.dataset.cursor;
});
document.documentElement.addEventListener('pointerleave', () => { cursor.classList.remove('is-on'); mouse.on = false; });

const build = () => { buildHero(); buildSign(); buildParts(); buildPlanks(); buildMark(); if (calm) runHero(performance.now()); };
const frame = now => { lenis?.raf(now); runHero(now); runSign(); runParts(); runPlanks(); runJoint(); runEdges(); runMark(); runNav(); runCursor(); if (!calm) requestAnimationFrame(frame); };
let size = '', wait; addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(() => { const s = innerWidth + (wide() ? 'x' + innerHeight : ''); if (s === size) return; size = s; build(); if (calm) frame(performance.now()); }, 120); });
Promise.race([document.fonts.ready.then(() => Promise.all([document.fonts.load('700 40px "Driftwood Display"'), document.fonts.load('400 17px "Driftwood Text"')])), new Promise(r => setTimeout(r, 2500))]).then(() => {
  size = innerWidth + (wide() ? 'x' + innerHeight : ''); build(); requestAnimationFrame(frame);
  if (calm) { addEventListener('scroll', () => { runNav(); }, { passive: true }); range.addEventListener('input', runJoint); joint.addEventListener('pointermove', runJoint); }
  document.fonts.ready.then(() => setTimeout(build, 60));
});
