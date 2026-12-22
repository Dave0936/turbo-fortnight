const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* live map: positions come from the film's own animation, 15 samples a second, in pixels of the drawing */
const v = $('#v'), svg = $('#map'), [ax, ay, bx, by, cx, cy] = PATH, CUTS = [0, 3.5, 7, 11, 15.01], cues = $$('.cues button');
let camY = null;
const at = (a, t) => { const f = Math.min(t * 15, a.length - 1.001), i = Math.floor(f), end = CUTS.find(c => c > t); return (i + 1) / 15 >= end ? a[i] : a[i] + (a[i + 1] - a[i]) * (f - i); };
function draw() {
  const t = Math.min(v.currentTime, 14.98), A = [at(ax, t), at(ay, t)], B = [at(bx, t), at(by, t)], C = [at(cx, t), at(cy, t)];
  $('#mA').setAttribute('transform', `translate(${A})`); $('#mB').setAttribute('transform', `translate(${B})`);
  const k = CUTS.findIndex(c => c > t) - 1, h = Math.atan2((A[1] + B[1]) / 2 - C[1], (A[0] + B[0]) / 2 - C[0]), p = d => `${C[0] + 62 * Math.cos(h + d)},${C[1] + 62 * Math.sin(h + d)}`;
  $('#mC').setAttribute('transform', `translate(${C})`); $('#cone').setAttribute('d', `M${C}L${p(-.38)}L${p(.38)}Z`);
  let d = ''; for (let i = Math.ceil(CUTS[k] * 15); i <= t * 15; i++) d += `${d ? 'L' : 'M'}${ax[i]},${ay[i]}`;
  $('#trail').setAttribute('d', d ? d + `L${A}` : '');
  cues.forEach((b, i) => { b.style.setProperty('--k', Math.max(0, Math.min(1, (t - CUTS[i]) / (CUTS[i + 1] - CUTS[i])))); i === k ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'); });
  const r = svg.getBoundingClientRect(), H = 441 * r.height / r.width;                       // short, wide map (phones): follow the cars
  if (H < 700) { const y = Math.max(42, Math.min(987 - H, (A[1] + B[1]) / 2 - H / 2)); camY = camY === null || calm || v.paused || Math.abs(y - camY) > 260 ? y : camY + (y - camY) * .12; svg.setAttribute('viewBox', `225 ${camY} 441 ${H}`); }
  else { camY = null; svg.setAttribute('viewBox', '225 42 441 945'); }
}
const loop = () => { draw(); if (!v.paused && !v.ended) requestAnimationFrame(loop); };
v.addEventListener('play', loop); ['seeked', 'pause', 'loadedmetadata', 'timeupdate'].forEach(e => v.addEventListener(e, draw)); addEventListener('resize', draw); draw();
const playFrom = t => { const go = () => { v.currentTime = t + .01; v.play().catch(() => {}); }; v.readyState ? go() : (v.addEventListener('loadedmetadata', go, { once: true }), v.load()); };
cues.forEach(b => b.addEventListener('click', () => playFrom(+b.dataset.t)));
$$('[data-play]').forEach(b => b.addEventListener('click', () => { $('#film').scrollIntoView(); playFrom(+b.dataset.play); v.focus({ preventScroll: true }); }));

/* wipes */
$$('[data-wipe]').forEach(w => {
  const inp = $('input', w), set = p => { p = Math.max(0, Math.min(100, p)); inp.value = p; w.style.setProperty('--p', p + '%'); $('.l', w).style.visibility = p < 22 ? 'hidden' : ''; $('.r', w).style.visibility = p > 78 ? 'hidden' : ''; };
  const rest = +inp.value; set(rest); let touched = false; const mv = e => { const r = w.getBoundingClientRect(); set((e.clientX - r.left) / r.width * 100); };
  w.addEventListener('pointerdown', e => { if (e.button) return; touched = true; w.setPointerCapture(e.pointerId); mv(e); });
  w.addEventListener('pointermove', e => { if (w.hasPointerCapture(e.pointerId)) mv(e); });
  inp.addEventListener('input', () => { touched = true; set(+inp.value); });
  if (calm) return;
  new IntersectionObserver((es, o) => es.forEach(e => {                                         // one hint, once: the drawing gives way to the frame
    if (!e.isIntersecting) return; o.disconnect(); const t0 = performance.now();
    const step = n => { if (touched) return; const u = Math.min((n - t0) / 1100, 1), q = 1 - (1 - u) ** 4; set(94 - (94 - rest) * q); if (u < 1) requestAnimationFrame(step); }; requestAnimationFrame(step);
  }), { threshold: .55 }).observe(w);
});

/* full-size pictures */
const box = $('#box');
$$('[data-full]').forEach(b => b.addEventListener('click', () => { const i = $('img', box); i.src = b.dataset.full; i.alt = $('img', b).alt; box.showModal(); }));
box.addEventListener('click', e => { if (e.target.tagName !== 'IMG') box.close(); });

/* copy */
$('#copy').addEventListener('click', async e => {
  const b = e.currentTarget, raw = $('#raw').textContent.trim();
  try { await navigator.clipboard.writeText(raw); b.textContent = 'Copied'; }
  catch { const r = document.createRange(); r.selectNodeContents($('.sheet')); getSelection().removeAllRanges(); getSelection().addRange(r); b.textContent = 'Selected, press copy'; }
  setTimeout(() => b.textContent = 'Copy the prompt', 2400);
});
