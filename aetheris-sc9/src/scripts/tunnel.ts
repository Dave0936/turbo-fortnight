import { onProgress, still } from './progress';

/**
 * Streamlines around the car in plan view.
 *
 * Outside the body: exact potential flow past an ellipse the size of the car
 * (Joukowski map), so lines bunch and accelerate along the flanks.
 * Over the body: lines follow the planform, pinching at the waist.
 * Car units: x runs nose to tail, y runs across. Length 1, centred on 0.
 */
const A = 0.5;      // half length
const B = 0.232;    // half width
const R = (A + B) / 2;
const C2 = (A * A - B * B) / 4;

function velocity(x: number, y: number): [number, number] {
  // zeta = (z + sqrt(z^2 - 4c^2)) / 2, on the branch outside the circle
  const re = x * x - y * y - 4 * C2, im = 2 * x * y;
  const m = Math.hypot(re, im);
  let sr = Math.sqrt((m + re) / 2), si = Math.sign(im || 1) * Math.sqrt(Math.max(0, (m - re) / 2));
  if (sr * x + si * y < 0) { sr = -sr; si = -si; }
  const zr = (x + sr) / 2, zi = (y + si) / 2;
  const d = (zr * zr + zi * zi) ** 2;
  const ir = (zr * zr - zi * zi) / d, ii = (-2 * zr * zi) / d; // 1 / zeta^2
  const nr = 1 - R * R * ir, ni = -R * R * ii;
  const er = 1 - C2 * ir, ei = -C2 * ii;
  const q = er * er + ei * ei || 1e-6;
  return [(nr * er + ni * ei) / q, -(ni * er - nr * ei) / q];
}

/** Half width of the upper body at x, as a fraction of B. */
function planform(x: number) {
  const s = (x + A) / (2 * A);
  if (s <= 0 || s >= 1) return 1;
  return 0.9 - 0.2 * Math.sin(Math.PI * s) ** 2 + 0.12 * Math.cos(4 * Math.PI * s) * (1 - s * 0.4);
}

interface Line { pts: Float32Array; len: number; phase: number; over: boolean; }

export function mountTunnel(plan: HTMLElement, form: HTMLFormElement) {
  const canvas = plan.querySelector('canvas')!;
  const car = plan.querySelector<HTMLElement>('.car')!;
  const ctx = canvas.getContext('2d')!;
  const range = form.querySelector('input')!;
  const outV = form.querySelector('[data-v]')!;
  const outN = form.querySelector('[data-n]')!;
  let lines: Line[] = [], w = 0, h = 0, speed = 250, shown = 250, running = false, t0 = 0, travel = 0, manual = false;

  function trace() {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const cb = canvas.getBoundingClientRect(), kb = car.getBoundingClientRect();
    w = cb.width; h = cb.height;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // The car occupies 14% to 86.5% of the photograph's height, centred at 50%.
    const L = kb.height * 0.725, cx = kb.left - cb.left + kb.width * 0.5, cy = kb.height * 0.5025;
    lines = [];
    const step = 0.012, gap = 0.036, span = w / 2 / L;
    for (let s = gap / 2; s < span + gap; s += gap) for (const side of [-1, 1]) {
      const pts: number[] = []; let x = -cy / L - 0.02, y = s * side, len = 0;
      const end = (h - cy) / L + 0.02;
      for (let i = 0; i < 420 && x < end; i++) {
        pts.push(cx + y * L, cy + x * L);
        const [u, v] = velocity(x, y);
        const k = step / Math.max(0.35, Math.hypot(u, v));
        const mx = x + u * k * 0.5, my = y + v * k * 0.5;
        const [u2, v2] = velocity(mx, my);
        x += u2 * k; y += v2 * k; len += step * L;
      }
      lines.push({ pts: Float32Array.from(pts), len, phase: Math.random() * len, over: false });
    }
    for (const f of [0.16, 0.36, 0.58, 0.8]) for (const side of [-1, 1]) {
      const pts: number[] = [];
      for (let x = -A * 0.97; x < A * 0.99; x += step) pts.push(cx + side * f * B * planform(x) * L, cy + x * L);
      lines.push({ pts: Float32Array.from(pts), len: L * 1.96 * A, phase: Math.random() * L, over: true });
    }
  }

  function path(l: Line) {
    ctx.beginPath(); ctx.moveTo(l.pts[0], l.pts[1]);
    for (let i = 2; i < l.pts.length; i += 2) ctx.lineTo(l.pts[i], l.pts[i + 1]);
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    const k = shown / 250;
    ctx.lineWidth = 1; ctx.strokeStyle = '#eef0ee';
    for (const l of lines) {
      path(l);
      ctx.setLineDash([]); ctx.globalAlpha = (l.over ? 0.1 : 0.15) * Math.min(1, k * 3); ctx.stroke();
      if (k > 0.01) {
        const dash = 14 + 120 * k, rest = 230;
        ctx.setLineDash([dash, rest]);
        ctx.lineDashOffset = -(travel * (l.over ? 1.12 : 1) + l.phase);
        ctx.globalAlpha = (l.over ? 0.5 : 0.62) * Math.min(1, k * 2); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  function frame(t: number) {
    if (!running) return;
    const dt = Math.min(0.05, (t - t0) / 1000); t0 = t;
    shown += (speed - shown) * Math.min(1, dt * 6);
    travel += dt * shown * 3.4;
    draw(); requestAnimationFrame(frame);
  }

  function set(v: number) {
    speed = Math.round(v);
    range.value = String(speed);
    // Aerodynamic load grows with the square of speed: 820 kg at 250 km/h.
    const load = Math.round(820 * (speed / 250) ** 2);
    outV.textContent = String(speed); outN.textContent = String(load);
    range.setAttribute('aria-valuetext', `${speed} km/h, ${load} kg downforce`);
    if (still.matches) { shown = speed; draw(); }
  }

  range.addEventListener('input', () => { manual = true; set(+range.value); });
  // Until the visitor takes the control, scrolling along the car brings the speed up.
  onProgress(plan, (p) => { if (!manual && !still.matches) set(250 * Math.min(1, Math.max(0, (p - 0.18) / 0.52))); });

  new ResizeObserver(() => { trace(); draw(); }).observe(plan);
  new IntersectionObserver(([e]) => {
    const go = e.isIntersecting && !still.matches;
    if (go && !running) { running = true; t0 = performance.now(); requestAnimationFrame(frame); }
    running = go;
  }).observe(canvas);
  set(250);
}
