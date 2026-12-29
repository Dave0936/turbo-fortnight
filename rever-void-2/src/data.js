// Edition sizes and dispatch days are PLACEHOLDERS: the brief asks for them but gives no figures.
export const EDITIONS = [
  { id: 'issue', name: 'Issue 04, marker supplement and stickers', short: 'Issue 04, supplement, stickers', copies: 300, href: '#zines' },
  { id: 'hoodie', name: 'VOID // REVER deconstructed hoodie', short: 'Deconstructed hoodie', copies: 60, href: '#garments', sized: true },
  { id: 'knit', name: 'Crouched knit and trouser', short: 'Knit and trouser', copies: 40, href: '#knit', sized: true },
  { id: 'duo', name: 'Uniform shirt and tie', short: 'Uniform shirt and tie', copies: 40, href: '#uniform', sized: true }
]
export const WINDOWS = [
  ['Tokyo', 'Asia, Oceania', 'Monday'],
  ['Berlin', 'Europe', 'Wednesday'],
  ['London', 'UK, Americas', 'Friday']
]
export const INDEX = [
  ['The print lab', '#lab'], ['Issue 04', '#zines'], ['Marker supplement', '#supplement'], ['Drop 04 garments', '#garments'],
  ['Noise tapes', '#sound'], ['Dispatch and editions', '#dispatch'], ['Order coupon', '#order']
]
// Set this to a form endpoint to send orders. While empty, the coupon is written up and says it was not sent.
export const ORDER_ENDPOINT = ''

// The 12 supplied photographs: [file, width, height, alt]
export const PHOTOS = {
  group: ['watermarked_img_13761433580701150300', 1344, 756, 'Black and white fisheye flash photograph of the collective, nine people in black standing and crouching around loose zine pages on a concrete studio floor.'],
  portrait: ['watermarked_img_14621281305983819461', 864, 1152, 'High-contrast black and white close-up portrait, hair slicked back, looking straight into the lens.'],
  issue: ['image_3cad59', 864, 1152, 'Issue 04 cover: heavy black type reading Hello, Nothing is rever, Forever, Anything is bye, For bye, over torn orange paper and drawn faces.'],
  marker: ['image_3ca9fc', 864, 1152, 'Marker supplement sheet: the word Marker ringed in lime, black arrows pointing at it from every side, scribbled notes in the margins.'],
  workshop: ['watermarked_img_5779965339176078691', 1344, 756, 'The basement workshop: a risograph machine, screen-printing press and long wooden drying tables covered in fresh prints, five people working, walls taped with proofs.'],
  hoodie: ['watermarked_img_6491852421710475851', 864, 1152, 'Hands holding up a black hoodie with VOID // REVER in cracked white print, overlocked seams showing on the outside, and raw canvas patches fixed with safety pins.'],
  knit: ['image_3cb120', 864, 1152, 'Model crouched on a concrete floor in an oversized dark knit pullover, dark wool trousers, white socks and black lace-up shoes, arms folded over the knees.'],
  duo: ['image_3cae13', 864, 1152, 'Two models in wraparound sunglasses, loose white shirts and black ties, shot from above through a fisheye lens. The nearer one has a row of pens in the shirt pocket.'],
  stairs: ['watermarked_img_13411255241908575502', 1152, 864, 'Fisheye black and white photograph of friends reading zines on the curved concrete stairs of a brutalist underpass, skateboards beside them.'],
  posters: ['image_3ca6b3', 864, 1152, 'Six wheat-pasted posters in black, white and lime: Strech lunge go go go, Stand out, Mild spicy hot, Rest relax work it, Stop playin’ start trainin, Don’t stop keep moving.'],
  rehearsal: ['watermarked_img_8731020521575232160', 1344, 756, 'Flash photograph of a basement rehearsal: a tape machine, effects pedals and cables across a concrete floor, players bent over guitars, one person sitting on an amplifier looking at the camera.'],
  parcels: ['watermarked_img_13221023411639326774', 864, 1152, 'Cartons on a concrete floor sealed with orange tape printed Forever, Bye bye, Nothing. Open boxes hold bundled zines, a black T-shirt and a canvas tote, with sticker packs and prints laid out in front.']
}
