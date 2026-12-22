// PATH: one entry each 0.1 s, [map x, map y, height in metres, compass bearing the camera faces]
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], END = 12;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const at = t => { const f = Math.min(Math.max(t, 0) * 10, PATH.length - 1.001), i = Math.floor(f), a = PATH[i], b = PATH[i + 1], k = f - i, turn = ((b[3] - a[3] + 540) % 360) - 180; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + turn * k]; };
const each = (video, fn) => { const go = () => { fn(); if (!video.paused && !video.ended) requestAnimationFrame(go); }; video.addEventListener('play', go); for (const e of ['seeked', 'pause', 'ended', 'loadedmetadata']) video.addEventListener(e, fn); };

/* the film and its height line */
const v = $('#v'), seek = $('#vseek'), legs = $$('.legs button'), profile = $('#profile');
const say = t => `${t.toFixed(1)} seconds, camera ${Math.round(at(t)[2])} metres above the sea`;
const film = () => { const t = Math.min(v.currentTime, END); profile.style.setProperty('--t', t / END); profile.style.setProperty('--h', (100 - at(t)[2] / 110 * 88) / 108); seek.value = t; seek.setAttribute('aria-valuetext', say(t));
  legs.forEach(b => b.toggleAttribute('data-on', (v.currentTime > 0 || !v.paused) && t >= +b.dataset.t && (t < +b.dataset.t + 4 || +b.dataset.t === 8))); };
each(v, film); film();
seek.addEventListener('input', () => { v.currentTime = +seek.value; film(); });
$$('[data-t]').forEach(b => b.addEventListener('click', () => { v.currentTime = +b.dataset.t; if (!b.closest('.film')) $('#film').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' }); v.play().catch(() => {}); }));

/* the map: one time value drives the marker, the beam, the picture and the quotes */
const s = $('#s'), slide = $('#sseek'), cam = $('#cam'), beam = $('#beam'), svg = $('#map svg'), play = $('#splay'), steps = $$('.steps li');
let now = 6, want = null;
const draw = t => { now = t; const [x, y, h, a] = at(t); cam.setAttribute('transform', `translate(${x} ${y}) rotate(${a})`); beam.setAttribute('transform', `rotate(${249 - t * 30} 296 541)`);
  $('#rt').textContent = `${t.toFixed(1)} s`; $('#rh').textContent = `${Math.round(h)} m above the sea`; slide.value = t; slide.style.setProperty('--f', t / END); slide.setAttribute('aria-valuetext', say(t));
  steps.forEach(l => l.toggleAttribute('data-on', t >= +l.dataset.a && t < +l.dataset.b)); };
const load = () => { if (!s.src) { s.src = s.dataset.src; s.preload = 'auto'; s.load(); s.addEventListener('loadeddata', () => { s.currentTime = Math.min(now, 11.96); }, { once: true }); } };
const show = t => { load(); if (!s.paused) s.pause(); draw(Math.min(Math.max(t, 0), END)); if (s.readyState < 1) return; if (s.seeking) want = now; else s.currentTime = Math.min(now, 11.96); };
s.addEventListener('seeked', () => { if (want !== null) { const t = want; want = null; s.currentTime = Math.min(t, 11.96); } });
const run = () => { if (s.paused) return; draw(Math.min(s.currentTime, END)); requestAnimationFrame(run); };
s.addEventListener('play', () => { play.textContent = 'Pause'; run(); }); s.addEventListener('pause', () => { play.textContent = 'Play'; });
play.addEventListener('click', () => { load(); if (!s.paused) return s.pause(); if (now > 11.8) s.currentTime = 0; s.play().catch(() => {}); });
slide.addEventListener('input', () => show(+slide.value));
const nearest = e => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); let best = 0, d = 1e9; PATH.forEach((q, i) => { const m = Math.hypot(q[0] - p.x, q[1] - p.y); if (m < d) { d = m; best = i; } }); return [best / 10, d]; };
let held = false;
svg.addEventListener('pointerdown', e => { const [t, d] = nearest(e); if (d > 70) return; held = true; svg.setPointerCapture(e.pointerId); show(t); e.preventDefault(); });
svg.addEventListener('pointermove', e => { if (held) show(nearest(e)[0]); });
for (const n of ['pointerup', 'pointercancel']) svg.addEventListener(n, () => { held = false; });
svg.addEventListener('touchstart', e => { if (nearest(e.touches[0])[1] <= 70) e.preventDefault(); }, { passive: false });
draw(6);
new IntersectionObserver((es, o) => { if (es.some(x => x.isIntersecting)) { load(); o.disconnect(); } }, { rootMargin: '600px' }).observe($('#route'));

/* full-size pictures */
const full = $('#full');
$$('.pic').forEach(b => { b.setAttribute('aria-label', `See full size: ${$('img', b).alt}`); b.addEventListener('click', () => { const i = $('img', full); i.src = b.dataset.full; i.alt = $('img', b).alt; $('p', full).textContent = i.alt; full.showModal(); }); });
full.addEventListener('click', e => { if (e.target === full || e.target.closest('button')) full.close(); });

/* copy the prompt as plain text, list numbers included */
$('#copy').addEventListener('click', async e => {
  const b = e.currentTarget, out = [];
  const walk = (list, pad) => [...list.children].forEach((li, i) => { const c = li.cloneNode(true); $$('ul,ol', c).forEach(x => x.remove()); out.push(`${pad}${list.tagName === 'OL' ? `${i + 1}.` : '*'} ${c.textContent.trim().replace(/\s+/g, ' ')}`); [...li.children].filter(x => x.matches('ul,ol')).forEach(x => walk(x, pad + '   ')); });
  [...$('#ptext').children].forEach(n => { if (out.length) out.push(''); n.matches('ul,ol') ? walk(n, '') : out.push(n.textContent.trim().replace(/\s+/g, ' ')); });
  try { await navigator.clipboard.writeText(out.join('\n')); b.textContent = 'Prompt copied'; } catch { b.textContent = 'Couldn’t copy'; }
  setTimeout(() => { b.textContent = 'Copy prompt'; }, 2200);
});
