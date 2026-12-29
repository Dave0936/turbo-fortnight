# Aetheris SC-9, version two

A second design for the same page as [`../aetheris-sc9`](../aetheris-sc9): same twelve photographs and copy, different visual approach.
Astro, static output, no UI framework or animation library.

```bash
npm install
npm run dev
```

| Command | Does |
| --- | --- |
| `npm run build` | Builds the site into `dist/` |
| `PREVIEW=1 npm run build` | Builds a portable copy with relative links into `dist-preview/` |
| `npm run bake` | Rebuilds the yellow and black hero prints from the originals |
| `npm run dossier` | Prints `/dossier.html` to the PDF in `public/`. Run `npm run build` before and after. Needs Playwright |
| `node cloudflare/deploy.mjs` | Deploys `dist/` as its own Cloudflare Worker, `aetheris-sc9-v2`. Version one is not touched. Needs `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` |

- `src/content.ts` holds the figures, specifications and the twelve letter and photograph pairs.
- `src/scripts/glyph.ts` draws the letters and numbers. `drawn.ts` redraws them when their box changes.
- `src/assets/overhead-cutout.png` is the car cut out of the overhead photograph by hand-traced outline, with its highlights toned down.
- `docs/MCP-EVIDENCE.md` has the Awwwards references, tokens, motion decisions and test results.

The enquiry form sends nothing until `PUBLIC_ENQUIRY_ENDPOINT` is set at build time, and says so when used.
