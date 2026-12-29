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
  try { Object.assign(s, JSON.parse(sessionStorage.getItem('driftwood-boards') || '{}')); s.from = s.from && new Date(s.from); s.to = s.to && new Date(s.to); if (s.from < today) s.from = s.to = null; } catch { /* storage unavailable */ }
  const save = () => { try { sessionStorage.setItem('driftwood-boards', JSON.stringify(s)); } catch { /* storage unavailable */ } };
  let note = '', focus = null;

  const NIGHTS = 35;
  const firstOf = offset => offset ? new Date(today.getFullYear(), today.getMonth() + offset, 1) : today;
  const month = (d, y) => d.toLocaleDateString('en-CA', { month: 'long', ...(y && { year: 'numeric' }) });
  // One board per night. The row starts today, or on the first of a later month.
  const boards = offset => Array.from({ length: NIGHTS }, (_, i) => {
    const d = add(firstOf(offset), i), booked = isBooked(s.cabin, d), edge = +d === +s.from || +d === +s.to, inside = s.from && s.to && d > s.from && d < s.to;
    // A booked night can still be a checkout morning.
    const checkout = s.from && !s.to && d > s.from && clear(s.from, d), off = booked && !checkout && !edge;
    const y = -[0, 9, 3, 12, 5, 1, 10][(d.getDate() * 5 + d.getMonth()) % 7];
    return `<button type="button" class="night${edge ? ' edge' : ''}${inside ? ' in' : ''}" style="--y:${y}px" data-d="${key(d)}" tabindex="-1" aria-disabled="${off}" ${edge ? 'aria-pressed="true"' : ''} aria-label="${fmt(d)}${booked ? ', booked' : ''}"><small>${'SMTWTFS'[d.getDay()]}</small>${d.getDate() === 1 || !i ? `<em>${month(d)}</em>` : ''}<span>${d.getDate()}</span></button>`;
  }).join('');
  const clear = (a, b) => { for (let d = a; d < b; d = add(d, 1)) if (isBooked(s.cabin, d)) return false; return true; };
  const free = offset => { for (let i = 0; i < NIGHTS; i++) if (!isBooked(s.cabin, add(firstOf(offset), i))) return true; return false; };

  const draw = () => {
    const fence = $('fence'), x = fence.scrollLeft, a = firstOf(s.month), b = add(a, NIGHTS - 1); fence.innerHTML = boards(s.month); fence.scrollLeft = x;
    $('cal-title').textContent = a.getFullYear() === b.getFullYear() ? `${month(a)} to ${month(b, 1)}` : `${month(a, 1)} to ${month(b, 1)}`;
    $('cal-prev').disabled = s.month === 0; $('cal-next').disabled = s.month >= MONTHS_AHEAD;
    const tab = (focus && document.querySelector(`[data-d="${focus}"]`)) || document.querySelector('.night.edge') || document.querySelector('.night[aria-disabled=false]') || document.querySelector('.night');
    tab.tabIndex = 0; if (focus) { tab.focus({ preventScroll: true }); const l = tab.offsetLeft - fence.offsetLeft, w = fence.clientWidth; if (l < fence.scrollLeft + 20 || l > fence.scrollLeft + w - 70) fence.scrollLeft = l - w / 2; }
    const n = s.from && s.to ? nights(s.from, s.to) : 0;
    $('sum').textContent = note || (n ? `${NAMES[s.cabin]}, ${fmt(s.from)} to ${fmt(s.to)}. ${n} night${n > 1 ? 's' : ''}.`
      : s.from ? `Arriving ${fmt(s.from)}. Now choose your checkout day.`
      : free(s.month) ? 'Choose your first night.' : `${NAMES[s.cabin]} is full on these dates. Try a later month, or join the waitlist.`);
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

  $('fence').addEventListener('click', e => { const b = e.target.closest('.night'); if (!b || b.getAttribute('aria-disabled') === 'true') return; focus = b.dataset.d; choose(parse(b)); });
  $('fence').addEventListener('keydown', e => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key], b = e.target.closest('.night');
    if (!step || !b) return; e.preventDefault();
    const d = add(parse(b), step); if (d < today) return;
    const first = firstOf(s.month), last = add(first, NIGHTS - 1), m = (d.getFullYear() - today.getFullYear()) * 12 + d.getMonth() - today.getMonth();
    if (m > MONTHS_AHEAD) return;
    focus = key(d); if (d < first || d > last) s.month = m; draw();
  });
  // Lift the nights you would be booking before you commit to a checkout day.
  const preview = e => { const b = e.target.closest?.('.night'), to = b && parse(b), on = s.from && !s.to && to > s.from && clear(s.from, to);
    for (const n of $('fence').children) { const d = parse(n); n.classList.toggle('maybe', !!on && d > s.from && d <= to); } };
  $('fence').addEventListener('pointerover', preview); $('fence').addEventListener('focusin', preview); $('fence').addEventListener('pointerleave', () => preview({ target: document.body }));
  const page = n => { focus = null; note = ''; s.month = Math.max(0, Math.min(MONTHS_AHEAD, s.month + n)); $('fence').scrollLeft = 0; draw(); };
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
