/** The live display: maps a flat drawing onto the photographed screen, then drives it. */
import { glyph } from './glyph';
type P = [number, number];

/** Projective transform taking a w by h box to four corners, as matrix3d. */
function quad(w: number, h: number, [a, b, c, d]: [P, P, P, P]) {
  const dx1 = b[0] - c[0], dx2 = d[0] - c[0], sx = a[0] - b[0] + c[0] - d[0];
  const dy1 = b[1] - c[1], dy2 = d[1] - c[1], sy = a[1] - b[1] + c[1] - d[1];
  const det = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / det, k = (dx1 * sy - sx * dy1) / det;
  const m = [
    (b[0] - a[0] + g * b[0]) / w, (b[1] - a[1] + g * b[1]) / w, 0, g / w,
    (d[0] - a[0] + k * d[0]) / h, (d[1] - a[1] + k * d[1]) / h, 0, k / h,
    0, 0, 1, 0, a[0], a[1], 0, 1,
  ];
  return `matrix3d(${m.map((n) => +n.toFixed(8)).join(',')})`;
}

// Corners of the glass on the 864 px wide photograph.
const GLASS: P[] = [[108, 446], [695, 360], [720, 622], [183, 747]];
const GEARS = [96, 142, 190, 234, 276, 312, 342]; // km/h at the limiter in each gear
const LIMIT = 11500;

export function mountCluster(zoom: HTMLElement, button: HTMLButtonElement, split: HTMLElement) {
  const glass = zoom.querySelector<HTMLElement>('[data-glass]')!;
  const $ = (s: string) => zoom.querySelector<SVGElement>(s)!;
  const digits = [...zoom.querySelectorAll<SVGPathElement>('[data-digit]')], bars = [...zoom.querySelectorAll<SVGElement>('[data-rev]')];
  const rpmText = $('[data-rpm-live]'), gear = $('[data-gear]'), level = $('[data-level]'), force = $('[data-g]');

  new ResizeObserver(() => {
    const s = zoom.clientWidth / 864;
    glass.style.transform = quad(1200, 560, GLASS.map(([x, y]) => [x * s, y * s]) as [P, P, P, P]);
    glass.style.visibility = 'inherit';
  }).observe(zoom);

  function show(v: number, rpm: number, g: number, accel: number) {
    const text = String(Math.round(v)).padStart(3, ' ');
    digits.forEach((d, i) => d.setAttribute('d', glyph(text[i], 190, 330, 46)));
    bars.forEach((b, i) => b.classList.toggle('on', rpm / LIMIT > (i + 0.5) / 12));
    rpmText.textContent = `${(Math.round(rpm / 50) * 50).toLocaleString('en-US')} rpm`;
    gear.textContent = String(g); level.textContent = String(v < 120 ? 1 : v < 220 ? 2 : 3);
    force.textContent = accel.toFixed(1);
  }
  const rest = () => show(342, LIMIT, 7, 0.1);
  rest();

  let raf = 0;
  const stop = () => { cancelAnimationFrame(raf); raf = 0; button.textContent = 'Run the launch'; };
  function launch() {
    let v = 0, t = 0, g = 0, cut = 0, prev = performance.now(), marked = false;
    split.textContent = ''; button.textContent = 'Stop';
    const step = (now: number) => {
      let left = Math.min(0.1, (now - prev) / 1000), a = 0; prev = now;
      while (left > 0) {
        const dt = Math.min(0.005, left); left -= dt; t += dt;
        // Grip-limited to 100 km/h in 2.1 s, then power-limited against drag.
        a = v < 100 ? 100 / 2.1 : (100 / 2.1) * (100 / v) * (1 - (v / 415) ** 3);
        v += a * dt;
        if (!marked && v >= 100) { marked = true; split.textContent = '100 km/h in 2.1 seconds.'; }
      }
      v = Math.min(342, v);
      if (v >= GEARS[g] && g < 6) { g++; cut = now + 70; }
      const rpm = Math.max(2600 + 1400 * Math.min(1, t * 2), (v / GEARS[g]) * LIMIT);
      show(v, now < cut ? rpm * 0.97 : Math.min(LIMIT, rpm), g + 1, a / 3.6 / 9.81);
      if (v >= 342) { stop(); rest(); split.textContent = `342 km/h in ${t.toFixed(1)} seconds, simulated.`; return; }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  button.addEventListener('click', () => { if (raf) { stop(); rest(); split.textContent = ''; } else launch(); });
}
