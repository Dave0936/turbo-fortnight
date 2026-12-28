// SAMPLE DATA. Replace isBooked() with a lookup against the real reservation
// system; the calendar only needs a yes or no for each cabin and night.
const SEED = { hearth: 11, shoreline: 29, moss: 47 };
const DAY = 864e5;

export function isBooked(cabin, date) {
  const m = date.getMonth(), y = date.getFullYear();
  if (cabin === 'hearth' && y === 2027 && (m === 6 || m === 7)) return true; // full summer, to show the waitlist
  const n = Math.round(Date.UTC(y, m, date.getDate()) / DAY), week = Math.floor(n / 7);
  const h = Math.abs(Math.sin((week + 1) * 12.9898 + SEED[cabin] * 78.233) * 43758.5453) % 1;
  if (h > .52) return false;
  const start = Math.floor(h * 13) % 5, len = 2 + Math.floor(h * 97) % 3, d = n % 7;
  return d >= start && d < start + len;
}
