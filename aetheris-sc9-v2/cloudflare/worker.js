// Serves the built site from KV. Each key is a path in dist/, with its type and hash as metadata.
const missing = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Page not found</title>
<body style="margin:0;min-height:100vh;display:grid;place-content:center;gap:12px;padding:24px;background:#2e3134;color:#f3f3f0;font:18px/1.5 'Times New Roman',serif"><p style="margin:0">That page does not exist.</p><a href="/" style="color:inherit">Go to the SC-9</a>`;

export default {
  async fetch(request, env) {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
    }
    let key;
    try { key = decodeURIComponent(new URL(request.url).pathname).slice(1) || 'index.html'; } catch { key = ''; }
    const fixed = key.startsWith('assets/'); // names there carry a content hash
    const { value, metadata } = key && key.length < 400
      ? await env.SITE.getWithMetadata(key, { type: 'stream', cacheTtl: fixed ? 86400 : 60 })
      : {};
    if (!value) return new Response(missing, { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } });

    const headers = {
      'content-type': metadata.type,
      'cache-control': fixed ? 'public, max-age=31536000, immutable' : 'public, max-age=0, must-revalidate',
      etag: `"${metadata.hash}"`,
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'strict-origin-when-cross-origin',
    };
    if ((request.headers.get('if-none-match') ?? '').includes(metadata.hash)) {
      await value.cancel();
      return new Response(null, { status: 304, headers });
    }
    if (request.method === 'HEAD') { await value.cancel(); return new Response(null, { headers }); }
    return new Response(value, { headers });
  },
};
