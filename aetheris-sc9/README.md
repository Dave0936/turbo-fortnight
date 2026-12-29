# Aetheris SC-9

A landing page for a fictional V12 hybrid hyper-GT. Astro, static output, no UI framework.

The design evidence, tokens and motion rules are in [docs/MCP-EVIDENCE.md](docs/MCP-EVIDENCE.md).

## Run it

```bash
npm install
```

```bash
npm run dev
```

`npm run build` writes the site to `dist/`. `npm run preview` serves that build.

## Change it

| To change | Edit |
|---|---|
| Headings, specifications, callouts, navigation | `src/content.ts` |
| Colours and type | the `:root` block in `src/styles/global.css` |
| A photograph | replace the file in `src/assets/`, keeping its filename |
| The dossier PDF | `src/pages/dossier.astro`, then `npm run build`, `npm run dossier` (needs Playwright with Chromium) and `npm run build` again |

The supplied photographs are at most 1344px wide, so they look soft on large or high-density screens. Larger originals saved under the same filenames are picked up at the next build. `hero-roofline.png` is a cutout made from the pavilion photograph, so replacing that photograph means remaking the cutout.

## Connect the viewing request form

Without an address, the form checks the fields and then says that nothing was sent. To connect it, set a URL that accepts a JSON `POST`:

```bash
PUBLIC_ENQUIRY_ENDPOINT=https://example.com/enquiries npm run build
```

## Portable copy

```bash
PREVIEW=1 npx astro build
```

This writes `dist-preview/`, where every URL is relative, so it runs from any folder on any host.
