// Several tabs of the hosted copy, made up here: signing out in one closes the others, coming back to one looks again, and no connection
// signs nobody out. The tabs share cookies and messages the way a browser's do. Nothing here opens a browser.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { test } from 'node:test'
import { createContext, runInContext } from 'node:vm'

// public/first.js listens for the end of a visit, before anything shows, and door.ts for a file that answers no. Its first part is the listening.
const FIRST = readFileSync(new URL('../app/public/first.js', import.meta.url), 'utf8'), LISTEN = FIRST.slice(0, FIRST.indexOf('// The first moment'))
const CODE = stripTypeScriptTypes(readFileSync(new URL('../app/src/door.ts', import.meta.url), 'utf8')).replaceAll('export function', 'function')
type Tab = { tab: { covered: () => boolean; loads: number; view: string; first?: boolean; say?: { press(): void } | null }; fire: (k: string, e?: object) => void; press: (how?: object) => void; back: () => void }
type Has = { channel?: boolean; cookies?: boolean; marked?: boolean; hosted?: boolean }

function browser({ channel = true, cookies = false, marked = true, hosted = true }: Has = {}) {
  const b = { signedIn: true, marked, online: true, clock: 0, asked: 0, broken: false }, tabs: Tab[] = [], channels: { tab: object; onmessage?: () => void }[] = []
  let timers: { at: number; run: () => void }[] = []
  const open = (): Tab => {
    const on: Record<string, ((e: any) => void)[]> = {}, classes = new Set<string>(), tab: Tab['tab'] = { covered: () => classes.has('covered'), loads: 0, view: 'visible' }
    const add = (k: string, f: (e: any) => void) => (on[k] ??= []).push(f), fire = (k: string, e: object = {}) => { for (const f of on[k] ?? []) f(e) }
    class El { href: string; constructor(href: string) { this.href = href } closest(q: string) { return q.includes(`"${this.href}"`) ? this : null } }
    class Channel { tab = tab; onmessage?: () => void; constructor() { channels.push(this) } postMessage() { for (const c of channels) if (c.tab !== tab) c.onmessage?.() } }
    const fetch = async () => { b.asked++; if (!b.online) throw new TypeError('no connection'); return { status: b.broken ? 500 : b.signedIn ? 204 : 401, url: 'https://made.up/visit' } }
    const g: Record<string, unknown> = {
      Element: El, HTMLImageElement: class {}, HTMLScriptElement: class {}, URL, Date: { now: () => b.clock }, setTimeout: (run: () => void, ms: number) => { timers.push({ at: b.clock + ms, run }) }, addEventListener: add, fetch,
      location: { href: 'https://made.up/', origin: 'https://made.up', reload: () => { tab.loads++ } },
      document: { documentElement: { dataset: hosted ? { hosted: '' } : {}, classList: { toggle: (c: string, yes: boolean) => { if (yes) classes.add(c); else classes.delete(c) } }, append: (x: any) => { tab.say = x } }, createElement: () => { const button = { onclick() {}, focus() {} }, x: any = { setAttribute() {}, querySelector: () => button, remove: () => { tab.say = null }, press: () => button.onclick() }; return x }, addEventListener: add, get visibilityState() { return tab.view }, get cookie() { return b.marked ? 'other=1; __Host-here=1' : 'other=1' } },
      localStorage: { setItem: (key: string, newValue: string) => { for (const t of tabs) if (t.tab !== tab) t.fire('storage', { key, newValue }) }, removeItem: (key: string) => { for (const t of tabs) if (t.tab !== tab) t.fire('storage', { key, newValue: null }) } },
      ...(channel ? { BroadcastChannel: Channel } : {}), ...(cookies ? { cookieStore: { addEventListener: (_: string, f: () => void) => add('cookies', f) } } : {}),
    }
    g.window = g
    const c = createContext(g); runInContext(LISTEN, c); tab.first = tab.covered(); runInContext(`${CODE}; watchTheDoor()`, c)
    const t = { tab, fire, press: (how: object = {}) => fire(('button' in how) ? 'auxclick' : 'click', { target: new El('/sign-out'), button: 0, ...how }), back: () => { tab.view = 'visible'; fire('visibilitychange') } }
    tabs.push(t); return t
  }
  /** The door answers a sign-out. */
  const out = () => { b.signedIn = false; b.marked = false; for (const t of tabs) t.fire('cookies') }
  const pass = async (ms: number) => { const end = b.clock + ms; for (;;) { await new Promise((r) => setImmediate(r)); const next = timers.filter((t) => t.at <= end).sort((x, y) => x.at - y.at)[0]; if (!next) break; timers = timers.filter((t) => t !== next); b.clock = next.at; next.run() } b.clock = end }
  return { b, open, out, pass }
}

for (const [name, has] of [['messages', {}], ['storage alone', { channel: false }]] as [string, Has][]) test(`signing out in one tab covers the others at once and reloads them, by ${name}`, async () => {
  const w = browser(has), one = w.open(), two = w.open(), three = w.open()
  one.press(); assert.ok(two.tab.covered() && three.tab.covered(), 'covered before the door has answered'); assert.equal(two.tab.loads, 0, 'not reloaded while it would still open')
  await w.pass(600); assert.equal(two.tab.loads, 0); w.out(); await w.pass(300)
  assert.deepEqual([two.tab.loads, three.tab.loads, one.tab.loads], [1, 1, 0]); assert.ok(two.tab.covered(), 'and covered until the new page is here')
  await w.pass(20_000); assert.equal(two.tab.loads, 1, 'once')
})
test('a sign-out opened in a new tab closes the one it was pressed in too', async () => {
  for (const how of [{ metaKey: true }, { ctrlKey: true }, { button: 1 }]) { const w = browser(), one = w.open(); one.press(how); assert.ok(one.tab.covered()); w.out(); await w.pass(300); assert.equal(one.tab.loads, 1) }
  const w = browser(), one = w.open(); one.press({ button: 2 }); assert.ok(!one.tab.covered(), 'a right click is only a menu')
})
test('where the browser tells about cookies, a tab closes with no message at all', () => { const w = browser({ channel: false, cookies: true }), one = w.open(); w.out(); assert.equal(one.tab.loads, 1); assert.ok(one.tab.covered()) })
test('a sign-out that never reached the door opens the others again', async () => {
  const w = browser(), one = w.open(), two = w.open(); w.b.online = false; one.press(); assert.ok(two.tab.covered()); await w.pass(11_000)
  assert.ok(!two.tab.covered()); assert.equal(two.tab.loads, 0)
})
test('coming back to a tab: still signed in, it never covers or reloads', async () => {
  const w = browser(), one = w.open(); one.tab.view = 'hidden'; one.fire('visibilitychange'); assert.equal(w.b.asked, 0, 'leaving asks nothing')
  one.back(); assert.ok(!one.tab.covered(), 'nothing to see while it asks'); await w.pass(5000); assert.ok(!one.tab.covered()); assert.deepEqual([one.tab.loads, w.b.asked], [0, 1])
})
test('coming back after the visit ended: covered before anything shows, even with no connection', () => {
  for (const online of [true, false]) { const w = browser(), one = w.open(); w.b.online = online; one.tab.view = 'hidden'; w.b.signedIn = w.b.marked = false; one.back(); assert.ok(one.tab.covered()); assert.equal(one.tab.loads, 1) }
})
test('coming back after the password changed: the door says no, and the page goes', async () => { const w = browser(), one = w.open(); w.b.signedIn = false; one.back(); await w.pass(100); assert.ok(one.tab.covered()); assert.equal(one.tab.loads, 1) })
test('coming back with no connection signs nobody out', async () => { const w = browser(), one = w.open(); w.b.online = false; one.back(); await w.pass(60_000); assert.ok(!one.tab.covered()); assert.equal(one.tab.loads, 0) })
test('a door from before the open cookie: nobody is signed out for not having it, and the others still close', async () => {
  const w = browser({ marked: false }), one = w.open(), two = w.open(); two.back(); await w.pass(100); assert.equal(two.tab.loads, 0)
  one.press(); w.b.signedIn = false; await w.pass(600); assert.equal(two.tab.loads, 1)
})
test('signed out while a second tab was still loading: it shows nothing, asks, and reloads once', async () => {
  // The first tab's sign-out is over before the second one's script runs, so there's no message to hear and the open cookie is gone.
  const w = browser(), one = w.open(); one.press(); w.out(); const two = w.open(); assert.ok(two.tab.first, 'covered before the still could show'); assert.equal(two.tab.loads, 0, 'the missing cookie alone never reloads it')
  await w.pass(20_000); assert.equal(two.tab.loads, 1); assert.ok(two.tab.covered())
})
test('the message came just before a second tab listened, and the door answers after: it looks for itself', async () => {
  const w = browser({ cookies: false }), one = w.open(); one.press(); const two = w.open(); assert.ok(!two.tab.covered(), 'still signed in'); await w.pass(3000); assert.equal(two.tab.loads, 0)
  w.out(); await w.pass(300); assert.ok(two.tab.covered()); assert.equal(two.tab.loads, 1)
})
test('a visit from an older door, with no open cookie, opens after one answer and never reloads', async () => {
  const w = browser({ marked: false }), one = w.open(); assert.ok(one.tab.first); await w.pass(1); assert.ok(!one.tab.covered(), 'the door says the visit is good'); await w.pass(60_000); assert.deepEqual([one.tab.loads, w.b.asked], [0, 1])
  one.back(); await w.pass(1); assert.equal(w.b.asked, 2, 'coming back asks the door, since there’s no cookie to look at'); w.b.marked = true; one.fire('cookies'); await w.pass(300); one.back(); w.b.marked = false; one.back(); assert.equal(one.tab.loads, 1, 'one that turns up later counts from then on')
})
test('this Mac’s own copy has no door, so nothing is asked, covered or listened for', async () => {
  const w = browser({ hosted: false, marked: false }), one = w.open(), two = w.open(); assert.ok(!one.tab.first); one.press(); two.back(); await w.pass(20_000)
  assert.ok(!two.tab.covered()); assert.deepEqual([two.tab.loads, w.b.asked], [0, 0])
})
test('no open cookie and no clear answer: it stays covered with Try Again, which asks once more', async () => {
  for (const how of ['no connection', 'an error']) {
    const w = browser({ marked: false }); if (how === 'an error') w.b.broken = true; else w.b.online = false
    const one = w.open(); await w.pass(9000); assert.ok(one.tab.covered() && !one.tab.say, how); await w.pass(2000); assert.ok(one.tab.covered() && one.tab.say, 'nothing shows but Try Again')
    await w.pass(60_000); assert.ok(one.tab.covered()); assert.equal(one.tab.loads, 0); (one.tab.say as { press(): void } | null)!.press(); await w.pass(11_000); assert.ok(one.tab.covered() && one.tab.say, 'still no answer')
    w.b.online = true; w.b.broken = false; (one.tab.say as { press(): void } | null)!.press(); await w.pass(1); assert.ok(!one.tab.covered() && !one.tab.say, 'a yes opens it'); assert.equal(one.tab.loads, 0)
  }
  const w = browser({ marked: false }), one = w.open(); w.b.online = false; await w.pass(1); const two = w.open(); await w.pass(11_000); w.b.online = true; w.b.signedIn = false; (two.tab.say as { press(): void } | null)!.press(); await w.pass(1); assert.equal(two.tab.loads, 1, 'a no brings the password page'); void one
})
test('no clear answer with the open cookie there: a tab that was told to cover opens again, as before', async () => {
  const w = browser(), one = w.open(), two = w.open(); w.b.broken = true; one.press(); await w.pass(9000); assert.ok(two.tab.covered()); await w.pass(2000); assert.ok(!two.tab.covered() && !two.tab.say); assert.equal(two.tab.loads, 0)
})
