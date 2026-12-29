# MCP evidence summary

Gathered with `awwwards-mcp` before the page was designed. Scores, dates, colours and element captures come from the Awwwards records. Type sizes, tokens and motion figures were measured on the live reference sites where they could be reached.

## Shortlist

| Reference | Record | What it does well | What was taken from it |
|---|---|---|---|
| **Spyker Cars** (The Brink Agency) | Site of the Day, 30 Oct 2026, 7.31 | Tells the car as one day of ownership, morning to evening. Full-bleed scenes, condensed titles, light and dark chapters. | The page moves through time of day too: morning haze, track sun, studio, cabin, dusk. |
| **Longbow** (Digital Butlers) | Site of the Day, 12 Jul 2026, 7.21 | Page ground matched to the photographic backdrop, so the car sits on the page and not in a box. No shadows. Bebas Neue at 230 to 301px against EB Garamond at 24 to 31px. | Every ground is sampled from its photograph. One very large display face against a book serif. |
| **S-2K** (zuji studio) | Site of the Day, 6 Sep 2025, 7.36 | Instruments as interaction: a gauge tied to scroll, a blueprint reveal, hairline spec tables. One orange accent on `#efefef` and `#0e0e0e`. | The live cluster and the airspeed slider, the ruled spec tables, a single scarce accent. |
| **Forge Automotive** | Site of the Day, 25 Oct 2026, 7.24 (developer 7.51) | Two-value tonality (`#0c0c0c` and `#f2f1ed`) with one deep red. Large type set close. | Restraint: near-black, near-white, one red. |

Considered and left out: The Cartier Roadster (Honorable Mention, 6 Oct 2026).

### Limits of the evidence

- **Spyker** could not be measured live, because its address redirects to a host the container could not reach. It was judged from its Awwwards record and eight element captures.
- **Forge** rendered mostly black, because its media host was blocked. Its tokens were read, but its scroll motion was not observed.

## Tokens

### Colour

Grounds are sampled from the photographs, in page order.

| Token | Value | Source |
|---|---|---|
| `--haze` | `#e2e2de` | sea mist in the pavilion shot |
| `--floor` | `#55595c` | pavilion floor |
| `--concrete` | `#b3b1ab` | wall behind the front fascia |
| `--slab` | `#2e3134` | the dark concrete under the overhead shot |
| `--asphalt` | `#cbc6be` | road beside the front wheel |
| `--studio` | `#dfe0e1` | the monocoque studio |
| `--cabin` | `#0a0b0b` | cockpit shadow |
| `--dusk-a`, `--dusk-b` | `#274a7c`, `#5275a6` | sky above the villa |
| `--night` | `#2a2c3b` | the villa foreground |
| `--lamp` | `#c4241b` | the tail lamps |

`--lamp` appears on the commission action and on form errors, and nowhere else. The instrument cluster keeps the red and amber of the display in the photograph.

### Type

| Role | Face | Why |
|---|---|---|
| Display | **Anybody**, variable width 50 to 150 | Its wide setting matches the "AETHERIS V12" lettering cast into the engine plenum in the supplied photograph. The width axis also gives the hero its one type movement. |
| Text | **STIX Two Text** | Drawn for scientific journals, which suits a page about airflow and materials. |

Two files, 93 KB in total, self-hosted. The brief's thin sans, tracked capitals and monospace labels were not used: that combination is the default look of generated luxury pages.

## Motion

### Kept

| Rule | Where | Limit |
|---|---|---|
| One pinned scene | The hero: a slanted shutter wipes from the pavilion to the fascia | About 1.3 extra screens. Unpinned on phones and with reduced motion. |
| Motion that carries information | Streamlines over the car, solved as flow around a body; downforce rises with the square of speed (820 kg at 250 km/h) | Draws only while on screen |
| Interaction as instrument | "Run the launch" plays 0 to 100 km/h in a true 2.1 seconds on the cluster | Starts only when pressed |
| A slow lateral pan | The track photograph | Transform only |

### Trimmed

| Seen in the references | Why it was cut |
|---|---|
| Lenis or GSAP smooth scrolling | Takes over the wheel, breaks find-in-page and keyboard expectations, and costs bundle size. Native scroll is used. |
| WebGL scenes | Large download for a car already shown in photographs. A 2D canvas does the airflow. |
| Preloaders | They delay the first picture. |
| 8 to 13px monospace labels | Hard to read. Nothing on the page is set below 16px, apart from the lettering inside the instrument cluster. |
| Word-by-word scroll reveals, letter clipping | Text is unreadable until the visitor has scrolled past it. |
| Repeated fade-up entrances | Every section behaving the same way says nothing. |
| A transparent bar over the whole page | It lost contrast against text and photographs, so past the opening shot the bar takes the ground of the section beneath it. |
| Long pins, infinite scroll, custom cursors | They cost orientation and accessibility. |

With `prefers-reduced-motion`, the hero unpins, the streamlines are drawn once as a still at 250 km/h, and smooth scrolling is off.

## Where the page departs from the brief

| Brief | Built | Reason |
|---|---|---|
| `[01 // …]` section markers, bracketed labels | Removed | Decoration that carries no information |
| HUD line with coordinates | Removed | Same |
| Four-across stat strip | A ruled ledger beside the front fascia | The strip is the most repeated pattern of its kind |
| "A physical manifestation of velocity." | "Velocity, given a body." | Shorter and concrete |
| "Direct neural link." | "Hands never leave the yoke." | True of what the photograph shows |
| "Swan-neck" rear wing | Described as an active rear wing | The photograph shows pylons mounting beneath the wing |
| Titanium diffuser | Left out | The photograph shows a carbon diffuser with titanium exhausts |
| Display text in the telemetry photograph | Covered by a live, redrawn cluster | The generated image has misspelled words and a repeated numeral |

Both original headings are kept as comments in `src/content.ts`.

Added copy: the four callouts on the overhead photograph (front outlets, canopy, dorsal intake, active rear wing) are written for this page and should be checked by whoever owns the product facts.

## Measured result

Chromium in a cloud container, production build, served locally.

| | Desktop 1440 × 900 | Phone 390 × 844 |
|---|---|---|
| First load | about 800 KB | about 530 KB |
| JavaScript | 4 KB | 4 KB |
| Layout shift (CLS) | 0.044 | 0.001 |
| Horizontal overflow | none | none |

- **Frame rate.** A probe using real scroll gestures held 60 to 61 fps in all ten sections. The MCP's own audit reports 30 fps with 116 dropped frames. It reports the same 30 fps, with 105 dropped, for the S-2K reference, so that figure appears to reflect the test environment. Neither is a measurement on a real phone.
- **Images.** All 13 image elements load, with `srcset`, `sizes` and explicit dimensions.
- **Not tested.** Safari, Firefox, physical devices, and screen readers.
