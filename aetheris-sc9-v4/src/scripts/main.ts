import { build, type Press } from './press';
import { mountCluster } from './cluster';

const root = document.documentElement, $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (a: number, b: number, v: number) => { const u = clamp((v - a) / (b - a)); return u * u * (3 - 2 * u); };
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let press: Press | null = null;
/** Calls back on every frame until it returns false. */
const each = (fn: (seconds: number, dt: number) => boolean | void) => { const from = performance.now(); let prev = from; const step = (now: number) => { const dt = Math.min(0.05, (now - prev) / 1000); prev = now; if (fn((now - from) / 1000, dt) !== false) requestAnimationFrame(step); }; requestAnimationFrame(step); };

/* Airspeed. Load grows with the square of speed; the lines close up with it. */
const air = { share: 1, touched: false };
const setAir = (share: number) => { air.share = share; if (!press) return; press.field('wing').pitch = 1 + 1.9 * (1 - share); press.wake(); };
{
  const range = $<HTMLInputElement>('#airspeed'), v = $('[data-v]'), n = $('[data-n]');
  range.addEventListener('input', () => { air.touched = true; const share = (range.valueAsNumber / 250) ** 2; v.textContent = range.value; n.textContent = String(Math.round(820 * share)); setAir(share); });
}

/* The 2.1 second run, in real time. At constant acceleration distance grows with the square of time. */
const print = { x: 1, turn: 0 };
function run() {
  const turn = ++print.turn, t = $('[data-t]'), k = $('[data-k]');
  each((s) => { if (turn !== print.turn) return false; const u = clamp(s / 2.1); print.x = u * u; t.textContent = (u * 2.1).toFixed(1); k.textContent = String(Math.round(u * 100)); press?.wake(); return u < 1; });
}
$('[data-again]').addEventListener('click', run);

/* The V12. The rosette has twelve petals, one for each cylinder, and it turns while the button is held. */
{
  const LIMIT = 11500, button = $<HTMLButtonElement>('[data-throttle]'), out = $('[data-rpm]'); let rpm = 0, held = false, live = false;
  const hold = (on: boolean) => {
    if (on === held) return; held = on; button.toggleAttribute('data-held', on); if (!on || live) return; live = true;
    each((_, dt) => {
      rpm = clamp(rpm + ((held ? LIMIT * 1.03 : -900) - rpm) * (1 - Math.exp(-dt * (held ? 2.3 : 1.5))), 0, LIMIT); out.textContent = (Math.round(rpm / 100) * 100).toLocaleString('en-US');
      // The real crank turns 192 times a second at the limiter. This one stays slow enough to watch.
      if (press) { const f = press.field('v12'); if (!still) f.spin += dt * 5 * (rpm / LIMIT); f.amp = 0.12 + 0.1 * (rpm / LIMIT); press.wake(); }
      live = held || rpm > 0; if (!live) out.textContent = '11,500'; return live;
    });
  };
  button.addEventListener('pointerdown', (e) => { if (e.button === 0) { button.setPointerCapture(e.pointerId); hold(true); } });
  for (const x of ['pointerup', 'pointercancel', 'blur', 'lostpointercapture']) button.addEventListener(x, () => hold(false));
  button.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); hold(true); } });
  button.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') hold(false); });
  button.addEventListener('contextmenu', (e) => e.preventDefault());
}

mountCluster($('[data-zoom]'), $<HTMLButtonElement>('[data-launch]'), $('[data-split]'));

/* A name draws its own rosette: the letters set the number of lobes, their depth and the twist. */
const signature = (name: string): [number, number, number, number] => { let h = 2166136261; for (const c of name.trim().toLowerCase()) h = Math.imul(h ^ c.codePointAt(0)!, 16777619); const n = (i: number) => ((h >>> (i * 7)) & 127) / 127; const lobes = 4 + Math.round(n(0) * 9); return [lobes, (0.33 - 0.021 * lobes) * (0.75 + 0.45 * n(1)), 0.07 * (n(2) - 0.35), n(3) * 6.283]; };

/* The enquiry form. */
{
  const form = $<HTMLFormElement>('[data-form]'), status = form.querySelector('.status')!, fields = [...form.querySelectorAll<HTMLInputElement>('input[data-msg]')];
  const check = (f: HTMLInputElement) => {
    const bad = !f.checkValidity(), err = document.getElementById(f.id + '-e')!;
    f.setAttribute('aria-invalid', String(bad)); err.textContent = bad ? f.dataset.msg! : '';
    if (bad) f.setAttribute('aria-describedby', err.id); else f.removeAttribute('aria-describedby'); return !bad;
  };
  fields.forEach((f) => f.addEventListener('input', () => { if (f.getAttribute('aria-invalid') === 'true') check(f); }));
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); status.textContent = ''; const bad = fields.filter((f) => !check(f)); if (bad.length) { bad[0].focus(); return; }
    // Set PUBLIC_ENQUIRY_ENDPOINT to connect this. Without it nothing leaves the page, and the form says so.
    const url = form.dataset.endpoint; if (!url) { status.textContent = 'This is a concept site, so your request has not been sent.'; return; }
    const send = form.querySelector<HTMLButtonElement>('[type=submit]')!; send.disabled = true; send.textContent = 'Sending';
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
      if (!r.ok) throw new Error(String(r.status)); form.reset(); status.textContent = 'Request received. The atelier will reply by email.';
    } catch { status.textContent = 'The request did not go through. Check your connection and send it again.'; }
    finally { send.disabled = false; send.textContent = 'Send request'; }
  });
  const name = $<HTMLInputElement>('#enq-name'); let from = signature('Aetheris'), to = from, turn = 0;
  name.addEventListener('input', () => {
    if (!press) return; const f = press.field('signature'), mine = ++turn; from = [...f.sign]; to = signature(name.value || 'Aetheris');
    each((s) => { if (mine !== turn) return false; const u = still ? 1 : 1 - (1 - clamp(s / 0.7)) ** 4; f.sign = from.map((a, i) => (i ? a + (to[i] - a) * u : to[0])) as typeof to; press!.wake(); return u < 1; });
  });
}

/* Which part of the page the menu should mark. */
{
  const links = [...document.querySelectorAll<HTMLAnchorElement>('.bar li a')], marks: Record<string, string> = { 'sc-9': '#sc-9', aerodynamics: '#aerodynamics', wing: '#aerodynamics', vent: '#aerodynamics', monocoque: '#monocoque', v12: '#monocoque', cockpit: '#telemetry', telemetry: '#telemetry' };
  const seen = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) links.forEach((a) => (a.getAttribute('href') === marks[e.target.id] ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'))); }), { rootMargin: '-50% 0px -49% 0px' });
  document.querySelectorAll('main > section').forEach((s) => seen.observe(s));
}

/* Start the press once the letters it has to cut are ready. Without WebGL the photographs simply stay on the page. */
if (root.classList.contains('press-on')) {
  Promise.all([document.fonts.load('900 40px "Engraver Cut"', 'AETHERIS SC-9 410'), document.fonts.load('16px "Engraver Text"')]).then(() => {
    if (!root.classList.contains('press-on')) return;
    try { press = build($('[data-sheet]'), still); } catch (e) { console.error(e); }
    if (!press) { root.classList.remove('press-on'); return; }
    root.dataset.ready = ''; const p = press;
    p.field('signature').sign = signature('Aetheris'); setAir(air.share);
    p.plate('hero').own = () => { const share = scrollY / innerHeight; return still ? +(share > 0.24) : smooth(0.06, 0.42, share); };
    p.plate('rear').own = (auto) => Math.min(auto, smooth(0.66, 1, air.share)); p.plate('track').own = () => print.x;
    p.plate('console').onT = (t) => p.plate('console').el.style.setProperty('--shown', String(smooth(0.8, 1, t)));
    if (still) p.plate('console').el.style.setProperty('--shown', '1');

    if (!still) {
      // The sheet arrives blank and the car rises out of its lines.
      if (scrollY < innerHeight * 0.3) each((s) => { p.state.intro = smooth(0, 1, s / 1.5); p.wake(); return s < 1.5; }); else p.state.intro = 1;
      // First sight of the wing builds the load; first sight of the track runs it.
      print.x = 0; if (!air.touched) setAir(0);
      const first = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; first.unobserve(e.target); if (e.target.closest('#dynamics')) run(); else each((s) => { if (air.touched) return false; const u = clamp(s / 2.2); setAir((1 - (1 - u) ** 2) ** 1.5); return u < 1; }); }), { rootMargin: '-30% 0px -45% 0px' });
      first.observe(p.plate('rear').el); first.observe(p.plate('track').el);
      // Tilting a banknote changes how its relief catches the light. Here the pointer tilts it.
      const hover = matchMedia('(hover: hover) and (pointer: fine)').matches;
      if (hover) {
        let want = 1, live = false;
        $('#top').addEventListener('pointermove', (e) => { want = 0.35 + 1.3 * (e.clientX / innerWidth); if (live) return; live = true; each(() => { p.state.tilt += (want - p.state.tilt) * 0.08; p.wake(); live = Math.abs(want - p.state.tilt) > 0.004; return live; }); });
        // A loupe over any plate shows its other state: the line inside the photograph, or the photograph inside the line.
        let size = 0, goal = 0, going = false; const at = { x: 0, y: 0 };
        const swell = () => { if (going) return; going = true; each(() => { size += (goal - size) * 0.2; p.state.lens = [at.x, at.y + scrollY, size]; p.wake(); going = Math.abs(goal - size) > 0.5; if (!going && !goal) p.state.lensOn = null; return going; }); };
        for (const plate of p.plates) if (plate.key !== 'console') {
          plate.el.addEventListener('pointermove', (e) => { at.x = e.clientX; at.y = e.clientY; if (p.state.lensOn !== plate) { p.state.lensOn = plate; size = 0; } goal = Math.min(170, innerWidth * 0.1); p.state.lens = [at.x, at.y + scrollY, size]; swell(); p.wake(); });
          plate.el.addEventListener('pointerleave', () => { goal = 0; swell(); });
        }
      }
    }
    // A computer without a graphics card cannot keep the lines in step with the page. It draws them coarser, and if that is not enough it gets the plain page.
    const tooSlow = async () => !document.hidden && (await p.pace()) > 160;
    setTimeout(async () => { if (!(await tooSlow())) return; p.coarse(); if (await tooSlow()) { p.stop(); press = null; } }, 3000);
    if (import.meta.env.PUBLIC_DEBUG) (window as any).__press = p;
  });
}
