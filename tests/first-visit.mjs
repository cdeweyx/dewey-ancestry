// A first visit on a slow phone: node tests/first-visit.mjs [site folder] [chromium|webkit]
// How soon the still of the Overview is there and the live map takes over, that nothing they need was missing from the top of the page,
// that somebody pressed before the map is here still opens, and what a page shows when the second part of the family file is late or
// never comes. It prints only ids, sizes and times.
import * as pw from 'playwright'
import { subscribe } from 'node:diagnostics_channel'
import { startServer } from '../server/server.mjs'
import { weigh } from '../tools/site/first-visit.mjs'

const [root = 'build/sample', engine = 'chromium'] = process.argv.slice(2), server = await startServer({ root, port: +(process.env.PORT ?? 4331), stay: true }), url = `http://localhost:${process.env.PORT ?? 4331}/`
const b = await pw[engine].launch(engine === 'chromium' ? { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } : {})
const sent = []; subscribe('http.server.request.start', ({ request }) => { if (request.method === 'GET') sent.push(decodeURI(request.url).split(/[?#]/)[0].slice(1)) }) // what really left the server, whatever the browser had kept
const bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }
const site = await (await fetch(`${url}data/site.json`)).json(), who = site.people.find((x) => x.id !== 'you' && x.pictures.length && x.lines.length) ?? site.people.find((x) => x.pictures.length)
const fresh = async () => { const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 2 })).newPage(); p.said = []; p.got = []; p.on('pageerror', (e) => p.said.push(e.message)); p.at = new Map(); p.on('request', (r) => { const f = new URL(r.url()).pathname.slice(1); p.got.push(f); if (!p.at.has(f)) p.at.set(f, Date.now()) }); return p }
const LIVE = '.sky.drawn[data-state=ok]', live = (p) => p.waitForSelector(LIVE, { state: 'attached', timeout: 60000 }), W = (p, n) => p.waitForTimeout(n), isRest = /data\/rest-/

try {
  { // The same files, over a slow connection. If a build has no squeezed copies, the speed is raised by as much as squeezing would save.
    sent.length = 0; const p = await fresh(), w = weigh(root, 'phone'), listed = new Set(w.files.map((f) => f[0]))
    if (engine === 'chromium') { const s = await p.context().newCDPSession(p); await s.send('Network.enable'); const raw = (await Promise.all([...listed].map(async (f) => +(await fetch(url + f, { method: 'HEAD' })).headers.get('content-length')))).reduce((x, y) => x + y, 0); await s.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8 * raw / (w.KB * 1024), uploadThroughput: 7.5e5 / 8 }) }
    const t = Date.now(), since = () => (Date.now() - t) / 1000; await p.goto(url, { waitUntil: 'commit' })
    const stills = await p.waitForFunction(() => window.still, null, { timeout: 60000 }).then(() => p.evaluate(() => window.still.has())); if (stills) await p.waitForFunction(() => { const i = document.querySelector('.first img'); return i?.complete && i.naturalWidth > 0 }, null, { timeout: 60000 }); const still = since()
    await p.waitForSelector('.hud', { timeout: 60000 }); const controls = since(); await p.waitForFunction(() => window.__flight, null, { timeout: 60000 }); const ready = Date.now(); await live(p); const took = since(); await W(p, 1500); const all = sent.filter((f) => f && f !== 'alive' && f !== 'icon.svg' && f !== 'favicon.ico')
    const before = p.got.filter((f) => f && !/^\w*:/.test(f) && f !== 'alive' && f !== 'icon.svg' && f !== 'favicon.ico'), extra = before.filter((f) => !listed.has(f) && !isRest.test(f) && !f.startsWith('img/') && !(/^parts\/flight/.test(f) && (engine !== 'chromium' || ready - p.at.get(f) < 600))) // the faces fade in after, and the map's sharper pieces come once it has drawn itself
    console.log(`      ${w.KB} KB at the start. ${w.files.slice(0, 6).map(([f, n]) => `${f.replace(/^.*\//, '')} ${Math.round(n / 1024)}`).join(', ')}`)
    ok(engine !== 'chromium' || (still < 3 && controls < 4.5 && took < 8), `on a slow phone ${stills ? 'the still of the Overview' : 'the first color'} is there after ${still.toFixed(1)} seconds, its controls after ${controls.toFixed(1)}, and the live map after ${took.toFixed(1)}`)
    ok(!extra.length, `everything it needed was asked for at the top of the page ${[...new Set(extra)].slice(0, 6)}`)
    const twice = all.filter((f, i) => all.indexOf(f) !== i && !(engine === 'webkit' && f.startsWith('img/'))); // this copy of Safari's engine never keeps a fetched file, and the map fetches the faces the page showed
    ok(!twice.length, `nothing is loaded twice ${twice.slice(0, 4)}`)
    await p.context().close()
  }
  { // Somebody presses a face while the map is still on its way.
    const p = await fresh(); let go; const held = new Promise((r) => { go = r }); await p.route(/parts\/flight/, async (r) => { await held; await r.continue() }); await p.goto(url, { waitUntil: 'commit' }); await p.waitForSelector('.hud', { timeout: 60000 })
    if (await p.evaluate(() => window.still.has())) {
      const [id, l, t, r, bot] = await p.evaluate(() => JSON.parse(document.querySelector('script[data-stills]').textContent).find((x) => matchMedia(x.media).matches).people[0])
      await p.waitForFunction(() => document.querySelector('.first img')?.naturalWidth); await p.touchscreen.tap((l + r) / 2 * 390, (t + bot) / 2 * 844); await p.waitForSelector('.sheet h2', { timeout: 5000 }).catch(() => {})
      ok(await p.evaluate(() => location.hash) === `#/person/${id}` && await p.locator('.sheet h2').count() > 0, 'a face pressed before the map is here opens that person'); go(); await live(p); ok(await p.locator('.sheet h2').count() > 0 && !p.said.length, `and the map comes in behind their page ${p.said.slice(0, 2)}`)
    }
    go(); await p.context().close()
  }
  { // Somebody presses a face just as the app starts: after it has read the address, and before it listens for a change.
    const p = await fresh(); await p.addInitScript((id) => { const on = window.addEventListener; let late = false; window.addEventListener = function (k, ...a) { if (k === 'hashchange' && !late) { late = true; history.replaceState(null, '', `#/person/${id}`) } return on.call(this, k, ...a) } }, who.id)
    await p.goto(url); await p.waitForSelector('.hud'); await p.waitForSelector('.sheet h2', { timeout: 5000 }).catch(() => {}); ok(await p.locator('.sheet h2').count() > 0, 'a face pressed at the very moment the app starts opens that person too'); await p.context().close()
  }
  { // The second part is late. Somebody quick sees who it is at once, and the rest arrives in the same page.
    const p = await fresh(); let go; const held = new Promise((r) => { go = r }); await p.route(isRest, async (r) => { await held; await r.continue() })
    await p.goto(url); await live(p); await W(p, 700); await p.evaluate((id) => { location.hash = `#/person/${id}` }, who.id); await p.waitForSelector('.sheet h2'); await W(p, 800)
    ok(/Opening/.test(await p.locator('.sheet').innerText()) && (await p.locator('.sheet h2').innerText()).replace(/\s+/g, ' ').length > 2, 'before it comes, a page has the name and says it’s opening')
    if (await p.locator('.sheet .who-face').count()) { await p.locator('.sheet .who-face button').first().click(); await W(p, 300); ok(!(await p.locator('.ar-open').count()), 'and a face pressed too soon opens nothing broken') }
    go(); await W(p, 900); ok(!/Opening…/.test(await p.locator('.sheet').innerText()) && await p.locator('.sheet .print-of').count() > 0, 'then the same page fills in, with its pictures'); ok(!p.said.length, `no errors ${p.said.slice(0, 2)}`); await p.context().close()
  }
  { // It never comes, and then it does.
    const p = await fresh(); let broken = true; await p.route(isRest, (r) => (broken ? r.abort() : r.continue())); await p.goto(`${url}#/person/${who.id}`); await p.waitForSelector('.sheet [role=alert]', { timeout: 15000 })
    ok(true, 'a page that can’t get the rest says so'); broken = false; await p.locator('.sheet [role=alert] button').click(); await p.waitForSelector('.sheet .print-of', { timeout: 8000 }); ok(true, 'and Try again brings it'); await p.context().close()
  }
  { const p = await fresh(); await p.goto(`${url}#/list`); await p.waitForFunction((n) => document.querySelectorAll('main li, main button').length > n, 10, { timeout: 15000 }); ok(!p.said.length, 'a link straight to everyone opens'); await p.context().close() }
} catch (e) { ok(false, `stopped: ${e.message.split('\n')[0]}`) } finally { await b.close(); await server?.close?.() }
console.log(`${engine}: ${bad.length ? `${bad.length} not ok` : 'all ok'}`); process.exit(bad.length ? 1 : 0)
