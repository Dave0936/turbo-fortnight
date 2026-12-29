import { PHASE } from './phase';

export const still = matchMedia('(prefers-reduced-motion: reduce)');
export const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n));

/** Calls back at most once a frame while the element is near the screen, on scroll and resize. */
export function onScroll(el: Element, fn: () => void) {
  let near = false, queued = false;
  const run = () => { queued = false; fn(); };
  const ask = () => { if (near && !queued) { queued = true; requestAnimationFrame(run); } };
  new IntersectionObserver(([e]) => { near = e.isIntersecting; ask(); }, { rootMargin: '20% 0px' }).observe(el);
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  fn();
}

/** Runs once, the first time the element is properly on screen. */
export function onceSeen(el: Element, fn: () => void, threshold = 0.35) {
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); fn(); } }, { threshold });
  io.observe(el);
}

/** How high cylinder i stands at crank angle theta: 1 at the top of its stroke, -1 at the bottom. */
export const lift = (i: number, theta: number) => Math.cos(theta + (PHASE[i] * Math.PI) / 180);
