# Totality 2027

A page about the total solar eclipse of 2 August 2027. You scroll, and the Sun goes out over Luxor.

The Moon's shadow is described by 22 numbers. Everything on the page is computed from them in the
browser: each city's contact times, the darkness on the globe, the path of totality, the crescents
under the trees and the countdown.

Plain HTML, CSS and JavaScript with hand-written WebGL 2. No build step and no libraries.

## Run it

The page uses ES modules, so it needs a server. Opening `index.html` from disk will not work.

```bash
cd totality && python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Test it

```bash
cd totality && node --test
```

The tests compare the page's own maths with published predictions: greatest eclipse, Luxor, Tangier,
Cádiz, Jeddah, London, and the 2114 eclipse.

## Files

| File | What it does |
|---|---|
| `js/eclipse.js` | The maths: contact times, coverage, the central line |
| `js/data.js` | Generated data: the 22 elements, planets, stars, cities, 64 eclipses to 2114 |
| `js/shaders.js`, `js/stage.js` | The sky, the corona, the trees' shadows and the globe |
| `js/main.js` | Scrolling, the place finder, the real-time mode |
| `js/audio.js` | Sound, made in the browser. Off until you turn it on |
| `js/poster.js` | The poster you can save for your own place |
| `js/chart.js`, `js/phase.js` | The century chart and the small eclipsed Suns |
| `tools/` | Regenerates `js/data.js` |

To regenerate the data, install the packages named at the top of `tools/build-data.mjs` in some other
folder and point `DEPS` at it:

```bash
DEPS=/path/to/that/folder node tools/build-data.mjs
```

## What is invented

The corona is a real kind of model (a potential magnetic field), but nobody can know its shape on the
day, so this one is made up. So are the sunspots, the Moon's mountains and the skyline. Mountains on
the real Moon shift contact times by a second or two, more near the edge of the path.

Licences for the fonts, data and imagery are in `assets/LICENSES.txt`.
