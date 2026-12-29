# Research: Driftwood, second direction

Same photographs and copy as `../driftwood`, new idea. The first direction was a calm editorial page led by Casa Tori Retreat. This one starts from the hero line itself, "Disconnect to reassemble.", and takes it literally: every photograph is cut into boards that come apart and fit back together.

References were found with awwwards-mcp by browsing on **how sites move and are laid out** (unusual navigation, horizontal layout, infinite scroll, photography, architecture, typography), not by hotel or travel, so the results would not repeat the first round.

## What was measured, and what it became

| Reference | Awwwards | Measured | Used here |
| --- | --- | --- | --- |
| [Houses Of](https://housesof.world) | Site of the Day, 30 Apr 2020, 7.33 | Display letters at 547px, -32.8px tracking; saturated grounds (#FFE0C5, #633185, #2D0458) with a tonal word on top; `cubic-bezier(.165,.84,.44,1)` 237 times, .7s most common | One strong ground colour per section, the ground changing with each cabin, letters large enough to act as the picture frame. Its curve and .7s drive every colour change |
| [STELA](https://stela-concept.vercel.app) | Nominee | One vertical line divides a house into two times of day; type up to 201.6px at .8 line height; `cubic-bezier(.16,1,.3,1)` 38 times | The vertical cut, repeated: hero boards, slatted sign, forest and coast slider. Its curve drives boards and reveals |
| [Ironhill](https://ironhill.au) | Site of the Day, 22 Jan 2026, 7.51 | Display to 260px; #F4EDDD and #344128; angled edges reveal the next scene; small dot cursor | Each section arrives behind an uneven row of boards that levels out; small marker cursor; moss ground |
| [Gabriel Cuallado](https://gabriel-cuallado.com) | Site of the Day, 3 Jul 2021, 7.48 | Awwwards data only. The live site could not be reached | Type set across a full photograph; one picture left completely alone ("The Quiet Hour") |

Looked at and not used: Animals in Crisis, A life in storeys, CDG Express, Dwell. The Awwwards link for A Space Beyond now opens a different company. The Houses Of photographs did not load during the visit, so its notes cover type, colour and motion only.

None of the measured sites pin sections with ScrollTrigger. The pinned scenes here are this design's own choice.

## The board idea, section by section

1. **Hero.** One board per letter of "Disconnect". Two boards start with the wrong photograph. Scrolling, or passing the pointer over them, lines them up and completes the second line.
2. **Cabins.** A three-sided slatted sign, like an old billboard. "All" shows a third of each cabin; each filter turns the slats to one cabin and changes the ground.
3. **Philosophy.** The utility yard photograph splits into four boards that slide apart to uncover the four systems.
4. **Rituals.** Four boards; the active one stretches, and so do its letters and the words "stretch out."
5. **Setting.** Forest boards slide across the coast. "The Quiet Hour" is the only uncut photograph.
6. **Booking.** Nights are boards in a fence. The ones you choose lift out of the row.

## Type

Roboto Serif, one family. It was picked from a twelve-face test because its width runs from 50% to 150%, so letters can be squeezed and stretched like the boards. The brief's serif and mono pairing is replaced by narrow against wide in one face. Fonts are trimmed to 94 KB in total. Licence: `src/fonts/OFL.txt`.
