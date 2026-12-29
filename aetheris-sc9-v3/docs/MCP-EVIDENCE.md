# Version three: references and evidence

Same twelve photographs and copy as versions one and two. None of their references, typefaces, colours,
layouts or effects are used here.

## The idea

Several of the photographs show the car in concrete pavilions with openings cut for the light. So the page is one:
seven painted rooms in a row, with their doorways lined up so that the last photograph can be seen from the entrance.
Scrolling walks forward. The camera never turns, so text and photographs always face the reader.

The name is not printed. It is cut through the roof, and what you read is the sun coming through it onto the wall.
After that, the sun in each room does the explaining.

## References

Found with `search_sites` and `shortlist_references`, dated with `get_site_details`, measured with
`get_motion_dna` and `export_design_tokens`.

| Reference | Award | What was measured or seen | What it became here |
| --- | --- | --- | --- |
| Monet 100, 100yearsmonet.com | Site of the Day, 6 Dec 2026, 7.26 | WebGL. `cubic-bezier(0.55, 0, 0.2, 1)` used 6 times, median duration 1100 ms. You travel through the space to reach the pictures | Pictures hung in rooms you walk through. Links glide there on that curve in 1.1 to 2.6 s |
| SHUTDOWN.gallery, shutdown.gallery | Site of the Day, 14 May 2020, 7.61 | three.js and WebGL. An empty daylit gallery in `#EEEEEE`, `#FFFFFF`, `#C5BDAD` | Daylight falling into a room as the main effect |
| Interiorglobe, interiorglobe.co | Honorable Mention, 29 May 2026 | Doorways nested inside doorways, with text on either side of the opening | The row of doorways, and pictures and text to the left and right of each |
| Mosby's Files, mosbyfiles.com | Site of the Day, 13 Aug 2026, 7.23 | One saturated colour for each subject | One paint colour for each chapter of the car |
| Houses Of, housesof.world | Honorable Mention, 4 Oct 2022 | Whole screens of flat colour: `#FF6C89`, `#FFE0C5`, `#633185`. Median duration 1600 ms | The strength of the colours, and how much of the screen they are allowed to fill |

### Limits of the evidence

- Interiorglobe and Mosby's Files returned their own error pages from this environment. Both were judged only
  from the screens Awwwards publishes, and nothing could be measured on them.
- The photographs on Houses Of were blocked here. Its colours and timings were still measurable.
- Awwwards' site and element pages failed on the first attempts. Details loaded on a later one; element pages were not retried.
- No code, image, font or text was copied from any reference.

## Tokens

| Token | Value | Room |
| --- | --- | --- |
| Vermilion | `#C23A1C` | Entrance |
| Cobalt | `#1D46B4` | The SC-9 |
| Pale green | `#A9CDBB` | Aerodynamics |
| Rose | `#C92C63` | Dynamics |
| Chalk | `#ECE6DA` | Monocoque and V12 |
| Bottle green | `#0F5A45` | Cockpit and telemetry |
| Apricot | `#F09A55` | Commission, open to the evening sky |
| Lettering | Commissioner, flared cut for headings and figures, plain cut for text | 42 KB for both |
| Radius, borders | 0, none | |

These are paint colours. What reaches the screen also depends on the light worked out for each room.

## Motion: kept and cut

Kept, because each move shows a fact:

| Move | Fact |
| --- | --- |
| Walking through the doorways | Where you are in the car's story. The floor plan in the corner shows the same thing |
| Roof blades that follow the airspeed slider | Downforce rises with the square of speed, 820 kg at 250 km/h |
| A bar of sun crossing the wall in 2.1 s | 0 to 100 km/h in real time |
| Twelve round openings that breathe while the button is held | Twelve cylinders, 0 to 11,500 rpm. Slowed to under two beats a second so they can be watched safely |
| Run the launch | Simulated run to 342 km/h on the centre display |
| Sun leaning slightly with the pointer | Shows that the letters are light and not paint |

Cut or refused:

- Smooth-scroll libraries. The scrollbar is the browser's own.
- Turning the camera. It makes text hard to read and some people ill.
- Dragging to look around, loaders, custom cursors, sound, and anything that loops without being asked.
- A 3D model of the car. The photographs are the evidence, so they stay flat and unaltered on the walls.
- Bloom, lens flare, film grain, glass panels, gradients behind text, pills, cards, small capital labels, numbered sections.
- The garbled text on the telemetry photograph's screen, which is covered by a live display fitted to its perspective.

Reduced motion, or no WebGL2: the same rooms as an ordinary page of flat colour. Controls that only move light are hidden;
the others still work. The same page appears if the scripts or the graphics card fail.

## Checked

Chromium only, on a local production build.

| Check | Result |
| --- | --- |
| Automated accessibility scan (axe-core), at ten stops, 1440 and 390 px, and on the plain page | No violations. Up to 22 pieces of text it could not judge, because they stand on a painted canvas |
| Contrast of that text, measured from the pixels actually drawn behind it, at 1440, 844 and 390 px wide | All pass WCAG AA. The lowest is about 4.6:1 |
| The name in sunlight against the wall | 3.3:1 on desktop and 3.0:1 on a phone, against a minimum of 3:1 for large text. The name is also printed in the header |
| Keyboard | Every control can be reached, and the camera brings it into view |
| Sideways overflow, ten sizes from 320 to 2560 px | None |
| Layout shift | 0 |
| Weight, everything loaded | 1.1 MB on desktop, 1.7 MB on a high-density phone |
| Script | 34 KB before compression. Median 0.4 ms of work per frame |

Not tested: Safari, Firefox, real phones, screen readers. **Frame rate was not measured**, because this environment has no
graphics card. If a device falls behind, the page lowers its drawing resolution.
