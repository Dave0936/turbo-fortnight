// Stark app Worker.
// Static files in public/ are served by Cloudflare's asset handling before this
// code runs. The Worker only answers requests that match no file:
//   /config.js  the browser settings, built from the Worker's variables
//   anything else  falls through to the assets (404 page)
//
// Supabase stays off until both SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are set
// (Cloudflare dashboard → Workers & Pages → stark-app → Settings → Variables and Secrets,
// or .dev.vars when running locally). The publishable key is designed to be public;
// the database is protected by the row level security in supabase/migrations.
// Never put the secret / service_role key here.

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/config.js') {
      const config = {
        supabaseUrl: (env.SUPABASE_URL || '').trim(),
        supabaseKey: (env.SUPABASE_PUBLISHABLE_KEY || '').trim(),
      };
      return new Response(`window.STARK_CONFIG = ${JSON.stringify(config)};\n`, {
        headers: {
          'content-type': 'text/javascript; charset=utf-8',
          'cache-control': 'no-store',
        },
      });
    }

    return env.ASSETS.fetch(request);
  },
};
