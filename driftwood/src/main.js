import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { createMist } from './mist.js';
import { initBooking } from './booking.js';

gsap.registerPlugin(ScrollTrigger, SplitText);
gsap.defaults({ ease: 'expo.out', duration: 1.6 });
const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
const root = document.documentElement, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const wide = matchMedia('(min-width:901px)');
const booking = initBooking();

/* Smooth scroll */
const lenis = still ? null : new Lenis({ lerp: .09 });
if (lenis) { lenis.on('scroll', ScrollTrigger.update); gsap.ticker.add(t => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0); }
const go = (to, opt = {}) => lenis ? lenis.scrollTo(to, { duration: 1.8, easing: t => 1 - Math.pow(2, -10 * t), ...opt }) : typeof to === 'number' ? scrollTo(0, to) : to.scrollIntoView();

/* Header, anchors and mobile menu */
const nav = $('.nav'), toggle = $('.nav__toggle');
const menu = open => { nav.classList.toggle('is-open', open); toggle.setAttribute('aria-expanded', open); toggle.textContent = open ? 'Close' : 'Menu'; lenis?.[open ? 'stop' : 'start'](); };
toggle.onclick = () => menu(!nav.classList.contains('is-open'));
addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('is-open')) { menu(false); toggle.focus(); } });
wide.addEventListener('change', () => menu(false));
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  const t = $(a.getAttribute('href')); if (!t) return;
  e.preventDefault(); menu(false);
  if (a.dataset.cabin) booking.setCabin(a.dataset.cabin);
  // Measured from the live scroll position, so a jump is right even mid-scroll.
  go(t.id === 'top' ? 0 : Math.round(t.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(t).scrollMarginTop)));
  if (a.classList.contains('skip')) { t.tabIndex = -1; t.focus({ preventScroll: true }); }
});
let lastY = 0;
addEventListener('scroll', () => {
  const y = scrollY; if (Math.abs(y - lastY) < 6) return;
  nav.classList.toggle('is-hidden', y > lastY && y > innerHeight * .6); nav.classList.toggle('is-solid', y > innerHeight * .9); lastY = y;
}, { passive: true });

/* Section state: header colours, current link, and a phone signal that fades with distance */
const bars = $$('.signal__bars i'), sigText = $('.signal__text');
$$('section[data-theme],footer').forEach(sec => {
  ScrollTrigger.create({ trigger: sec, start: 'top 40px', end: 'bottom 40px', onToggle: s => { if (s.isActive) nav.dataset.theme = sec.dataset.theme; } });
  if (sec.dataset.signal) ScrollTrigger.create({ trigger: sec, start: 'top 55%', end: 'bottom 55%', onToggle: s => {
    if (!s.isActive) return; const n = +sec.dataset.signal;
    bars.forEach((b, i) => b.classList.toggle('off', i >= n)); sigText.textContent = n ? 'Signal' : 'No signal';
    $$('.nav__links a').forEach(a => a.getAttribute('href') === '#' + sec.id && !a.classList.contains('btn') ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  } });
});

/* Cursor companion */
const cur = $('.cursor'), curText = $('span', cur);
if (matchMedia('(hover:hover) and (pointer:fine)').matches && !still) {
  root.classList.add('has-cursor');
  const rx = gsap.quickTo(cur, 'x', { duration: .35, ease: 'power3' }), ry = gsap.quickTo(cur, 'y', { duration: .35, ease: 'power3' });
  addEventListener('pointermove', e => {
    if (!e.clientX && !e.clientY) return;
    if (!cur.classList.contains('is-live')) gsap.set(cur, { x: e.clientX, y: e.clientY });
    cur.classList.add('is-live'); rx(e.clientX); ry(e.clientY);
    const link = e.target.closest?.('a,button,label,input,.trail'), host = e.target.closest?.('[data-cursor]');
    const label = host && (link === null || link === host) ? host.dataset.cursor : '';
    if (label) curText.textContent = label;
    cur.classList.toggle('is-label', !!label); cur.classList.toggle('is-link', !!link && !label);
  }, { passive: true });
  addEventListener('pointerdown', () => cur.classList.add('is-down')); addEventListener('pointerup', () => cur.classList.remove('is-down'));
  root.addEventListener('pointerleave', () => cur.classList.remove('is-live'));
}

/* 01 Hero */
const stage = $('.hero__stage'), mist = createMist($('.hero__mist'), stage, $('.hero h1'), still);
if (!mist) root.classList.add('no-gl');
if (mist && !still) {
  stage.addEventListener('pointermove', e => { mist.wipe(e.clientX, e.clientY); if (mist.state.wiped > 420) delete stage.dataset.cursor; }, { passive: true });
  stage.addEventListener('pointerleave', mist.lift);
}

/* 02 Cabins */
const elev = $('.elevation'), cabins = $$('.cabin');
const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.closest('.cabin').classList.add('is-built'); seen.unobserve(e.target); } }), { threshold: .3 });
cabins.forEach(c => seen.observe($('.cabin__house', c)));
$$('.filter button').forEach(b => b.onclick = () => {
  const f = b.dataset.filter, apply = () => {
    $$('.filter button').forEach(x => x.setAttribute('aria-pressed', x === b));
    cabins.forEach(c => { c.hidden = f !== 'all' && c.dataset.loc !== f; c.classList.add('is-built'); });
    elev.classList.toggle('is-solo', f !== 'all');
    $('#filter-status').textContent = `${cabins.filter(c => !c.hidden).length} of ${cabins.length} cabins shown`;
  };
  if (document.startViewTransition && !still) document.startViewTransition(apply).finished.then(() => ScrollTrigger.refresh()); else { apply(); ScrollTrigger.refresh(); }
});

/* 03 Philosophy: move the camera to the system being read about */
const cam = $('.systems__cam'), items = $$('.systems__list li'), pins = $$('.pin');
const SHOTS = [[.36, .42, 1.55], [.84, .6, 1.95], [.645, .6, 2.05], [.46, .84, 1.6]];
const shoot = i => {
  const [x, y, s] = SHOTS[i] || [.5, .5, 1], lim = (s - 1) / 2, c = v => Math.max(-lim, Math.min(lim, (.5 - v) * s)) * 100;
  cam.style.setProperty('--s', s); cam.style.transform = `translate(${c(x)}%,${c(y)}%) scale(${s})`;
  items.forEach((el, k) => el.classList.toggle('is-on', k === i)); pins.forEach((el, k) => el.classList.toggle('is-on', k === i));
};
items.forEach((el, i) => ScrollTrigger.create({ trigger: el, start: 'top 60%', end: 'bottom 60%', onToggle: s => { if (s.isActive) shoot(i); else if (i === 0 && s.direction < 0) shoot(-1); } }));
pins.forEach(p => p.onclick = () => { const el = items[p.dataset.to], r = el.getBoundingClientRect(); go(Math.round(scrollY + r.top - innerHeight / 2 + r.height / 2)); });

/* 04 Rituals: page scroll drives the track on wide screens, native swipe elsewhere */
const rit = $('.rituals'), track = $('.rituals__track'), panels = $$('.ritual'), bar = $('.rituals__bar i'), steps = $$('.rituals .step');
let heat = 0;
const mm = gsap.matchMedia();
mm.add('(min-width:901px) and (prefers-reduced-motion:no-preference)', () => {
  const dist = () => Math.max(0, track.scrollWidth - innerWidth);
  const fit = () => { rit.style.height = innerHeight + dist() + 'px'; };
  fit(); ScrollTrigger.addEventListener('refreshInit', fit);
  const slide = gsap.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: rit, start: 'top top', end: 'bottom bottom', scrub: true, invalidateOnRefresh: true, onUpdate: s => {
    bar.style.transform = `scaleX(${s.progress})`; steps[0].disabled = s.progress < .005; steps[1].disabled = s.progress > .995;
    const r = panels[2].getBoundingClientRect(); heat = Math.max(0, 1 - Math.abs(r.left + r.width / 2 - innerWidth / 2) / innerWidth);
  } } });
  $$('.ritual figure img').forEach(img => gsap.fromTo(img, { xPercent: -5 }, { xPercent: 5, ease: 'none', scrollTrigger: { trigger: img.parentNode, containerAnimation: slide, start: 'left right', end: 'right left', scrub: true } }));
  gsap.fromTo('.stretch', { letterSpacing: '-0.03em' }, { letterSpacing: '0.13em', ease: 'none', scrollTrigger: { trigger: rit, start: 'top 70%', end: () => '+=' + innerHeight * 1.15, scrub: true } });
  const at = i => rit.offsetTop + Math.min(dist(), Math.max(0, panels[i].offsetLeft - (i === 2 ? 0 : innerWidth * .06)));
  const step = d => { const y = lenis.targetScroll, all = panels.map((_, i) => at(i)); const t = d > 0 ? all.find(v => v > y + 8) : all.reverse().find(v => v < y - 8); if (t !== undefined) go(t); };
  steps.forEach(b => b.onclick = () => step(+b.dataset.step));
  const keys = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); step(d); } };
  let from = null; const down = e => { if (e.button) return; from = { x: e.clientX, y: lenis.targetScroll }; track.classList.add('is-dragging'); };
  const move = e => { if (from) lenis.scrollTo(Math.max(rit.offsetTop, Math.min(rit.offsetTop + dist(), from.y - (e.clientX - from.x) * 1.4))); }, up = () => { from = null; track.classList.remove('is-dragging'); };
  track.addEventListener('keydown', keys); track.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up);
  return () => { rit.style.height = ''; heat = 0; ScrollTrigger.removeEventListener('refreshInit', fit); track.removeEventListener('keydown', keys); track.removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
});
mm.add('(max-width:900px), (prefers-reduced-motion:reduce)', () => {
  track.classList.add('is-native');
  const sync = () => { const m = track.scrollWidth - track.clientWidth, p = m ? track.scrollLeft / m : 0; bar.style.transform = `scaleX(${p})`; steps[0].disabled = p < .01; steps[1].disabled = p > .99; };
  const step = d => { const i = panels.reduce((b, p, k) => Math.abs(p.offsetLeft - track.scrollLeft) < Math.abs(panels[b].offsetLeft - track.scrollLeft) ? k : b, 0); track.scrollTo({ left: panels[Math.max(0, Math.min(panels.length - 1, i + d))].offsetLeft - parseFloat(getComputedStyle(track).paddingLeft), behavior: still ? 'auto' : 'smooth' }); };
  steps.forEach(b => b.onclick = () => step(+b.dataset.step)); track.addEventListener('scroll', sync, { passive: true }); sync();
  return () => { track.classList.remove('is-native'); track.removeEventListener('scroll', sync); };
});

/* Sparks rise while the fire is in view */
if (!still) {
  const cv = $('.embers'), cx = cv.getContext('2d'), sparks = Array.from({ length: 42 }, () => ({ t: Math.random(), x: Math.random(), v: .12 + Math.random() * .2, r: .8 + Math.random() * 1.9, w: Math.random() * 6 }));
  const size = () => { cv.width = cv.clientWidth; cv.height = cv.clientHeight; }; new ResizeObserver(size).observe(cv);
  let dirty = false;
  gsap.ticker.add((_, dt) => {
    if (heat < .04) { if (dirty) { cx.clearRect(0, 0, cv.width, cv.height); dirty = false; } return; }
    dirty = true; cx.clearRect(0, 0, cv.width, cv.height); const r = panels[2].getBoundingClientRect(), ox = r.left + r.width * .505, oy = cv.height * .78;
    for (const s of sparks) {
      s.t += s.v * dt / 1000; if (s.t > 1) { s.t = 0; s.x = Math.random(); }
      cx.globalAlpha = Math.sin(Math.PI * Math.min(1, s.t * 1.15)) * heat * .95; cx.fillStyle = s.t < .4 ? '#ffc46b' : '#f0923a';
      cx.beginPath(); cx.arc(ox + (s.x - .5) * r.width * (.1 + s.t * .26) + Math.sin(s.t * 9 + s.w) * 16, oy - s.t * cv.height * .72, s.r * (1.2 - s.t * .6), 0, 7); cx.fill();
    }
    cx.globalAlpha = 1;
  });
}

/* 05 Trails widen on hover or tap. All text stays visible either way. */
const trails = $$('.trail'), widen = t => trails.forEach(x => x.classList.toggle('is-open', x === t));
trails.forEach(t => { t.addEventListener('pointerenter', () => widen(t)); t.addEventListener('click', () => widen(t)); });

/* Text and scroll choreography, once the fonts are in */
document.fonts.ready.then(() => {
  root.classList.add('ready'); mist?.size();
  if (still) return;
  gsap.timeline()
    .to(mist?.state || {}, { clear: 1, duration: 3.4, ease: 'power2.inOut' }, 0)
    .from('.ln>span', { yPercent: 112, stagger: .12 }, .15)
    .from('.hero .label,.h1__b', { autoAlpha: 0, y: 18, stagger: .1 }, .7)
    .from('.hero__pitch,.meta', { autoAlpha: 0, y: 26, stagger: .12 }, 1.2)
    .from('.hero__inset', { clipPath: 'polygon(0 100%,50% 100%,100% 100%,100% 100%,0 100%)', clearProps: 'clipPath' }, 1.3)
    .from('.nav', { autoAlpha: 0, duration: .8, clearProps: 'all' }, .5);
  const hero = { trigger: '.hero', start: 'top top', end: 'bottom bottom', scrub: true };
  if (mist) gsap.to(mist.state, { roll: 1, ease: 'none', scrollTrigger: { ...hero } });
  gsap.to('.hero__photo img', { scale: 1.09, yPercent: -3, ease: 'none', scrollTrigger: { ...hero } });
  gsap.to('.hero__inset', { y: () => -innerHeight * .2, ease: 'none', scrollTrigger: { ...hero } });
  gsap.fromTo('.hero__foot,.hero__scrim', { opacity: 1 }, { opacity: 0, ease: 'none', immediateRender: false, scrollTrigger: { trigger: '.hero', start: 'top top', end: '+=32%', scrub: true } });

  $$('[data-split]').forEach(el => SplitText.create(el, { type: 'lines', mask: 'lines', linesClass: 'line', autoSplit: true, onSplit: s => gsap.from(s.lines, { yPercent: 115, stagger: .1, scrollTrigger: { trigger: el, start: 'top 85%', once: true } }) }));
  $$('[data-words]').forEach(el => SplitText.create(el, { type: 'words', wordsClass: 'w', onSplit: s => gsap.to(s.words, { opacity: 1, ease: 'none', stagger: .1, duration: .3, scrollTrigger: { trigger: el, start: 'top 78%', end: 'bottom 48%', scrub: true } }) }));
  $$('.trail img').forEach(img => gsap.fromTo(img, { yPercent: -4 }, { yPercent: 4, ease: 'none', scrollTrigger: { trigger: '.trails', start: 'top bottom', end: 'bottom top', scrub: true } }));
  gsap.from('.foot__mark', { yPercent: 62, ease: 'none', scrollTrigger: { trigger: '.foot', start: 'center bottom', end: 'bottom bottom', scrub: true } });
  ScrollTrigger.refresh();
});
