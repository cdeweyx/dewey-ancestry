// Nothing is behind the bar, and Try Again never loses your place: node tests/again.mjs [site folder] [chromium|webkit]
// Down at a town, in Everyone by keyboard, on the map's years, and when a picture or a view can't be fetched. On the made-up family, with a made-up landing.
import * as pw from 'playwright'
import { startServer } from '../server/server.mjs'
import { lend } from './lend.mjs'

const [root = 'build/sample', engine = 'chromium'] = process.argv.slice(2), port = +(process.env.PORT ?? 4353), server = await startServer({ root, port, stay: true }), url = `http://localhost:${port}/`
const b = await pw[engine].launch(engine === 'chromium' ? { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } : {})
const bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }
const who = (await (await fetch(`${url}data/site.json`)).json()).people.find((x) => x.id !== 'you' && x.name.known && x.pictures.length)
const shot = async (p, name) => { if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${name}-${engine}.png` }) }
const fresh = async (width, height, o = {}) => { const c = await b.newContext({ viewport: { width, height }, reducedMotion: 'reduce', ...o }), p = await c.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', (e) => ok(false, `an error: ${e.message}`)); return p }
/** One part of the check. When it stops, the others still run. */
const part = async (name, f) => { try { await f() } catch (e) { ok(false, `${name}: stopped, ${e.message.split('\n').slice(0, 4).join(' ')}`) } }
/** How far a color is from another, as WCAG counts it. */
const apart = (x, y) => { const l = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }, [a, z] = [l(x), l(y)].sort((m, n) => n - m); return (a + 0.05) / (z + 0.05) }
const nums = (s) => (s.match(/[\d.]+/g) ?? []).map(Number)
/** Pressing a button by keyboard, the way somebody without a mouse does. */
const enter = async (p, name) => { await p.getByRole('button', { name, exact: true }).focus(); await p.keyboard.press('Enter') }
const mark = (p) => p.evaluate(() => { window.__same = true }), same = (p) => p.evaluate(() => window.__same === true).catch(() => false)

// A town that opens slowly, then has land, a page and a name. The real one also draws a note about the map, which the site hides.
const LANDING = `(() => { const said = (text) => ({ label: 'On record', text, source: 'Drawn for this test' })
  window.Landing = { load: async () => {}, can: () => 'ink', town: () => null, words: () => ({ land: Array.from({ length: 12 }, (_, i) => said('A made-up town, line ' + (i + 1) + ', with some words to fill it.')), maps: [said('A made-up map, 1911')], card: [said('A made-up page.')], ink: { title: 'A made-up name', note: 'Written for this test.' } }),
    open(host, o) { const n = document.createElement('div'); n.className = 'landing-note'; n.textContent = 'Drawing Redrawn from a made-up map'; const put = (i) => { n.style.cssText = 'position:absolute;left:0;top:0;transform:translate(21px,' + (innerHeight - i.bottom) + 'px) translateY(-100%)' }; put(o.inset); host.append(n)
      const step = (s) => () => o.onStep(s); return { ready: new Promise((ok) => { window.__open = ok }), toPage: step('page'), toInk: step('ink'), toLand: step('land'), back: step('land'), setYear() {}, zoom(n) { (window.__zooms ??= []).push(n > 1 ? 'closer' : 'farther') }, setInset: put, pause() {}, close() { n.remove() }, begin: async () => {}, enter: async () => {}, rise() { o.onRise() } } } } })()`
for (const [w, h, touch] of [[1280, 800], [1440, 900], [844, 390, true], [390, 844, true]]) await part(`a town at ${w}x${h}`, async () => {
  const p = await fresh(w, h, { hasTouch: !!touch, isMobile: !!touch && engine === 'chromium' })
  await p.route(/\/data\/[^/]*\.json/, async (r) => { const res = await r.fetch(), j = await res.json(); if (j.parts) { j.parts = { ...j.parts, landing: 'parts/made-up/landing.js' }; j.landings = { [who.id]: { level: 'place', place: 'Merrowton', pitch: 48, at: null } } } await r.fulfill({ response: res, json: j }) })
  await p.route(/parts\/made-up\/landing\.js/, (r) => r.fulfill({ contentType: 'text/javascript', body: LANDING }))
  /** How far each thing at the bottom is above the bar, when it's over the bar's own part of the window. */
  const over = (q) => p.evaluate((q) => { const e = document.querySelector(q), r = e?.getBoundingClientRect(), bar = document.querySelector('nav.views, .row').getBoundingClientRect(); return !r?.width ? 'not there' : r.right < bar.left || r.left > bar.right ? 'beside it' : r.top > bar.bottom ? 'under it' : Math.round(bar.top - r.bottom) }, q)
  const clear = async (what, q) => { const n = await over(q); ok(n === 'beside it' || n >= 8, `${w}x${h}, ${what} is clear of the bar (${n})`) }
  await p.goto(`${url}?views#/home/${who.id}`); await p.waitForSelector('.going'); await p.waitForFunction(() => window.__open); await p.waitForTimeout(1200); await clear('“Going down to…”', '.going'); await shot(p, `town-going-${w}`)
  await p.evaluate(() => window.__open()); await p.waitForSelector('.ground.on .zoom'); await p.waitForTimeout(1500); await clear('Closer and Farther', '.zoom'); ok(await over('.landing-note') === 'not there', `${w}x${h}, the note about the map stays hidden`); await shot(p, `town-${w}`)
  const near = await p.evaluate(() => { const a = document.querySelector('.zoom').getBoundingClientRect(), page = document.querySelector('.ground-sheet').getBoundingClientRect(), on = (x, y) => x.left < y.right && y.left < x.right && x.top < y.bottom && y.top < x.bottom; return [on(a, page) && 'the page', on(a, document.querySelector('.back-btn').getBoundingClientRect()) && 'Back'].filter(Boolean).join() })
  ok(!near, `${w}x${h}, Closer and Farther are on top of nothing (${near || 'clear'})`)
  // On a phone only half of the page there shows, so its own end is below the window. Its words still have to be gone by the bar.
  if (w < 761) { const end = () => p.evaluate(() => { const c = getComputedStyle(document.querySelector('.ground'), '::after'); return c.content !== 'none' && c.maskImage !== 'none' ? +c.opacity : 0 }); ok(await end() === 1, `${w}x${h}, the page's words are gone by the bar`) }
  // On a phone its page has a grip that shows, and pulled up, it stops under Back and the zoom.
  if (w < 761) { const grip = p.locator('.ground-sheet .grip'), seen = await grip.locator('i').isVisible(); await grip.click(); await p.waitForTimeout(700); const up = await p.evaluate(() => { const y = (q) => document.querySelector(q).getBoundingClientRect(); return Math.round(y('.ground-sheet').top - Math.max(y('.back-btn').bottom, y('.zoom').bottom)) }); ok(seen && up >= 8, `${w}x${h}, the page has a grip, and pulled up it stops ${up}px under Back and the zoom`); await shot(p, `town-up-${w}`); await grip.click(); await p.waitForTimeout(700) }
  // A real press, wherever the button is drawn: it zooms and nothing else opens.
  for (const name of ['Closer', 'Farther']) { const r = await p.getByRole('button', { name, exact: true }).boundingBox(); await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await p.waitForTimeout(150) }
  const pressed = await p.evaluate(() => [(window.__zooms ?? []).join(), location.hash].join(' ')); ok(pressed === `closer,farther #/home/${who.id}`, `${w}x${h}, pressing Closer and then Farther zooms and opens nothing (${pressed})`)
  await p.locator('.acts-of .act').click(); await p.waitForTimeout(300); await p.locator('.acts-of .act').click(); await p.waitForSelector('.reads'); await p.waitForTimeout(900); await clear('the words under a name', '.reads'); await clear('Closer and Farther beside it', '.zoom'); await shot(p, `town-name-${w}`)
  await p.context().close()
})

// A picture whose code or styles don't come.
for (const [w, h] of [[1280, 800], [390, 844]]) await part(`a picture at ${w}`, async () => {
  const p = await fresh(w, h); await lend(p)
  await p.route(/\/assets\/(over|artifacts)-[^/]*\.(js|css)/, async (r) => { if (slow) await new Promise((ok) => setTimeout(ok, 4000)); return r.continue().catch(() => {}) }); let slow = true
  await p.goto(`${url}?views#/person/${who.id}`); await p.waitForSelector('.sheet .print-of'); await p.waitForTimeout(800); await mark(p); const at = await p.evaluate(() => location.hash); await p.context().setOffline(true)
  await p.locator('.sheet .print-of').first().click()
  // Read on the sheet laid over the page, with white under it, which is the worst it can be.
  const words = () => p.evaluate(() => { const c = (e) => getComputedStyle(e).color; return { over: getComputedStyle(document.querySelector('.picture-wait .dw-over')).backgroundColor, on: [...document.querySelectorAll('.picture-wait p, .picture-wait .btn:not(.main)')].map((e) => [e.textContent, c(e)]) } })
  const read = async (what) => { const x = await words(), [r, g, bl, a = 1] = nums(x.over), under = [r, g, bl].map((v) => v * a + 255 * (1 - a)), low = x.on.map(([t, c]) => [t, +apart(nums(c).slice(0, 3), under).toFixed(1)]); ok(low.length && low.every(([, n]) => n >= 4.5), `${w} wide, ${what} can be read (${low.map((l) => l.join(' ')).join(', ')})`) }
  await p.waitForSelector('.picture-wait [role=status]'); await read('a picture that’s slow'); await p.waitForSelector('.picture-wait [role=alert]'); await read('a picture that didn’t open'); await shot(p, `picture-${w}`); slow = false
  ok(await p.getByRole('button', { name: 'Try Again', exact: true }).count() === 1, `${w} wide, there's a Try Again on it`)
  await enter(p, 'Try Again'); await p.waitForSelector('.picture-wait [role=alert]'); await p.waitForTimeout(1200)
  ok(await p.evaluate(() => document.activeElement?.textContent) === 'Try Again', `${w} wide, still not there: Try Again keeps the keyboard`)
  await p.context().setOffline(false); await enter(p, 'Try Again')
  await p.waitForSelector('.ar-open h2'); ok(await same(p) && await p.evaluate(() => getComputedStyle(document.querySelector('.ar-open')).position === 'fixed') && (await p.evaluate(() => location.hash)).startsWith(at), `${w} wide, and with the internet back the picture opens in the same page, looking as it does`)
  await p.context().close()
})

// A view, with the internet gone and then back.
await part('a view with no internet', async () => {
  const p = await fresh(1280, 800); await p.goto(`${url}?views`); await p.waitForSelector('.hud'); await p.waitForTimeout(1500); await mark(p); await p.context().setOffline(true)
  await p.evaluate(() => { location.hash = '#/timeline' }); await p.waitForSelector('.view-say[role=alert]'); await enter(p, 'Try Again'); await p.waitForTimeout(2500)
  const still = await same(p); ok(still && await p.locator('.view-say[role=alert]').count() === 1, 'with no internet, Try Again leaves you where you were, with the same message'); await shot(p, 'view-offline'); if (!still) return p.context().close()
  ok(await p.evaluate(() => document.activeElement?.textContent) === 'Try Again', 'and it keeps the keyboard')
  await p.context().setOffline(false); await p.keyboard.press('Enter'); await p.waitForSelector('.tl-stories'); await p.waitForTimeout(500); if (!await same(p)) console.log('       (the page was loaded again)')
  ok(await p.evaluate(() => getComputedStyle(document.querySelector('.tl-stories')).display === 'grid' && location.hash === '#/timeline'), 'and with the internet back it opens, looking as it does'); await p.context().close()
})
// Its code comes and its styles don't, which the app's own loader would never ask for again.
await part('a view whose styles don’t come', async () => {
  const p = await fresh(1280, 800); let off = true; await p.route(/\/assets\/timeline-[^/]*\.css/, (r) => (off ? r.abort() : r.continue())); await p.goto(`${url}?views#/timeline`); await p.waitForSelector('.view-say[role=alert]'); await mark(p); off = false
  await enter(p, 'Try Again'); await p.waitForSelector('.tl-stories'); await p.waitForTimeout(500); ok(await p.evaluate(() => getComputedStyle(document.querySelector('.tl-stories')).display === 'grid'), `a view whose styles didn't come opens with them (${await same(p) ? 'in the same page' : 'the page was loaded again'})`); await p.context().close()
})

// The site's own code didn't come, and then the internet went.
await part('the site itself', async () => {
  const p = await fresh(1280, 800); let off = true; await p.route(/\/assets\/index-[^/]*\.js/, (r) => (off ? r.abort() : r.continue())); await p.goto(url); await p.waitForSelector('.boot button'); await mark(p); await p.context().setOffline(true)
  await p.click('.boot button'); await p.waitForTimeout(2000); const still = await same(p); ok(still && await p.locator('.boot button').isVisible(), 'when the site didn’t open and there’s no internet, Try Again leaves its message there')
  if (still) { off = false; await p.context().setOffline(false); await p.click('.boot button'); await p.waitForSelector('.hud'); ok(true, 'and with the internet back it opens the site') } await p.context().close()
})

// Everyone, one name after another by keyboard, down and back up.
for (const [w, h] of [[1280, 420], [1440, 560], [390, 600]]) await part(`Everyone at ${w}`, async () => {
  const p = await fresh(w, h), tab = engine === 'webkit' ? 'Alt+Tab' : 'Tab'; await p.goto(`${url}?views#/everyone`); await p.waitForSelector('.every-in button'); await p.waitForTimeout(900)
  const wrong = []; let n = 0, moved = 0; await p.locator('.every-in').evaluate((e) => [...e.querySelectorAll('button, a')].find((x) => x.getClientRects().length).focus())
  for (const key of [tab, `Shift+${tab}`]) for (let i = 0; i < 80; i++) {
    await p.keyboard.press(key); await p.waitForTimeout(40)
    const r = await p.evaluate(() => { const e = document.activeElement, box = document.querySelector('.every-in'); if (!e || !box.contains(e) || e === box) return null; const r = e.getBoundingClientRect(), bar = (document.querySelector('nav.views') ?? document.querySelector('.row')).getBoundingClientRect(); return { low: Math.round(bar.top - r.bottom), high: Math.round(r.top), at: box.scrollTop } })
    if (!r) break; n++; moved = Math.max(moved, r.at); if (r.low < 4 || r.high < 0) wrong.push(`${r.low} above the bar, ${r.high} from the top`)
  }
  ok(n > 8 && moved > 0 && !wrong.length, `Everyone at ${w}x${h}: each of ${n} stops with Tab is above the bar, over ${Math.round(moved)}px of scrolling${wrong.length ? ` (${wrong.length} not: ${wrong.slice(0, 3).join('; ')})` : ''}`); await p.context().close()
})

// The map's years, with the keyboard on them.
for (const [w, h] of [[1280, 800], [1440, 900]]) await part(`the years at ${w}`, async () => {
  const p = await fresh(w, h); await p.goto(`${url}?views`); await p.waitForSelector('.over-years .years-track'); await p.waitForTimeout(1200); await p.keyboard.press('Tab'); await p.locator('.over-years .years-track').focus(); await p.keyboard.press('ArrowUp'); await p.waitForTimeout(500); await shot(p, `years-${w}`)
  const s = await p.evaluate(() => { const e = document.querySelector('.over-years'), s = getComputedStyle(e), r = e.getBoundingClientRect(); return { line: s.outlineStyle, wide: parseFloat(s.outlineWidth), color: s.outlineColor, out: parseFloat(s.outlineOffset), room: innerWidth - r.right, white: /255, 255, 255/.test(s.boxShadow) } }), n = apart(nums(s.color).slice(0, 3), [255, 255, 255])
  ok(s.line === 'solid' && s.wide >= 2 && s.white && n >= 4.5 && s.room >= s.out + s.wide, `the years at ${w} wide have a dark ring on white, all of it in the window (${n.toFixed(1)} to 1, ${Math.round(s.room)}px of room)`); await p.context().close()
})
await b.close(); await server?.close?.(); console.log(bad.length ? `\n${engine}: ${bad.length} wrong` : `\n${engine}: all clear`); process.exit(bad.length ? 1 : 0)
