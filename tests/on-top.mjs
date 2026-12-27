// Somebody's page is really on top, whatever it was opened from, and closing it brings that back: node tests/on-top.mjs [chromium|webkit] [part of a case's name] [url]
// It asks the browser what's at each spot of their page, since a page that opened underneath has the right address and the focus too.
import * as pw from 'playwright'
import { startServer } from '../server/server.mjs'
import { lend, lendLand } from './lend.mjs'

const args = process.argv.slice(2), engine = args.find((x) => /^(chromium|webkit)$/.test(x)) ?? 'chromium', urlIn = args.find((x) => x.startsWith('http')), some = args.find((x) => x !== engine && x !== urlIn) ?? '', port = +(process.env.PORT ?? 4346)
const server = urlIn ? null : await startServer({ root: 'build/sample', port, stay: true }), url = urlIn ?? `http://localhost:${port}/`
const b = await pw[engine].launch(), bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }

// The made-up places have no ship and no story, so they're lent one of each.
const pages = { title: 'Two Pages', paragraphs: ['The first.', 'The second.'], pictures: [{ find: 'lent-0', caption: 'One.', after: 1 }, { find: 'lent-1', caption: 'Another.', after: 2 }] }
const WORDS = { places: { 'new-england': { text: 'Drawn for this test.', label: null, chapter: pages } }, moves: [], crossings: { text: 'Drawn for this test.', label: null, chapter: { ...pages, pictures: [] } } }
const SHIP = { id: 'lent-ship', ship: 'Lent Ship', year: 1851, label: 'On record', people: ['p1', 'p2'], from: { name: 'Bremen', at: [8.8, 53.1] }, to: { name: 'Baltimore', at: [-76.6, 39.3] }, landed: true }

/** What's asked of each: where it starts, what's pressed to open more there, what's then on top, and the somebody to press. `back`: what's there once their page closes, when that isn't what they were pressed in. `phone`: a computer puts that button away there. */
const near = '.find-near button', find = { press: ['.find-open'], on: '.find.is-open', who: near }, inPicture = '.ar-room .ar-people button'
const CASES = [
  { name: 'a place', at: '#/places/new-england', on: '.pl-sheet', who: '.pl-sheet .pl-person' },
  { name: 'a ship', at: '#/places/crossings/lent-ship', on: '.pl-sheet', who: '.pl-sheet .pl-person' },
  { name: 'the crossings', at: '#/places/crossings', on: '.pl-sheet', who: '.pl-sheet .pl-person' },
  { name: 'a picture in a place’s story', at: '#/places/new-england', press: ['.pl-story .pl-more', '.pl-story button[data-pic]'], on: '.ar-open', who: inPicture, back: '.pl-sheet' },
  { name: 'Find Someone over a place', at: '#/places/new-england', ...find, back: '.pl-sheet' },
  { name: 'a moment', at: '#/timeline/m2', on: { small: '.tl-sheet', wide: '.tl-stories' }, who: '.tl-who button' },
  { name: 'Find Someone over a moment', at: '#/timeline/m2', ...find, back: { small: '.tl-sheet', wide: '.tl-stories' } },
  { name: 'a picture on the wall', at: '#/artifacts/lent-0', on: '.ar-open', who: '.ar-people button' },
  { name: 'Find Someone over a picture on the wall', at: '#/artifacts/lent-0', ...find, back: '.ar-open', phone: true },
  { name: 'Find Someone over the wall', at: '#/artifacts', ...find, back: '.v-artifacts' },
  { name: 'a name in the Summary', at: '#/summary', on: '.v-summary', who: '.v-summary a[href*="person="]' },
  { name: 'a picture in the Summary', at: '#/summary/together', press: ['.v-summary button[data-pic] >> nth=-1'], on: '.ar-open', who: inPicture, back: '.v-summary' },
  { name: 'Find Someone over the Summary', at: '#/summary', ...find, back: '.v-summary' },
  { name: 'Find Someone over the Tree', at: '#/tree', ...find, back: '.v-tree' },
  { name: 'Everyone', at: '#/everyone', on: '.every-in', who: '.every-in li button' },
  { name: 'Find Someone over Everyone', at: '#/everyone', ...find, back: '.every-in' },
  { name: 'the plain list', at: '#/list', on: '.paper', who: '.paper .rows button' },
  { name: 'Find Someone over the map', at: '#/', ...find, back: 'canvas' },
  // From somebody's own page the next one takes its place, and closing that shows the view.
  ...[['the Tree', '#/tree?person=p2', '.v-tree'], ['a place', '#/places/new-england?person=p2', '.pl-sheet'], ['a moment', '#/timeline/m2?person=p2', { small: '.tl-sheet', wide: '.tl-stories' }], ['a picture on the wall', '#/artifacts/lent-0?person=p2', '.ar-open'], ['the Summary', '#/summary?person=p2', '.v-summary']]
    .flatMap(([name, at, back]) => [{ name: `their family’s names, over ${name}`, at, on: '.sheet', who: '.sheet .row-of:is(button)', back, next: true }, { name: `their picture, over ${name}`, at, press: ['.sheet .pictures > button', '.sheet [data-pic="merrow-directory"]'], on: '.ar-open', who: `${inPicture} >> nth=-1`, back, next: true }]),
]

/** How many of nine spots across the part of it that's on the screen are really it. */
const spots = (p, sel) => p.evaluate((sel) => {
  const e = [...document.querySelectorAll(sel)].findLast((x) => x.getBoundingClientRect().height && !x.closest('.leaving, .is-leaving')); if (!e) return -1
  const r = e.getBoundingClientRect(), [l, t, x, y] = [Math.max(0, r.left), Math.max(0, r.top), Math.min(innerWidth, r.right), Math.min(innerHeight, r.bottom)]
  return [0.15, 0.5, 0.85].flatMap((u) => [0.12, 0.4, 0.68].map((v) => document.elementFromPoint(l + (x - l) * u, t + (y - t) * v))).filter((x) => x && e.contains(x)).length
}, sel)
const address = (p) => p.evaluate(() => location.hash)
/** Their page, on top: its name, its Close and nine spots across it. */
const theirs = (p) => p.evaluate(() => {
  const s = [...document.querySelectorAll('.sheet:not(.leaving)')].at(-1), on = (e) => { const r = e?.getBoundingClientRect(); return !!r && s.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) }
  return s ? { name: on(s.querySelector('h2')), close: on(s.querySelector('.sheet-x')) } : null
})
const lent = async (p) => {
  await lend(p); await lendLand(p); await p.route(/view_places[^/]*\/words\.json/, (r) => r.fulfill({ json: WORDS }))
  await p.route(/view_places[^/]*\/atlas\.json/, async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, json: { ...await res.json(), voyages: [SHIP] } }) })
}
async function one(c, width, height, small) {
  const x = await b.newContext({ viewport: { width, height }, hasTouch: small }), p = await x.newPage(), at = `${width}, ${c.name}`, pick = (v) => (typeof v === 'object' ? v[small ? 'small' : 'wide'] : v), on = pick(c.on), back = pick(c.back) ?? on; p.setDefaultTimeout(9000)
  try {
    await lent(p)
    const errors = []; p.on('pageerror', (e) => errors.push(e.message)); await p.goto(`${url}?views${c.at}`); await p.waitForSelector(c.at.includes('person=') ? '.sheet h2' : back, { state: back === 'canvas' ? 'attached' : 'visible' }); await p.waitForTimeout(1500)
    const under = c.at.replace(/\?person=.*/, ''), first = c.next ? null : await spots(p, back); if (first !== null && !(first > 2)) return ok(false, `${at}: it's there to begin with (${first} of 9)`)
    for (const [way, close] of [['×', () => p.locator('.sheet:not(.leaving) .sheet-x').click()], ['Escape', () => p.keyboard.press('Escape')]]) {
      if (c.next && way === 'Escape') { await p.evaluate((h) => { location.hash = h }, c.at); await p.waitForTimeout(1300) }
      for (const s of c.press ?? []) { const e = p.locator(s).first(); if (/more$|> button$/.test(s) && !await e.count()) continue; await e.click(); await p.waitForTimeout(900) }
      if (!(await spots(p, on) > 2)) return ok(false, `${at}: what to press is there (${await spots(p, on)} of 9)`)
      const who = p.locator(c.who).first(); await who.scrollIntoViewIfNeeded(); await p.waitForTimeout(250); const was = c.press ? null : await spots(p, back), from = await address(p)
      await who.click(); await p.waitForTimeout(1200)
      const s = await theirs(p), n = await spots(p, '.sheet:not(.leaving)'), to = await address(p)
      ok(s?.name && s.close && n === 9 && to !== from, `${at}: their page is on top (${s ? `its name ${s.name ? 'is' : 'isn’t'}, its × ${s.close ? 'is' : 'isn’t'}, ${n} of 9 spots are` : 'there’s none'}, ${to})`)
      await close(); await p.waitForTimeout(1000)
      const now = await address(p), m = await spots(p, back), gone = !await p.locator('.sheet:not(.leaving)').count()
      ok(gone && now === under && (was === null || c.next ? m > 2 : m === was), `${at}: ${way} goes back to what was open (${now}, ${m} of 9 spots${was === null || c.next ? '' : `, ${was} before`})`)
    }
    if (errors.length) ok(false, `${at}: no errors (${[...new Set(errors)].join(' | ')})`)
  } catch (e) { ok(false, `${at}: stopped, ${e.message.split('\n')[0]}`) } finally { await x.close() }
}
/** A ship opened from the page of all of them closes back to it, on that ship. One opened by its address closes to Places. */
async function ships(width, height, small) {
  const x = await b.newContext({ viewport: { width, height }, hasTouch: small }), p = await x.newPage(), at = `${width}, the crossings`, ship = '.pl-crossings .pl-to-ship[data-place="crossings/lent-ship"]'; p.setDefaultTimeout(9000)
  try {
    await lent(p)
    for (const [way, close] of [['×', () => p.locator('.pl-sheet:not(.is-leaving) .pl-close').click()], ['Escape', () => p.keyboard.press('Escape')]]) {
      await p.goto('about:blank'); await p.goto(`${url}?views#/places/crossings`); await p.locator(ship).click(); await p.waitForFunction(() => location.hash.endsWith('/lent-ship')); await p.waitForTimeout(500)
      await close(); await p.waitForTimeout(900); const now = await address(p), on = await p.evaluate(() => document.activeElement?.getAttribute('data-place'))
      ok(now === '#/places/crossings' && on === 'crossings/lent-ship', `${at}: ${way} on a ship opened from there goes back there, on that ship (${now}, ${on})`)
      await close(); await p.waitForTimeout(900); ok(await address(p) === '#/places', `${at}: and once more goes to Places (${await address(p)})`)
    }
    await p.goto('about:blank'); await p.goto(`${url}?views#/places/crossings/lent-ship`); await p.locator('.pl-close').click(); await p.waitForTimeout(900); ok(await address(p) === '#/places', `${at}: a ship opened by its address closes to Places (${await address(p)})`)
  } catch (e) { ok(false, `${at}: stopped, ${e.message.split('\n')[0]}`) } finally { await x.close() }
}
const all = [[1440, 900, false], [390, 844, true]].flatMap((s) => CASES.filter((c) => c.name.includes(some) && (s[2] || !c.phone)).map((c) => [c, ...s]))
await Promise.all([0, 1, 2, 3].map(async () => { while (all.length) await one(...all.shift()) })) // four at a time, in one browser
if ('the crossings'.includes(some)) await Promise.all([ships(1440, 900, false), ships(390, 844, true)])
await b.close(); await server?.close?.(); console.log(`${engine}: ${bad.length ? `${bad.length} not ok` : 'all ok'}`); process.exit(bad.length ? 1 : 0)
