import { build, type World } from './world';
import { mountCluster } from './cluster';
import { rooms } from '../rooms';

const root = document.documentElement, $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
let world: World | null = null, touched = false;

/* Airspeed. Load grows with the square of speed, and the roof blades open with it. */
{
  const range = $<HTMLInputElement>('#airspeed'), v = $('[data-v]'), n = $('[data-n]');
  range.addEventListener('input', () => {
    touched = true; const share = (range.valueAsNumber / 250) ** 2; v.textContent = range.value; n.textContent = String(Math.round(820 * share));
    if (world) { world.state.load = share; world.wake(); }
  });
}

/* The roof blades swing open the first time a visitor reaches them. */
function open() {
  const from = performance.now(), step = (now: number) => { if (touched || !world) return; const u = clamp((now - from) / 1500); world.state.load = 1 - (1 - u) ** 3; world.wake(); if (u < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

/* The 2.1 second run, in real time. At constant acceleration distance grows with the square of time. */
const runAgain = $<HTMLButtonElement>('[data-again]');
let runRaf = 0;
function run() {
  if (!world) return; cancelAnimationFrame(runRaf); const t = $('[data-t]'), k = $('[data-k]'), from = performance.now();
  const step = (now: number) => {
    const s = clamp((now - from) / 1000, 0, 2.1), u = s / 2.1; world!.state.run = u * u; world!.state.v = u < 1 ? u : 0;
    t.textContent = s.toFixed(1); k.textContent = String(Math.round(u * 100)); world!.wake(); if (u < 1) runRaf = requestAnimationFrame(step);
  };
  runRaf = requestAnimationFrame(step);
}
runAgain.addEventListener('click', run);

/* The V12. Twelve round openings, one per cylinder, breathing in firing order while the button is held. */
{
  const LIMIT = 11500, ORDER = [1, 7, 5, 11, 3, 9, 6, 12, 2, 8, 4, 10], at = Array.from({ length: 12 }, (_, i) => ORDER.indexOf(i + 1) / 12);
  const button = $<HTMLButtonElement>('[data-throttle]'), out = $('[data-rpm]'); let rpm = 0, theta = 0, held = false, raf = 0, prev = 0;
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
    rpm = clamp(rpm + ((held ? LIMIT * 1.03 : -900) - rpm) * (1 - Math.exp(-dt * (held ? 2.3 : 1.5))), 0, LIMIT);
    out.textContent = (Math.round(rpm / 100) * 100).toLocaleString('en-US');
    if (world) {
      // The real crank turns 192 times a second at the limiter. This one stays under two, so it can be watched.
      theta += dt * (0.35 + 1.25 * (rpm / LIMIT)); const deep = Math.min(1, rpm / 3000);
      world.state.lift.forEach((_, i, l) => { l[i] = 1 - deep * 0.72 * (0.5 - 0.5 * Math.cos(2 * Math.PI * (theta - at[i]))); }); world.wake();
    }
    raf = held || rpm > 0 ? requestAnimationFrame(frame) : 0; if (!raf) { out.textContent = '11,500'; }
  };
  const hold = (on: boolean) => { if (on === held) return; held = on; button.toggleAttribute('data-held', on); if (on && !raf) { prev = performance.now(); raf = requestAnimationFrame(frame); } };
  button.addEventListener('pointerdown', (e) => { if (e.button === 0) { button.setPointerCapture(e.pointerId); hold(true); } });
  for (const x of ['pointerup', 'pointercancel', 'blur', 'lostpointercapture']) button.addEventListener(x, () => hold(false));
  button.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); hold(true); } });
  button.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') hold(false); });
  button.addEventListener('contextmenu', (e) => e.preventDefault());
}

mountCluster($('[data-zoom]'), $<HTMLButtonElement>('[data-launch]'), $('[data-split]'));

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
}

/* The walk itself. Without WebGL, or when less motion is asked for, the page stays an ordinary one. */
if (root.classList.contains('walk')) {
  const links = [...document.querySelectorAll<HTMLAnchorElement>('.bar li a')];
  const under: Record<string, string> = { 'sc-9': '#sc-9', figures: '#sc-9', aerodynamics: '#aerodynamics', wing: '#aerodynamics', vent: '#aerodynamics', monocoque: '#monocoque', v12: '#monocoque', cockpit: '#telemetry', telemetry: '#telemetry' };
  Promise.all([document.fonts.load('800 40px "Commissioner Cut"'), document.fonts.load('16px "Commissioner Text"')]).then(() => {
    if (!root.classList.contains('walk')) return;
    try { world = build($('[data-walk]'), rooms); } catch (e) { console.error(e); }
    if (!world) { root.classList.remove('walk'); return; }
    root.dataset.ready = '';
    let ran = false, opened = false; world.state.run = 0; if (!touched) world.state.load = 0;
    world.onStop((key) => {
      links.forEach((a) => (a.getAttribute('href') === under[key] ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
      if (key === 'wing' && !opened) { opened = true; open(); }
      if (key === 'dynamics' && !ran) { ran = true; run(); }
    });
    document.addEventListener('click', (e) => {
      const a = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]'); if (!a) return;
      e.preventDefault(); history.pushState(null, '', a.hash); world!.goto(a.hash.slice(1));
      const to = document.getElementById(a.hash.slice(1)); if (to) { to.tabIndex = -1; to.focus({ preventScroll: true }); }
    });
    addEventListener('popstate', () => world!.goto(location.hash.slice(1) || 'top', false));
    if (location.hash) world.goto(location.hash.slice(1), false);
    if (import.meta.env.PUBLIC_DEBUG) (window as any).__world = world;
  });
}
