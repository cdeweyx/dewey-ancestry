// The password gate. Until the password is right, every address gives this sign-in page or a 401, and nothing else:
// no page, picture, script or data file. Used for the phone. The hosted copy has its own, in host/src/worker.js.
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { HEADERS, send } from './files.mjs'

const TRIES = 8
const WAIT = 60_000
const LIFE = 12 * 3600_000

const page = (note) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><title>Sign in</title><style>
*{box-sizing:border-box;margin:0}body{min-height:100dvh;display:grid;place-items:center;padding:24px;background:#12313c;color:#fbf5e9;font:18px/1.5 system-ui,sans-serif}form{width:min(380px,100%)}h1{font:500 34px/1.1 Didot,"Bodoni 72",Georgia,serif;margin-bottom:22px}label{display:block;font-weight:600;margin-bottom:8px}input,button{width:100%;min-height:54px;border-radius:14px;font:inherit}input{padding:0 16px;border:2px solid #8fb0b8;background:#fffaf0;color:#1d1a16}button{margin-top:14px;border:0;background:#fbf5e9;color:#1d1a16;font-weight:650}p{min-height:27px;margin-top:14px}:focus-visible{outline:3px solid #ffd58a;outline-offset:3px}</style></head><body><form method="post" action="/sign-in"><h1>This site is private</h1><label for="p">Password</label><input id="p" name="password" type="password" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" required autofocus><button>Open</button><p role="alert">${note}</p></form></body></html>`

export const hashPassword = (password, salt = randomBytes(16)) => `${salt.toString('hex')}:${scryptSync(tidy(password), salt, 32).toString('hex')}`
const tidy = (s) => s.trim().toLowerCase().replace(/[\s-]+/g, ' ')

export function createGate({ hash, secure = false }) {
  const [salt, want] = hash.split(':').map((x) => Buffer.from(x, 'hex'))
  const sessions = new Map()
  let wrong = 0
  let until = 0

  const signedIn = (req) => {
    const id = /(?:^|;\s*)visit=([a-f0-9]{64})/.exec(req.headers.cookie ?? '')?.[1]
    const ends = id && sessions.get(id)
    if (!ends) return false
    if (ends < Date.now()) { sessions.delete(id); return false }
    return true
  }

  const body = (req) => new Promise((ok, no) => {
    let s = ''
    req.on('data', (c) => { s += c; if (s.length > 2000) { no(new Error('too long')); req.destroy() } })
    req.on('end', () => ok(s)); req.on('error', no)
  })

  /** Returns true when the visitor may go on. Otherwise it has already answered. */
  return async function gate(req, res) {
    const url = new URL(req.url, 'http://x')
    if (signedIn(req)) {
      if (url.pathname !== '/sign-in') return true
      res.writeHead(303, { ...HEADERS, Location: '/', 'Cache-Control': 'no-store' }); res.end(); return false
    }
    const html = { 'Content-Type': 'text/html; charset=utf-8' }
    if (req.method === 'POST' && url.pathname === '/sign-in') {
      if (Date.now() < until) { send(res, 429, page('Too many tries. Wait a minute, then try again.'), html); return false }
      let given = ''
      try { given = new URLSearchParams(await body(req)).get('password') ?? '' } catch { return false }
      const right = timingSafeEqual(scryptSync(tidy(given), salt, 32), want)
      if (!right) {
        if (++wrong >= TRIES) { wrong = 0; until = Date.now() + WAIT }
        send(res, 401, page('That password isn’t right. Try again.'), html); return false
      }
      wrong = 0
      const id = randomBytes(32).toString('hex')
      sessions.set(id, Date.now() + LIFE)
      res.writeHead(303, { ...HEADERS, Location: '/', 'Cache-Control': 'no-store', 'Set-Cookie': `visit=${id}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${LIFE / 1000}${secure ? '; Secure' : ''}` })
      res.end(); return false
    }
    if (req.method === 'GET' && (url.pathname === '/' || (req.headers.accept ?? '').includes('text/html'))) send(res, 401, page(''), html)
    else send(res, 401, 'Sign in first')
    return false
  }
}
