// Signing out with the site open in two tabs, in a real browser, behind the hosted copy's own door: node tests/tabs.mjs [site folder] [chromium|webkit]
// The door is host/src/worker.js as it is (or DOOR=<file>), run here with a made-up password. It needs a build of the made-up family.
import { execFileSync } from 'node:child_process'
import { createHmac, randomBytes } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import https from 'node:https'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import * as pw from 'playwright'
import { behindDoor } from '../tools/site/first-visit.mjs'

const [root = 'build/sample', engine = 'chromium'] = process.argv.slice(2), HERE = import.meta.dirname, T = mkdtempSync(path.join(tmpdir(), 'tabs-')), WORD = 'three made up words'
const door = readFileSync(process.env.DOOR ?? path.join(HERE, '../host/src/worker.js'), 'utf8')
  .replace(/^import .*cloudflare:workers.*$/m, 'class DurableObject {}').replace(/^import (SHARE|ICON) from '\.\/open\/.*$/gm, 'const $1 = new Uint8Array([1, 2, 3])') // the picture and icon a shared link shows, which this never asks for
  .replace(/^import PAGE .*$/m, () => `const PAGE = ${JSON.stringify(readFileSync(path.join(HERE, '../host/src/sign-in.html'), 'utf8'))}`)
writeFileSync(path.join(T, 'door.mjs'), door); const worker = (await import(pathToFileURL(path.join(T, 'door.mjs')))).default
const PASSWORD_KEY = randomBytes(32).toString('hex'), KIND = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', webp: 'image/webp', woff2: 'font/woff2' }
const env = {
  PASSWORD_KEY, COOKIE_KEY: randomBytes(32).toString('hex'), PASSWORD_PRINT: createHmac('sha256', PASSWORD_KEY).update(`password:${WORD}`).digest('hex'),
  GUESSES: { idFromName: (x) => x, get: () => ({ take: async () => 0, right: async () => {} }) },
  ASSETS: { fetch: async (r) => {
    const name = decodeURI(new URL(r.url).pathname), f = path.join(root, name === '/' ? 'index.html' : name); if (!existsSync(f) || !statSync(f).isFile()) return new Response('no', { status: 404 })
    const b = readFileSync(f), json = /^\/data\/(first-|site)/.test(name) // the made-up build is made for this Mac, and says so in the data and on the page
    return new Response(json ? b.toString().replace('"hosted":false', '"hosted":true') : name === '/' ? behindDoor(b.toString()) : b, { headers: { 'Content-Type': KIND[name === '/' ? 'html' : path.extname(f).slice(1)] ?? 'application/octet-stream' } })
  } },
}
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=localhost', '-keyout', path.join(T, 'k'), '-out', path.join(T, 'c')], { stdio: 'ignore' })
let slowOut = 0 // how long the door takes to answer a sign-out
let heldPage = null, pageAsked = 0, bare = false, late = null // a page the door has let through and that's still on its way back, one without its link, and a file that takes its time
let noAnswer = false, held = null, asked = 0 // a page still on its way: its first script waits for this
const server = https.createServer({ key: readFileSync(path.join(T, 'k')), cert: readFileSync(path.join(T, 'c')) }, async (q, s) => {
  const parts = []; for await (const x of q) parts.push(x)
  if (q.url === '/sign-out' && slowOut) await new Promise((r) => setTimeout(r, slowOut))
  if (q.url === '/first.js' && held) { asked++; await held }
  if (q.url === '/visit' && noAnswer) { s.writeHead(500); return s.end() }
  const r = await worker.fetch(new Request(`https://${q.headers.host}${q.url}`, { method: q.method, headers: Object.entries(q.headers).filter(([k]) => !k.startsWith(':')), ...(parts.length ? { body: Buffer.concat(parts) } : {}) }), env)
  const isPage = q.url === '/' && q.method === 'GET', wait = isPage && heldPage; if (wait) { heldPage = null; pageAsked++; await wait }
  if (late && new RegExp(late.what).test(q.url)) await new Promise((r) => setTimeout(r, late.ms))
  s.writeHead(r.status, [...r.headers].filter(([k]) => k !== 'set-cookie').concat(r.headers.getSetCookie().map((c) => ['Set-Cookie', c])).flat()); s.end(q.method === 'HEAD' ? undefined : isPage && bare ? (await r.text()).replace(/<a class="first-out".*?<\/a>/s, '') : Buffer.from(await r.arrayBuffer()))
})
await new Promise((r) => server.listen(0, '127.0.0.1', r)); const url = `https://localhost:${server.address().port}/`

const b = await pw[engine].launch(engine === 'chromium' ? { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } : {})
const bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }, W = (n) => new Promise((r) => setTimeout(r, n))
const covered = (p) => p.evaluate(() => document.documentElement.classList.contains('covered')).catch(() => false), site = (p) => p.locator('.every-in h1').isVisible().catch(() => false), closed = (p) => p.locator('#p').isVisible().catch(() => false)
const until = async (f, ms) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return Date.now() - t; await W(15) } return null }
/** Two tabs of one signed-in visit, both on Everyone, which is where Sign Out is. `deaf`: the second never hears the first, like a tab the browser put to sleep. */
async function two(deaf = false) {
  const c = await b.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1280, height: 800 } }), one = await c.newPage(); one.setDefaultTimeout(20000)
  await one.goto(url); await one.fill('#p', WORD); await one.click('button'); await one.waitForSelector('#root'); await one.goto(`${url}#/everyone`); await one.waitForSelector('.every-out')
  const other = await c.newPage(); if (deaf) await other.addInitScript(() => { delete window.BroadcastChannel; delete window.cookieStore; addEventListener('storage', (e) => e.stopImmediatePropagation(), true) })
  other.loads = 0; other.on('domcontentloaded', () => other.loads++); await other.goto(`${url}#/everyone`); await other.waitForSelector('.every-out'); await W(300); other.loads = 0
  return { c, one, other, press: () => one.click('a[href="/sign-out"]', { noWaitAfter: true }).catch(() => {}) }
}
/** What a tab hears when somebody comes back to it. A browser with no window never hides one, so it's told. */
const back = (p) => p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')) }).catch(() => {})

try {
  {
    const { c, one, other, press } = await two(); slowOut = 1200; await press()
    const hid = await until(async () => !(await site(other)), 1000); ok(hid !== null && await covered(other), `the other tab is covered at once, before the door has answered (${hid} ms)`)
    let seen = 0; const gone = await until(async () => { if (await site(other)) seen++; return closed(other) }, 8000); ok(gone !== null && !seen, `then it's the password page, and nothing of the family showed on the way (${gone} ms)`)
    ok(await closed(one), 'the tab that signed out is on the password page'); await W(2500); ok(other.loads === 1, `it loaded once (${other.loads})`); slowOut = 0
    await other.fill('#p', WORD); await other.click('button'); await other.waitForSelector('.hud, .every-out', { timeout: 15000 }); await W(1500); ok(!(await covered(other)) && !(await closed(other)), 'signing in again opens it, and it stays open'); await c.close()
  }
  {
    const { c, one, other, press } = await two(true); await back(other); await W(700); ok(await site(other) && !(await covered(other)) && !other.loads, 'coming back to a tab while still signed in changes nothing')
    await press(); await until(() => closed(one), 8000); ok(await site(other), 'a tab that was asleep heard nothing'); let seen = 0; await back(other)
    const gone = await until(async () => { if (await site(other)) seen++; return closed(other) }, 8000); ok(gone !== null && !seen, `coming back to it covers it before anything shows, and brings the password page (${gone} ms)`)
    await one.goBack().catch(() => {}); await W(1200); ok(!(await site(one)), 'Back in the first tab shows nothing of the family'); await c.close()
  }
  {
    const { c, one, other, press } = await two(); await c.setOffline(true); await back(other); await W(1500); ok(await site(other) && !(await covered(other)) && !other.loads, 'with no connection, coming back to a tab signs nobody out')
    await press(); const hid = await until(() => covered(other), 1500); ok(hid !== null, 'a sign-out with no connection covers the other tab'); const open = await until(async () => await site(other) && !(await covered(other)), 14000); ok(open !== null && !other.loads, `and it opens again when the door never answers (${open} ms)`)
    await c.setOffline(false); await back(other); await W(900); ok(await site(other), 'back online it’s still signed in, since the door never heard'); void one; await c.close()
  }
  {
    const { c, one, other, press } = await two(true); await press(); await until(() => closed(one), 8000); await c.setOffline(true); await back(other); const hid = await until(async () => !(await site(other)), 1500)
    ok(hid !== null, 'signed out elsewhere, then no connection: coming back still shows nothing'); await c.close()
  }
  // A window that's still loading: the page is here, and its first script, which draws the still and listens, comes after the sign-out.
  /** Takes the open cookie away, as if the door had never sent it. The other tabs close first, or they'd load again and be sent a new one. */
  const alone = async (c, ...tabs) => { for (const t of tabs) await t.close(); await c.clearCookies({ name: '__Host-here' }) }
  const loading = async (c) => {
    let go = () => {}; held = new Promise((r) => { go = r }); asked = 0; const p = await c.newPage(); p.loads = 0; p.on('request', (q) => { if (q.isNavigationRequest()) p.loads++ }) // the first one never finishes, so it's the asking that counts
    await p.addInitScript(() => { const look = () => { const d = document.documentElement; if (d && !d.classList.contains('covered') && document.querySelector('.first img, .hud, .every-in')) sessionStorage.setItem('seen', '1'); requestAnimationFrame(look) }; look() })
    p.goto(url, { waitUntil: 'commit' }).catch(() => {}); await until(() => asked > 0, 8000); return { p, go: () => { held = null; go() } }
  }
  {
    const { c, one, press } = await two(); const { p, go } = await loading(c); await press(); await until(() => closed(one), 8000); go()
    const gone = await until(() => closed(p), 8000); await W(1500); ok(gone !== null && (await p.evaluate(() => sessionStorage.getItem('seen'))) === null, `signed out while a second window was still loading: nothing of the family shows in it, and it's the password page (${gone} ms)`)
    ok(p.loads === 2, `and it reloaded once (${p.loads - 1})`); await c.close()
  }
  {
    const { c, one, other } = await two(), { p, go } = await loading(c); await alone(c, one, other); go()
    const open = await until(async () => (await p.locator('.hud').isVisible().catch(() => false)) && !(await covered(p)), 15000); await W(3000); ok(open !== null && !(await covered(p)) && p.loads === 1, `a visit from an older door, with no open cookie, opens and never reloads (${open} ms, ${p.loads - 1} reloads)`); await c.close()
  }
  {
    const { c, one, other } = await two(), { p, go } = await loading(c); await alone(c, one, other); noAnswer = true; go(); const again = p.getByRole('button', { name: 'Try Again' })
    const said = await until(() => again.isVisible().catch(() => false), 14000); ok(said !== null && (await covered(p)) && (await p.evaluate(() => sessionStorage.getItem('seen'))) === null, `with no open cookie and no clear answer, nothing shows but Try Again (${said} ms)`)
    ok(await again.evaluate((b) => b === document.activeElement && b.getBoundingClientRect().height >= 44).catch(() => false), 'which the keyboard is on, and a finger can press'); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT })
    noAnswer = false; await again.click(); ok(await until(async () => (await p.locator('.hud').isVisible().catch(() => false)) && !(await covered(p)), 15000) !== null && p.loads === 1 && !(await again.isVisible()), 'and pressing it opens the site once the door says yes'); await c.close()
  }
  // Signed out just after the door let a second window's page through, and before that page asks for anything. None of its scripts come, so only the page itself can offer a way on.
  const through = async () => {
    const { c, one, press } = await two(); let go = () => {}; heldPage = new Promise((r) => { go = r }); pageAsked = 0; const p = await c.newPage(); p.setDefaultTimeout(5000); p.loads = 0; p.on('request', (q) => { if (q.isNavigationRequest()) p.loads++ })
    p.goto(url, { waitUntil: 'commit' }).catch(() => {}); await until(() => pageAsked > 0, 8000); await press(); await until(() => closed(one), 8000); go(); return { c, p, link: p.locator('.first-out') }
  }
  {
    const { c, p, link } = await through(), said = await until(() => link.isVisible().catch(() => false), 4000), at = await link.boundingBox().catch(() => null)
    ok(said !== null && at.height >= 44 && at.x >= 0 && at.x + at.width <= 1280 && at.y >= 0 && at.y + at.height <= 800 && !(await p.locator('.first img, .hud, .every-in').count()), `signed out just as a second window's page was let through: it shows Try Again and nothing of the family (${said} ms)`); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT.replace(/(\.\w+)$/, '-link$1') })
    ok(await link.evaluate((e) => { const r = e.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === e }).catch(() => false), 'nothing lies over it'); await link.click({ noWaitAfter: true }).catch(() => {}); const gone = await until(() => closed(p), 6000); await W(1500); ok(gone !== null && p.loads === 2, `and pressing it brings the password page, once (${gone} ms, ${p.loads - 1} loads)`); await c.close()
  }
  {
    bare = true; const { c, p } = await through(); bare = false; await W(4000); ok(!(await closed(p)) && !(await p.getByText('Try Again').count()), 'and without the link this check finds no way on'); await c.close()
  }
  {
    const { c, one } = await two(); await one.close(); late = { what: 'assets/index-[^/]*\\.css$', ms: 4000 }; const p = await c.newPage(); p.goto(url, { waitUntil: 'commit' }).catch(() => {}); await W(2500)
    const drew = await p.evaluate(() => performance.getEntriesByType('paint').length); ok(!drew, 'while the styles are on their way nothing is drawn, so the link never flashes'); late = null; await p.close()
    late = { what: '/first\\.js$', ms: 7000 }; const q = await c.newPage(); q.loads = 0; q.on('request', (r) => { if (r.isNavigationRequest()) q.loads++ }); q.goto(url, { waitUntil: 'commit' }).catch(() => {}); let seen = 0; const open = await until(async () => { if (await q.locator('.first-out').isVisible().catch(() => false)) seen++; return q.locator('.hud').isVisible().catch(() => false) }, 20000); late = null
    ok(open > 5000 && !seen && q.loads === 1 && !(await q.locator('.first-out').count()), `with a first script 7 seconds late the site opens, with no link and no reload on the way (${open} ms, ${seen} times seen)`); await c.close()
  }
} catch (e) { bad.push(e.message); console.log('BAD  ', e.message) } finally { await b.close(); server.close(); server.closeAllConnections(); rmSync(T, { recursive: true, force: true }) }
console.log(`${engine}: ${bad.length ? `${bad.length} not ok` : 'all ok'}`); process.exit(bad.length ? 1 : 0)
