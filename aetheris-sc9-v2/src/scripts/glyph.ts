/**
 * The SC-9 alphabet: centre-line letterforms with one constant stroke.
 * They are redrawn for any width and height, so a letter can be squeezed or
 * stretched without its stroke ever changing weight.
 */
export function glyph(ch: string, w: number, h: number, s: number): string {
  const L = s / 2, R = w - s / 2, T = s / 2, B = h - s / 2, M = h / 2;
  // Length of an open terminal. It always stops short of the middle bar, or a squeezed 5 closes into a 6.
  const k = Math.min(h * 0.26, Math.max(s * 1.35, (M - T) * 0.62), Math.max(s * 0.5, M - T - s * 0.95));
  const r = Math.max(0, Math.min(s * 0.9, (R - L) / 2, (B - T) / 4, k));
  const f = (n: number) => +n.toFixed(1);
  const m = (x: number, y: number) => `M${f(x)} ${f(y)}`;
  const H = (x: number) => `H${f(x)}`, V = (y: number) => `V${f(y)}`;
  const q = (x1: number, y1: number, x2: number, y2: number) => `Q${f(x1)} ${f(y1)} ${f(x2)} ${f(y2)}`;
  // Corners, named for where they sit and the direction the pen travels.
  const tr = q(R, T, R, T + r), tl = q(L, T, L, T + r), br = q(R, B, R - r, B), bl = q(L, B, L, B - r);

  switch (ch) {
    case 'A': return m(L, h) + V(T + r) + q(L, T, L + r, T) + H(R - r) + tr + V(h) + m(L, h * 0.6) + H(R);
    case 'E': return m(w, T) + H(L) + V(B) + H(w) + m(L, M) + H(w - s * 0.35);
    case 'T': return m(0, T) + H(w) + m(w / 2, T) + V(h);
    case 'H': return m(L, 0) + V(h) + m(R, 0) + V(h) + m(L, M) + H(R);
    case 'R': return m(L, h) + V(T) + H(R - r) + tr + V(M - r) + q(R, M, R - r, M) + H(L) + m(R - r, M) + q(R, M, R, M + r) + V(h);
    case 'I': return m(0, T) + H(w) + m(0, B) + H(w) + m(w / 2, T) + V(B);
    case 'S': return m(R, T + k) + V(T + r) + q(R, T, R - r, T) + H(L + r) + tl + V(M - r) + q(L, M, L + r, M) + H(R - r) + q(R, M, R, M + r) + V(B - r) + br + H(L + r) + bl + V(B - k);
    case 'C': return m(R, T + k) + V(T + r) + q(R, T, R - r, T) + H(L + r) + tl + V(B - r) + q(L, B, L + r, B) + H(R - r) + q(R, B, R, B - r) + V(B - k);
    case '-': return m(0, M) + H(w);
    case '0': return m(L + r, T) + H(R - r) + tr + V(B - r) + br + H(L + r) + bl + V(T + r) + q(L, T, L + r, T) + 'Z';
    case '1': return m(w * 0.08, T) + H(w / 2) + V(B) + m(0, B) + H(w);
    case '2': return m(L, T + k) + V(T + r) + q(L, T, L + r, T) + H(R - r) + tr + V(M - r) + q(R, M, R - r, M) + H(L + r) + q(L, M, L, M + r) + V(B) + H(w);
    case '3': return m(L, T + k) + V(T + r) + q(L, T, L + r, T) + H(R - r) + tr + V(M - r) + q(R, M, R - r, M) + H(w * 0.3) + m(R - r, M) + q(R, M, R, M + r) + V(B - r) + br + H(L + r) + bl + V(B - k);
    case '4': return m(L, 0) + V(h * 0.62) + H(R) + m(R, 0) + V(h);
    case '5': return m(w, T) + H(L) + V(M) + H(R - r) + q(R, M, R, M + r) + V(B - r) + br + H(L + r) + bl + V(B - k);
    case '6': return m(R, T + k) + V(T + r) + q(R, T, R - r, T) + H(L + r) + tl + V(B - r) + q(L, B, L + r, B) + H(R - r) + q(R, B, R, B - r) + V(M + r) + q(R, M, R - r, M) + H(L);
    case '7': return m(0, T) + H(R) + V(h);
    case '8': return glyph('0', w, h, s) + m(L, M) + H(R);
    case '9': return m(R, M) + H(L + r) + q(L, M, L, M - r) + V(T + r) + q(L, T, L + r, T) + H(R - r) + tr + V(B - r) + br + H(L + r) + bl + V(B - k);
    case '.': return m(L, h - s) + V(h);
    case ',': return m(L, h - s) + V(h + s * 0.55);
    default: return '';
  }
}

/** Size the letters are drawn at before the browser has measured anything. */
export const NOMINAL = { w: 100, h: 300, s: 28 };
