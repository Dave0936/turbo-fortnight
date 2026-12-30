# Art direction, copy and images

## The idea

An issue of a magazine about one building, read one thing at a time. The palette
is what the building is made of, the headlines share the logo's letterforms, and
photographs open along the slash in du/beau.

### Colour

Taupe and brown, sampled from the salon photographs. The supplied logo files are
pure black, so they carry no brand colour to take values from.

| Name | Value | From | Used for |
| --- | --- | --- | --- |
| Plaster | `#E8E1D9` | The walls | Main ground, text on dark |
| Taupe | `#B8AB9D` | The sandstone | Masthead, opening, Salon Table, booking panel |
| Leather | `#3E2E26` | The chairs | The Method |
| Espresso | `#261C17` | The beams | House rules, all text on light |
| Umber | `#6B4A37` | Worn leather | Hover and errors on plaster |
| Clay | `#D9BCA3` | Lamplight | Accents on dark |

Every text pair on a flat ground meets WCAG AA. The only text that crosses a
photograph is the running title, which is very large and repeated as a plain
heading for screen readers.

### Type

- **Cormorant Garamond**, light, is the only headline voice. Capitals name a
  chapter, sentence case makes the one long statement. Its thin strokes and open
  round letters are close to the logo's.
- **WindSong**, a modern script, is a note in the margin. It has two lines on the
  homepage, "Colour Master artistry" and "Your dog is welcome". It always stands
  on a line of its own: inside a headline it breaks the rhythm of the capitals.
- **DM Sans** carries body text, prices, hours and controls.

Large serif capitals look cheap when they are heavy, tight or crowded. These are
light, slightly open, never more than three lines, and always alone.

Two features carry the drama:

- **The statement.** "Some salons you drop into" is set small. "This one you set
  the afternoon aside for" is set two and a half times larger, stepping down to
  the left as the logo does, and is inked in word by word as it is read.
- **The running title.** "Services & lookbook" is wider than the page, fades out
  at both edges, crosses the top of the photograph and is drawn sideways by the
  scroll. It never moves by itself.

| Role | Laptop, at 1280 | Phone |
| --- | --- | --- |
| Opening headline | 64px capitals | 9.2% of the width |
| Statement | 47px, then 123px, sentence case | 30px, then 49px |
| Running title | 113px capitals | 66px |
| Script | 37px | 27px |
| Chapter title | 47px capitals | 36px |
| Piece title | 29px | 25px |
| Body | 16px on 28px | the same |
| Notes, prices | 14px | the same |

### Space

- The page margin is 9% of the window on each side.
- A chapter has about 10.5% of the window's width above and below it.
- Two columns of 36% with 10% left empty between them. Every spread uses this,
  or shifts it for one wide and one narrow photograph.
- One overlap on the page, the running title. Elsewhere a photograph, a title and a sentence or two are the whole of
  any one piece.
- Fourteen photographs on the homepage. The six other looks share the
  balayage's frame.

Drama comes from scale and pace: the full-width salon floor after a quiet
opening, the statement with room around it, and the dark chapter in the middle.

### Movement

| Moment | What happens |
| --- | --- |
| Headlines | Lines rise from behind their own baseline, one after another |
| Statement | Inked in word by word |
| Running title | Passes from right to left with the scroll |
| Photographs | Uncovered from the left along the angle of the logo's slash |
| Salon floor | Opens from an inset frame to the full window as you scroll |
| Right-hand columns | Travel slightly slower than the left, on tablet and laptop |
| Services list | One frame, seven looks. The photograph follows the row you are on |
| Booking | Choosing a service uncovers its photograph |

Scrolling is lightly damped. All of it stops under reduced motion.

## References

- The first three images supplied: **Evnia Hair Studio** (taupe ground, light serif
  capitals beside one portrait), the **Beauty Salon** template (prices as a plain
  list), and **Elevate** (staggered portraits, dark brown chapter).
- **Sorelle**, supplied later: the running title over a photograph beside a ruled list.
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
| Masthead `Masthead` | Menu, Book. Inside the menu: Hair, Colour Masters, The House, Journal, FAQ, phones, address, hours | Wordmark |
| Opening `Opening` | ISSUE / BELLSQUARRY. **Bespoke colour & quiet luxury in West Lothian.** Colour Master artistry. With good coffee and a licensed drinks list, in a converted stone cottage on Calder Road. Book Appointment. Colour needs a patch test, 48 hours to 3 weeks before. | `e76af4ff` |
| The House `House` | **Some salons you drop into. This one you set the afternoon aside for.** Kirsty Livingstone and the team, the cottage. Your dog is welcome. The award | Salon floor, 2.17:1, 4:5 on phones; `…4218561803237773438`, 16:9 |
| Three studies `Studies` | **Colour Master degrees** | `…9275128512945603803`, 16:9 |
| | **The cottage & company** | `…4218561803237773537`, 16:9 |
| | **Licensed hospitality** | `aef609bc` |
| Colour Master method `Method` | **No. 01 Consultation & swatching** | `…9275128512945603803`, 3:2, close crop |
| | **No. 02 Formulation & foil architecture** | `…15396670936389468233`, 4:5 |
| | **No. 03 Basin & scalp ritual** | Basin, 4:5 |
| | **No. 04 Cut & blow-dry longevity** | `…9793868103432772056`, 3:2 |
| Services & lookbook `Lookbook` | Each row "From £X", with "Every price is subject to consultation & application" under the list | One frame, square on phones |
| | Warm dimensional balayage | `3cfe1b22`, backup `…10716985698963479844` |
| | Brunette ribbons & depth | `…13115654012461943129` |
| | Creamy blonde face-frame | `…9175370187045564879` |
| | Textured precision bob | `…7386102204477215469` |
| | Rich copper gloss | `…17075358692654190424` |
| | Bridal & occasion styling | `dfcd4193`, backup `…13467811478328593951` |
| | Apprentice & training model | `…18208539462546055462` |
| Salon Table `SalonTable` | **Coffee & quiet moments** | `…7473308955121288133`, 3:2 |
| | **The retail edit** | `…6022183023744056813`, 4:5 |
| Client notes `ClientNotes` | Real quotes only | None |
| House rules `Colophon` | Patch tests, card or deposit, cancellations, phones, address, hours | Wordmark |
| Booking `BookingForm` | The chosen service, "From £X — subject to consultation & application" | The chosen look |

`…12353842950662134021`, the wider foil photograph, is resting. It is now the
backup for No. 02.

"Journal" in the menu opens the Salon Table and "FAQ" opens House rules.
