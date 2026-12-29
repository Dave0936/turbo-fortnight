// Prints /dossier.html to public/aetheris-sc9-technical-dossier.pdf.
// Needs Playwright with Chromium available, and `npm run build` run first.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, join } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const server = createServer(async (q, r) => {
  try {
    const path = new URL(q.url, 'http://x').pathname;
    const file = await readFile(join('dist', path));
    r.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' }).end(file);
  } catch { r.writeHead(404).end(); }
}).listen(4499);
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto('http://localhost:4499/dossier.html', { waitUntil: 'networkidle' });
await page.pdf({ path: 'public/aetheris-sc9-technical-dossier.pdf', preferCSSPageSize: true, printBackground: true });
await browser.close();
server.close();
