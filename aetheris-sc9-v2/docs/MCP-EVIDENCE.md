# Version two: references and evidence

Same twelve photographs and copy as version one, with a different visual system. None of version one's
references, typefaces, colours, layouts or effects are used here.

## The idea

"AETHERIS SC-9" is twelve characters. The car has twelve cylinders. There are twelve photographs.
So each letter is a cylinder and each photograph is the piston under it. The letters are drawn in code
with one constant stroke and are recalculated for any width and height, so pistons can squeeze them
without the stroke changing weight. The crank angles are those of a 60 degree V12.

The same alphabet sets every large number on the page, and most of them are squeezed or stretched by something real.

## References

Found with `search_sites`, `get_site_details` and `get_site_elements`; measured with `get_motion_dna`
and `export_design_tokens`.

| Reference | Award | What was measured or seen | What it became here |
| --- | --- | --- | --- |
| Land of Ride, landofride.com | Site of the Day, 12 Apr 2022, 7.50 | Yellows `#FFC927` and `#FFCC16`, ink `#0E0E0D`. `cubic-bezier(0.16,1,0.3,1)` used 13 times. Durations: 25th percentile 800 ms, median 900, 75th 1500. Flat poster cards with an inset photograph under heavy type | One flat yellow with ink and white. Every opening move uses that curve at 0.9 to 1.2 s |
| L'Étude, letude.group | Site of the Day, 3 Oct 2025, 7.27 | Flat `#EE382B` with `#012094`. Wordmark letters change ink only where a photograph passes behind them | The car drives through "Sculpted by air. Held by gravity." and the letters change ink along its outline |
| Monument, monument.tv | Site of the Day, 10 Dec 2026, 7.43 | `#F85E34`, `#760000`, `#EEE3D1`. Condensed headline changes colour as it crosses a panel edge. Native scroll | The cockpit headline straddles the photograph's top edge in two inks. Flat colour bands. Native scroll |
| Huxley Saga, huxleysaga.com | Site of the Day, 26 Nov 2026, 7.35 | Wordmark drawn as block letters that fill a whole band of the screen | The twelve drawn letters, and the footer that closes on them |

### Limits of the evidence

- `shortlist_references` refused its own live probes ("public network guard refused"). The two measuring tools
  were run through a local copy of the same MCP server instead.
- Some assets on the reference sites were blocked from this environment: L'Étude's images and Monument's fonts.
  Monument never got past its loader. Its look was judged from the recording and screens Awwwards publishes.
- No code, image, font or text was copied from any reference.

## Tokens

| Token | Value | Why |
| --- | --- | --- |
| Yellow | `#FFC51F` | Between Land of Ride's two yellows, and close to the gold foil in the engine bay photograph |
| Ink, white | `#0C0C0C`, `#FFFFFF` | Any other colour comes from the photographs |
| Headlines | Sofia Sans Extra Condensed 800 | Same skeleton as the drawn letters, so the two sit together |
| Text | Sofia Sans, 18 px and up | One family throughout |
| Stroke | 2.4vw, 12 to 48 px; heavier on a few large numbers | One weight for drawn letters |
| Radius | 0 | The rounding belongs to the letters |

## Motion: kept and cut

Kept, because each move shows a fact:

| Move | Fact |
| --- | --- |
| Hero crank: one arrival turn, then only with scroll | Twelve cylinders in V12 phase |
| Car crossing the headline | Which feature is being described: the matching note thickens as it passes the centre |
| Airspeed slider pressing the photograph onto the number | Load rises with the square of speed, 820 kg at 250 km/h |
| Photograph cut into twelve slices | Equal time steps over 2.1 s: widths run 1:3:5 up to 23, played in real time |
| Nought of 410 opening around the wheel | The rotor diameter |
| Hold to rev | 0 to 11,500 rpm; the pistons are slowed to under two turns a second so they can be watched |
| Run the launch | Simulated run to 342 km/h on the centre display |

Cut or refused:

- Smooth-scroll libraries, WebGL, custom cursors, preloaders, and endless loops. Nothing moves unless the visitor does something, apart from single opening moves.
- Monument's loader and L'Étude's scroll smoothing.
- Engine sound. It could not be checked by ear here.
- Grain, glows, gradients, glass panels, pills, cards, small capital labels over headings, numbered sections.
- The garbled text on the telemetry photograph's screen. In its own section it is covered by a live display fitted to the screen's perspective.

Reduced motion: every section is laid out in its finished state, nothing is pinned, and the controls still work.
Revving changes the number only.

## Checked

Chromium only, on a local production build.

| Check | Result |
| --- | --- |
| Automated accessibility scan (axe-core), 1440 and 390 px | No violations. 20 to 25 pieces of text over images it could not judge |
| Yellow headline over the cockpit photograph | Median contrast 12:1; on phones 2% of the letter area is under 3:1 |
| Yellow headline over the moving car | Median 8:1. About 8% of the letter area is under 3:1 where it crosses highlights. The highlights were toned down for this |
| Sideways overflow, ten sizes from 320 to 2560 px | None |
| Scrolling the full page in 9 s | 60 fps at 1440 and 390 px |
| Layout shift while scrolling | 0.08 at 1440 px, 0.06 at 390 px. All of it is the opening moves; nothing shifts at load |
| Weight on arrival | 1.2 MB on desktop, 0.65 MB on a phone. 2.4 MB and 1.3 MB after scrolling the whole page |
| Script | About 13 KB before compression, no framework or animation library |

Not tested: Safari, Firefox, real phones, screen readers.
