// Close, pressed twice quickly, closes one thing and opens nothing: node tests/twice.mjs [url] [chromium|webkit]
// The second press lands on whatever was under the button, so each of these has something there: the wall, the map, a list, or the page below.
import * as pw from 'playwright'
import { startServer } from '../server/server.mjs'
import { lend } from './lend.mjs'

const args = process.argv.slice(2), engine = args.find((x) => /^(chromium|webkit)$/.test(x)) ?? 'chromium', urlIn = args.find((x) => x.startsWith('http')), port = +(process.env.PORT ?? 4344)
const server = urlIn ? null : await startServer({ root: 'build/sample', port, stay: true }), url = urlIn ?? `http://localhost:${port}/`
const b = await pw[engine].launch(), bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }
const site = await (await fetch(`${url}data/site.json`)).json(), who = site.people.find((x) => x.id !== 'you' && x.name.known && x.pictures.some((y) => y.face)).id

/** What's open: the address, and everything that lies on top of a view. */
const state = (p) => p.evaluate(() => JSON.stringify([location.hash.replace(/^#\/?$/, '#/'), ...['.sheet:not(.leaving)', '.ar-open:not([inert])', '.find.is-open', '.pl-close', '.tl-close', '.picture-wait', '.su-page[data-cover]', 'dialog[open]'].map((s) => document.querySelectorAll(s).length)]))
// Where it starts, how it's opened from there, and its Close. `press` is a button to open it with, and otherwise it's an address.
const CASES = [
  ['somebody over the map', '#/', { to: `#/person/${who}` }, '.sheet-x'], ['somebody over the Tree', '#/tree', { to: `#/tree?person=${who}` }, '.sheet-x'], ['somebody over the wall', '#/artifacts', { to: `#/artifacts?person=${who}` }, '.sheet-x'],
  ['somebody over the Timeline', '#/timeline', { to: `#/timeline?person=${who}` }, '.sheet-x'], ['somebody over Everyone', '#/everyone', { to: `#/everyone/${who}` }, '.sheet-x'],
  ['a picture over somebody', `#/person/${who}`, { press: '.sheet .who-face' }, '.ar-close'], ...[0, 1, 2, 3].map((n) => [`picture ${n + 1} on the wall`, '#/artifacts', { press: '.ar-hung button', n }, '.ar-close']),
  ['Find Someone over the wall', '#/artifacts', { press: '.find-open' }, '.find-x'], ['Find Someone over the Tree', '#/tree', { press: '.find-open' }, '.find-x'],
  ['a moment', '#/timeline', { to: '#/timeline/m1' }, '.tl-close'], ['a place', '#/places', { to: '#/places/greece' }, '.pl-close'], ['somebody we can’t find, over the Tree', '#/tree', { to: '#/tree?person=nobody' }, '.view-say [data-close]'], ['a picture that didn’t open', `#/person/${who}`, { press: '.sheet .who-face', stop: /assets\/over-/ }, '.picture-wait [data-close]'],
  ['Full Screen', '#/summary', { press: '.su-present' }, 'button[aria-label="Leave Full Screen"]'],
]
async function one([name, from, how, x], width, height, touch) {
  const c = await b.newContext({ viewport: { width, height }, hasTouch: touch }), p = await c.newPage(), at = `${width}x${height}, ${name}`; p.setDefaultTimeout(9000)
  try {
    await lend(p); if (how.stop) await p.route(how.stop, (r) => r.abort()); await p.goto(`${url}?views${from}`); await p.waitForTimeout(1800); const before = await state(p)
    if (how.to) await p.evaluate((h) => { location.hash = h }, how.to); else { const e = p.locator(how.press).nth(how.n ?? 0); if (!await e.isVisible()) return null; await e.click() }
    await p.waitForTimeout(1500); if (!await p.locator(x).last().isVisible()) return null // at this size it has no Close of its own
    const r = await p.locator(x).last().boundingBox(), on = [r.x + r.width / 2, r.y + r.height / 2], open = await state(p)
    const press = () => (touch ? p.touchscreen.tap(...on) : p.mouse.click(...on)); await press(); await p.waitForTimeout(70); await press(); await p.waitForTimeout(1500)
    const after = await state(p); ok(open !== before && after === before, `${at}: one thing closes and nothing opens${after === before ? '' : ` (${before} became ${after})`}`)
    // And Close still works the next time.
    if (how.to) { await p.evaluate((h) => { location.hash = h }, how.to); await p.waitForTimeout(1200); await press(); await p.waitForTimeout(1200); ok(await state(p) === before, `${at}: and once is enough`) }
    return name
  } catch (e) { ok(false, `${at}: stopped, ${e.message.split('\n')[0]}`); return name } finally { await c.close() }
}
const all = [[390, 844, true], [1280, 800, false]].flatMap((s) => CASES.map((x) => [x, ...s])), tried = new Set()
await Promise.all([0, 1, 2, 3, 4].map(async () => { while (all.length) tried.add(await one(...all.shift())) })) // five at a time, in one browser
ok(CASES.every(([n]) => tried.has(n)), `each was tried at one size or both${CASES.filter(([n]) => !tried.has(n)).map(([n]) => `, but not ${n}`).join('')}`)
await b.close(); await server?.close?.(); console.log(`${engine}: ${bad.length ? `${bad.length} not ok` : 'all ok'}`); process.exit(bad.length ? 1 : 0)
