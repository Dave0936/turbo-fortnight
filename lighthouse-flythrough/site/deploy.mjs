// node deploy.mjs ACCOUNT_ID [--update]     needs CLOUDFLARE_API_TOKEN (Workers Scripts + KV edit) unless a proxy adds it
import { execFileSync } from 'child_process'; import fs from 'fs'; import os from 'os'; import path from 'path'; import { manifest, CHUNK } from './manifest.mjs';
const NAME = 'lighthouse-flythrough', KV = 'lighthouse-flythrough-media', [ACC, flag] = process.argv.slice(2); if (!ACC) throw new Error('account id missing');
const API = `https://api.cloudflare.com/client/v4/accounts/${ACC}`, auth = process.env.CLOUDFLARE_API_TOKEN ? ['-H', `Authorization: Bearer ${process.env.CLOUDFLARE_API_TOKEN}`] : [];
const call = (url, args = [], input) => { const o = JSON.parse(execFileSync('curl', ['-sS', '-m', '120', '--retry', '3', ...auth, ...args, API + url], { input, maxBuffer: 1e8 }).toString()); if (!o.success) throw new Error(`${url}: ${JSON.stringify(o.errors)}`); return o.result; };
const json = (method, body) => ['-X', method, '-H', 'content-type: application/json', '--data', JSON.stringify(body)];

const exists = call('/workers/scripts').some((s) => s.id === NAME); if (exists && flag !== '--update') throw new Error(`${NAME} already exists; pass --update to replace it`);
const ns = call('/storage/kv/namespaces?per_page=100').find((n) => n.title === KV) || call('/storage/kv/namespaces', json('POST', { title: KV }));
const have = new Set(call(`/storage/kv/namespaces/${ns.id}/keys?limit=1000`).map((k) => k.name)), { files, blobs } = manifest(); let sent = 0;
for (const b of blobs) for (let i = 0; i * CHUNK < b.buf.length; i++) { const key = `${b.hash}/${i}`; if (have.has(key)) continue;
  call(`/storage/kv/namespaces/${ns.id}/values/${encodeURIComponent(key)}`, ['-X', 'PUT', '-H', 'content-type: application/octet-stream', '--data-binary', '@-'], b.buf.subarray(i * CHUNK, (i + 1) * CHUNK)); sent++; }
console.log(`stored ${sent} new pieces for ${blobs.length} files`);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-')), w = (n, t) => { fs.writeFileSync(path.join(dir, n), t); return path.join(dir, n); };
const meta = w('metadata.json', JSON.stringify({ main_module: 'worker.js', compatibility_date: '2026-12-14', bindings: [{ type: 'kv_namespace', name: 'MEDIA', namespace_id: ns.id }] })), man = w('manifest.js', 'export default ' + JSON.stringify({ chunk: CHUNK, files }));
call(`/workers/scripts/${NAME}`, ['-X', 'PUT', '-F', `metadata=@${meta};type=application/json`, '-F', `worker.js=@${path.join(import.meta.dirname, 'worker.js')};type=application/javascript+module`, '-F', `manifest.js=@${man};type=application/javascript+module`]);
call(`/workers/scripts/${NAME}/subdomain`, json('POST', { enabled: true, previews_enabled: false }));
console.log(`https://${NAME}.${call('/workers/subdomain').subdomain}.workers.dev/`);
