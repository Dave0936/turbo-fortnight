import { ECLIPSES } from './data.js';
import { minSec } from './eclipse.js';

const el = (tag, attrs, text) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text) e.textContent = text; return e; };
const when = d => new Date(d + 'T12:00:00Z');
const day = d => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(when(d));
const land = l => l.length ? l.join(', ') : 'Open ocean';

export function chart(root, table, tip) {
  table.tBodies[0].append(...ECLIPSES.map(([d, s, l]) => {
    const tr = document.createElement('tr');
    for (const v of [day(d), minSec(s).text, land(l)]) { const td = document.createElement('td'); td.textContent = v; tr.append(td); }
    return tr;
  }));
  const show = (g, [d, s, l]) => {
    tip.replaceChildren(Object.assign(document.createElement('b'), { textContent: minSec(s).text }), day(d), document.createElement('br'), land(l));
    tip.hidden = false;
    const r = g.querySelector('.bar').getBoundingClientRect(), t = tip.getBoundingClientRect();
    tip.style.left = Math.max(10, Math.min(innerWidth - t.width - 10, r.left + r.width / 2 - t.width / 2)) + 'px';
    tip.style.top = (r.top - t.height - 12 > 70 ? r.top - t.height - 12 : r.top + 14) + 'px';
  };
  const hide = () => { tip.hidden = true; };
  let drawn = 0;
  const draw = () => {
    const W = root.clientWidth; if (!W || W === drawn) return; drawn = W;
    const small = W < 620, H = small ? 330 : 470, top = 44, base = H - 34, y0 = 2027, y1 = 2115;
    const x = d => { const t = when(d); return 6 + (t.getUTCFullYear() + t.getUTCMonth() / 12 - y0) / (y1 - y0) * (W - (small ? 44 : 64)); };
    const y = s => base - s / 420 * (base - top), bw = Math.max(3, Math.min(10, W / 88 * .62));
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': 'Bar chart of total eclipse durations. 2027 lasts 6 min 23 s and is not exceeded until 2114, at 6 min 32 s.' });
    for (let m = 0; m <= 6; m += 2) svg.append(el('line', { class: 'grid', x1: 0, x2: W, y1: y(m * 60), y2: y(m * 60) }), el('text', { x: W, y: y(m * 60) - 6, 'text-anchor': 'end' }, m ? `${m} min` : ''));
    for (let yr = small ? 2030 : 2030; yr <= 2110; yr += small ? 20 : 10) svg.append(el('text', { x: x(yr + '-01-01'), y: H - 8, 'text-anchor': 'middle' }, yr));
    const first = ECLIPSES[0], last = ECLIPSES.find(e => e[1] > first[1]);
    ECLIPSES.forEach(e => {
      const g = el('g', { class: e === first ? 'hot' : e === last ? 'last' : '', tabindex: 0, role: 'img', 'aria-label': `${day(e[0])}, ${minSec(e[1]).text}, ${land(e[2])}` });
      const X = x(e[0]), Y = y(e[1]), r = Math.min(4, bw / 2);
      g.append(el('rect', { x: X - Math.max(bw, 9) / 2 - 1, y: top - 20, width: Math.max(bw, 9) + 2, height: base - top + 20, fill: 'transparent' }),
        el('path', { class: 'bar', d: `M${X - bw / 2} ${base}V${Y + r}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}V${base}z` }));
      g.addEventListener('pointerenter', () => show(g, e)); g.addEventListener('pointerleave', hide);
      g.addEventListener('focus', () => show(g, e)); g.addEventListener('blur', hide);
      svg.append(g);
    });
    svg.append(el('line', { class: 'ref', x1: x(first[0]) + bw, x2: x(last[0]) - bw, y1: y(first[1]), y2: y(first[1]) }),
      el('text', { class: 'k', x: 0, y: y(first[1]) - 14 }, `2027: ${minSec(first[1]).text}`),
      el('text', { class: 'k', x: x(last[0]) + bw / 2, y: y(last[1]) - 12, 'text-anchor': 'end' }, small ? '2114' : `2114: ${minSec(last[1]).text}`));
    root.replaceChildren(svg);
  };
  const ro = new ResizeObserver(draw); ro.observe(root); draw();
  addEventListener('scroll', hide, { passive: true });
}
