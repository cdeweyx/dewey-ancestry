// When something doesn't come: node tests/stuck.mjs [chromium|webkit] [folder for pictures]
// The page before the app is here, a release while the site is open, what a view says while it opens, the years in large text, and what’s behind an open page on a phone.
import * as pw from 'playwright'
import { startServer } from '../server/server.mjs'

const [engine = 'chromium', shots] = process.argv.slice(2), port = +(process.env.PORT ?? 4341), server = await startServer({ root: 'build/sample', port, stay: true }), url = `http://localhost:${port}/`
const b = await pw[engine].launch(engine === 'chromium' ? { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } : {})
const bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }, isApp = /assets\/index-[^/]*\.js$/, site = await (await fetch(`${url}data/site.json`)).json(), who = site.people.find((x) => x.id !== 'you' && x.name.known && x.pictures.length)
const fresh = async (size = [390, 844], touch = true) => { const p = await (await b.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1 })).newPage(); p.setDefaultTimeout(20000); p.loads = 0; p.on('domcontentloaded', () => p.loads++); return p }
const shot = (p, n) => (shots ? p.screenshot({ path: `${shots}/${engine}-${n}.jpg`, type: 'jpeg', quality: 80 }) : null), said = (p) => p.locator('.boot').isVisible(), open = (p) => p.locator('.op-start').isVisible()
const all = [
  async () => {
    for (const [name, stop] of [['never arrives', (r) => r.abort()], ['is gone', (r) => r.fulfill({ status: 404, body: 'no' })]]) {
      const p = await fresh(); await p.route(isApp, stop); const t = Date.now(); await p.goto(url); await p.waitForSelector('.boot').catch(() => {}); ok(await said(p), `when the site's code ${name}, the page says it didn't open (${Date.now() - t} ms)`)
      if (name === 'is gone') await shot(p, 'stuck'); await p.unroute(isApp); await p.click('.boot button'); await p.waitForSelector('.op-start'); ok(!(await said(p)), 'and Try Again opens it'); await p.context().close()
    }
  },
  async () => { // it comes, but slowly: the page waits, however long that is
    const p = await fresh(); let go; const held = new Promise((r) => { go = r }); await p.route(isApp, async (r) => { if (r.request().method() === 'HEAD') return r.continue(); await held; await r.continue().catch(() => {}) })
    await p.goto(url, { waitUntil: 'commit' }); await p.waitForTimeout(21000); ok(!(await said(p)), 'on a slow line it’s still waiting after 21 seconds, and says nothing is wrong'); go(); await p.waitForSelector('.op-start'); await p.waitForTimeout(9000); ok(await open(p) && !(await said(p)) && p.loads === 1, 'then it opens, and nothing replaces it'); await p.context().close()
  },
  async () => { // the line drops while it's loading
    const p = await fresh(); await p.route(isApp, async (r) => { if (r.request().method() === 'HEAD') return r.abort(); await new Promise(() => {}) }); const t = Date.now(); await p.goto(url, { waitUntil: 'commit' }); await p.waitForSelector('.boot', { timeout: 25000 }).catch(() => {}); const s = (Date.now() - t) / 1000
    ok(await said(p) && s > 5 && s < 16, `with nothing coming and no answer, it says so after ${s.toFixed(1)} seconds`); await p.context().close()
  },
  async () => { // a release while the site is open: only the family's file has a new name, and the old second part is gone
    const p = await fresh(), page = await (await fetch(url)).text(), mine = /data\/(first-\w+\.json)/.exec(page)[1], old = page.replace(mine, 'first-0000000000.json'); let asked = 0
    await p.route(/first-0000000000\.json/, async (r) => r.fulfill({ contentType: 'application/json', body: await (await fetch(`${url}data/${mine}`)).text() }))
    await p.route((u) => u.pathname === '/', (r) => r.fulfill({ contentType: 'text/html', body: r.request().isNavigationRequest() && !asked++ ? old : page })); let renewed = false; p.on('framenavigated', () => { if (asked > 1) renewed = true })
    await p.route(/data\/rest-/, (r) => (renewed ? r.continue() : r.fulfill({ status: 404, body: 'no' }))); await p.goto(url); await p.waitForTimeout(4000); ok(p.loads === 2 && await open(p), `a release of only the family's file is noticed, and the page loads once more (${p.loads})`); await p.context().close()
    const q = await fresh(); let n = 0; await q.route((u) => u.pathname === '/', (r) => r.fulfill({ contentType: 'text/html', body: r.request().isNavigationRequest() ? old : page.replace(mine, `first-${String(++n).padStart(10, '1')}.json`) })); await q.route(/first-0000000000\.json/, async (r) => r.fulfill({ contentType: 'application/json', body: await (await fetch(`${url}data/${mine}`)).text() })); await q.route(/data\/rest-/, (r) => r.fulfill({ status: 404, body: 'no' }))
    await q.goto(url); await q.waitForTimeout(5000); ok(q.loads === 2, `a page that comes back the same doesn’t go around in a circle (${q.loads})`); await q.context().close()
  },
  async () => { // what's behind somebody's page on a phone can't be reached, and comes back
    const p = await fresh(), shut = () => p.evaluate(() => document.querySelector('.view-in').inert); await p.goto(`${url}?views#/summary`); await p.waitForSelector('.view h1'); ok(!(await shut()), 'a view on a phone can be used'); await p.evaluate((x) => { location.hash = `#/summary?person=${x}` }, who.id); await p.waitForSelector('.view .sheet'); await p.waitForTimeout(400)
    ok(await shut() && await p.evaluate(() => !document.querySelector('.view .sheet').closest('[inert]')), 'behind somebody’s page nothing can be reached, and the page itself can'); await p.locator('.view .sheet button[aria-label=Close], .view .sheet .shut').first().click(); await p.waitForTimeout(700); ok(!(await shut()), 'and it can again when the page is closed'); await p.context().close()
    const w = await fresh([1280, 800], false); await w.goto(`${url}?views#/summary?person=${who.id}`); await w.waitForSelector('.view .sheet'); ok(!(await w.evaluate(() => document.querySelector('.view-in').inert)), 'on a computer the page sits beside the view, and both can be used'); await w.context().close()
  },
  async () => { // what a view says while it opens, and when it can't, sits in the middle and clear of the bars
    for (const [w, h, touch] of [[390, 844, true], [844, 390, true], [1280, 800, false]]) for (const how of ['slow', 'bad']) {
      const p = await fresh([w, h], touch); await p.route(/assets\/summary-[^/]*\.js/, (r) => (how === 'bad' ? r.abort() : new Promise(() => {}))); await p.goto(`${url}?views#/summary`); await p.waitForSelector('.view-say'); await p.waitForTimeout(500); await shot(p, `say-${how}-${w}`)
      const at = await p.evaluate(() => { const r = document.createRange(), e = document.querySelector('.view-say'); r.selectNodeContents(e); const t = r.getBoundingClientRect(), top = Math.max(...[...document.querySelectorAll('.name .dw-case, .find-open')].map((x) => x.getBoundingClientRect()).filter((x) => x.top < innerHeight / 2).map((x) => x.bottom)), low = Math.min(...[...document.querySelectorAll('.row .dw-bar, .views')].map((x) => x.getBoundingClientRect()).filter((x) => x.height).map((x) => x.top)); return { x: Math.round((t.left + t.right) / 2 - innerWidth / 2), y: Math.round((t.top + t.bottom) / 2 - (top + low) / 2), clear: t.top > top && t.bottom < low } })
      ok(Math.abs(at.x) <= 1 && Math.abs(at.y) <= 16 && at.clear, `${w} by ${h}, ${how === 'bad' ? 'can’t open' : 'opening'}: in the middle, clear of the bars (${at.x}, ${at.y})`); await p.context().close()
    }
  },
  async () => { // the map's years stay inside their glass, in any size of text
    for (const size of ['', '150%', '200%']) {
      const p = await fresh([1280, 800], false); await p.addInitScript((x) => addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = x }), size); await p.goto(`${url}?views`); await p.click('.op-start'); await p.waitForSelector('.years-bar.upright .tick'); await p.waitForTimeout(1500); await shot(p, `years-${size.replace('%', '') || 100}`)
      const out = await p.evaluate(() => { const edge = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect() }, bar = document.querySelector('.years-bar').getBoundingClientRect(), bead = document.querySelector('.years-bar .bead'), b = bead.getBoundingClientRect(), t = edge(bead); return { bar: Math.round(bar.width), over: [...document.querySelectorAll('.years-bar .tick')].map(edge).filter((x) => x.width && (x.left < bar.left + 4 || x.right > bar.right - 4)).length, bead: t.width <= b.width - 8, digits: Math.round(Math.max(...[...document.querySelectorAll('.years-bar .tick')].map((x) => edge(x).width))) } })
      ok(!out.over && out.bead, `the years fit their glass with text at ${size || '100%'} ${JSON.stringify(out)}`); await p.context().close()
    }
  },
]
await Promise.all([0, 1, 2].map(async (k) => { for (let i = k; i < all.length; i += 3) await all[i]().catch((e) => { bad.push(e.message); console.log('BAD  ', e.message.split('\n')[0]) }) }))
await b.close(); server.close?.(); console.log(`${engine}: ${bad.length ? `${bad.length} not ok` : 'all ok'}`); process.exit(bad.length ? 1 : 0)
