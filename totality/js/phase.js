// A small drawing of the Sun and Moon exactly as they stand at one moment.
let uid = 0;
export function phaseSVG(l, r = 12, rotate = 0) {
  const id = 'm' + ++uid, x = (-l.east * r).toFixed(2), y = (-l.north * r).toFixed(2), k = (l.k * r).toFixed(2);
  const total = l.sep < l.k - 1;
  return `<g transform="rotate(${rotate.toFixed(1)})">` + (total
    ? `<circle r="${(r * 1.5).toFixed(1)}" fill="#fff" opacity=".18"/><circle r="${(r * 1.2).toFixed(1)}" fill="#fff"/><circle cx="${x}" cy="${y}" r="${k}" fill="#090a17"/>`
    : `<mask id="${id}"><rect x="-60" y="-60" width="120" height="120" fill="#fff"/><circle cx="${x}" cy="${y}" r="${k}" fill="#000"/></mask><circle r="${r}" fill="#ff8d1f" opacity=".22"/><circle r="${r}" fill="#ff8d1f" mask="url(#${id})"/>`) + '</g>';
}
