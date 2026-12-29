/**
 * The light in every room is worked out, not drawn: each room is cut into patches, sun and sky
 * enter through the roof, and the light is passed between the painted surfaces a few times.
 * That is what tints the floor and the ceiling with the colour of the walls.
 */
export type V3 = [number, number, number];

export interface Shell {
  x0: number; x1: number; yF: number; yC: number; z0: number; z1: number;
  door: { hw: number; top: number } | null;
  paint: { wall: V3; floor: V3; ceil: V3; side: V3 };
  sun: { k: number; col: V3; power: number };
  sky: V3;
  openings: Opening[];
}
/** An opening in the roof, given as the place on the end wall where its light lands. */
export interface Opening { x0: number; x1: number; y0: number; y1: number; share: number }

export const N = 10;
export const FACES = 6; // end wall, floor, ceiling, left, right, entrance wall
const M = N * N;

/** Returns irradiance from the sky and from the sun as RGBA float maps, one N by N tile per face. */
export function bounce(r: Shell, open: boolean): Float32Array {
  const T = FACES * M, px = new Float32Array(T), py = new Float32Array(T), pz = new Float32Array(T), area = new Float32Array(T);
  const w = r.x1 - r.x0, h = r.yC - r.yF, d = r.z1 - r.z0;
  const n: V3[] = [[0, 0, -1], [0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1]];
  const size = [w * h, w * d, w * d, d * h, d * h, w * h].map((a) => a / M);
  const rho = [r.paint.wall, r.paint.floor, r.paint.ceil, r.paint.side, r.paint.side, r.paint.wall];
  const refl = new Float32Array(T * 3), seed = [new Float32Array(T * 3), new Float32Array(T * 3)];
  const cover = (x: number, y: number) => { let c = 0; for (const o of r.openings) if (x > o.x0 && x < o.x1 && y > o.y0 && y < o.y1) c = Math.max(c, o.share); return c; };

  for (let f = 0; f < FACES; f++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const p = f * M + j * N + i, u = (i + 0.5) / N, v = (j + 0.5) / N;
    px[p] = f === 3 ? r.x0 : f === 4 ? r.x1 : r.x0 + u * w;
    py[p] = f === 1 ? r.yF : f === 2 ? r.yC : r.yF + v * h;
    pz[p] = f === 0 ? r.z1 : f === 5 ? r.z0 : r.z0 + (f === 3 || f === 4 ? u : v) * d;
    area[p] = size[f];
    const hole = (f === 0 && r.door || f === 5) && r.door && Math.abs(px[p]) < r.door.hw && py[p] < r.door.top;
    let sky = 0, sun = 0;
    // Nine samples per patch are plenty: the sharp edge of the sunlight is drawn separately.
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const dx = (a / 3) * w / N, dy = (b / 3) * h / N, dz = (b / 3) * d / N;
      if (f === 2) sky += open ? 1 : cover(px[p] + dx, r.yC - (r.z1 - pz[p] - dz) / r.sun.k);
      else if (f === 0) sun += cover(px[p] + dx, py[p] + dy);
      else if (f === 1) sun += cover(px[p] + dx, r.yC - ((r.z1 - pz[p] - dz) + h * r.sun.k) / r.sun.k);
    }
    for (let c = 0; c < 3; c++) {
      refl[p * 3 + c] = hole || (f === 2 && open) ? 0 : rho[f][c];
      seed[0][p * 3 + c] = (sky / 9) * r.sky[c];
      seed[1][p * 3 + c] = (sun / 9) * r.sun.power * r.sun.col[c] * rho[f][c] * (f === 1 ? 0.6 : 1);
    }
  }

  const K = new Float32Array(T * T);
  for (let a = 0; a < T; a++) {
    const fa = (a / M) | 0, na = n[fa];
    for (let b = 0; b < T; b++) {
      const fb = (b / M) | 0; if (fa === fb) continue;
      const dx = px[b] - px[a], dy = py[b] - py[a], dz = pz[b] - pz[a], q = dx * dx + dy * dy + dz * dz;
      const ca = dx * na[0] + dy * na[1] + dz * na[2], nb = n[fb], cb = -(dx * nb[0] + dy * nb[1] + dz * nb[2]);
      if (ca > 0 && cb > 0) K[a * T + b] = (ca * cb * area[b]) / (q * (Math.PI * q + area[b]));
    }
  }

  const out = new Float32Array(2 * T * 4);
  for (let s = 0; s < 2; s++) {
    let B = seed[s].slice(); const E = new Float32Array(T * 3);
    for (let pass = 0; pass < 5; pass++) {
      for (let a = 0; a < T; a++) {
        let r0 = 0, g0 = 0, b0 = 0; const row = a * T;
        for (let b = 0; b < T; b++) { const k = K[row + b]; if (k) { r0 += k * B[b * 3]; g0 += k * B[b * 3 + 1]; b0 += k * B[b * 3 + 2]; } }
        E[a * 3] = r0; E[a * 3 + 1] = g0; E[a * 3 + 2] = b0;
      }
      const next = new Float32Array(T * 3);
      for (let i = 0; i < T * 3; i++) next[i] = seed[s][i] + refl[i] * E[i];
      B = next;
    }
    for (let p = 0; p < T; p++) for (let c = 0; c < 3; c++) out[(s * T + p) * 4 + c] = E[p * 3 + c];
  }
  return out;
}

/** sRGB hex to linear reflectance. */
export const paint = (hex: string): V3 => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }) as V3;
