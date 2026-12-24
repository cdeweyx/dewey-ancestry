// The same site behind a password, for the day it's hosted. Anything that runs Node can run this.
//   DEWEY_PASSWORD_HASH="$(node server/hosted.mjs --hash)" node server/hosted.mjs --site <built site> --port 8080
// Put it behind https. It refuses to start without a password, or with a build that wasn't made for hosting.
import http from 'node:http'
import path from 'node:path'
import { readFileSync } from 'node:fs'
import { serveFile, send } from './files.mjs'
import { createGate, hashPassword } from './gate.mjs'

export function hostedServer({ root, hash, secure = true }) {
  root = path.resolve(root)
  if (!/^[a-f0-9]{32}:[a-f0-9]{64}$/.test(hash ?? '')) throw new Error('Set DEWEY_PASSWORD_HASH first. Make one with --hash.')
  if (JSON.parse(readFileSync(path.join(root, 'data/site.json'), 'utf8')).hosted !== true) throw new Error('This build is for the Mac only. Make one with npm run build:hosted.')
  const gate = createGate({ hash, secure })
  return http.createServer(async (req, res) => {
    if (!(await gate(req, res))) return
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Not allowed')
    serveFile(root, req, res)
  })
}

if (import.meta.main) {
  const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1] }
  if (process.argv.includes('--hash')) {
    process.stderr.write('Type the password, then press Return: ')
    process.stdin.once('data', (d) => { console.log(hashPassword(String(d))); process.exit(0) })
  } else {
    const port = Number(arg('port', process.env.PORT ?? 8080))
    hostedServer({ root: arg('site', 'site'), hash: process.env.DEWEY_PASSWORD_HASH }).listen(port, () => console.log(`Listening on ${port}`))
  }
}
