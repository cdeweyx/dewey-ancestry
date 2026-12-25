// The door to the hosted site. It runs before every file: without the password, a visitor gets the sign-in page or a
// plain refusal, and nothing else. If a secret is missing it refuses everyone.
import { DurableObject } from 'cloudflare:workers'
import PAGE from './open/sign-in.html' // the finished page, or a copy of the plain one beside this file
import SHARE from './open/share.jpg'
import ICON from './open/apple-touch-icon.png'

const DAYS = 30, YEAR = 365
// The password is short enough to guess, so the limit on guesses is what protects it. One visitor gets a few tries, then
// waits longer after each wrong one. Everyone new shares one cap, so many addresses can't share the guessing. A device that
// has signed in before has its own count and skips the shared cap, so a stranger guessing can't lock the family out.
const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR
const FREE_TRIES = 5, WAITS = [1 * MIN, 5 * MIN, 15 * MIN, 60 * MIN]
const SHARED_TRIES = 20, SHARED_SPAN = HOUR

export const HEADERS = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; worker-src 'self' blob:; manifest-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow, noarchive, noimageindex',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Strict-Transport-Security': 'max-age=31536000',
}
const PAGE_CSP = "default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src 'self' data:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"

// The only files anybody can get without the password: what a chat app shows when somebody shares the link. They're part of the door itself,
// so asking for one never reaches the family's files. The name has to match exactly. Anything else, however close, is refused like the rest.
const OPEN = new Map([['/share.jpg', [SHARE, 'image/jpeg']], ['/apple-touch-icon.png', [ICON, 'image/png']]])
const open = ([file, type], head) => answer(200, head ? null : file, { 'Content-Type': type, 'Content-Length': String(file.byteLength), 'Cache-Control': 'public, max-age=86400', 'Cross-Origin-Resource-Policy': 'cross-origin' })

const page = (note) => PAGE.replace('{{note}}', () => note)

const answer = (status, body, headers = {}) => new Response(body, { status, headers: { ...HEADERS, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...headers } })
const signInPage = (status, note = '', headers = {}) => answer(status, page(note), { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store, no-transform', 'Content-Security-Policy': PAGE_CSP, ...headers })

const bytes = (s) => new TextEncoder().encode(s)
const unhex = (s) => Uint8Array.from(s.match(/../g) ?? [], (x) => parseInt(x, 16))
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
const hmac = (secret) => crypto.subtle.importKey('raw', bytes(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])

/** Same rule as the Mac's own gate: capitals, extra spaces and dashes don't matter. */
export const tidy = (s) => s.trim().toLowerCase().replace(/[\s-]+/g, ' ')

const cookie = (request, name, shape) => new RegExp(`(?:^|;\\s*)${name}=(${shape})\\.([a-f0-9]{64})(?:;|$)`).exec(request.headers.get('Cookie') ?? '')
const sign = async (secret, text) => hex(await crypto.subtle.sign('HMAC', await hmac(secret), bytes(text)))
const matches = async (secret, sig, text) => crypto.subtle.verify('HMAC', await hmac(secret), unhex(sig), bytes(text))

// A visit names its end and is signed. The signature covers the password's fingerprint too, so a new password ends every visit.
const visitText = (env, ends) => `visit:${ends}:${env.PASSWORD_PRINT}`
/** When this visitor's visit ends, or 0 if they aren't signed in. */
async function signedIn(request, env) {
  const m = cookie(request, '__Host-visit', '\\d{13}')
  return m && Number(m[1]) > Date.now() && (await matches(env.COOKIE_KEY, m[2], visitText(env, m[1]))) ? Number(m[1]) : 0
}
// The page can't read the visit's own cookie, so this one goes beside it and ends with it. It opens nothing: it's how a tab left open can
// tell at once that the visit is over (app/public/first.js). An older visit gets it with its next page.
const HERE = '__Host-here'
const here = (seconds) => `${HERE}=${seconds ? 1 : ''}; Path=/; Max-Age=${seconds}; Secure; SameSite=Lax`
/** The id of a device that has signed in before. It opens nothing by itself. */
async function knownDevice(request, env) {
  const m = cookie(request, '__Host-device', '[a-f0-9]{32}')
  return m && (await matches(env.COOKIE_KEY, m[2], `device:${m[1]}`)) ? m[1] : null
}

async function readForm(request) {
  const reader = request.body?.getReader()
  let text = '', size = 0
  const decoder = new TextDecoder()
  while (reader) {
    const { done, value } = await reader.read()
    if (done) break
    if ((size += value.length) > 2000) { await reader.cancel(); return null }
    text += decoder.decode(value, { stream: true })
  }
  return new URLSearchParams(text).get('password') ?? ''
}

// One visitor is one IPv4 address, or one home's block of IPv6 addresses. Only a signed fingerprint of it is kept.
async function visitor(request, env) {
  const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown'
  let who = ip
  if (ip.includes(':')) {
    const [a, b = ''] = ip.split('::'), head = a.split(':'), tail = b.split(':').filter(Boolean)
    const all = ip.includes('::') ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head
    who = all.slice(0, 4).join(':')
  }
  return (await sign(env.COOKIE_KEY, `visitor:${who}`)).slice(0, 32)
}

async function signIn(request, env) {
  if (request.headers.get('Sec-Fetch-Site') === 'cross-site') return signInPage(403, 'Type the password here to open the site.')
  const given = await readForm(request)
  if (given === null) return signInPage(413, 'That’s too long to be the password.')
  const guesses = env.GUESSES.get(env.GUESSES.idFromName('all'))
  const device = await knownDevice(request, env), who = device ? `device:${device}` : await visitor(request, env)
  // Counted before it's checked, so many tries at once can't slip past.
  const wait = await guesses.take(who, !device)
  if (wait) {
    const m = Math.ceil(wait / MIN)
    return signInPage(429, `Too many tries. Wait ${m} minute${m === 1 ? '' : 's'}, then try again.`, { 'Retry-After': String(Math.ceil(wait / 1000)) })
  }
  if (!(await matches(env.PASSWORD_KEY, env.PASSWORD_PRINT, `password:${tidy(given)}`))) return signInPage(401, 'That password isn’t right. Try again.')
  await guesses.right(who, !device)
  const ends = Date.now() + DAYS * DAY, id = device ?? hex(crypto.getRandomValues(new Uint8Array(16)))
  const res = answer(303, null, { Location: '/' })
  const set = (name, value, days) => res.headers.append('Set-Cookie', `${name}=${value}; Path=/; Max-Age=${days * 86_400}; Secure; HttpOnly; SameSite=Lax`)
  set('__Host-visit', `${ends}.${await sign(env.COOKIE_KEY, visitText(env, ends))}`, DAYS)
  set('__Host-device', `${id}.${await sign(env.COOKIE_KEY, `device:${id}`)}`, YEAR)
  res.headers.append('Set-Cookie', here(DAYS * 86_400))
  return res
}

/** Ends the visit on this device and clears the copies its browser kept, for a shared computer. A link on another site can't do it. */
function signOut(request) {
  if (request.headers.get('Sec-Fetch-Site') === 'cross-site') return answer(303, null, { Location: '/' })
  const res = answer(303, null, { Location: '/', 'Set-Cookie': '__Host-visit=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax', 'Clear-Site-Data': '"cache", "storage"' })
  res.headers.append('Set-Cookie', here(0))
  return res
}

/** A file whose address changes with its contents can stay in this visitor's browser. Anything else is asked about each time. */
const FIXED = /^\/(img\/[0-9a-f]{16}-|assets\/|parts\/\w+-[0-9a-f]{10}\/)/

export default {
  async fetch(request, env) {
    try {
      const url = new URL(request.url)
      if (url.protocol === 'http:' && !env.LOCAL) return answer(308, null, { Location: `https://${url.host}/` })
      if (!/^[a-f0-9]{64}$/.test(env.PASSWORD_PRINT ?? '') || [env.COOKIE_KEY, env.PASSWORD_KEY].some((k) => (k ?? '').length < 32)) return answer(503, 'Not open yet')
      if (url.pathname === '/sign-out') return signOut(request)
      const reading = request.method === 'GET' || request.method === 'HEAD'
      if (reading && !url.search && OPEN.has(url.pathname)) return open(OPEN.get(url.pathname), request.method === 'HEAD')
      const ends = await signedIn(request, env)
      if (!ends) {
        if (request.method === 'POST' && url.pathname === '/sign-in') return await signIn(request, env)
        // The front page itself is a plain 200, since a chat app may show no picture for a page that answers 401. It's the password page and nothing
        // else, and nobody keeps a copy. Every other address still answers 401, which is what the site listens for.
        if (reading && url.pathname === '/') return signInPage(200)
        return reading && (request.headers.get('Accept') ?? '').includes('text/html') ? signInPage(401) : answer(401, 'Sign in first')
      }
      if (url.pathname === '/sign-in') return answer(303, null, { Location: '/' })
      if (!reading) return answer(405, 'Not allowed')
      if (url.pathname === '/visit') return answer(204, null) // a tab asking whether it's still signed in. Signed out, it's a 401 like everything else
      const file = await env.ASSETS.fetch(request)
      const headers = new Headers(file.headers)
      for (const [k, v] of Object.entries(HEADERS)) headers.set(k, v)
      headers.delete('Access-Control-Allow-Origin')
      headers.set('Cache-Control', file.status !== 200 && file.status !== 304 ? 'no-store' : FIXED.test(url.pathname) ? 'private, max-age=31536000, immutable' : 'private, no-cache')
      // "no-transform" stops Cloudflare from adding its visitor-counting script to the page. "no-store" is for Back after signing out: a
      // browser shows a kept page without asking, so the page itself is never kept. It's 9 KB, and everything large still is.
      if ((headers.get('Content-Type') ?? '').startsWith('text/html')) {
        headers.set('Cache-Control', 'private, no-store, no-transform')
        if (!/(?:^|;\s*)__Host-here=1(?:;|$)/.test(request.headers.get('Cookie') ?? '')) headers.append('Set-Cookie', here(Math.round((ends - Date.now()) / 1000)))
      }
      return new Response(file.body, { status: file.status, headers })
    } catch {
      return answer(500, 'Something went wrong')
    }
  },
}

/** Counts wrong tries, in one place, so the limit is exact everywhere. */
export class Guesses extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.sql = ctx.storage.sql
    // n: wrong tries so far. until: no more tries before this. ends: when the count is forgotten.
    this.sql.exec('CREATE TABLE IF NOT EXISTS tries (who TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL, ends INTEGER NOT NULL)')
  }
  row(who) { return this.sql.exec('SELECT n, until, ends FROM tries WHERE who = ?', who).toArray()[0] }
  put(who, n, until, ends) { this.sql.exec('INSERT OR REPLACE INTO tries VALUES (?, ?, ?, ?)', who, n, until, ends) }
  /** 0 when this try may go ahead, otherwise how long to wait. A try counts as wrong until right() says it wasn't. */
  take(who, shared) {
    const now = Date.now()
    this.sql.exec('DELETE FROM tries WHERE ends <= ?', now)
    const mine = this.row(who), all = this.row('all')
    if (mine?.until > now) return mine.until - now
    if (shared && all?.n >= SHARED_TRIES) return all.ends - now
    const n = (mine?.n ?? 0) + 1
    this.put(who, n, n < FREE_TRIES ? 0 : now + WAITS[Math.min(n - FREE_TRIES, WAITS.length - 1)], now + DAY)
    if (shared) this.put('all', (all?.n ?? 0) + 1, 0, all?.ends ?? now + SHARED_SPAN)
    return 0
  }
  /** The try was right: forget this visitor's wrong ones, and take this one off the shared count. */
  right(who, shared) {
    this.sql.exec('DELETE FROM tries WHERE who = ?', who)
    if (shared) this.sql.exec("UPDATE tries SET n = MAX(0, n - 1) WHERE who = 'all'")
  }
}
