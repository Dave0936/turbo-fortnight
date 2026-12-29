# Aetheris SC-9, version three

A third design for the same page as [`../aetheris-sc9`](../aetheris-sc9) and [`../aetheris-sc9-v2`](../aetheris-sc9-v2): same twelve photographs and copy.
Here the page is a pavilion of seven painted rooms, and scrolling walks you through it.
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
| `node cloudflare/deploy.mjs` | Deploys `dist/` as its own Cloudflare Worker, `aetheris-sc9-v3`. Versions one and two are not touched. Needs `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` |

| File | Holds |
| --- | --- |
| `src/rooms.ts` | Paint, light and lettering colour of each room |
| `src/content.ts` | Figures and specifications |
| `src/pages/index.astro` | The page. Everything on a wall is ordinary HTML in a `.panel` |
| `src/scripts/world.ts` | Hangs the panels, lays the path, moves the camera |
| `src/scripts/light.ts` | Bounced light for each room, worked out once when the page loads |
| `src/scripts/gl.ts` | Paints walls, floor, sun patches, shadows and photographs |
| `src/scripts/main.ts` | The controls and the enquiry form |
| `docs/MCP-EVIDENCE.md` | Awwwards references, tokens, motion decisions and test results |

To add something to a wall, put it in a `.panel`; its size is measured and the room grows to fit.
An element with `data-light` marks where sun should land, and the opening in the roof is worked back from it.

Visitors who ask for less motion, or whose browser has no WebGL2, get the same rooms as an ordinary scrolling page.

The enquiry form sends nothing until `PUBLIC_ENQUIRY_ENDPOINT` is set at build time, and says so when used.

The lettering is Commissioner by Kostas Bartsokas, under the SIL Open Font License in `src/fonts/`.
