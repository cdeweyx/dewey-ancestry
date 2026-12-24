// Runs the site on this Mac. It answers this Mac only, and stops itself when the last window closes.
// A phone on the same Wi-Fi gets in only after somebody presses "On your phone" here, with a new password each time.
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { randomInt } from 'node:crypto'
import { existsSync } from 'node:fs'
import { serveFile, send, HEADERS } from './files.mjs'
import { createGate, hashPassword } from './gate.mjs'
import { WORDS } from './words.mjs'

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1] }
const has = (n) => process.argv.includes(`--${n}`)

export function lanAddress(nets = os.networkInterfaces()) {
  const all = Object.entries(nets).flatMap(([name, list]) => (list ?? []).filter((a) => a.family === 'IPv4' && !a.internal && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address)).map((a) => ({ name, address: a.address })))
  return (all.find((a) => a.name === 'en0') ?? all.find((a) => a.name.startsWith('en')))?.address ?? null
}

export function startServer({ root, port = 4317, grace = 45_000, stay = false, onExit = () => process.exit(0), lan = lanAddress }) {
  root = path.resolve(root)
  let phone = null
  let windows = 0
  let timer = null
  let opened = false

  const stopPhone = () => { if (!phone) return; phone.server.closeAllConnections(); phone.server.close(); phone = null }
  const soon = () => {
    clearTimeout(timer)
    if (stay || windows > 0) return
    timer = setTimeout(() => { if (windows === 0) { stopPhone(); main.closeAllConnections(); main.close(() => onExit()) } }, opened ? grace : Math.max(grace, 180_000))
  }

  const startPhone = async () => {
    if (phone) return phone.info
    const address = lan()
    if (!address) throw new Error('no wifi')
    const password = Array.from({ length: 4 }, () => WORDS[randomInt(WORDS.length)]).join(' ')
    const gate = createGate({ hash: hashPassword(password) })
    const server = http.createServer(async (req, res) => {
      if (req.headers.host !== `${address}:${server.address().port}`) return send(res, 421, 'Not here')
      if (!(await gate(req, res))) return
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Not allowed')
      serveFile(root, req, res)
    })
    await new Promise((ok, no) => { server.once('error', no); server.listen(0, address, ok) })
    phone = { server, info: { url: `http://${address}:${server.address().port}/`, password } }
    return phone.info
  }

  const main = http.createServer(async (req, res) => {
    // Only pages opened as localhost count. This stops another website from reading the family through this port.
    if (!/^(localhost|127\.0\.0\.1):\d+$/.test(req.headers.host ?? '')) return send(res, 421, 'Not here')
    const { pathname } = new URL(req.url, 'http://x')
    const json = (v, status = 200) => send(res, status, JSON.stringify(v), { 'Content-Type': 'application/json' })
    if (pathname === '/alive') {
      if (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin') return send(res, 403, 'Not allowed')
      windows++; opened = true; clearTimeout(timer)
      res.writeHead(200, { ...HEADERS, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' })
      res.write('data: here\n\n')
      const beat = setInterval(() => res.write(': \n\n'), 15_000)
      res.on('close', () => { clearInterval(beat); windows--; soon() })
      return
    }
    if (pathname === '/phone') {
      if (req.headers['x-dewey'] !== '1') return send(res, 403, 'Not allowed')
      if (req.method === 'GET') return json({ on: !!phone, ...(phone?.info ?? {}) })
      if (req.method === 'POST') { try { return json({ on: true, ...(await startPhone()) }) } catch { return json({ on: false, why: 'This Mac isn’t on Wi-Fi.' }, 503) } }
      if (req.method === 'DELETE') { stopPhone(); return json({ on: false }) }
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Not allowed')
    serveFile(root, req, res, { keep: true })
  })

  return new Promise((ok, no) => {
    main.once('error', no)
    main.listen(port, '127.0.0.1', () => { soon(); ok({ url: `http://localhost:${main.address().port}/`, close: () => { clearTimeout(timer); stopPhone(); main.closeAllConnections(); main.close() }, startPhone, stopPhone }) })
  })
}

const show = (url) => { if (has('open')) spawn('/usr/bin/open', [url], { stdio: 'ignore', detached: true }).unref(); else console.log(url) }

if (import.meta.main) {
  const root = path.resolve(arg('site', 'build/sample'))
  const port = Number(arg('port', 4317))
  if (!existsSync(path.join(root, 'index.html'))) { console.error(`There's no built site in ${root}`); process.exit(1) }
  try {
    const { url } = await startServer({ root, port, stay: has('stay') })
    show(url)
  } catch (e) {
    if (e.code !== 'EADDRINUSE') throw e
    show(`http://localhost:${port}/`) // it's already running, so just open another window
  }
}
