import { clock, minSec, percent, local } from './eclipse.js';
import { LUXOR } from './stage.js';

// 1600 x 2263: prints at A3.
export async function poster(stage, place, c) {
  const W = 1600, H = 2263, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  await Promise.all(['200 100px Jost', '500 40px Jost', '700 100px Jost', '500 60px "Reem Kufi"'].map(f => document.fonts.load(f, f.includes('Reem') ? 'كسوف' : 'A').catch(() => {})));
  g.fillStyle = '#090a17'; g.fillRect(0, 0, W, H);
  const cy = 800;
  if (c.total && stage) {
    const im = stage.still({ T: LUXOR.max, R: .44, cx: 0, cy: 0, wide: 0, ground: 0, time: 3, earth: .9, still: true }, W, W);
    g.drawImage(im, 0, cy - W / 2);
    for (const [y, a, b] of [[cy - W / 2, 1, 0], [cy + W / 2 - 420, 0, 1]]) { const f = g.createLinearGradient(0, y, 0, y + 420); f.addColorStop(0, `rgba(9,10,23,${a})`); f.addColorStop(1, `rgba(9,10,23,${b})`); g.fillStyle = f; g.fillRect(0, y, W, 420); }
  } else if (c.seen) {
    const l = local(place.lat, place.lon, c.max), r = 400;
    g.save(); g.translate(W / 2, cy); g.rotate(c.sun.q); g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = '#ff8d1f'; g.fill();
    g.fillStyle = '#090a17'; g.beginPath(); g.arc(-l.east * r, -l.north * r, l.k * r, 0, 7); g.fill(); g.restore();
  }
  g.fillStyle = '#f3f5fc'; g.textBaseline = 'alphabetic';
  const fit = (t, w, size, weight, fam = 'Jost') => { do { g.font = `${weight} ${size}px ${fam}, sans-serif`; size -= 4; } while (g.measureText(t).width > w && size > 20); };
  g.font = '500 40px Jost, sans-serif'; g.fillText('2 August 2027', 100, 136);
  const right = c.total ? 'Total eclipse of the Sun' : 'Partial eclipse of the Sun'; g.fillText(right, W - 100 - g.measureText(right).width, 136);
  const ar = place.arabic; if (ar) { g.font = '500 76px "Reem Kufi", sans-serif'; g.direction = 'rtl'; g.textAlign = 'right'; g.fillText(ar, W - 100, 1690); g.direction = 'ltr'; g.textAlign = 'left'; }
  fit(place.name, ar ? 1050 : 1400, 180, 700); g.fillText(place.name, 92, 1690);
  const big = c.total ? minSec(c.seconds).text : c.seen ? `${percent(c.covered)}% covered` : 'Below the horizon';
  fit(big, 1400, 236, 200); g.fillText(big, 90, 1905);
  if (c.seen) {
    const rows = [['First bite', c.c1], ['Totality begins', c.c2], ['Deepest', c.max], ['Totality ends', c.c3], ['Last bite', c.c4]].filter(r => r[1] !== null && (c.total || !/Tot/.test(r[0])));
    g.fillStyle = '#ff4066'; g.fillRect(100, 1968, 1400, 5);
    rows.forEach(([n, t], i) => { const x = 100 + i * 1400 / rows.length; g.fillStyle = '#f3f5fc'; g.font = '500 48px Jost, sans-serif'; g.fillText(clock(t, place.zone), x, 2050); g.fillStyle = '#aab0ce'; g.font = '400 31px Jost, sans-serif'; g.fillText(n, x, 2094); });
    g.font = '400 27px Jost, sans-serif'; g.fillText(`Times in ${place.zoneName}. ${Math.abs(place.lat).toFixed(2)}° ${place.lat < 0 ? 'S' : 'N'}, ${Math.abs(place.lon).toFixed(2)}° ${place.lon < 0 ? 'W' : 'E'}. The shape of the corona is imagined.`.replace(c.total ? '' : ' The shape of the corona is imagined.', ''), 100, 2176);
  }
  return new Promise(r => cv.toBlob(r, 'image/png'));
}
