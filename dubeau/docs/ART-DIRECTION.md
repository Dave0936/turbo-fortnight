# Art direction, copy and images

## The idea

An issue of a magazine about one building. The palette is what the building is
made of, the headlines are built the way the logo is, and everything moves along
the line of the slash in du/beau.

### Colour

Taupe and brown, sampled from the salon photographs. The supplied logo files are
pure black, so they carry no brand colour to take values from.

| Name | Value | From | Used for |
| --- | --- | --- | --- |
| Plaster | `#E8E1D9` | The walls | Main ground, text on dark |
| Taupe | `#B8AB9D` | The sandstone | Masthead, opening band, Salon Table, booking panel |
| Leather | `#3E2E26` | The chairs | The Method |
| Espresso | `#261C17` | The beams | House note, House rules, all text on light |
| Umber | `#6B4A37` | Worn leather | Hover and errors on plaster |
| Clay | `#D9BCA3` | Lamplight | Accents on dark |

On flat grounds every text pair meets WCAG AA. The lowest is the quiet text on
taupe, 4.92:1. Only large headlines cross photographs.

### Type

- **Libre Caslon Display** capitals name the thing.
- **Cormorant Garamond** light italic says the rest quietly, in lower case.
- **DM Sans** carries body text, prices, hours and controls.

The two voices step down across each headline the way *beau* steps down from *du*.
Capitals are set tight and large. Spaced-out serif capitals at small sizes are
what usually makes this treatment look cheap, so there are none.

### Composition

Every spread has one thing crossing a line: the shopfront over the taupe seam, a
headline over the salon floor, the award into the next section, THREE over the
spritz, numerals over the chapters, SERVICES over the balayage. The opening
photograph has no text on it, as the brief asks.

### Movement

| Moment | What happens |
| --- | --- |
| Headlines | Lines rise from behind their own baseline, one after another |
| Photographs | Uncovered from the left along the angle of the logo's slash |
| Salon floor | Opens from an inset frame to the full window as you scroll |
| Second images, numerals | Drift slowly against the page |
| Method index | The current chapter's row steps forward |
| Services list | With a mouse, the matching photograph trails the cursor above the row |
| Booking | Choosing a service uncovers its photograph |

Scrolling is lightly damped. All of it stops under reduced motion.

## References

- The three images supplied: **Evnia Hair Studio** (two-tone taupe with a portrait
  breaking the seam, capitals with italic, logo as watermark), the **Beauty Salon**
  template (oversized words overlapping photographs, prices as a list), and
  **Elevate** (staggered portraits, dark brown split, heading across the seam).
- [Hotel Jägerhof](https://www.awwwards.com/inspiration/offgrid-layout-hotel-jagerhof): off-grid layout.
- [Studio Mann](https://www.awwwards.com/inspiration/structured-layout-studio-mann): structure by hairline.
- [Virtually Ever After Studio](https://www.awwwards.com/sites/virtually-ever-after-studio) and
  [Hair Me Up](https://www.awwwards.com/sites/hair-me-up): neighbours in the category.
- [Rains lookbook](https://mobbin.com/sites/sections/c77c3bef-14d0-4802-8a89-479fc3465904): mixed-scale lookbook.

No Awwwards connection was available. Those four pages were found by web search
and read as search summaries, not studied screen by screen.

## Copy and image map

File names beginning `…` are `watermarked_img_….jpg`. Frames are portrait 3:4
unless noted. Focal points are in `content/images.ts`.

| Section | Copy | Images |
| --- | --- | --- |
| Masthead `Masthead` | Hair, Colour Masters, The House, Journal, FAQ. Phone & hours. Book | Wordmark |
| Opening `Opening` | ISSUE / BELLSQUARRY. **Bespoke colour & quiet luxury in West Lothian.** Colour Master artistry, good coffee and a licensed drinks list, in a converted stone cottage on Calder Road. Book Appointment. Colour needs a patch test, taken 48 hours to 3 weeks beforehand. | `e76af4ff` |
| House note `House` | **Some salons you drop into. This one you set the afternoon aside for.** Kirsty Livingstone and the team, the cottage, the award | Salon floor, wide; `…4218561803237773438`, 16:9 |
| Three studies `Studies` | **Colour Master degrees. Licensed hospitality. The cottage & company** | `…9275128512945603803`, 16:9; `aef609bc`; `…4218561803237773537`, 16:9 |
| Colour Master Method `Method` | **01 Consultation & swatching** | `…9275128512945603803`, 16:9, close crop |
| | **02 Formulation & foil architecture** | `…12353842950662134021`, 3:2; `…15396670936389468233` |
| | **03 Basin & scalp ritual** | Basin |
| | **04 Cut & blow-dry longevity** | `…9793868103432772056`, 3:2; `…18208539462546055462` |
| Services & lookbook `Lookbook` | Six looks and the training model, each "From £X — subject to consultation & application" | |
| | Warm dimensional balayage | `3cfe1b22`, backup `…10716985698963479844` |
| | Brunette ribbons & depth | `…13115654012461943129`, 16:9 |
| | Creamy blonde face-frame | `…9175370187045564879`, 16:9 |
| | Textured precision bob | `…7386102204477215469`, 16:9 |
| | Rich copper gloss | `…17075358692654190424`, 16:9 |
| | Bridal & occasion styling | `dfcd4193`, backup `…13467811478328593951` |
| | Apprentice & training model | `…18208539462546055462`, on hover and in booking |
| Salon Table `SalonTable` | **Coffee & quiet moments. The retail edit** | `…7473308955121288133`, 16:9; `…6022183023744056813`, 16:9 |
| Client notes `ClientNotes` | Real quotes only | None |
| House rules `Colophon` | Patch tests, card or deposit, cancellations, phones, address, hours | Monogram as watermark |

"Journal" in the masthead opens the Salon Table and "FAQ" opens House rules.
