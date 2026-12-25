// The frame around the six views, in a real browser: node tests/views.mjs [url] [chromium|webkit] [WxH[xt]]
// It needs a build on this Mac, where ?views shows every view. It prints only ids.
import * as pw from 'playwright'
import { startServer } from '../server/server.mjs'

const [urlIn, engine = 'chromium', size = '1280x800'] = process.argv.slice(2)
let server = null, url = urlIn
if (!url) { server = await startServer({ root: 'build/sample', port: 4329, stay: true }); url = 'http://localhost:4329/' }
const [width, height, touch] = size.split('x').map((x) => (x === 't' ? true : +x || x)), on = `${url}?views`
const b = await pw[engine].launch(engine === 'chromium' ? { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } : {})
const bad = [], done = [], ok = (yes, what) => { (yes ? done : bad).push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }
const site = await (await fetch(new URL('data/site.json', url))).json(), who = site.people.find((x) => x.id !== 'you' && x.name.known && x.pictures.length)
const fresh = async () => { const p = await (await b.newContext({ viewport: { width, height }, hasTouch: !!touch, deviceScaleFactor: touch ? 2 : 1 })).newPage(); p.said = []; p.got = []; p.on('pageerror', (e) => p.said.push(e.message)); p.on('request', (r) => p.got.push(r.url())); return p }
const hash = (p) => p.evaluate(() => location.hash), W = (p, n) => p.waitForTimeout(n), views = ['tree', 'artifacts', 'timeline', 'places', 'summary']
const go = async (p, h, n = 900) => { await p.evaluate((x) => { location.hash = x }, h); await W(p, n) }
const focus = (p) => p.evaluate(() => document.activeElement?.tagName)

try {
  // Off: nobody can tell the views are there.
  const off = await fresh(); await off.goto(`${url}#/tree`); await W(off, 1500)
  if (!(await off.locator('.views').count())) ok(!(await off.locator('.view').count()), 'with none ready, a view’s address leads to the map and there’s no switcher'); await off.context().close()

  const p = await fresh(); await p.goto(on); await p.waitForSelector('.opening .btn.main:not([disabled])', { timeout: 60000 }); await p.click('.opening .btn.main'); await W(p, 3000)
  const cam = () => p.evaluate(() => { const c = window.__flight?.cam; return c ? [c.x, c.z, c.d].map((x) => +x.toFixed(3)) : null })
  const code = () => p.got.filter((u) => /assets\/(tree|artifacts|timeline|places|summary)-[^/]*\.js/.test(u)).length, first = code()
  await go(p, `#/person/${who.id}`, 6000); const before = await cam()
  for (const v of views) {
    await p.locator('.views a', { hasText: new RegExp(`^${v}$`, 'i') }).click(); await p.waitForSelector(`.view[data-view=${v}] h1`, { timeout: 8000 }); await W(p, 200)
    ok(await hash(p) === `#/${v}` && await focus(p) === 'H1' && await p.locator('.views [aria-current=page]').innerText().then((x) => x.toLowerCase() === v), `${v} opens from the switcher, with its title in focus`)
  }
  ok(code() - first === views.length, `each view’s code came when it was opened (${code() - first})`)
  await p.locator('.views a').first().click(); await W(p, 1800); const after = await cam()
  ok(await hash(p) === `#/person/${who.id}` && JSON.stringify(before) === JSON.stringify(after), `the map comes back where it was (${before} then ${after})`)
  for (const v of [...views].reverse()) { await p.goBack(); await W(p, 250); if (await hash(p) !== `#/${v}`) ok(false, `Back to ${v}: ${await hash(p)}`) }
  await p.goForward(); await W(p, 400); ok(await hash(p) === '#/artifacts', 'Back and forward walk through the views')

  // A person's page over a view.
  await go(p, '#/tree'); await p.evaluate(() => { document.querySelector('.view-in').scrollTop = 90 }); await W(p, 200); const depth = await p.evaluate(() => document.querySelector('.view-in').scrollTop)
  const press = p.locator('.view-in button').nth(4); await press.click(); await p.waitForSelector('.view .sheet h2'); await W(p, 600)
  ok(/^#\/tree\?person=/.test(await hash(p)) && await focus(p) === 'H2', 'a page opens over the view, with the name in focus'); const steps = await p.evaluate(() => history.length)
  await p.keyboard.press('Escape'); await W(p, 700)
  ok(await hash(p) === '#/tree' && !(await p.locator('.view .sheet').count()), 'Escape closes it back to the view'); ok(await p.evaluate(() => document.querySelector('.view-in').scrollTop) === depth, 'and the view hasn’t moved')
  ok(await press.evaluate((x) => x === document.activeElement), 'and the button that opened it has the focus again'); ok(await p.evaluate(() => history.length) === steps, 'without adding a step')
  await go(p, '#/places'); await go(p, '#/tree', 200); await p.goBack(); await W(p, 300); await p.goBack(); await W(p, 500); ok(await p.evaluate(() => document.querySelector('.view-in').scrollTop) === depth, 'Back to a view finds it scrolled to where it was')
  if (!touch) { await p.keyboard.press('/'); await p.waitForSelector('.find'); await p.keyboard.type(who.name.short); await W(p, 400); await p.keyboard.press('Enter'); await W(p, 900); ok(await hash(p) === `#/tree?person=${who.id}`, 'Find someone opens their page over the view') }
  // The room the page takes reaches the view, as the numbers a view would slide by.
  const room = () => p.evaluate(() => { const s = document.querySelector('.view .sheet'); return s ? Math.round(s.offsetWidth + 24) : 0 })
  if (!touch) { await go(p, `#/tree?person=${who.id}`, 1200); const w = await room(), has = await p.evaluate(() => document.querySelector('.view-in').dataset.inset); ok(w > 24 && has === `${w} 0`, `the view knows the room a page takes (${has})`); await go(p, '#/tree', 900); ok(await p.evaluate(() => document.querySelector('.view-in').dataset.inset) === '0 0', 'and that it’s given back') }
  ok(!p.said.length, `no errors${p.said.length ? `: ${[...new Set(p.said)].join(' | ')}` : ''}`); await p.context().close()

  // A shared link, with nothing before it.
  const s = await fresh(); await s.goto(`${on}#/timeline/1880?person=${who.id}`); await s.waitForSelector('.view .sheet h2', { timeout: 15000 }); await W(s, 600)
  ok(await focus(s) === 'H2', 'a link to a page over a view opens both'); ok(!s.got.some((u) => /parts\/flight/.test(u)), 'and doesn’t load the map')
  await s.locator('.view .sheet-x').click(); await W(s, 600); ok(await hash(s) === '#/timeline/1880', 'closing it stays in the view')
  await go(s, '#/summary?person=nobody-here', 600); ok(/can.t find/i.test(await s.locator('.view').innerText()), 'an old link says so'); await s.context().close()

  // One view's files never come.
  const n = await fresh(); await n.goto(`${on}#/tree`); await n.waitForSelector('.view h1'); await n.route(/assets\/places-[^/]*\.js/, (r) => r.abort()); await go(n, '#/places', 1500)
  ok(/didn.t open/i.test(await n.locator('.view [role=alert]').innerText()), 'a view that doesn’t load says so'); await n.locator('.views a', { hasText: 'Tree' }).click(); await W(n, 500); ok(await n.locator('.view h1').count(), 'and the others still open'); await n.context().close()
} catch (e) { ok(false, `stopped: ${e.message.split('\n')[0]}`) } finally { await b.close(); await server?.close?.() }
console.log(`${engine} ${size}: ${done.length} ok, ${bad.length} not`); process.exit(bad.length ? 1 : 0)
