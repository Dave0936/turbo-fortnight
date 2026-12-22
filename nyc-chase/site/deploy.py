"""Publish public/ to Cloudflare Workers (name: nycchase).

    python build.py && python deploy.py           # needs CLOUDFLARE_API_TOKEN, or a proxy that adds it
    python deploy.py --pack DIR                   # only write the Worker modules and KV chunks to DIR, for local tests
"""
import hashlib, json, os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
NAME, SPACE, CHUNK = 'nycchase', 'nycchase-media', 2 * 1024 * 1024
R = Path(__file__).parent; P = R / 'public'
TYPES = {'.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.woff2': 'font/woff2'}
files, chunks = {}, {}
for p in sorted(q for q in P.rglob('*') if q.is_file()):
    b = p.read_bytes(); h = hashlib.sha256(b).hexdigest()[:20]; e = dict(type=TYPES[p.suffix], hash=h, size=len(b))
    if p.suffix in ('.html', '.css', '.js', '.svg'): e['text'] = b.decode()
    else: chunks.update({f'{h}/{i}': b[i * CHUNK:(i + 1) * CHUNK] for i in range((len(b) + CHUNK - 1) // CHUNK)})
    files['/' + p.relative_to(P).as_posix()] = e
W = Path(sys.argv[2] if sys.argv[1:2] == ['--pack'] else tempfile.mkdtemp()); (W / 'kv').mkdir(parents=True, exist_ok=True)
(W / 'manifest.json').write_text(json.dumps(dict(chunk=CHUNK, files=files)))
# the Worker API has no JSON module type, so the manifest ships as a small JS module
(W / 'manifest.js').write_text('export default ' + json.dumps(dict(chunk=CHUNK, files=files)) + ';'); (W / 'worker.js').write_text((R / 'src/worker.js').read_text().replace('./manifest.json', './manifest.js'))
for k, v in chunks.items(): (W / 'kv' / k.replace('/', '_')).write_bytes(v)
print(len(files), 'files,', len(chunks), 'chunks'); 
if sys.argv[1:2] == ['--pack']: sys.exit()

def api(path, *args, ok=True):
    auth = ['-H', 'Authorization: Bearer ' + os.environ['CLOUDFLARE_API_TOKEN']] if os.environ.get('CLOUDFLARE_API_TOKEN') else []
    d = json.loads(subprocess.run(['curl', '-sS', '--retry', '3', *auth, *args, 'https://api.cloudflare.com/client/v4' + path], capture_output=True, text=True, check=True).stdout)
    if ok and not d['success']: raise SystemExit(f'{path}: {d["errors"]}')
    return d['result']
J = ['-H', 'Content-Type: application/json', '--data']
acct = os.environ.get('CLOUDFLARE_ACCOUNT_ID') or api('/accounts')[0]['id']; K = f'/accounts/{acct}/storage/kv/namespaces'; S = f'/accounts/{acct}/workers/scripts/{NAME}'
ns = next((n['id'] for n in api(K + '?per_page=100') if n['title'] == SPACE), None) or api(K, '-X', 'POST', *J, json.dumps(dict(title=SPACE)))['id']
have = {k['name'] for k in api(f'{K}/{ns}/keys?limit=1000')}; todo = [k for k in chunks if k not in have]
with ThreadPoolExecutor(4) as ex: list(ex.map(lambda k: api(f'{K}/{ns}/values/{k.replace("/", "%2F")}', '-X', 'PUT', '-H', 'Content-Type: application/octet-stream', '--data-binary', f'@{W / "kv" / k.replace("/", "_")}'), todo))
print('uploaded', len(todo), 'chunks')
meta = dict(main_module='worker.js', compatibility_date='2026-12-14', bindings=[dict(type='kv_namespace', name='MEDIA', namespace_id=ns)])
(W / 'meta.json').write_text(json.dumps(meta))
api(S, '-X', 'PUT', '-F', f'metadata=@{W}/meta.json;type=application/json', '-F', f'worker.js=@{W}/worker.js;type=application/javascript+module', '-F', f'manifest.js=@{W}/manifest.js;type=application/javascript+module')
api(S + '/subdomain', '-X', 'POST', *J, json.dumps(dict(enabled=True, previews_enabled=False)))
print('live at', f'https://{NAME}.{api(f"/accounts/{acct}/workers/subdomain")["subdomain"]}.workers.dev/')
