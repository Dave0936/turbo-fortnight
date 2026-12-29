import { readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';

// PREVIEW=1 builds a portable copy into ./dist-preview: every URL is relative,
// so the folder runs from any sub-path. The normal build is untouched.
// It also adds the snippet that keeps form entries when a claude.ai preview reloads.
const preview = process.env.PREVIEW === '1';

const relativeUrls = {
  name: 'relative-urls',
  hooks: {
    'astro:build:done': async ({ dir }) => {
      const root = fileURLToPath(dir);
      const keepFields = await readFile(new URL('./scripts/preview-keep-fields.html', import.meta.url), 'utf8');
      for (const file of await readdir(root, { recursive: true })) {
        if (!/\.(html|css)$/.test(file)) continue;
        const text = await readFile(root + file, 'utf8');
        const next = file.endsWith('.css')
          ? text.replace(/url\((["']?)\.?\/assets\//g, 'url($1./') // stylesheets sit beside the fonts
          : text.replace(/(["'\s,(])\/assets\//g, '$1./assets/').replace('</body>', () => (text.includes('<form') ? keepFields : '') + '</body>');
        if (next !== text) await writeFile(root + file, next);
      }
    },
  },
};

export default defineConfig({
  outDir: preview ? './dist-preview' : './dist',
  integrations: preview ? [relativeUrls] : [],
  build: {
    assets: 'assets',
    format: 'file',
    inlineStylesheets: 'never',
    ...(preview ? { assetsPrefix: '.' } : {}),
  },
  devToolbar: { enabled: false },
});
