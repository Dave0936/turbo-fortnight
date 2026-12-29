// Packs dist/ into one Cloudflare Worker: every file is a binary module, served from memory.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { extname, join, relative } from 'node:path'

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' }
const out = '.worker'
rmSync(out, { recursive: true, force: true }); mkdirSync(out)

const files = readdirSync('dist', { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => join(f.parentPath, f.name)).sort()
const rows = files.map((f, i) => {
  const path = '/' + relative('dist', f).replaceAll('\\', '/'), type = TYPES[extname(f)]
  if (!type) throw new Error(`No content type for ${path}`)
  cpSync(f, `${out}/f${i}.bin`)
  // Hashed names never change; the page itself is always checked; photos and fonts keep for a day.
  const cache = path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : type.startsWith('text/html') ? 'no-cache' : 'public, max-age=86400'
  return `  ${JSON.stringify(path)}: [f${i}, ${JSON.stringify(type)}, ${JSON.stringify(cache)}, ${JSON.stringify(`"${createHash('sha256').update(readFileSync(f)).digest('hex').slice(0, 16)}"`)}]`
})

writeFileSync(`${out}/index.js`, `${files.map((_, i) => `import f${i} from './f${i}.bin'`).join('\n')}

const FILES = {
${rows.join(',\n')}
}

export default {
  fetch(request) {
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } })
    const { pathname } = new URL(request.url), path = pathname === '/' ? '/index.html' : pathname
    if (!Object.hasOwn(FILES, path)) return new Response('Not found', { status: 404 })
    const [body, type, cache, etag] = FILES[path]
    const headers = { 'Content-Type': type, 'Cache-Control': cache, ETag: etag, 'X-Content-Type-Options': 'nosniff' }
    const seen = (request.headers.get('If-None-Match') || '').split(',').some(t => t.trim().replace(/^W\\//, '') === etag)
    if (seen) return new Response(null, { status: 304, headers })
    return new Response(request.method === 'HEAD' ? null : body, { headers })
  }
}
`)
console.log(`${files.length} files packed into ${out}/`)
