/**
 * The sheet is printed in one continuous change of ink, the way banknotes are:
 * each stop is the colour at the left and right edge where one panel meets the next.
 */
const stops = [
  ['#00876c', '#0f6fc0'], // top of the page
  ['#0a7fa0', '#2260c8'],
  ['#1766bd', '#008a6a'],
  ['#008463', '#7a8a00'],
  ['#b97a00', '#d9541a'],
  ['#d94a2b', '#c9305f'],
  ['#c42c5c', '#dd6612'],
  ['#dd6612', '#b58400'],
  ['#b58400', '#1d8a4c'],
  ['#1d8a4c', '#007f98'],
  ['#ff8457', '#c4ec62'], // the dark panels, lit
  ['#c4ec62', '#4fdcc0'],
  ['#4fdcc0', '#ff8457'],
  ['#c42c5c', '#0f6fc0'], // commission
  ['#0f6fc0', '#00876c'],
  ['#00876c', '#0f6fc0'],
];
export const between = (a: number, b = a + 1) => [...stops[a], ...stops[b]].join(' ');
