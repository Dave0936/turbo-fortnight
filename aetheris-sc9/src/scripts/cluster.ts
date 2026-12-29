/** The live cluster: maps the SVG onto the photographed display, then drives it. */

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

// Corners of the glass on the 864 px wide photograph; the frame starts 288 px down.
const GLASS: P[] = [[108, 446], [695, 360], [720, 622], [183, 747]];
const TOP = 288;

const GEARS = [96, 142, 190, 234, 276, 312, 342]; // km/h at the limiter in each gear
const LIMIT = 11500;

export function mountCluster(screen: HTMLElement, button: HTMLButtonElement, split: HTMLElement) {
  const glass = screen.querySelector<HTMLElement>('[data-glass]')!;
  const $ = (s: string) => screen.querySelector<SVGElement>(s)!;
  const sweep = $('[data-sweep]'), kmh = $('[data-kmh]'), rpmText = $('[data-rpm]'), dot = $('[data-g]');
  const level = $('[data-level]'), gearText = $('[data-gear]');
  const bars = [...screen.querySelectorAll('[data-bar]')];

  const fit = () => {
    const s = screen.clientWidth / 864;
    glass.style.transform = quad(1200, 560, GLASS.map(([x, y]) => [x * s, (y - TOP) * s]) as [P, P, P, P]);
    glass.style.visibility = 'visible';
  };
  new ResizeObserver(fit).observe(screen);

  function show(v: number, rpm: number, gear: number, g: number) {
    const aero = v < 120 ? 1 : v < 220 ? 2 : 3;
    (sweep as SVGPathElement).style.strokeDashoffset = String(1 - rpm / LIMIT);
    kmh.textContent = String(Math.round(v));
    rpmText.textContent = `${(Math.round(rpm / 50) * 50).toLocaleString('en-US')} rpm`;
    dot.setAttribute('transform', `translate(0 ${(g / 1.5) * 110})`);
    level.textContent = String(aero); gearText.textContent = String(gear);
    bars.forEach((b, i) => b.classList.toggle('on', i < aero));
    glass.toggleAttribute('data-hot', rpm > 10500);
  }
  const rest = () => show(342, LIMIT, 7, 0.1);
  rest();

  let raf = 0;
  function stop() { cancelAnimationFrame(raf); raf = 0; button.textContent = 'Run the launch'; }

  function launch() {
    let v = 0, t = 0, gear = 0, cut = 0, prev = performance.now(), marked = false;
    split.textContent = '';
    button.textContent = 'Stop';
    const step = (now: number) => {
      let left = Math.min(0.1, (now - prev) / 1000); prev = now;
      let a = 0;
      while (left > 0) {
        const dt = Math.min(0.005, left); left -= dt; t += dt;
        // Grip-limited to 100 km/h in 2.1 s, then power-limited against drag.
        a = v < 100 ? 100 / 2.1 : (100 / 2.1) * (100 / v) * (1 - (v / 415) ** 3);
        v += a * dt;
        if (!marked && v >= 100) { marked = true; split.textContent = '100 km/h in 2.1 seconds.'; }
      }
      v = Math.min(342, v);
      if (v >= GEARS[gear] && gear < 6) { gear++; cut = now + 70; }
      const rpm = Math.max(2600 + 1400 * Math.min(1, t * 2), (v / GEARS[gear]) * LIMIT);
      show(v, now < cut ? rpm * 0.97 : Math.min(LIMIT, rpm), gear + 1, (a / 3.6 / 9.81));
      if (v >= 342) { stop(); rest(); split.textContent = `342 km/h in ${t.toFixed(1)} seconds, simulated.`; return; }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }

  button.addEventListener('click', () => { if (raf) { stop(); rest(); split.textContent = ''; } else launch(); });
}
