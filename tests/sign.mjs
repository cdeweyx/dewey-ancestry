// The piece of map in the name is never a blank one, and it's there in the end: node tests/sign.mjs [site folder or url] [chromium|webkit]
// A map asleep under a town reads as solid black, and coming back up puts the name right where Back was. On the made-up family it's a made-up map and town. In a build with the real ones it uses those.
import * as pw from 'playwright'
import { startServer } from '../server/server.mjs'

const [from = 'build/sample', engine = 'chromium'] = process.argv.slice(2), port = +(process.env.PORT ?? 4358)
let server = null, url = from; if (!/^https?:/.test(from)) { server = await startServer({ root: from, port, stay: true }); url = `http://localhost:${port}/` }
const b = await pw[engine].launch(engine === 'chromium' ? { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } : {}), bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }
const site = await (await fetch(`${url}data/site.json`)).json(), real = !!(site.parts.flight && site.parts.landing), who = real ? Object.keys(site.landings)[0] : site.people.find((x) => x.id !== 'you' && x.name.known && x.pictures.length).id

// A map like the real one: no see-through in its canvas, nothing kept after a frame, and asleep it draws nothing. It's sea on the left and land on the right. `slow` is how long it takes to wake.
const FLIGHT = (slow) => `export const createFlight = async ({ canvas }) => { const gl = canvas.getContext('webgl2', { alpha: false, preserveDrawingBuffer: false }); let on = true, raf = 0
  const draw = () => { raf = 0; if (!on) return; const w = canvas.width = canvas.clientWidth, h = canvas.height = canvas.clientHeight; gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, w / 2, h); gl.clearColor(.35, .5, .65, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.scissor(w / 2, 0, w, h); gl.clearColor(.9, .85, .7, 1); gl.clear(gl.COLOR_BUFFER_BIT); raf = requestAnimationFrame(draw) }
  window.__flight = { people: [] }; draw()
  const own = { setActive(yes) { if (yes === on) return Promise.resolve(true); if (!yes) { on = false; cancelAnimationFrame(raf); raf = 0; return Promise.resolve(true) } return new Promise((ok) => setTimeout(() => { on = true; if (!raf) draw(); ok(true) }, ${slow})) }, getView: () => ({}), destroy() { on = false } }
  return new Proxy(own, { get: (o, k) => (k === 'then' ? undefined : o[k] ?? (() => Promise.resolve())) }) }`
// And a town that takes a second and a half to climb out of.
const LANDING = `(() => { const said = (text) => ({ label: 'On record', text, source: 'Drawn for this test' })
  window.Landing = { load: async () => {}, can: () => 'land', town: () => null, words: () => ({ land: [said('A made-up town.')], maps: [said('A made-up map, 1911')], card: [] }),
    open: (host, o) => ({ ready: Promise.resolve(), toPage() {}, toInk() {}, toLand() {}, back() {}, setYear() {}, zoom() {}, setInset() {}, pause() {}, close() {}, begin: async () => {}, enter: async () => {}, rise() { setTimeout(() => o.onRise(), 1500) } }) } })()`
const fresh = async (w, h, slow = 0) => {
  const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage(); p.setDefaultTimeout(30000); p.on('pageerror', (e) => ok(false, `an error: ${e.message.slice(0, 160)}`))
  if (real) return p
  await p.route(/\/data\/[^/]*\.json/, async (r) => { const res = await r.fetch(), j = await res.json(); if (j.parts) { j.parts = { ...j.parts, flight: 'parts/made-up/flight.js', landing: 'parts/made-up/landing.js' }; j.landings = { [who]: { level: 'place', place: 'Merrowton', pitch: 48, at: null } } } await r.fulfill({ response: res, json: j }) })
  await p.route(/parts\/made-up\//, (r) => r.fulfill({ contentType: 'text/javascript', body: /landing/.test(r.request().url()) ? LANDING : FLIGHT(slow) })); return p
}
/** What's in the name: "none", "black" or "map". */
const inName = (p) => p.evaluate(async () => {
  const s = /url\("?([^")]+)/.exec(document.querySelector('.name-map')?.style.getPropertyValue('--strip') ?? '')?.[1]; if (!s) return 'none'
  const i = new Image(); i.src = s; await i.decode(); const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = i.width; c.height = i.height; g.drawImage(i, 0, 0)
  const d = g.getImageData(0, 0, c.width, c.height).data; let hi = 0; for (let n = 0; n < d.length; n += 4) hi = Math.max(hi, d[n] + d[n + 1] + d[n + 2]); return hi < 60 ? 'black' : 'map'
})
/** Everything the name has while coming back up, until it has a piece of the map and the town is gone, or `ms` have passed. */
const watch = async (p, ms) => { const had = []; for (const end = Date.now() + ms; Date.now() < end;) { const x = await p.locator('.name').count() ? await inName(p) : 'no name yet'; if (had.at(-1) !== x) had.push(x); if (x !== 'no name yet' && x !== 'none' && !await p.locator('.ground').count()) break; await p.waitForTimeout(60) } return had }
const right = (had) => had.at(-1) === 'map' && !had.includes('black'), down = (p) => p.waitForSelector('.ground.on .back-btn')
const part = async (name, f) => { try { await f() } catch (e) { ok(false, `${name}: stopped, ${e.message.split('\n').slice(0, 3).join(' ')}`) } }
const shot = async (p, n) => { if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/sign-${n}-${engine}.png`, clip: { x: 0, y: 0, width: 640, height: 200 } }) }

try {
  for (const [w, h] of [[1440, 900], [1920, 1080], [2560, 1440]]) await part(`${w}x${h}`, async () => {
    // 1. Down from the map and back, with the mouse left where Back was. It had a good piece before.
    let p = await fresh(w, h); await p.goto(`${url}?views`); await p.waitForFunction(() => /url/.test(document.querySelector('.name-map')?.style.getPropertyValue('--strip')), null, { timeout: 60000 }); const first = await inName(p)
    await p.evaluate((n) => { location.hash = `#/person/${n}` }, who); await p.getByRole('button', { name: /^Go Down to/ }).click(); await down(p); await p.waitForTimeout(2500)
    const r = await p.locator('.back-btn').boundingBox(), at = [r.x + r.width / 2, r.y + r.height / 2]; await p.mouse.move(...at); await p.mouse.down(); await p.mouse.up(); await p.waitForSelector('.name'); await p.waitForTimeout(100); await p.mouse.move(at[0] + 1, at[1])
    const on = await p.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('.name'), at), had = await watch(p, 15000); await p.waitForTimeout(500); await shot(p, `back-${w}`)
    ok(on, `${w}x${h}, the mouse is on the name once it's back up`); ok(first === 'map' && right(had), `${w}x${h}, the mouse left where Back was: the name keeps its piece of the map (${first}, then ${had.join(', ')})`); await p.context().close()

    // 2. A town opened by its address, so the name never had a piece. Then Back by keyboard, with the mouse nowhere near.
    p = await fresh(w, h); await p.goto(`${url}?views#/home/${who}`); await down(p); await p.mouse.move(w * .4, h * .6); await p.waitForTimeout(7000); await p.keyboard.press('Escape')
    const mine = await watch(p, 15000); ok(right(mine), `${w}x${h}, a town opened by its address, then Back: the name gets a piece (${mine.join(', ')})`); await p.context().close()

    // 3. The same, with the keyboard on the name while it's still climbing. Tab goes through the open page first, and a real one can have 25 stops or more.
    p = await fresh(w, h); await p.goto(`${url}?views#/home/${who}`); await down(p); await p.mouse.move(w * .4, h * .6); await p.waitForTimeout(7000); await p.keyboard.press('Escape'); await p.waitForSelector('.name'); let n = 0
    const there = () => p.evaluate(() => !!document.activeElement?.closest('.name')); while (n++ < 80 && !await there()) await p.keyboard.press(engine === 'webkit' ? 'Alt+Tab' : 'Tab')
    const early = await p.locator('.ground').count() > 0, key = await there(), tabbed = await watch(p, 15000); await shot(p, `tab-${w}`)
    ok(key && early && right(tabbed), `${w}x${h}, Tab to the name during the climb: it gets a piece (${tabbed.join(', ')}${key ? '' : ', and Tab never got there'}${early ? '' : ', and the climb was over'})`); await p.context().close()
  })
  // A map that takes nearly 5 seconds to wake, as a slow one can: the name is still waiting for it.
  if (!real) await part('a slow map', async () => {
    const p = await fresh(1440, 900, 4800); await p.goto(`${url}?views#/home/${who}`); await down(p); await p.mouse.move(600, 500); await p.waitForTimeout(7000); await p.keyboard.press('Escape')
    const had = await watch(p, 18000); ok(right(had), `a map that takes 5 seconds to wake: the name gets a piece (${had.join(', ')})`); await p.context().close()
  })
} finally { await b.close(); server?.close?.() }
console.log(bad.length ? `${bad.length} wrong` : 'The name never has a blank piece of map, and always has one in the end.'); process.exit(bad.length ? 1 : 0)
