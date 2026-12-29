import { EDITIONS, ORDER_ENDPOINT } from '../data.js'

const KEY = 'rever-void-order'
const $ = id => document.getElementById(id)

export function order() {
  const dlg = $('order'), form = $('order-form'), docket = $('docket'), badge = document.querySelector('.count')
  $('items').append(...EDITIONS.map(e => {
    const l = document.createElement('label'), i = document.createElement('input'), s = document.createElement('span')
    i.type = 'checkbox'; i.name = 'item'; i.value = e.id; i.id = 'item-' + e.id; s.textContent = e.name; l.append(i, s); return l
  }))
  const picked = () => EDITIONS.filter(e => $('item-' + e.id).checked)
  const about = () => form.elements.about.value

  const sync = () => {
    const isOrder = about() === 'order', p = picked()
    $('f-items').hidden = !isOrder; $('f-items').disabled = !isOrder
    $('f-size').hidden = !isOrder || !p.some(e => e.sized)
    $('f-note').hidden = isOrder
    badge.hidden = !p.length; badge.textContent = p.length || ''
    for (const b of document.querySelectorAll('[data-add]')) { const on = p.some(e => e.id === b.dataset.add); b.dataset.label ||= b.textContent; b.textContent = on ? 'On the order form' : b.dataset.label }
    try { localStorage.setItem(KEY, JSON.stringify({ items: p.map(e => e.id), about: about(), size: $('size').value, note: $('note').value, name: $('name').value, email: $('email').value, desk: form.elements.desk.value })) } catch {}
  }
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '{}')
    for (const id of s.items || []) if ($('item-' + id)) $('item-' + id).checked = true
    for (const k of ['size', 'note', 'name', 'email']) if (s[k]) $(k).value = s[k]
    for (const k of ['about', 'desk']) if (s[k]) form.elements[k].value = s[k]
  } catch {}

  const show = done => { form.hidden = done; docket.hidden = !done }
  const open = kind => {
    if (kind) form.elements.about.value = kind
    show(false); sync(); if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0
  }
  for (const b of document.querySelectorAll('[data-order]')) b.addEventListener('click', () => open(b.dataset.order || 'order'))
  for (const b of document.querySelectorAll('[data-add]')) b.addEventListener('click', () => { $('item-' + b.dataset.add).checked = true; open('order') })
  for (const b of dlg.querySelectorAll('[data-close]')) b.addEventListener('click', () => dlg.close())
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close() })
  form.addEventListener('input', sync)

  const flag = (field, err, bad) => { $(err).hidden = !bad; if (field) { field.setAttribute('aria-invalid', bad); if (bad) field.setAttribute('aria-describedby', err); else field.removeAttribute('aria-describedby') } return bad }
  form.addEventListener('submit', async e => {
    e.preventDefault()
    const isOrder = about() === 'order', p = picked()
    const bad = [
      flag(null, 'e-items', isOrder && !p.length) && $('item-issue'),
      flag($('name'), 'e-name', !$('name').value.trim()) && $('name'),
      flag($('email'), 'e-email', !$('email').value.trim() || !$('email').validity.valid) && $('email')
    ].filter(Boolean)
    if (bad.length) return bad[0].focus()

    const lines = ['REVER // VOID', { order: 'Order', stock: 'Stocking the zines', press: 'Press' }[about()], '']
    if (isOrder) lines.push(...p.map(i => i.name + (i.sized ? `, size ${$('size').value}` : '')))
    else if ($('note').value.trim()) lines.push($('note').value.trim())
    lines.push('', $('name').value.trim(), $('email').value.trim(), `Desk: ${form.elements.desk.value}`)
    $('docket-text').textContent = lines.join('\n')

    let msg = 'Written up, but not sent: this page has no mailbox connected yet. Copy the docket to keep it.'
    if (ORDER_ENDPOINT) {
      try {
        const r = await fetch(ORDER_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ about: about(), items: p.map(i => i.id), size: $('size').value, note: $('note').value, name: $('name').value, email: $('email').value, desk: form.elements.desk.value }) })
        if (!r.ok) throw 0
        msg = 'Sent. We have your docket.'
      } catch { msg = 'That did not send. Check your connection and try again, or copy the docket.' }
    }
    show(true); $('docket-status').textContent = msg; dlg.scrollTop = 0; docket.focus()
  })
  $('docket-edit').addEventListener('click', () => { show(false); $('name').focus() })
  $('docket-copy').addEventListener('click', async e => {
    const b = e.currentTarget
    try { await navigator.clipboard.writeText($('docket-text').textContent); b.textContent = 'Copied' } catch {
      const r = document.createRange(); r.selectNodeContents($('docket-text')); getSelection().removeAllRanges(); getSelection().addRange(r); b.textContent = 'Selected, now copy'
    }
    setTimeout(() => { b.textContent = 'Copy the docket' }, 1800)
  })
  sync()
}
