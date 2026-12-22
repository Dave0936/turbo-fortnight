/** Shared builders: jewels, wheels with pinions, and the layer record used by the exploded views. */
import { Group, Mesh } from '../../vendor/three.module.min.js';
import { Mesher, METAL, FIN, shape, spokeHoles, ring } from '../mesher.js';
import { MaterialSet } from '../materials.js';

/** Every ruby placed in the movement is counted here; the dial of facts on the page reads it. */
export const jewels = { count: 0 };

export class Layer {
  constructor(name, { stack = 0, cage = 0, label = null } = {}) {
    this.name = name; this.stack = stack; this.cage = cage; this.label = label;
    this.group = new Group(); this.group.name = name;
    this.set = new MaterialSet(name);
  }
  mesh(mesher, material = this.set.metal, parent = this.group, { cast = true, receive = true } = {}) {
    const m = new Mesh(mesher.build ? mesher.build() : mesher, material);
    m.castShadow = cast; m.receiveShadow = receive;
    parent.add(m);
    return m;
  }
}

/**
 * Ruby bearing with a polished oil sink, optionally in a gold chaton.
 * `dir` is the side the sink faces. Metal goes to `metal`, stone to `ruby`.
 */
export function jewel(metal, ruby, at, r, z, dir, { chaton = true, bore = 0.1, count = true } = {}) {
  if (count) jewels.count++;
  const t = r * 0.42, flip = (prof) => (dir > 0 ? prof : prof.map(([a, b]) => [a, -b]).reverse());
  const lift = (prof) => flip(prof).map(([a, b]) => [a, b + z]);
  if (chaton) metal.lathe(lift([[r * 1.42, -t], [r * 1.42, t * 0.25], [r * 1.3, t * 0.55], [r * 1.12, t * 0.55], [r * 1.0, t * 0.2], [r * 1.0, -t]]), { at, color: METAL.gold, fin: FIN.polish, seg: 40 });
  ruby.lathe(lift([[r * 1.0, -t], [r * 1.0, t * 0.12], [r * 0.9, t * 0.34], [r * 0.66, t * 0.3], [r * 0.42, t * 0.02], [r * 0.22, -t * 0.34], [bore * r * 1.2, -t * 0.46], [0, -t * 0.5]]), { at, color: [1, 1, 1], seg: 40 });
}

/** Toothed wheel with rim, spokes and hub, plus optional pinion on the same arbor. */
export function wheel(m, outline, { r, z, color = METAL.gold, spokes = 5, width = 0.42, rim = 0.6, hub = 0.9, bevel = 0.025, top = FIN.circular, offset = 0 }) {
  const holes = spokes ? spokeHoles(hub, r - rim, spokes, width, offset) : [];
  m.plate(shape(outline, holes), z[0], z[1], { color, top, wall: FIN.polish, bevel });
  return m;
}
export const pinion = (m, outline, z, color = METAL.steel) => m.plate(shape(outline), z[0], z[1], { color, top: FIN.polish, wall: FIN.polish, bevel: 0.02 });
export { Mesher, METAL, FIN, shape, spokeHoles, ring };
