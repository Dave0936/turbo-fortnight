// Serves the page. Text files ship with the Worker; pictures, fonts and film live in KV, split into chunks so that
// byte-range requests (needed by Safari, and for seeking) read only the pieces they cover.
import FILES from './manifest.json';
const CHUNK = FILES.chunk;
export default {
  async fetch(request, env) {
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
    let path = new URL(request.url).pathname; if (path === '/') path = '/index.html';
    const f = Object.hasOwn(FILES.files, path) ? FILES.files[path] : null;
    if (!f) return new Response('Page not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    const h = new Headers({ 'content-type': f.type, etag: `"${f.hash}"`, 'accept-ranges': 'bytes', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex', 'referrer-policy': 'strict-origin-when-cross-origin',
      'cache-control': f.text === undefined ? 'public, max-age=86400' : 'public, max-age=0, must-revalidate' });
    if ((request.headers.get('if-none-match') || '').includes(f.hash)) return new Response(null, { status: 304, headers: h });
    if (f.text !== undefined) return new Response(request.method === 'HEAD' ? null : f.text, { headers: h });

    let a = 0, b = f.size - 1, status = 200;
    const m = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') || ''), ir = request.headers.get('if-range');
    if (m && (m[1] || m[2]) && (!ir || ir.includes(f.hash))) {
      a = m[1] ? +m[1] : Math.max(0, f.size - +m[2]); if (m[1] && m[2]) b = Math.min(+m[2], b);
      if (a >= f.size || a > b) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${f.size}` } });
      status = 206; h.set('content-range', `bytes ${a}-${b}/${f.size}`);
    }
    h.set('content-length', String(b - a + 1));
    if (request.method === 'HEAD') return new Response(null, { status, headers: h });
    const get = async i => { const v = await env.MEDIA.get(`${f.hash}/${i}`, { type: 'arrayBuffer', cacheTtl: 86400 }); if (!v) throw new Error(`missing ${path} #${i}`); return new Uint8Array(v); };
    let i = Math.floor(a / CHUNK); const last = Math.floor(b / CHUNK), cut = (v, n) => v.subarray(n === Math.floor(a / CHUNK) ? a % CHUNK : 0, n === last ? b % CHUNK + 1 : CHUNK);
    let first; try { first = cut(await get(i), i); } catch (e) { return new Response('Temporarily unavailable', { status: 503, headers: { 'retry-after': '30' } }); }
    if (i === last) return new Response(first, { status, headers: h });
    const { readable, writable } = new FixedLengthStream(b - a + 1);
    (async () => { const w = writable.getWriter(); try { await w.write(first); while (++i <= last) await w.write(cut(await get(i), i)); await w.close(); } catch (e) { await w.abort(e).catch(() => {}); } })();
    return new Response(readable, { status, headers: h });
  },
};
