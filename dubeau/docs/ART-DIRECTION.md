# Art direction

One building, read one thing at a time. The colours are the salon's own, the headlines have the contrast of a fashion masthead, and there is always more space than you think you need.

## Colour

Du Beau's current site uses two taupes, `#BAB2A9` and `#A79B8F`. Every neutral here takes its hue and greyness from them. The light and dark levels are set for reading, so the taupe ground is lighter than theirs.

| Name | Value | Used for |
| --- | --- | --- |
| Plaster | `#E9E5E0` | Main ground, text on dark |
| Taupe | `#CAC3BC` | Bars, page openings, quiet sections |
| Du Beau taupe | `#BAB2A9` | Small text on dark |
| Du Beau deep taupe | `#A79B8F` | Hairlines on taupe |
| Leather | `#3E3632` | Dark sections |
| Espresso | `#231F1C` | Footer, all text on light, buttons |
| Umber | `#5B4D43` | Hover and focus |
| Clay | `#D0C0AF` | Accents on dark |

They are set once, at the top of `app/house.css`. Body text meets WCAG AA on every ground.

## Type

- **Bodoni Moda** for headlines. Capitals name a thing; the italic answers it: "HAIR *& colour*". The optical size is held at 18 so the thin strokes survive on screens. Service names and long statements are in upper and lower case.
- **DM Sans** for everything you read or press.
- Script fonts were tried and dropped: they broke the rhythm of the headlines.

## Logo and crest

The wordmark sits in the bar at the top of each page. Once you scroll past the title, the crest takes its place. The full crest closes the page in the footer.

- Always flat, in one colour. No shadow, no gold.
- `crest-small-ink.svg` has fewer lines, for use under about 80px. `crest-ink.svg` and `crest-light.svg` are the full drawing.
- The booking page keeps the wordmark throughout, and so does the open phone menu.
- On a phone the menu button is two fine lines, the second shorter. The page you are on shows in clay italic.

## Space

- The side margin is 9% of the page.
- Measures are a share of the page's own width (`cqw`), so a page keeps its proportions at any size.
- "What to expect" is staggered on purpose. Photographs alternate between 3:4 and 16:9, and keep the face or the hair in frame through `focus` in `content/images.ts`.

## Movement

| Moment | What happens | Time |
| --- | --- | --- |
| Photographs | Uncovered from the foot upwards, the picture easing up with the edge | 0.95s |
| Photographs side by side | Follow one another, left to right | 0.1s apart |
| Opening title | Comes up as if a light passed over it, line by line | 1.3s |
| Headlines | Lines rise from behind their own baseline | 1.1s |
| Phone menu | Two fine lines cross; a full screen of leather comes down from the top and the links rise into place | 0.75s to open, 0.5s to close |
| Services list | The photograph for the row you point at rises over the last | 0.65s |
| Larger photographs | Travel slightly inside their frames as you scroll | With the scroll |
| Salon floor, statement, running title | Open, ink in and pass across | With the scroll |

Nothing loops and nothing bounces. `components/Motion.tsx` runs it from `data-` attributes listed at the top of that file. The page is always complete in the markup, so with reduced motion or without JavaScript nothing moves and nothing is hidden.

## Words

British, short and plain. Titles say what the section is: "What to expect", "Good to know", "While you're here". No urgency, no superlatives. Every price reads "From £X", subject to consultation & application.
