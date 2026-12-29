# Version four: references and evidence

Same twelve photographs and copy as versions one to three. None of their references, typefaces, colours,
layouts or effects are used here.

## The idea

There will be 24 cars. Things made in small numbers and meant to be impossible to copy are printed in a particular way:
engraved in line, in inks that change colour across the sheet, with a rosette that belongs to one piece only.
So the page is printed like a banknote.

It is one set of lines from top to bottom. Where a photograph is dark the lines swell; where it has relief they bend, and the
bare sheet around it bends with them, like air around a body. Scroll a picture to the middle of the screen and its lines widen until
they meet, and it is the photograph. The name and the figure 410 are drawn by the same lines.

Nothing is prepared in advance. The browser engraves the ordinary photographs as they load.

## References

Found with `search_sites` and `get_collections`, dated with `get_site_details`, measured with
`get_motion_dna` and `export_design_tokens`. All five pages loaded.

| Reference | Award | What was measured or seen | What it became here |
| --- | --- | --- | --- |
| Frédéric Jouvenot, fjouvenot.com | Nominee, no score published | A Swiss watchmaker's engine-turned dial with twelve blades. `cubic-bezier(0.22, 1, 0.36, 1)` used 28 times, median duration 700 ms | The rosettes, the twelve petals behind the V12, and that curve on the buttons |
| tile. [v 2.0], tile.pt | Nominee | Engravings in a single blue ink on near-white: `#0037FF`, `#F5F5F2`. The browser's own scrolling | Pictures engraved in ink on pale paper, and no scroll library |
| Max Mara Jacket Circle, thejacketcirclegame.maxmara.com | Site of the Day, 16 Apr 2026, 7.34 | WebGL. A line drawing in one ink that takes its colours where you act | Engravings that open into the photograph where you are looking, and under the loupe |
| Ruinart Digital fresco, fresque.ruinart.com | Site of the Day, 21 Apr 2026, 7.32 | WebGL. One continuous drawn picture that you move along, with details to look into | One unbroken sheet instead of separate blocks, and the loupe |
| Andre Ebel, andreebel.de | Nominee | WebGL. A field of fine marks that bends behind the type. 30 scroll triggers, 7 of them pinned | Lines that bend around pictures and stay clear of text. Its pinning and smooth scrolling were refused |

### Limits of the evidence

- The motion tool reported nothing measurable for the Ruinart fresco. What is written about it comes from its record and its opening screen.
- Three of the five are nominees without a published score. They were chosen for how close they are to the idea, not for their rank.
- `search_elements` returned nothing for engraving or line work, so no single components were used as references.
- No code, image, font or text was copied from any reference.

## Tokens

| Token | Value |
| --- | --- |
| Paper | `#F5F8F5` |
| Ink | `#0A2C3A`. The dark cockpit panels swap the two, with light ink `#D9F5E6` |
| Sheet inks | Green `#00876C`, blue `#0F6FC0`, ochre `#B97A00`, orange `#D9541A`, rose `#C42C5C`, blended across and down the page |
| Lettering | Roboto Serif at its widest and heaviest for headings and figures, regular width for text. 35 KB for both |
| Line spacing | Screen width / 235, between 4.6 and 8 px. Closer on phones |
| Radius, borders | 0. Rules in the tables are microprint: 3 px high words |

## Motion: kept and cut

Kept, because each move shows a fact or answers a person:

| Move | Reason |
| --- | --- |
| Engraving opens into the photograph as you scroll | Lets you compare the line and the car |
| Lines close up with the airspeed slider | Downforce rises with the square of speed, 820 kg at 250 km/h |
| The track photograph prints from left to right in 2.1 s | 0 to 100 km/h in real time, at constant acceleration |
| The rosette turns and deepens while the button is held | Twelve petals for twelve cylinders, 0 to 11,500 rpm. Slowed so it can be watched safely |
| Run the launch | Simulated run to 342 km/h on the centre display |
| Loupe under the mouse | Shows the line inside the photograph, or the photograph inside the line |
| Typing a name draws a rosette | The point of a limited edition: this one is yours |

Cut or refused:

- Smooth-scroll libraries, pinned sections, loaders, sound, and anything that loops without being asked.
- Paper texture, gold foil, stamps, fake serial numbers and signatures. They would make it a costume.
- Claims about how many cars are left. The 24 rosettes are decoration and say nothing about availability.
- Glow, glass panels, background gradients, pills, cards, small capital labels, numbered sections.
- The garbled text on the telemetry photograph's screen, which is covered by a live display fitted to its perspective.

**Reduced motion:** photographs appear as photographs, nothing follows the scroll or the pointer, and the hero changes in one step.
**No WebGL2, or a computer too slow for it:** the same page on plain paper, with the photographs as they are.

## Checked

Chromium only, on a local production build, drawn without a graphics card.

| Check | Result |
| --- | --- |
| Automated accessibility scan (axe-core) at six stops, 1440 and 390 px, with reduced motion, without WebGL, and on the dossier | No violations. Up to 38 pieces of text it could not judge, because they stand on a painted canvas |
| Contrast of that text, measured from the pixels actually drawn behind it, down the whole page at 1440 and 390 px | All pass WCAG AA. The lowest is 12.6:1 |
| Keyboard | Every control can be reached, is visible when focused, and has a focus ring |
| Sideways overflow, eleven sizes from 320 to 2560 px | None |
| Layout shift | 0.001 or less |
| Weight, everything loaded | 1.4 MB on desktop, 1.7 MB on a high-density phone |
| Script | 23 KB before compression. Median 0.2 ms of work per frame. No frames drawn while the page is still |

Not tested: Safari, Firefox, real phones, screen readers. **Frame rate on a real graphics card was not measured**, because this
environment has none. If a device falls behind, the page draws coarser lines, and then falls back to the plain page.
