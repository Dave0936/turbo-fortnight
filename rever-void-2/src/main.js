import { reduced } from './modules/env.js'
import { strip } from './modules/strip.js'
import { column } from './modules/column.js'
import { deck } from './modules/deck.js'
import { order } from './modules/order.js'

// Three ways to hold the sheet: folded (roomy windows), hanging (narrow ones), or flat when motion is unwelcome.
const wide = matchMedia('(min-width: 1001px) and (min-height: 620px) and (min-aspect-ratio: 5/4)')
const slim = matchMedia('(max-width: 1000px)'), calm = matchMedia('(prefers-reduced-motion: reduce)')
let view = null, kind = ''
const hold = () => {
  const want = reduced() ? '' : wide.matches ? 'strip' : slim.matches ? 'column' : ''
  if (want === kind) return
  view?.remove(); kind = want
  view = want === 'strip' ? strip() : want === 'column' ? column() : null
}
hold()
for (const m of [wide, slim, calm]) m.addEventListener('change', hold)
deck(l => view?.noise(l))
order(hash => { if (!view?.visit?.(hash)) document.querySelector(hash).scrollIntoView() })
