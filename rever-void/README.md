# REVER // VOID

Landing page. Vite, plain HTML/CSS/JS modules, no runtime dependencies.

```bash
npm install
npm run dev
```

`npm run build` writes a static site to `dist/` with relative paths, so it can sit in any folder.

## Before it goes live

- `src/data.js` holds the edition sizes and dispatch days. **They are placeholders**: the brief asks for them but gives no figures.
- `ORDER_ENDPOINT` in the same file is empty. Until it is set, the order form writes a docket the visitor can copy and says plainly that nothing was sent.
- The four sound loops are synthesised in the browser (`src/modules/synth.js`) and their names are invented. Swap in real releases by replacing `TRACKS` in `src/modules/deck.js`.

## Files

```
index.html                 all copy and markup
vite.config.js             writes the ledger and archive index into the HTML at build
src/data.js                editions, dispatch windows, order endpoint
src/styles/                base (tokens, headline fit, nav, tape), hero, lab, garments, sound, dispatch
src/modules/
  scan.js   gl.js          hero photocopier (WebGL)
  title.js                 REVER and VOID trading width
  tape.js                  packing-tape ticker and dividers
  book.js                  Issue 04 flip-book
  sheet.js                 drawable marker supplement
  plate.js                 garment enlargements in halftone (WebGL)
  deck.js   synth.js       tape deck, scrubbing, poster swaps
  order.js                 order drawer and docket
public/images/             the 12 supplied files under their original names, plus .webp and -640.webp versions
public/images/zine/        inside pages made from the supplied photos
```

Type is one self-hosted variable file, Archivo (latin subset, weight 100–900, width 62–125, 103 KB), preloaded with `font-display: swap`.
Each headline line is stretched along the width axis to fill its measure. The width values were measured once and live in the markup as `--d` (desktop) and `--m` (phone).

## Reference check (awwwards-mcp)

Found with `search_sites` and `get_site_details`, then opened live and measured. Four are Awwwards nominees; Indigo Laboratory was Site of the Day on 18 June 2026 and holds a Developer Award.

| Reference | Measured | Kept | Trimmed |
| --- | --- | --- | --- |
| Dope Dez Dealeurs, dd2.agency | Archivo 700 at 225px, flat two-colour floods, 700ms moves | Archivo at full measure, one stock colour per section | Full-screen sound gate before the page opens |
| Drape Tokyo, drape-tokyo.com | WebGL title displaced like a scan, `cubic-bezier(.22,1,.36,1)`, median 415ms, 75 keyframes | Scan displacement, moved to the hero photo and driven by the pointer | Always-on render loop, custom cursor, near-black theme |
| Dazed MENA 100, dazed100.dazed.me | Hard-edged colour grid, highlighted text strips, `cubic-bezier(.16,1,.3,1)` used 83 times, median 360ms | Flush photo tiles, highlight strips, that easing and duration | Lenis smooth scrolling |
| Runout, runout.ooo | Single flood `rgb(199,166,242)` with black ink, nav as a row of cells | Black ink on flat colour, cell nav | WebGL backdrop |
| Indigo Laboratory, indigo-laboratory.it | `#6A15FF` / `#F4F3EB`, 800–1300ms, GSAP, Curtains.js, Lenis, opt-in sound | Sound only on click | GSAP, Curtains.js, Lenis, 39,940px of scroll |

None of the five pins or scrubs the scroll, so this page doesn't either.

Also trimmed from the brief, because they read as stock brutalism: bracketed and underscored labels, 01–04 section numbers, monospace captions, `404_NO_SIGNAL`, crossed marquees, animated grain. The section names are printed on the tape instead, and the tape moves only when the page scrolls.

Colours come from the supplied photographs: poster orange `#f35a2c`, marker lime `#c6f21a`, carton kraft `#c69c68`.

## Reduced motion

With `prefers-reduced-motion: reduce` the tape stands still, the hero swaps photos instantly with no WebGL, pages and enlargements jump to their end state, the title keeps fixed widths, and posters and reels don't move with the sound. Without JavaScript the copy, photos, ledger and index all still show.
