import { EDITIONS, ORDER_ENDPOINT } from '../data.js'
import { reduced } from './env.js'

const KEY = 'rever-void-coupon'
const $ = id => document.getElementById(id)

export function order(visit) {
  const form = $('order-form'), el = form.elements, docket = $('docket'), stub = document.querySelector('.c2'), badge = document.querySelector('.count')
  const picked = () => EDITIONS.filter(e => $('item-' + e.id).checked)
  const about = () => el.about.value

  const sync = () => {
    const isOrder = about() === 'order', p = picked()
    $('f-items').hidden = $('f-items').disabled = !isOrder
    $('f-size').hidden = !isOrder || !p.some(e => e.sized)
    $('f-note').hidden = isOrder
    badge.hidden = !p.length; badge.textContent = p.length || ''; badge.setAttribute('aria-label', `, ${p.length} ticked`)
    for (const b of document.querySelectorAll('[data-add]')) { const on = p.some(e => e.id === b.dataset.add); b.dataset.label ||= b.textContent; b.textContent = on ? 'Ticked on the coupon' : b.dataset.label; b.setAttribute('aria-pressed', on) }
    try { localStorage.setItem(KEY, JSON.stringify({ items: p.map(e => e.id), about: about(), size: $('size').value, note: $('note').value, name: $('name').value, email: $('email').value, desk: el.desk.value })) } catch {}
  }
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '{}')
    for (const id of s.items || []) if ($('item-' + id)) $('item-' + id).checked = true
    for (const k of ['size', 'note', 'name', 'email']) if (s[k]) $(k).value = s[k]
    for (const k of ['about', 'desk']) if (s[k]) el[k].value = s[k]
  } catch {}

  for (const b of document.querySelectorAll('[data-add]')) b.addEventListener('click', () => { const i = $('item-' + b.dataset.add); i.checked = !i.checked; sync() })
  for (const b of document.querySelectorAll('[data-about]')) b.addEventListener('click', () => { el.about.value = b.dataset.about; back(); sync(); visit('#order'); $('note').focus({ preventScroll: true }) })
  document.addEventListener('input', e => {
    if (e.target.form !== form) return
    sync()
    // A complaint goes away as soon as it is dealt with.
    if (picked().length || about() !== 'order') flag(null, 'e-items', false)
    if ($('name').value.trim()) flag($('name'), 'e-name', false)
    if ($('email').value.trim() && $('email').validity.valid) flag($('email'), 'e-email', false)
  })

  const flag = (field, err, bad) => { $(err).hidden = !bad; if (field) { field.setAttribute('aria-invalid', bad); if (bad) field.setAttribute('aria-describedby', err); else field.removeAttribute('aria-describedby') } return bad }
  const back = () => { stub.hidden = false; docket.hidden = true }

  form.addEventListener('submit', async e => {
    e.preventDefault()
    const isOrder = about() === 'order', p = picked()
    const bad = [
      flag(null, 'e-items', isOrder && !p.length) && $('item-issue'),
      flag($('name'), 'e-name', !$('name').value.trim()) && $('name'),
      flag($('email'), 'e-email', !$('email').value.trim() || !$('email').validity.valid) && $('email')
    ].filter(Boolean)
    if (bad.length) return bad[0].focus()

    const lines = [{ order: 'Order', stock: 'Stocking the zines', press: 'Press' }[about()], '']
    if (isOrder) lines.push(...p.map(i => i.name + (i.sized ? `, size ${$('size').value}` : '')))
    else if ($('note').value.trim()) lines.push($('note').value.trim())
    lines.push('', $('name').value.trim(), $('email').value.trim(), `${el.desk.value} desk`)
    $('docket-text').textContent = lines.join('\n')

    let msg = 'Written up, but not sent: this page has no mailbox connected yet. Copy the coupon to keep it.'
    if (ORDER_ENDPOINT) {
      try {
        const r = await fetch(ORDER_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ about: about(), items: p.map(i => i.id), size: $('size').value, note: $('note').value, name: $('name').value, email: $('email').value, desk: el.desk.value }) })
        if (!r.ok) throw 0
        msg = 'Sent. We have your coupon.'
      } catch { msg = 'That did not send. Check your connection and try again, or copy the coupon.' }
    }
    if (!reduced()) {
      stub.style.zIndex = 1 // the torn piece falls in front of the sheet
      await stub.animate([{ transform: 'none' }, { transform: 'translateY(2%) rotate(3deg)', offset: .3 }, { transform: 'translate(6%,130%) rotate(11deg)' }], { duration: 520, easing: 'cubic-bezier(.6,0,.9,.6)' }).finished
      stub.style.zIndex = ''; stub.hidden = true; docket.hidden = false
      docket.animate([{ transform: 'translateY(-110%) rotate(-5deg)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.16,1,.3,1)' })
    } else { stub.hidden = true; docket.hidden = false }
    $('docket-status').textContent = msg; docket.focus({ preventScroll: true })
  })
  $('docket-edit').addEventListener('click', () => { back(); $('name').focus({ preventScroll: true }) })
  $('docket-copy').addEventListener('click', async e => {
    const b = e.currentTarget
    try { await navigator.clipboard.writeText('REVER // VOID\n' + $('docket-text').textContent); b.textContent = 'Copied' } catch {
      const r = document.createRange(); r.selectNodeContents($('docket-text')); getSelection().removeAllRanges(); getSelection().addRange(r); b.textContent = 'Selected, now copy'
    }
    setTimeout(() => { b.textContent = 'Copy the coupon' }, 1800)
  })
  sync()
}
