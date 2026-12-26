// Serves one folder. No listing, no way out of the folder, nothing kept by the browser's shared cache.
import { createReadStream, promises as fs } from 'node:fs'
import path from 'node:path'

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.bin': 'application/octet-stream', '.ktx2': 'application/octet-stream', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json' }

// connect-src 'self' is what makes "loads nothing from outside" true even if a part tries to.
export const HEADERS = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; worker-src 'self' blob:; manifest-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Cross-Origin-Opener-Policy': 'same-origin',
}

export function send(res, status, body, headers = {}) {
  res.writeHead(status, { ...HEADERS, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...headers })
  res.end(body)
}

export async function serveFile(root, req, res, { keep = false } = {}) {
  let name
  try { name = decodeURIComponent(new URL(req.url, 'http://x').pathname) } catch { return send(res, 400, 'Bad address') }
  if (name.endsWith('/')) name += 'index.html'
  const file = path.join(root, path.normalize(name))
  if (!file.startsWith(root + path.sep) || name.includes('\0') || path.basename(file).startsWith('.')) return send(res, 404, 'Not here')
  let stat
  try { stat = await fs.stat(file) } catch { return send(res, 404, 'Not here') }
  if (!stat.isFile()) return send(res, 404, 'Not here')
  // A build comes with squeezed copies of its data, code and styles.
  let from = file, size = stat.size
  const small = /\bgzip\b/.test(req.headers['accept-encoding'] ?? '') && await fs.stat(`${file}.gz`).catch(() => null)
  if (small && small.mtimeMs >= stat.mtimeMs) { from = `${file}.gz`; size = small.size }
  const squeezed = from === file ? {} : { 'Content-Encoding': 'gzip' }
  const tag = `"${stat.size.toString(36)}-${Math.round(stat.mtimeMs).toString(36)}${from === file ? '' : '-z'}"`
  // On a phone nothing is stored. On this Mac the browser may keep a copy, but asks each time if it's still right.
  // A file whose address changes with its contents never needs asking about again. The flight's maps go by that rule on a phone too,
  // since they hold nothing about the family, and loading them again on every return fills up its memory.
  const fixed = /^\/(img\/[0-9a-f]{16}-|assets\/|parts\/\w+-[0-9a-f]{10}\/)/.test(name), maps = /^\/parts\/flight-[0-9a-f]{10}\//.test(name)
  const cache = keep && fixed ? 'private, max-age=31536000, immutable' : keep ? 'private, no-cache' : maps ? 'private, max-age=86400, immutable' : 'no-store'
  if (keep && req.headers['if-none-match'] === tag) { res.writeHead(304, { ...HEADERS, 'Cache-Control': cache, ETag: tag, ...(small ? { Vary: 'Accept-Encoding' } : {}) }); return res.end() }
  res.writeHead(200, { ...HEADERS, 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'Content-Length': size, 'Cache-Control': cache, ...(small ? { Vary: 'Accept-Encoding' } : {}), ...squeezed, ...(keep ? { ETag: tag } : {}) })
  if (req.method === 'HEAD') return res.end()
  createReadStream(from).on('error', () => res.destroy()).pipe(res)
}
