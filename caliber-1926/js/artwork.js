/** Printed and engraved artwork, drawn to canvases at load. */
import { CanvasTexture, SRGBColorSpace } from '../vendor/three.module.min.js';
import { TOURBILLON } from './kinematics.js';

export const FONT = '"Geist Variable", "Geist", "Segoe UI", sans-serif';
export const SUBDIAL = { at: [5.75, 4.1], r: 4.0 };
export const RESERVE = { at: [-8.7, 5.0], r: 4.7, from: (-78 * Math.PI) / 180, to: (22 * Math.PI) / 180 };
/** Hand angle for a reserve in hours; empty sits at the low end of the arc. */
export const reserveAngle = (h) => RESERVE.from + (RESERVE.to - RESERVE.from) * (h / 72);

const wrap = (c) => { const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; };

/** Everything printed on the dial. `span` is the printed width in millimetres. */
export function dialPrint(span, size) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), k = size / span;
  g.setTransform(k, 0, 0, -k, size / 2, size / 2); // millimetres, y up
  const ink = '#17181a', blue = '#1f3f86', red = '#8f1f2b';
  const line = (x0, y0, x1, y1, w, col = ink) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  const arc = (x, y, r, a, b, w, col = ink) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); };
  const text = (s, x, y, h, rot = 0, weight = 500, col = ink) => {
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(1, -1); g.fillStyle = col; g.font = `${weight} ${h}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, 0, h * 0.04); g.restore();
  };
  const spoke = (x, y, a, r0, r1, w, col) => line(x + r0 * Math.cos(a), y + r0 * Math.sin(a), x + r1 * Math.cos(a), y + r1 * Math.sin(a), w, col);
  // Railway minute track
  arc(0, 0, 14.78, 0, 7, 0.045); arc(0, 0, 15.5, 0, 7, 0.045);
  for (let i = 0; i < 60; i++) { const a = Math.PI / 2 - (i / 60) * Math.PI * 2; spoke(0, 0, a, 14.78, 15.5, i % 5 ? 0.05 : 0.26); }
  // Running seconds around the cage
  const [tx, ty] = TOURBILLON;
  for (let i = 0; i < 60; i++) { const a = Math.PI / 2 - (i / 60) * Math.PI * 2; spoke(tx, ty, a, i % 5 ? 5.86 : 5.78, 6.08, i % 5 ? 0.045 : 0.11); }
  // Power reserve sector
  const P = RESERVE;
  arc(...P.at, P.r - 0.5, P.from, P.to, 0.04); arc(...P.at, P.r - 0.12, P.from, P.to, 0.04);
  for (let h = 0; h <= 72; h += 6) spoke(...P.at, reserveAngle(h), P.r - 0.5, h % 24 ? P.r - 0.32 : P.r - 0.12, h % 24 ? 0.045 : 0.09);
  arc(...P.at, P.r - 0.31, P.from, reserveAngle(12), 0.36, red);
  for (const h of [0, 24, 48, 72]) { const a = reserveAngle(h), r = P.r + 0.32; text(String(h), P.at[0] + r * Math.cos(a), P.at[1] + r * Math.sin(a), 0.62, 0, 550); }
  // Date ring
  const S = SUBDIAL;
  arc(...S.at, S.r - 0.08, 0, 7, 0.04); arc(...S.at, S.r - 1.02, 0, 7, 0.03);
  for (let d = 1; d <= 31; d++) {
    const a = Math.PI / 2 - ((d - 1) / 31) * Math.PI * 2, r = S.r - 0.54, x = S.at[0] + r * Math.cos(a), y = S.at[1] + r * Math.sin(a);
    if (d % 2) { const low = Math.sin(a) < -0.05; text(String(d), x, y, 0.6, a - Math.PI / 2 + (low ? Math.PI : 0), 550); } else { g.fillStyle = blue; g.beginPath(); g.arc(x, y, 0.065, 0, 7); g.fill(); }
  }
  // Signature at the foot of the dial
  const curved = (s, r, mid, h, step) => [...s].forEach((ch, i) => { const a = mid + (i - (s.length - 1) / 2) * step; text(ch, r * Math.cos(a), r * Math.sin(a), h, a + Math.PI / 2, 550); });
  curved('CALIBER', 14.24, -Math.PI / 2 - 0.318, 0.43, 0.0215); curved('1926', 14.24, -Math.PI / 2 + 0.318, 0.43, 0.0215);
  return wrap(c);
}

/** Lettering for the winding mass, set along its curve. Drawn mirrored because it is read from the back. */
export function rotorEngraving(span, size, r, label) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), k = size / span;
  g.translate(size / 2, size / 2); g.scale(k, k);
  g.fillStyle = '#3a2408'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let h = 0.9; const wide = () => { g.font = `600 ${h}px ${FONT}`; return [...label].reduce((a, ch) => a + g.measureText(ch).width + 0.1, 0); };
  while (h > 0.3 && wide() > r * Math.PI * 0.86) h -= 0.02; // fill the arc of the mass, never overrun it
  const chars = [...label], widths = chars.map((ch) => g.measureText(ch).width + 0.1), total = widths.reduce((a, b) => a + b, 0);
  let a = total / 2 / r;
  chars.forEach((ch, i) => { a -= widths[i] / 2 / r; g.save(); g.rotate(a); g.translate(0, r); g.fillText(ch, 0, 0); g.restore(); a -= widths[i] / 2 / r; });
  g.strokeStyle = '#4a2f0d'; g.lineWidth = 0.05;
  for (const q of [r - 0.72, r + 0.72]) { g.beginPath(); g.arc(0, 0, q, 0.1, Math.PI - 0.1); g.stroke(); }
  return wrap(c);
}
