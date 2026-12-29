/** The same rosettes the press draws, as vector paths for the dossier and the icon. */
export interface Rosette { lobes: number; depth: number; third?: number; phase?: number; inner: number; outer: number; rings: number }
export function rosette({ lobes, depth, third = 0, phase = 0, inner, outer, rings }: Rosette) {
  const steps = Math.max(180, lobes * 28), out: string[] = [];
  for (const side of [1, -1]) for (let i = 0; i < rings; i++) {
    const s = (inner + ((outer - inner) * i) / (rings - 1)) * (1 - depth - Math.abs(third)), pts: string[] = [];
    for (let j = 0; j < steps; j++) { const h = (j / steps) * Math.PI * 2, r = s / (1 + side * (depth * Math.cos(lobes * h + phase) + third * Math.cos(3 * lobes * h - phase))); pts.push(`${(Math.cos(h) * r).toFixed(1)} ${(Math.sin(h) * r).toFixed(1)}`); }
    out.push(`M${pts.join('L')}Z`);
  }
  return out.join('');
}
