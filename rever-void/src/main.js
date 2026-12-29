import { reduced } from './modules/env.js'
import { tapes } from './modules/tape.js'
import { title } from './modules/title.js'
import { scan } from './modules/scan.js'
import { book } from './modules/book.js'
import { sheet } from './modules/sheet.js'
import { plates } from './modules/plate.js'
import { deck } from './modules/deck.js'
import { order } from './modules/order.js'

// Each part is independent: if one fails the page still reads.
for (const start of [tapes, title, scan, book, sheet, plates, deck, order]) {
  try { start({ reduced }) } catch (err) { console.error(start.name, err) }
}
