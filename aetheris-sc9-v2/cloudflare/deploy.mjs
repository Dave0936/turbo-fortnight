// Deploys dist/ using plain Cloudflare API calls only: files go to KV, worker.js serves them.
// For places where `npx wrangler deploy` cannot upload static files. Run `npm run build` first.
// Needs CLOUDFLARE_ACCOUNT_ID, and CLOUDFLARE_API_TOKEN unless a proxy adds the credential.
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';

const name = 'aetheris-sc9-v2';
const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token = 'added-by-proxy' } = process.env;
if (!account) throw new Error('Set CLOUDFLARE_ACCOUNT_ID.');
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.pdf': 'application/pdf' };

async function api(method, path, body) {
  const json = body && !(body instanceof FormData);
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/${path}`, {
    method, body: json ? JSON.stringify(body) : body,
    headers: { authorization: `Bearer ${token}`, ...(json ? { 'content-type': 'application/json' } : {}) },
  });
  const d = await r.json();
  if (!d.success) throw new Error(`${method} ${path}: ${r.status} ${JSON.stringify(d.errors)}`);
  return d.result;
}

const spaces = await api('GET', 'storage/kv/namespaces?per_page=100');
const space = spaces.find((s) => s.title === `${name}-files`) ?? await api('POST', 'storage/kv/namespaces', { title: `${name}-files` });

const files = [];
for (const e of await readdir('dist', { recursive: true, withFileTypes: true })) {
  if (!e.isFile() || e.name.startsWith('_')) continue;
  const path = join(e.parentPath, e.name);
  const type = types[extname(e.name)];
  if (!type) throw new Error(`No content type for ${path}`);
  const data = await readFile(path);
  files.push({ key: path.slice('dist/'.length), value: data.toString('base64'), base64: true, metadata: { type, hash: createHash('sha256').update(data).digest('hex').slice(0, 20) } });
}
// Pages go last, so nothing points at a file that has not been stored yet.
files.sort((a, b) => a.key.endsWith('.html') - b.key.endsWith('.html'));
for (let i = 0; i < files.length; i += 25) {
  const r = await api('PUT', `storage/kv/namespaces/${space.id}/bulk`, files.slice(i, i + 25));
  if (r?.unsuccessful_keys?.length) throw new Error(`Not stored: ${r.unsuccessful_keys}`);
}
console.log(`${files.length} files stored in ${space.title}`);

const form = new FormData();
form.set('metadata', new Blob([JSON.stringify({ main_module: 'worker.js', compatibility_date: '2026-12-01', bindings: [{ type: 'kv_namespace', name: 'SITE', namespace_id: space.id }] })], { type: 'application/json' }));
form.set('worker.js', new File([await readFile(new URL('./worker.js', import.meta.url))], 'worker.js', { type: 'application/javascript+module' }));
await api('PUT', `workers/scripts/${name}`, form);
await api('POST', `workers/scripts/${name}/subdomain`, { enabled: true, previews_enabled: false });
const { subdomain } = await api('GET', 'workers/subdomain');
console.log(`https://${name}.${subdomain}.workers.dev`);
