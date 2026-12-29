/**
 * Writes --p (0 to 1) on every [data-progress] element while it is near the
 * viewport. "pin" measures travel through a sticky wrapper, "pass" measures
 * travel from entering at the bottom to leaving at the top.
 */
type Listener = (p: number) => void;
const listeners = new Map<Element, Listener[]>();
const active = new Set<HTMLElement>();
let queued = false;

export const still = matchMedia('(prefers-reduced-motion: reduce)');

export function onProgress(el: Element, fn: Listener) {
  listeners.set(el, [...(listeners.get(el) ?? []), fn]);
}

function measure() {
  queued = false;
  const vh = innerHeight;
  const next = [...active].map((el) => {
    const r = el.getBoundingClientRect();
    const raw = el.dataset.progress === 'pin'
      ? -r.top / Math.max(1, r.height - vh)
      : (vh - r.top) / (vh + r.height);
    return [el, Math.min(1, Math.max(0, raw))] as const;
  });
  for (const [el, p] of next) {
    el.style.setProperty('--p', p.toFixed(4));
    listeners.get(el)?.forEach((fn) => fn(p));
  }
}

function queue() {
  if (!queued) { queued = true; requestAnimationFrame(measure); }
}

export function startProgress() {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) active.add(e.target as HTMLElement);
      else active.delete(e.target as HTMLElement);
    }
    queue();
  }, { rootMargin: '20% 0px' });
  document.querySelectorAll('[data-progress]').forEach((el) => io.observe(el));
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue, { passive: true });
}
