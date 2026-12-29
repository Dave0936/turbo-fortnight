# Aetheris SC-9, version four

A fourth design for the same page as [`../aetheris-sc9`](../aetheris-sc9), [`../aetheris-sc9-v2`](../aetheris-sc9-v2) and [`../aetheris-sc9-v3`](../aetheris-sc9-v3): same twelve photographs and copy.
Here the page is printed like a banknote. One set of fine lines crosses it, swells into engravings of the car, and opens into the photographs as you scroll.
Astro, static output, plain WebGL2. No UI framework, 3D library or animation library.

```bash
npm install
npm run dev
```

| Command | Does |
| --- | --- |
| `npm run build` | Builds the site into `dist/` |
| `PREVIEW=1 npm run build` | Builds a portable copy with relative links into `dist-preview/` |
| `npm run dossier` | Prints `/dossier.html` to the PDF in `public/`. Run `npm run build` before and after. Needs Playwright |
| `node cloudflare/deploy.mjs` | Deploys `dist/` as its own Cloudflare Worker, `aetheris-sc9-v4`. The other versions are not touched. Needs `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` |

| File | Holds |
| --- | --- |
| `src/tints.ts` | The inks, and how they change down the page |
| `src/content.ts` | Figures and specifications |
| `src/pages/index.astro` | The page. Everything readable is ordinary HTML |
| `src/scripts/shaders.ts` | How a photograph is turned into line, and how the lines are drawn |
| `src/scripts/press.ts` | Measures the page, prepares the photographs, draws the sheet on demand |
| `src/scripts/main.ts` | The controls and the enquiry form |
| `src/rosette.ts` | The same rosettes as vector paths, for the dossier |
| `docs/MCP-EVIDENCE.md` | Awwwards references, tokens, motion decisions and test results |

How the markup drives the press:

- `data-field` on a section sets its line pattern: `level`, `flow`, `rings`, `rose` or `sheet`.
- `<Plate>` is a photograph that gets engraved. Its `range` is the darkest and lightest lightness in the picture.
- `data-clear` keeps the lines away from the text inside it.
- `data-cut` has its letters drawn by the lines.

Any photograph can be used: the engraving is worked out in the browser from the ordinary image file, so there are no extra assets to prepare.

Visitors whose browser has no WebGL2 get the same page on plain paper with the photographs as they are.

The enquiry form sends nothing until `PUBLIC_ENQUIRY_ENDPOINT` is set at build time, and says so when used.

The lettering is Roboto Serif, under the SIL Open Font License in `src/fonts/`: its widest, heaviest cut for headings and figures, its regular width for text.
