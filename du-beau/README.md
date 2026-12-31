# Du Beau home page

Plain HTML, CSS and JavaScript with no build step. Serve the folder with any static host. To preview it:

```bash
python3 -m http.server 8000 -d du-beau
```

## Where things are

| Change | Where |
| --- | --- |
| Words and hours | `index.html`. Hours appear twice: in the table (the "today" line reads from it) and in the structured data at the top. |
| Booking link | `index.html`: every link marked `data-book`, plus `potentialAction` in the structured data. |
| Colours and type | The variables at the top of `assets/css/style.css`. |
| Shades in the hero | `SHADES` in `assets/js/main.js`, and the matching swatches in `index.html`. |
| Photos | `assets/img/photos/`. Each has a JPG and two AVIF widths; keep the names and shapes. |

## How it hangs together

- The slash in the logo leans 16.5 degrees. Buttons, photo crops, the shade chart and the hours bars are all cut on that angle (`--lean` and `--tan`).
- The hero hair is a rendered illustration, not client work. `hair-wide-*` and `hair-tall-*` each hold two greyscale maps: light on top, strand direction below. A small shader in `main.js` colours them, so one file does every shade.
- Without WebGL or JavaScript the hero shows `hair-poster.webp` instead. With reduced motion switched on, nothing animates.

Fonts are Cormorant Garamond and Jost, both under the SIL Open Font License and served from this folder.
