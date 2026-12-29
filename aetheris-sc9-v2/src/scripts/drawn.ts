import { glyph } from './glyph';

/** Redraws a letter whenever its box changes, whatever changed it: scroll, hover or a CSS transition. */
const strokes = new WeakMap<Element, number>();
const boxes = new ResizeObserver((entries) => {
  for (const { target, contentRect: { width: w, height: h } } of entries) draw(target as SVGSVGElement, w, h);
});

function draw(svg: SVGSVGElement, w: number, h: number) {
  if (w < 1 || h < 1) return;
  const path = svg.firstElementChild as SVGPathElement;
  const full = strokes.get(svg) ?? 28;
  const s = Math.min(full, h * 0.24, /[.,]/.test(svg.dataset.ch!) ? full : w * 0.42);
  path.style.strokeWidth = s === full ? '' : `${s}px`;
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  path.setAttribute('d', glyph(svg.dataset.ch!, w, h, s));
}

const measure = (svg: SVGSVGElement) => {
  const p = svg.firstElementChild as SVGPathElement;
  const set = p.style.strokeWidth; p.style.strokeWidth = '';
  strokes.set(svg, parseFloat(getComputedStyle(p).strokeWidth)); p.style.strokeWidth = set;
};
const all = () => document.querySelectorAll<SVGSVGElement>('svg[data-ch]');

export function watch(svg: SVGSVGElement) { measure(svg); boxes.observe(svg); }

export function start() {
  all().forEach(watch);
  let width = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth === width) return;
    width = innerWidth;
    all().forEach((s) => { measure(s); boxes.unobserve(s); boxes.observe(s); });
  });
}

/** Changes the text of a drawn word, reusing the letters it already has. */
export function write(word: HTMLElement, text: string) {
  if (word.dataset.text === text) return;
  word.dataset.text = text;
  const have = [...word.querySelectorAll<SVGSVGElement>('svg[data-ch]')];
  [...text].forEach((ch, i) => {
    let svg = have[i];
    if (!svg) { svg = have[0].cloneNode(true) as SVGSVGElement; word.append(svg); svg.dataset.ch = ch; watch(svg); }
    svg.classList.toggle('pt', /[.,]/.test(ch));
    if (svg.dataset.ch !== ch) { svg.dataset.ch = ch; draw(svg, svg.clientWidth, svg.clientHeight); }
  });
  have.slice(text.length).forEach((s) => { boxes.unobserve(s); s.remove(); });
}
