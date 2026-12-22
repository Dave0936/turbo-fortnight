// Lists everything in public/: text files are embedded, the rest is hashed for KV.
import fs from 'fs'; import path from 'path'; import crypto from 'crypto';
export const CHUNK = 2 * 1024 * 1024, ROOT = path.join(import.meta.dirname, 'public');
const TYPE = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.mp4': 'video/mp4' };
export function manifest() {
  const files = {}, blobs = [];
  for (const e of fs.readdirSync(ROOT, { recursive: true, withFileTypes: true }).filter((x) => x.isFile())) {
    const full = path.join(e.parentPath, e.name), url = '/' + path.relative(ROOT, full).split(path.sep).join('/'), type = TYPE[path.extname(e.name)]; if (!type) throw new Error(`no type for ${url}`);
    const buf = fs.readFileSync(full), hash = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 20);
    files[url] = { type, hash, size: buf.length }; if (/^text|svg/.test(type)) files[url].text = buf.toString(); else blobs.push({ url, hash, buf });
  }
  return { files: Object.fromEntries(Object.entries(files).sort()), blobs };
}
