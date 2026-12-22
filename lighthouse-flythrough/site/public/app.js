const PATH = [[544.1,1052,8.1,-34.4],[537.6,1051.8,7.9,-34],[531.1,1051.5,7.7,-33.6],[524.5,1051.2,7.5,-33.2],[517.9,1050.9,7.4,-32.8],[511.3,1050.5,7.2,-32.4],[504.6,1050,7,-31.9],[497.8,1049.5,6.8,-31.5],[490.8,1048.8,6.6,-31],[483.8,1048,6.4,-30.5],[476.6,1047.1,6.2,-30],[469.3,1046.1,6.1,-29.5],[461.8,1044.8,6,-28.9],[454.1,1043.4,5.9,-28.3],[446.2,1041.8,5.8,-27.6],[438.1,1040,5.8,-26.9],[429.7,1038,5.7,-26.2],[421.1,1035.7,5.7,-25.4],[412.3,1033.2,5.7,-24.6],[403.3,1030.5,5.7,-23.7],[394.2,1027.4,5.7,-22.8],[384.8,1024.1,5.7,-21.9],[375.4,1020.5,5.8,-20.9],[365.7,1016.6,5.8,-20],[356,1012.4,5.9,-18.9],[346.1,1007.9,6,-17.9],[336.2,1003,6.1,-16.8],[326.1,997.7,6.3,-15.8],[315.8,992.1,6.5,-14.7],[305.5,986.2,6.7,-13.5],[295.1,979.9,6.9,-12.4],[284.6,973.2,7.1,-11.2],[274,966.2,7.4,-10],[263.4,958.9,7.7,-8.7],[252.7,951.3,8.1,-7.3],[241.9,943.4,8.5,-5.8],[231.1,935.2,8.9,-4.3],[220.3,926.8,9.4,-2.7],[209.5,918.1,10,-0.9],[198.8,909.2,10.7,1],[188,900.1,11.4,3],[177.3,890.8,12.3,5.2],[166.7,881.2,13.2,7.5],[156.1,871.6,14.3,10],[145.7,861.7,15.4,12.6],[135.5,851.7,16.7,15.3],[125.5,841.6,18,18],[115.7,831.3,19.4,20.9],[106.2,820.9,20.9,23.8],[97,810.4,22.5,26.7],[88.2,799.8,24.1,29.6],[79.7,789.2,25.9,32.6],[71.7,778.4,27.7,35.5],[64.1,767.6,29.6,38.4],[57,756.7,31.6,41.2],[50.2,745.7,33.7,44.1],[44,734.7,35.9,46.9],[38.2,723.6,38.1,49.8],[33,712.4,40.4,52.5],[28.2,701.2,42.7,55.3],[23.9,689.9,45.1,58.1],[20.1,678.5,47.5,60.8],[16.8,667.1,49.9,63.5],[14,655.6,52.4,66.1],[11.7,644,54.8,68.8],[9.8,632.3,57.2,71.5],[8.5,620.6,59.6,74.1],[7.6,608.6,62,76.8],[7.2,596.6,64.4,79.5],[7.2,584.5,66.6,82.2],[7.8,572.1,68.9,85],[8.9,559.7,71.1,87.8],[10.4,547.2,73.2,90.8],[12.4,534.7,75.2,93.7],[14.8,522.3,77.2,96.7],[17.7,510,79,99.6],[21.1,498,80.8,102.5],[24.8,486.3,82.5,105.4],[28.9,475.1,84.1,108.2],[33.4,464.3,85.5,110.9],[38.2,454.1,86.9,113.5],[43.5,444.5,88.2,116],[49,435.6,89.4,118.4],[54.8,427.2,90.5,120.8],[60.9,419.3,91.5,123],[67.3,411.9,92.5,125.3],[73.8,405,93.4,127.5],[80.5,398.4,94.2,129.7],[87.4,392.2,94.9,131.9],[94.4,386.3,95.6,134],[101.5,380.6,96.2,136.2],[108.7,375.2,96.8,138.4],[115.8,370,97.3,140.7],[123,364.8,97.7,142.9],[130,359.8,98.1,145.1],[137,354.9,98.4,147.4],[143.9,350,98.7,149.6],[150.7,345.2,99,151.9],[157.5,340.5,99.2,154.1],[164.2,335.9,99.4,156.3],[170.9,331.5,99.6,158.5],[177.6,327.3,99.8,160.7],[184.4,323.2,99.9,162.9],[191.1,319.4,100,165],[197.9,315.8,100.1,167.1],[204.8,312.4,100.1,169.2],[211.7,309.4,100.1,171.3],[218.6,306.6,100.1,173.3],[225.4,304.2,100.1,175.2],[232.2,302.2,100,177.1],[238.7,300.5,100,178.9],[245.1,299.1,99.9,-179.4],[251.1,297.9,99.8,-177.8],[256.8,296.9,99.7,-176.3],[262,296.2,99.7,-174.9],[266.8,295.6,99.6,-173.7],[271.1,295.1,99.6,-172.6],[274.7,294.7,99.5,-171.7],[277.8,294.4,99.5,-171],[280.1,294.2,99.5,-170.4],[281.7,294.1,99.5,-170]];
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
