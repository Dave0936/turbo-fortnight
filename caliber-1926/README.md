# Caliber 1926

A landing page built around a working model of a one minute tourbillon. The watch, its finishes, its physics and its sound are all generated in code. There is no build step and nothing loads from another site.

## Run it

Serve this folder with any static server (ES modules do not load from `file://`):

```bash
python3 -m http.server 8080
```

Tests need Node 20 or later and no packages:

```bash
npm test
```

## Where things are

| File | What it does |
| --- | --- |
| `js/kinematics.js` | Tooth counts, ratios, centre distances, balance motion, mainspring torque. Start here to change the movement. |
| `js/escapement-geometry.js` | Finds lock, recoil, impulse and drop by contact search between the teeth and the pallet stones. |
| `js/gearing.js` | Tooth profiles, pinions cut to mesh with their wheel, and the overlap tests. |
| `js/layout.js` | Height of every part, the space each one sweeps, and which pairs are meant to touch. |
| `js/simulation.js` | One beat counter that drives everything, plus winding, setting, hacking and the rotor. |
| `js/components/` | `TourbillonCage`, `Escapement`, `GearTrain`, `Plates`, `WindingWorks`, `DialAssembly`, `CaseAndCrown`. |
| `js/materials.js` | Shader for Côtes de Genève, perlage, guilloché, brushed and polished metal, ruby and the X ray. |
| `js/studio.js` | Renderer, lights, camera views and tweens, exploded layers. |
| `js/overlay.js` | Part labels, tooth forces, friction points, clearances. |
| `js/ui.js`, `js/page.js`, `js/main.js` | Workbench controls, the rest of the page, and the frame loop. |

## Numbers worth knowing

- 28,800 beats an hour is 8 beats a second. A cage that turns once in 60 seconds therefore moves 0.75° each beat. (The third wheel is the one that moves 0.1°.)
- The balance swings 270° each way at full torque and less as the last day of reserve runs down.
- Two barrels turn nine times over 72 hours.

## Simplified on purpose

- The balance reaches full swing within a few seconds of starting.
- Tooth forces come from torque and gear ratios with a fixed 3.5% loss at each mesh.
- Mainspring torque is flat until the last 24 hours.

## Before putting it on your own domain

Change `og:image` in `index.html` to a full URL. Link previews ignore relative ones.

## Licences

three.js (MIT) is in `vendor/`, Geist (SIL Open Font Licence) is in `fonts/`. Each has its licence beside it.
