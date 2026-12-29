# Driftwood: Awwwards research

Gathered on 28 December 2026 with `awwwards-mcp` 1.25.0, plus a read-only browser pass over each live site for the values the tool does not return (type sizes, page length, cursor use).

## Shortlist

| Reference | Award | Why it is here |
|---|---|---|
| [Tengile MalaMala](https://tengilemalamala.com/) | Site of the Day, Developer Award. Jury 7.22 | Luxury wilderness lodge |
| [Casa Momo](https://www.casamomo.at/) | Site of the Day, Developer Award. Jury 7.61 | Boutique hospitality |
| [Dwell](https://dwell.au/) | Site of the Day, Developer Award. Jury 7.32 | Architecture, serif against small technical labels |
| [Casa Tori Retreat](https://casa-tori.com/) | Nominee | Architecture and hospitality, scroll-linked storytelling |
| [Ankra](https://ankrahebergement.ca/) | Nominee | Forest cabins in Quebec, the closest subject match |

## Measurements

| | Tengile | Momo | Dwell | Tori | Ankra |
|---|---|---|---|---|---|
| Page length at 1440x900, in screens | 12.8 | 21.5 | virtual scroll | 14.4 | 8.4 |
| Largest display type | 120px | 200px | 287px | 144px | 70px |
| Smallest type | 12px | 8px | 10px | 6.4px | 12px |
| Smooth scroll | Lenis | not detected | not detected | native | Lenis |
| Pinned ScrollTriggers | 0 | 0 | 0 | 0 of 26 (16 scrubbed) | 0 |
| Site-wide custom cursor | none found | none found | none found | none found | none found |

Easing and timing:

- `cubic-bezier(.19,1,.22,1)`: Tengile (63 uses) and Dwell (39 uses)
- `cubic-bezier(.77,0,.175,1)`: Tengile
- 1.6s on Tengile, .4s and .8s on Dwell, 1.3s and up for headline entrances on Tori
- Tori parallax runs from `top bottom` to `bottom top`, linear

## What it changed

| Finding | Decision |
|---|---|
| Tori sets headlines in Forum, which is open licensed | Forum is the display and reading face |
| Dwell pairs a large serif with 10 to 14px uppercase labels | Martian Mono for labels, never below 12px |
| Two winners share one easing curve | `--out` is that curve, everywhere |
| No reference pins with ScrollTrigger | Long scenes use CSS `position: sticky` |
| No reference replaces the pointer | The native pointer stays. An ember ring and short labels travel with it |
| Reference pages run 8 to 21 screens | This page is about 15 to 16 on desktop |

## Tokens

| Token | Value | Source |
|---|---|---|
| `--mist` | `#dfe5df` | Fog in the hero photograph |
| `--char` | `#16170f` | Near the olive blacks on Momo `#0E1201` and Dwell `#161605` |
| `--moss` | `#222b1b` | Forest shadow in the photographs |
| `--cedar` | `#4a2a1a` | Hot tub staves |
| `--ember` | `#f0923a` | The fire. Reserved for actions, selections and progress |

## Not covered

- `search_elements` and `search_motion` returned nothing. The tool's component index starts empty because Awwwards disallows crawling that gallery.
- Awwwards publishes no jury scores, palettes or technologies for nominees.
- Some third-party media on Momo and Dwell was blocked during capture. Their type and timing values come from the page itself.
