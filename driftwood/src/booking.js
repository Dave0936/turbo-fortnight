import { isBooked } from './availability.js';

const $ = id => document.getElementById(id);
const NAMES = { hearth: 'The Hearth & Canopy', shoreline: 'The Shoreline Cut', moss: 'The Moss & Timber' };
const MONTHS_AHEAD = 14;
const now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
const add = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const nights = (a, b) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);
const fmt = d => d.toLocaleDateString('en-CA', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
const key = d => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export function initBooking() {
  const s = { cabin: 'hearth', month: 0, from: null, to: null, mode: 'stay', name: '', email: '' };
  try { Object.assign(s, JSON.parse(sessionStorage.getItem('driftwood') || '{}')); s.from = s.from && new Date(s.from); s.to = s.to && new Date(s.to); if (s.from < today) s.from = s.to = null; } catch { /* storage unavailable */ }
  const save = () => { try { sessionStorage.setItem('driftwood', JSON.stringify(s)); } catch { /* storage unavailable */ } };
  let note = '', focus = null;

  const monthTable = offset => {
    const first = new Date(today.getFullYear(), today.getMonth() + offset, 1), lead = (first.getDay() + 6) % 7;
    const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    let cells = '<td></td>'.repeat(lead);
    for (let i = 1; i <= count; i++) {
      const d = new Date(first.getFullYear(), first.getMonth(), i), past = d < today, booked = !past && isBooked(s.cabin, d);
      const edge = +d === +s.from || +d === +s.to, inside = s.from && s.to && d > s.from && d < s.to;
      // A booked night can still be a checkout morning.
      const checkout = s.from && !s.to && d > s.from && clear(s.from, d);
      const off = past || (booked && !checkout);
      const cls = ['day', booked && 'booked', edge && 'edge', inside && 'in'].filter(Boolean).join(' ');
      if ((lead + i - 1) % 7 === 0 && i > 1) cells += '</tr><tr>';
      cells += `<td><button type="button" class="${cls}" data-d="${key(d)}" tabindex="-1" aria-disabled="${off}" ${edge ? 'aria-pressed="true"' : ''} aria-label="${fmt(d)}${booked ? ', booked' : ''}">${i}</button></td>`;
    }
    return `<table class="month"><caption>${first.toLocaleDateString('en-CA', { month: 'long', year: 'numeric' })}</caption><thead><tr>${['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(x => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody><tr>${cells}</tr></tbody></table>`;
  };
  const clear = (a, b) => { for (let d = a; d < b; d = add(d, 1)) if (isBooked(s.cabin, d)) return false; return true; };
  const free = offset => {
    const f = new Date(today.getFullYear(), today.getMonth() + offset, 1);
    for (let d = f; d.getMonth() === f.getMonth(); d = add(d, 1)) if (d >= today && !isBooked(s.cabin, d)) return true;
    return false;
  };

  const draw = () => {
    $('cal-months').innerHTML = monthTable(s.month) + monthTable(s.month + 1);
    $('cal-prev').disabled = s.month === 0; $('cal-next').disabled = s.month >= MONTHS_AHEAD;
    const tab = (focus && document.querySelector(`[data-d="${focus}"]`)) || document.querySelector('.day.edge') || document.querySelector('.day[aria-disabled=false]') || document.querySelector('.day');
    tab.tabIndex = 0; if (focus) tab.focus({ preventScroll: true });
    const n = s.from && s.to ? nights(s.from, s.to) : 0;
    $('sum').textContent = note || (n ? `${NAMES[s.cabin]}, ${fmt(s.from)} to ${fmt(s.to)}. ${n} night${n > 1 ? 's' : ''}.`
      : s.from ? `Arriving ${fmt(s.from)}. Now choose your checkout day.`
      : free(s.month) ? 'Choose your first night.' : `${NAMES[s.cabin]} is full this month. Try another month, or join the waitlist.`);
    $('secure').disabled = !n; document.querySelector(`input[value=${s.cabin}]`).checked = true; save();
  };
  const reset = () => { $('form').hidden = $('done').hidden = true; };
  const choose = d => {
    note = '';
    if (!s.from || s.to || d <= s.from) { if (isBooked(s.cabin, d)) return; s.from = d; s.to = null; }
    else if (clear(s.from, d)) s.to = d;
    // Start again from the picked day, so a later first night is never out of reach.
    else { s.from = d; note = `A booked night falls in between, so your stay now starts ${fmt(d)}. Choose your checkout day.`; }
    reset(); draw();
  };
  const parse = el => new Date(...el.dataset.d.split('-').map(Number));

  $('cal-months').addEventListener('click', e => { const b = e.target.closest('.day'); if (!b || b.getAttribute('aria-disabled') === 'true') return; focus = b.dataset.d; choose(parse(b)); });
  $('cal-months').addEventListener('keydown', e => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key], b = e.target.closest('.day');
    if (!step || !b) return; e.preventDefault();
    const d = add(parse(b), step); if (d < today) return;
    const m = (d.getFullYear() - today.getFullYear()) * 12 + d.getMonth() - today.getMonth(), shown = getComputedStyle($('cal-months')).gridTemplateColumns.split(' ').length;
    if (m > MONTHS_AHEAD) return;
    focus = key(d); if (m < s.month) s.month = m; else if (m >= s.month + shown) s.month = m - shown + 1; draw();
  });
  const page = n => { focus = null; note = ''; s.month = Math.max(0, Math.min(MONTHS_AHEAD, s.month + n)); draw(); };
  $('cal-prev').onclick = () => page(-1); $('cal-next').onclick = () => page(1);
  const setCabin = c => { if (c === s.cabin) return; focus = null; note = ''; s.cabin = c; if (s.from && (isBooked(c, s.from) || (s.to && !clear(s.from, s.to)))) { s.from = s.to = null; note = `Those dates are taken at ${NAMES[c]}. Choose a new first night.`; } reset(); draw(); };
  document.querySelectorAll('input[name=cabin]').forEach(i => i.addEventListener('change', () => setCabin(i.value)));

  const open = mode => {
    focus = null; s.mode = mode; $('done').hidden = true; $('form').hidden = false; $('err').textContent = '';
    $('form-title').textContent = mode === 'stay' ? 'Who is the stay for?' : `Hear first when 2027 nights open at ${NAMES[s.cabin]}.`;
    $('form-go').textContent = mode === 'stay' ? 'Send request' : 'Join the waitlist'; $('f-name').focus();
  };
  $('secure').onclick = () => open('stay'); $('waitlist').onclick = () => open('wait');
  // A half-typed form survives a reload in this tab.
  for (const f of ['name', 'email']) { $(`f-${f}`).value = s[f]; $(`f-${f}`).addEventListener('input', e => { s[f] = e.target.value; save(); }); }
  $('form').addEventListener('submit', e => {
    e.preventDefault(); const name = $('f-name'), mail = $('f-email');
    const badName = !name.value.trim(), badMail = !/^\S+@\S+\.\S{2,}$/.test(mail.value.trim());
    name.setAttribute('aria-invalid', badName); mail.setAttribute('aria-invalid', badMail);
    $('err').textContent = badName ? 'Add your name.' : badMail ? 'Check the email address. It should look like name@example.com.' : '';
    if (badName || badMail) return (badName ? name : mail).focus();
    // Connect the real reservation or mailing list endpoint here.
    $('form').hidden = true; $('done').hidden = false;
    $('done').textContent = s.mode === 'stay' ? `This is where ${name.value.trim()} would get a confirmation for ${NAMES[s.cabin]}. Nothing has been sent, because this preview has no booking system connected.`
      : `This is where ${name.value.trim()} would join the 2027 waitlist for ${NAMES[s.cabin]}. Nothing has been sent, because this preview has no mailing list connected.`;
    e.target.reset(); s.name = s.email = ''; save();
  });
  draw();
  return { setCabin };
}
