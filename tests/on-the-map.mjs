// What visitors on a phone tripped over: "See on the Map" shows the map, a button shows its own view on the first press, "The Whole Life" shows its first new line, and closing somebody who was
// found with Find Someone leaves the map where it was. node tests/on-the-map.mjs [site folder or url] [chromium|webkit] [folder for pictures]
// The map itself is only measured in a build with the flying map. It prints only counts, never a name or an id. Pictures of the real family stay out of git.
import * as pw from 'playwright'
import { startServer } from '../server/server.mjs'

const [from = 'build/sample', engine = 'chromium', shots] = process.argv.slice(2), port = +(process.env.PORT ?? 4353)
let server = null, url = from; if (!/^https?:/.test(from)) { server = await startServer({ root: from, port, stay: true }); url = `http://localhost:${port}/` }
const b = await pw[engine].launch(engine === 'chromium' ? { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } : {}), bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }
const PHONE = [390, 664], shot = (p, n) => shots && p.screenshot({ path: `${shots}/${engine}-${n}.png` })
const site = async ([w, h], hash = '') => {
  const touch = w < 900, p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch && engine === 'chromium', deviceScaleFactor: touch ? 2 : 1 })).newPage(); p.setDefaultTimeout(9000); p.on('pageerror', (e) => ok(false, e.message.slice(0, 120)))
  await p.goto(url + hash); return p
}
const drawn = async (p) => { await p.waitForFunction(() => document.querySelector('.sky.drawn')?.dataset.state === 'ok', null, { timeout: 60000 }); await p.waitForTimeout(3000); return real }
const cam = (p) => p.evaluate(() => { const x = window.__flight; return { at: [x.cam.x, x.cam.z, x.cam.d], faces: Object.fromEntries(x.people.filter((q) => q.al > .05 && (q.sr || 0) > 10 && q.sx > 0 && q.sx < innerWidth && q.sy > 0 && q.sy < innerHeight).map((q) => [q.id, [q.sx, q.sy]])) } })
const still = async (p) => { let was = '', same = 0; for (let i = 0; i < 50 && same < 3; i++) { await p.waitForTimeout(200); const now = JSON.stringify((await cam(p)).at.map((n) => Math.round(n * 20))); same = now === was ? same + 1 : 0; was = now } }
const made = await (await fetch(`${url}data/site.json`)).json(), family = made.people, real = !!made.parts.flight // the plain map in the made-up build has nothing to measure

const onMap = async () => {
  const p = await site(PHONE), flies = await drawn(p), near = flies ? await p.evaluate(() => window.__flight.people.filter((q) => q.al > .05 && (q.sr || 0) > 10 && q.id !== 'you').map((q) => q.id).slice(0, 2)) : []
  const people = family.filter((x) => x.id !== 'you' && x.name.known).map((x) => x.id)
  for (const [i, id] of [...near, ...people.filter((n) => !near.includes(n)).slice(0, 1)].entries()) {
    const at = `See on the Map, person ${i + 1}`
    await p.evaluate((n) => { location.hash = `#/everyone/${n}` }, id); const see = p.locator('.sheet:not(.leaving) button', { hasText: 'See on the Map' }); await see.waitFor()
    await see.scrollIntoViewIfNeeded(); await p.waitForTimeout(500); const down = await p.locator('.sheet-scroll').last().evaluate((e) => e.scrollTop); await see.tap(); await p.waitForTimeout(1500); if (flies) await still(p)
    const now = await p.evaluate(() => ({ page: document.querySelectorAll('.sheet:not(.leaving)').length, map: !document.querySelector('.sky.covered'), dim: document.documentElement.hasAttribute('data-dim'), on: document.activeElement?.className }))
    ok(now.page === 0 && now.map && !now.dim, `${at}: the page is out of the way and the map shows (${now.page} pages open${now.dim ? ', dimmed' : ''})`); ok(now.on === 'flight', `${at}: the keyboard is on the map`); await shot(p, `map-${i}`)
    let spot = null
    if (flies) {
      spot = await p.evaluate((n) => { const q = window.__flight.people.find((y) => y.id === n), top = document.querySelector('.name')?.getBoundingClientRect().bottom ?? 0, low = document.querySelector('.row')?.getBoundingClientRect().top ?? innerHeight; return q && { x: q.sx, y: q.sy, r: q.sr || 0, name: q.la || 0, al: q.al, W: innerWidth, top, low } }, id)
      ok(spot && spot.al > .5 && spot.name > .5 && Math.abs(spot.x - spot.W / 2) < spot.W * .2 && spot.y - spot.r > spot.top && spot.y + spot.r < spot.low, `${at}: they’re in the middle, with their name (${spot && [spot.x, spot.y, spot.r].map(Math.round)})`)
      if (i < near.length) ok(spot?.r > 10, `${at}: with their face`)
      await p.touchscreen.tap(spot.x, spot.y); const back = await p.waitForSelector('.sheet:not(.leaving) h2', { timeout: 4000 }).then(() => true, () => false); ok(back, `${at}: pressing them there opens their page`); if (back) { await p.waitForTimeout(500); await p.goBack(); await p.waitForTimeout(900) } ok(!await p.locator('.sheet:not(.leaving)').count(), `${at}: Back from that page is the map again`)
    }
    await p.goBack(); await see.waitFor(); await p.waitForTimeout(700); const again = await p.locator('.sheet-scroll').last().evaluate((e) => e.scrollTop)
    ok(down > 0 && Math.abs(again - down) < 2, `${at}: Back brings the page back where it was (${Math.round(down)}, now ${Math.round(again)})`); await p.goBack(); await p.waitForTimeout(500)
  }
  await p.context().close()
  const wide = await site([1440, 900]); await drawn(wide); await wide.evaluate((n) => { location.hash = `#/everyone/${n}` }, people[0]); await wide.locator('.sheet button', { hasText: 'See on the Map' }).click(); await wide.waitForTimeout(1500)
  ok(await wide.locator('.sheet:not(.leaving)').count() === 1 && !await wide.locator('.sky.covered').count(), 'See on the Map on a computer: the map, with the page beside it'); await wide.context().close()
}

// A page that was left open on the map doesn't come back with it, and the choices at the top go where they say over an open page.
const buttons = async () => {
  const p = await site(PHONE); await drawn(p); const id = family.find((x) => x.id !== 'you' && x.name.known).id, word = (t) => p.locator('.row a', { hasText: t }), open = () => p.locator('.sheet:not(.leaving)').count(), at = () => p.evaluate(() => location.hash)
  const page = async () => { await p.evaluate((n) => { location.hash = `#/person/${n}` }, id); await p.waitForSelector('.sheet:not(.leaving) h2'); await p.waitForTimeout(900) }
  await page(); await word('Tree').tap(); await p.waitForTimeout(1200); await word('Map').tap(); await p.waitForTimeout(1200)
  ok(!await open() && await at() === '#/', `Map after a page was left open there: the map, with no page (${await open()} open)`)
  const places = p.locator('nav.pair a', { hasText: 'Places' }), family_ = p.locator('nav.pair a', { hasText: 'Family' }), tap = async (l) => { const r = await l.boundingBox(); await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); await p.waitForTimeout(1200) }
  await page(); await shot(p, 'dimmed'); await tap(places); ok(await at() === '#/places' && !await open(), 'Places over an open page: Places, on the first press')
  await page(); await tap(family_); ok(await at() === '#/' && !await open(), 'Family over an open page: the map, on the first press')
  await page(); await p.goBack(); await p.waitForTimeout(700); ok(await at() === '#/' && !await open(), 'Back from a page is still the map'); await p.context().close()
}

const life = async () => {
  const p = await site(PHONE, '#/everyone'); await p.waitForSelector('.every'); let n = 0
  const people = [...family].sort((a, c) => (c.lines?.length ?? 0) - (a.lines?.length ?? 0)).map((x) => x.id) // the longest lives first
  for (const id of people) {
    if (n >= 6) break
    await p.evaluate((x) => { location.hash = `#/everyone/${x}` }, id); await p.waitForTimeout(350)
    const button = p.locator('.sheet:not(.leaving) button', { hasText: 'The Whole Life' }); if (!await button.count()) continue
    n++; const was = await p.locator('.sheet:not(.leaving) .dates > li').allTextContents()
    // The worst place to press it from: with the button just under the name, and every line above it off the screen.
    if (n % 3) await button.evaluate((e) => { const s = e.closest('.sheet-scroll'); s.scrollTop += e.getBoundingClientRect().top - s.getBoundingClientRect().top - 90 }); else await button.scrollIntoViewIfNeeded()
    await p.waitForTimeout(250); await shot(p, `life-${n}-before`); await button.tap(); await p.waitForTimeout(700); await shot(p, `life-${n}-after`)
    const now = await p.locator('.sheet:not(.leaving) .dates > li').evaluateAll((l, had) => { const left = [...had], e = l.find((x) => { const i = left.indexOf(x.textContent); if (i < 0) return true; left.splice(i, 1); return false }), s = e.closest('.sheet-scroll'), r = e.getBoundingClientRect(), c = getComputedStyle(s), name = document.querySelector('.sheet:not(.leaving) .sheet-name').getBoundingClientRect(); return { top: r.top, low: r.bottom, from: s.scrollTop > 40 ? name.bottom : 0, to: s.getBoundingClientRect().bottom - parseFloat(c.scrollPaddingBottom), on: e === document.activeElement } }, was)
    ok(now.top >= now.from && now.low <= now.to + 1, `The Whole Life, person ${n}: the first new line is on the screen (${[now.top, now.low].map(Math.round).join(' to ')}, and it can be from ${Math.round(now.from)} to ${Math.round(now.to)})`); ok(now.on, `The Whole Life, person ${n}: the keyboard goes on from there`)
  }
  ok(n > 0, `The Whole Life: tried on ${n} people`); await p.context().close()
}

const found = async (size) => {
  const p = await site(size), at = `Found and closed, ${size.join('x')}`; if (!await drawn(p)) { console.log(`  --  ${at}: no flying map in this build`); return p.context().close() }
  if (size[0] > 900) await p.mouse.move(4, size[1] - 4); await still(p); const first = await cam(p)
  for (const how of ['x', 'Back']) {
    await p.getByRole('button', { name: 'Find Someone' }).click(); await p.waitForTimeout(1200); await p.keyboard.type('a'); await p.waitForTimeout(700); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter')
    await p.waitForSelector('.sheet:not(.leaving) h2'); await p.waitForTimeout(1000); await still(p)
    if (how === 'x') await p.locator('.sheet:not(.leaving) .sheet-x').click(); else await p.goBack()
    if (size[0] > 900) await p.mouse.move(4, size[1] - 4); await p.waitForTimeout(1500); await still(p); const now = await cam(p); await shot(p, `found-${size[0]}-${how}`)
    // The map settles its faces a little differently each time, so they may be a few pixels off. Up to 6 on this short screen, however somebody is opened.
    const ids = Object.keys(first.faces), gone = ids.filter((n) => !now.faces[n]).length, far = Math.max(...ids.map((n) => (now.faces[n] ? Math.hypot(now.faces[n][0] - first.faces[n][0], now.faces[n][1] - first.faces[n][1]) : 0)))
    ok(ids.length > 3 && !gone && far <= (size[0] > 900 ? 12 : 9) && Math.abs(now.at[2] - first.at[2]) < .05, `${at} with ${how}: the map is where it was (${gone} of ${ids.length} faces gone, ${far.toFixed(1)}px off at most, ${now.at[2].toFixed(1)} away and ${first.at[2].toFixed(1)} before)`)
  }
  await p.context().close()
}
const all = { onMap, buttons, life, foundPhone: () => found(PHONE), foundWide: () => found([1440, 900]) }
try { for (const [n, f] of Object.entries(all)) if (!process.env.ONLY || process.env.ONLY.split(',').includes(n)) await f().catch((e) => ok(false, `${n} stopped: ${e.message.split('\n')[0]}`)) } finally { await b.close(); await server?.close?.() }
console.log(`${engine}: ${bad.length ? `${bad.length} not ok` : 'all ok'}`); process.exit(bad.length ? 1 : 0)
