const still = matchMedia('(prefers-reduced-motion: reduce)')
export const reduced = () => still.matches
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const lerp = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
// Move v towards to, at the same speed whatever the frame rate.
export const damp = (v, to, rate, dt) => (Math.abs(to - v) < 1e-4 ? to : lerp(to, v, Math.exp(-rate * dt)))
