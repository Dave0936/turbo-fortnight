# REVER // VOID, version two

The page is one long printed sheet, folded like a concertina and standing on a pink floor. Scrolling pulls it sideways: panels open flat in the middle of the window and stay folded at the sides. It uses the same twelve photographs and the same copy as `../rever-void`, and shares nothing else with it visually.

## Run

```bash
npm install
npm run dev
```

`npm run build` writes `dist/`, which works from any folder (all paths are relative). Vite and plain modules, no runtime dependencies.

## Deploy to Cloudflare

Live as the Worker `rever-void-2`. To update it:

```bash
npm run deploy
```

That builds the page, packs all of `dist/` into one Worker (`scripts/worker.mjs`) and uploads it. It needs a Cloudflare login (`npx wrangler login`) or an API token. The files are packed in, not uploaded as static assets, because asset uploads are refused through the connection this was first deployed from. The trade-off is that every file request counts as a Worker request.

From a machine logged in to Cloudflare you can switch to free static asset hosting: in `wrangler.jsonc`, replace `main` and `rules` with `"assets": { "directory": "./dist" }`.

## Files

```
index.html               all copy and structure, in reading order
vite.config.js           expands <pic name="…"> into responsive <picture> tags and fills the lists from data.js
scripts/worker.mjs       packs dist/ into a Cloudflare Worker
wrangler.jsonc           Worker name and settings
src/data.js              edition sizes, dispatch days, index, photo sizes and alt text, ORDER_ENDPOINT
src/main.js              chooses how the sheet is held
src/modules/cut.js       cuts each spread into panels at its folds, builds the hero pleats and the edge line
src/modules/strip.js     folding, travel, dragging, keyboard travel, the folded-up index
src/modules/column.js    phones: the sheet hangs down the page and unfolds as you read
src/modules/deck.js      player, scrubbing, paper waveform
src/modules/synth*.js    makes the four audio loops in the browser
src/modules/order.js     order coupon
src/styles/              base, sheet (desktop), parts (components), column (phones)
public/images/           the twelve supplied files, plus .webp and 640px copies
public/fonts/            Redaction, nine files, 79 KB
```

## Three ways to hold the sheet

| | When | What happens |
|---|---|---|
| Folded | over 1000 x 620, landscape | Scroll, drag, arrow keys or Tab pull the sheet along. "Fold it up" collapses it into an index. |
| Hanging | up to 1000px wide | Normal vertical page. Panels unfold from the bottom edge; text is flat where you read it. |
| Flat | reduced motion, no script, or a window that fits neither | Stacked poster spreads. Nothing moves. |

## Replace before launch

- **Edition sizes and dispatch days** in `src/data.js` are placeholders. The brief asked for them but gave no numbers.
- **Track names and audio** are placeholders. The four loops are generated in the browser.
- **`ORDER_ENDPOINT`** in `src/data.js` is empty. Until it is set, the coupon says plainly that it has not been sent. Once set, it receives a JSON POST.
- **Stockists and press** both open the coupon, because no addresses were supplied.
- One supplied poster image spells "STRECH". It is in the artwork and has been left alone.

## References

Found with awwwards-mcp. Measured with its motion capture and a separate browser capture, except where noted.

| Site | On Awwwards | Measured | Kept | Trimmed, and why |
|---|---|---|---|---|
| [The Fold](https://thefold.news) | Nominee | Ink `rgb(45,41,38)` on cream `rgb(238,234,227)`, teal and mustard accents; Atelier Fleur, Britti Sans, Newsreader; 13px body; Lenis; 11 canvases; a visible motion switch | Paper as the interface, printed cut lines, a complete version with no motion | Cream ground (generic), WebGL (weight), Lenis (takes over scrolling), 13px text (too small) |
| [Moooi, Paper Play](https://www.moooi.com/paper-play) | Site of the Day, 7 Dec 2021 | Not measured: the live page could not be reached. Taken from its Awwwards entry and screenshots only | Concertina pleats, one hard light and its shadow | Always-running sound-reactive scene (battery). Here only the panels beside the player move, and only while it plays |
| [The Lookback](https://tlb.betteroff.studio) | Site of the Day, 27 Mar 2026 | Black on white; 101px headline at -1.01px; 13.4px mono; images skew with scroll speed; 20s marquee; sound gate on entry | Sideways travel, and a strip that flexes with scroll speed | Entry gate (blocks content), endless scroll (no way to finish), mono captions and marquee (stock) |
| [Unbelievably Crap](https://www.unbelievablycrap.com) | Site of the Day, 29 Oct 2026 | White, black, `rgb(255,0,0)`; PP Supply Sans at 10px and 128px / -5.12px; GSAP and three.js; median animation 1600ms | Flat white, black and one harsh colour | 10px type (unreadable), three.js figure and loader (weight), HUD labels (stock) |

## Tokens

- **Colour:** paper `#f5f5f6`, ink `#141213`, pink `#ff5fa2` (from the neon flyers on the workshop wall in the supplied photo), shadow `#cf1c66`.
- **Type:** Redaction only, by Jeremy Mickel and Forest Young, commissioned by Titus Kaphar and Reginald Dwayne Betts, under the Open Font License. Its cuts imitate successive photocopies, so headlines get worse line by line.
- **Motion:** driven by scroll position, damped, idle when nothing moves.

## Left out of the brief on purpose

Bracketed labels, `01 //` numbering, `404_NO_SIGNAL`, monospace and a scrolling ticker are the usual shorthand for brutalism, so they are gone. The ticker text is printed along the top edge of the sheet instead, and the section names appear there and in the index.

## Photo credits and rights

The twelve images were supplied with the brief. Several filenames begin `watermarked_img`, so check their licences before launch.
