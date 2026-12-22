// Serves the page. Text files travel with the Worker; pictures, fonts and video sit in KV in 2 MB pieces,
// so a Range request (needed by Safari, and by every browser for seeking) reads only the pieces it covers.
import MANIFEST from './manifest.js';
const { chunk: CHUNK, files: FILES } = MANIFEST;

export default {
  async fetch(request, env) {
    const head = request.method === 'HEAD';
    if (request.method !== 'GET' && !head) return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
    const { pathname } = new URL(request.url), path = pathname === '/' ? '/index.html' : pathname;
    const f = Object.hasOwn(FILES, path) ? FILES[path] : null;
    if (!f) return new Response('Page not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    const headers = new Headers({ 'content-type': f.type, etag: `"${f.hash}"`, 'accept-ranges': 'bytes', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex', 'referrer-policy': 'strict-origin-when-cross-origin',
      'cache-control': f.text === undefined ? 'public, max-age=86400' : 'public, max-age=0, must-revalidate' });
    if ((request.headers.get('if-none-match') || '').includes(f.hash)) return new Response(null, { status: 304, headers });
    if (f.text !== undefined) { headers.delete('accept-ranges'); return new Response(head ? null : f.text, { headers }); }

    let from = 0, to = f.size - 1, status = 200;
    const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') || ''), ifRange = request.headers.get('if-range');
    if (range && (range[1] || range[2]) && (!ifRange || ifRange.includes(f.hash))) {
      if (range[1]) { from = +range[1]; if (range[2]) to = Math.min(+range[2], to); } else from = Math.max(0, f.size - +range[2]);
      if (from > to) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${f.size}` } });
      status = 206; headers.set('content-range', `bytes ${from}-${to}/${f.size}`);
    }
    headers.set('content-length', String(to - from + 1));
    if (head) return new Response(null, { status, headers });

    const first = Math.floor(from / CHUNK), last = Math.floor(to / CHUNK);
    const piece = async (i) => {
      const v = await env.MEDIA.get(`${f.hash}/${i}`, { type: 'arrayBuffer', cacheTtl: 86400 });
      if (!v) throw new Error(`missing ${path} piece ${i}`);
      return new Uint8Array(v).subarray(i === first ? from % CHUNK : 0, i === last ? (to % CHUNK) + 1 : CHUNK);
    };
    let start;
    try { start = await piece(first); } catch (e) { console.error(e.message); return new Response('Temporarily unavailable', { status: 503, headers: { 'retry-after': '30' } }); }
    if (first === last) return new Response(start, { status, headers });
    let i = first;
    const body = new ReadableStream({
      async pull(c) { try { c.enqueue(i === first ? start : await piece(i)); if (i++ === last) c.close(); } catch (e) { console.error(e.message); c.error(e); } },
    });
    return new Response(body, { status, headers });
  },
};
