// Edition sizes and dispatch days are PLACEHOLDERS: the brief asks for them but gives no figures.
export const EDITIONS = [
  { id: 'issue', name: 'Issue 04, with marker supplement and stickers', short: 'Issue 04 + supplement + stickers', copies: 300, href: '#zines' },
  { id: 'hoodie', name: 'VOID // REVER deconstructed hoodie', short: 'Deconstructed hoodie', copies: 60, href: '#garments', sized: true },
  { id: 'knit', name: 'Crouched knit and trouser', short: 'Knit and trouser', copies: 40, href: '#garments', sized: true },
  { id: 'duo', name: 'Uniform shirt and tie', short: 'Uniform shirt and tie', copies: 40, href: '#garments', sized: true }
]
export const WINDOWS = [
  ['Tokyo', 'Asia, Oceania', 'Monday'],
  ['Berlin', 'Europe', 'Wednesday'],
  ['London', 'UK, Americas', 'Friday']
]
// Set this to a form endpoint to send orders. While empty, the form writes a docket and says it was not sent.
export const ORDER_ENDPOINT = ''
