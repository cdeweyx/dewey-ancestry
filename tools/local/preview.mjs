// Build in memory. Never expose a directory, a dev server, a file endpoint or a proxy.
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export async function preview(demo) {
  const { build } = await import('vite')
  const { configFor } = await import('../../vite.config.ts')
  const root = import.meta.dirname
  const notices = readFileSync(new URL('../../app/public/notices.txt', import.meta.url), 'utf8')
  const { rolldownOptions } = configFor(notices).build
  const result = await build({
    root, configFile: false, envDir: false, publicDir: false, logLevel: 'silent',
    define: { __DEMO__: demo ? JSON.stringify(readFileSync(new URL('merrows.json', import.meta.url), 'utf8')) : 'null' },
    build: { rolldownOptions, write: false, target: ['chrome120', 'safari17'], modulePreload: false },
  })
  const mime = { html: 'text/html', js: 'text/javascript', css: 'text/css' }
  const files = new Map()
  for (const item of result.output) {
    const type = mime[item.fileName.split('.').at(-1)]
    if (type) files.set('/' + item.fileName, [type + '; charset=utf-8', item.code ?? item.source])
  }
  for (const name of ['goudy', 'hanken']) {
    const path = '/fonts/' + name + '.woff2'
    files.set(path, ['font/woff2', readFileSync(new URL('../../app/public' + path, import.meta.url))])
  }
  files.set('/notices.txt', ['text/plain; charset=utf-8', notices])
  files.set('/fonts/OFL.txt', ['text/plain; charset=utf-8', readFileSync(new URL('../../app/public/fonts/OFL.txt', import.meta.url))])
  const server = createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
    const file = files.get(req.url === '/' ? '/index.html' : req.url)
    if (req.headers.host !== '127.0.0.1:' + req.socket.localPort || req.method !== 'GET' || !file) return res.writeHead(404).end()
    res.writeHead(200, { 'Content-Type': file[0] }).end(file[1])
  })
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve))
  return server
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.length > 3 || (process.argv.length === 3 && process.argv[2] !== '--demo')) {
    console.error('Use node tools/local/preview.mjs with no arguments or --demo. Never pass a file or name.')
    process.exitCode = 1
  } else {
    try {
      const server = await preview(process.argv[2] === '--demo')
      console.log('Open http://127.0.0.1:' + server.address().port + '/ in a private window. Close it when done, then press Ctrl+C here.')
    } catch {
      console.error('Couldn’t start the preview. Use Node 24 or later and run npm ci in the project folder, then try again.')
      process.exitCode = 1
    }
  }
}
