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

## Deploy to Cloudflare

Build the site first with `npm run build`, then use one of these. You can also zip the contents of `dist/` and upload that in the Cloudflare dashboard.

From a computer signed in to Cloudflare, this uploads the files as static assets:

```bash
npx wrangler deploy
```

From a cloud session where that upload is refused, this uses ordinary API calls. It stores the files in the KV namespace `aetheris-sc9-files` and serves them with `cloudflare/worker.js`:

```bash
NODE_USE_ENV_PROXY=1 CLOUDFLARE_ACCOUNT_ID=your-account-id node cloudflare/deploy.mjs
```

Both publish to a Worker named `aetheris-sc9` and replace whatever is there under that name. After switching to `wrangler deploy`, the KV namespace is no longer used and can be deleted.
