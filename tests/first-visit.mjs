// A first visit on a slow phone: node tests/first-visit.mjs [site folder] [chromium|webkit]
// How soon Start here works, that nothing it needs was missing from the top of the page, and what somebody sees when the second part
// of the family file is late or never comes. It prints only ids, sizes and times.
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
const start = '.op-start', W = (p, n) => p.waitForTimeout(n), isRest = /data\/rest-/

try {
  { // The same files, over a slow connection. If a build has no squeezed copies, the speed is raised by as much as squeezing would save.
    sent.length = 0; const p = await fresh(), w = weigh(root, 'phone'), listed = new Set(w.files.map((f) => f[0]))
    if (engine === 'chromium') { const s = await p.context().newCDPSession(p); await s.send('Network.enable'); const raw = (await Promise.all([...listed].map(async (f) => +(await fetch(url + f, { method: 'HEAD' })).headers.get('content-length')))).reduce((x, y) => x + y, 0); await s.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8 * raw / (w.KB * 1024), uploadThroughput: 7.5e5 / 8 }) }
    const t = Date.now(); await p.goto(url, { waitUntil: 'commit' }); await p.waitForSelector(start, { timeout: 60000 }); const words = (Date.now() - t) / 1000; await p.click(start); await p.waitForFunction(() => window.__flight || document.querySelector('.opening.leaving') || !document.querySelector('.opening'), null, { timeout: 60000 }); const ready = Date.now(), took = (ready - t) / 1000; await p.waitForSelector('.opening', { state: 'detached', timeout: 60000 }); const all = sent.filter((f) => f && f !== 'alive' && f !== 'icon.svg'), gone = (Date.now() - t) / 1000
    const before = p.got.filter((f) => f && !/^\w*:/.test(f) && f !== 'alive' && f !== 'icon.svg'), extra = before.filter((f) => !listed.has(f) && !isRest.test(f) && !f.startsWith('img/') && !(/^parts\/flight/.test(f) && (engine !== 'chromium' || ready - p.at.get(f) < 600))) // the faces fade in after, and the map's sharper pieces come once it has drawn itself
    console.log(`      ${w.KB} KB at the start. ${w.files.slice(0, 6).map(([f, n]) => `${f.replace(/^.*\//, '')} ${Math.round(n / 1024)}`).join(', ')}`)
    ok(engine !== 'chromium' || (words < 4 && took < 6 && gone < 8.5), `the opening is there after ${words.toFixed(1)} seconds on a slow phone, the map after ${took.toFixed(1)}, and somebody who presses at once is in it after ${gone.toFixed(1)}`)
    ok(!extra.length, `everything it needed was asked for at the top of the page ${[...new Set(extra)].slice(0, 6)}`)
    const twice = all.filter((f, i) => all.indexOf(f) !== i && !(engine === 'webkit' && f.startsWith('img/'))); // this copy of Safari's engine never keeps a fetched file, and the map fetches the faces the opening showed ok(!twice.length, `nothing is loaded twice ${twice.slice(0, 4)}`)
    await p.context().close()
  }
  { // The second part is late. Somebody quick sees who it is at once, and the rest arrives in the same page.
    const p = await fresh(); let go; const held = new Promise((r) => { go = r }); await p.route(isRest, async (r) => { await held; await r.continue() })
    await p.goto(url); await p.waitForSelector(start, { timeout: 60000 }); await p.click(start); await W(p, 700); await p.evaluate((id) => { location.hash = `#/person/${id}` }, who.id); await p.waitForSelector('.sheet h2'); await W(p, 800)
    ok(/Opening/.test(await p.locator('.sheet').innerText()) && (await p.locator('.sheet h2').innerText()).replace(/\s+/g, ' ').length > 2, 'before it comes, a page has the name and says it’s opening')
    if (await p.locator('.sheet .who-face').count()) { await p.locator('.sheet .who-face').click(); await W(p, 300); ok(!(await p.locator('.ar-open').count()), 'and a face pressed too soon opens nothing broken') }
    go(); await W(p, 900); ok(!/Opening…/.test(await p.locator('.sheet').innerText()) && await p.locator('.sheet .print-of').count() > 0, 'then the same page fills in, with its pictures'); ok(!p.said.length, `no errors ${p.said.slice(0, 2)}`); await p.context().close()
  }
  { // It never comes, and then it does.
    const p = await fresh(); let broken = true; await p.route(isRest, (r) => (broken ? r.abort() : r.continue())); await p.goto(`${url}#/person/${who.id}`); await p.waitForSelector('.sheet [role=alert]', { timeout: 15000 })
    ok(true, 'a page that can’t get the rest says so'); broken = false; await p.locator('.sheet [role=alert] button').click(); await p.waitForSelector('.sheet .print-of', { timeout: 8000 }); ok(true, 'and Try again brings it'); await p.context().close()
  }
  { const p = await fresh(); await p.goto(`${url}#/list`); await p.waitForFunction((n) => document.querySelectorAll('main li, main button').length > n, 10, { timeout: 15000 }); ok(!p.said.length, 'a link straight to everyone opens'); await p.context().close() }
} catch (e) { ok(false, `stopped: ${e.message.split('\n')[0]}`) } finally { await b.close(); await server?.close?.() }
console.log(`${engine}: ${bad.length ? `${bad.length} not ok` : 'all ok'}`); process.exit(bad.length ? 1 : 0)
