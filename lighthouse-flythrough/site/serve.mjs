// Local preview through the real Worker code: node serve.mjs [port]
import http from 'http'; import fs from 'fs'; import os from 'os'; import path from 'path'; import { manifest, CHUNK } from './manifest.mjs';
const { files, blobs } = manifest(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-'));
fs.writeFileSync(path.join(dir, 'manifest.js'), 'export default ' + JSON.stringify({ chunk: CHUNK, files })); fs.copyFileSync(new URL('worker.js', import.meta.url), path.join(dir, 'worker.js')); fs.writeFileSync(path.join(dir, 'package.json'), '{"type":"module"}');
const { default: worker } = await import(path.join(dir, 'worker.js')); const kv = new Map();
for (const b of blobs) for (let i = 0; i * CHUNK < b.buf.length; i++) kv.set(`${b.hash}/${i}`, b.buf.subarray(i * CHUNK, (i + 1) * CHUNK));
const env = { MEDIA: { get: async (k) => { const v = kv.get(k); return v ? v.buffer.slice(v.byteOffset, v.byteOffset + v.length) : null; } } };
http.createServer(async (q, r) => { const a = await worker.fetch(new Request(`http://x${q.url}`, { method: q.method, headers: q.headers }), env); r.writeHead(a.status, Object.fromEntries(a.headers)); if (a.body) { try { for await (const c of a.body) if (!r.write(c)) await new Promise((ok) => { r.once('drain', ok); r.once('close', ok); }); } catch {} } r.end(); }).listen(+process.argv[2] || 8791, '127.0.0.1', () => console.log('ready'));
