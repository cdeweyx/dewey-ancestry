// Several tabs of the hosted copy, made up here: signing out in one closes the others, coming back to one looks again, and no connection
// signs nobody out. The tabs share cookies and messages the way a browser's do. Nothing here opens a browser.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { test } from 'node:test'
import { createContext, runInContext } from 'node:vm'

const CODE = stripTypeScriptTypes(readFileSync(new URL('../app/src/door.ts', import.meta.url), 'utf8')).replaceAll('export function', 'function')
type Tab = { tab: { covered: () => boolean; loads: number; view: string }; fire: (k: string, e?: object) => void; press: (how?: object) => void; back: () => void }
type Has = { channel?: boolean; cookies?: boolean; marked?: boolean }

function browser({ channel = true, cookies = false, marked = true }: Has = {}) {
  const b = { signedIn: true, marked, online: true, clock: 0, asked: 0 }, tabs: Tab[] = [], channels: { tab: object; onmessage?: () => void }[] = []
  let timers: { at: number; run: () => void }[] = []
  const open = (): Tab => {
    const on: Record<string, ((e: any) => void)[]> = {}, classes = new Set<string>(), tab = { covered: () => classes.has('covered'), loads: 0, view: 'visible' }
    const add = (k: string, f: (e: any) => void) => (on[k] ??= []).push(f), fire = (k: string, e: object = {}) => { for (const f of on[k] ?? []) f(e) }
    class El { href: string; constructor(href: string) { this.href = href } closest(q: string) { return q.includes(`"${this.href}"`) ? this : null } }
    class Channel { tab = tab; onmessage?: () => void; constructor() { channels.push(this) } postMessage() { for (const c of channels) if (c.tab !== tab) c.onmessage?.() } }
    const fetch = async () => { b.asked++; if (!b.online) throw new TypeError('no connection'); return { status: b.signedIn ? 204 : 401, url: 'https://made.up/visit' } }
    const g: Record<string, unknown> = {
      Element: El, HTMLImageElement: class {}, HTMLScriptElement: class {}, URL, Date: { now: () => b.clock }, setTimeout: (run: () => void, ms: number) => { timers.push({ at: b.clock + ms, run }) }, addEventListener: add, fetch,
      location: { href: 'https://made.up/', origin: 'https://made.up', reload: () => { tab.loads++ } },
      document: { documentElement: { classList: { toggle: (c: string, yes: boolean) => { if (yes) classes.add(c); else classes.delete(c) } } }, addEventListener: add, get visibilityState() { return tab.view }, get cookie() { return b.marked ? 'other=1; __Host-here=1' : 'other=1' } },
      localStorage: { setItem: (key: string, newValue: string) => { for (const t of tabs) if (t.tab !== tab) t.fire('storage', { key, newValue }) }, removeItem: (key: string) => { for (const t of tabs) if (t.tab !== tab) t.fire('storage', { key, newValue: null }) } },
      ...(channel ? { BroadcastChannel: Channel } : {}), ...(cookies ? { cookieStore: { addEventListener: (_: string, f: () => void) => add('cookies', f) } } : {}),
    }
    g.window = g
    runInContext(`${CODE}; watchTheDoor(); watchTheVisit()`, createContext(g))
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
