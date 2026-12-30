// The site says things plainly: no word for how sure we are, a "?" only where a note says why, and nothing opens that isn't there: node tests/plain.mjs [site folder] [chromium|webkit]
// Every file it's sent has the research's labels put back in, so a view that still read one would show it here.
import * as pw from 'playwright'
import { startServer } from '../server/server.mjs'

const [root = 'build/sample', engine = 'chromium'] = process.argv.slice(2), port = +(process.env.PORT ?? 4371), server = await startServer({ root, port, stay: true }), url = `http://localhost:${port}/`
const b = await pw[engine].launch(), bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }
const NEVER = /\bprobably\b|on record|family story|we don.t know|in the family tree|not from the family|from the time|\bsummary\b|see the (record|page)/i
const labeled = (x) => { if (Array.isArray(x)) x.forEach(labeled); else if (x && typeof x === 'object') { Object.values(x).forEach(labeled); if ('text' in x || 'title' in x || 'words' in x || 'role' in x) x.label = 'Probably'; if (x.proof) x.proof.weakest = 'Family story' } return x }
const PAGES = ['#/', '#/tree', '#/tree/fan', '#/artifacts', '#/artifacts/merrow-directory', '#/places', '#/places/crete', '#/places/crossings', '#/timeline', '#/timeline/m2', '#/summary', '#/everyone', '#/credits', ...['p1', 'p3', 'p4', 'p410', 'p541', 'p315', 'p181', 'you'].map((x) => `#/everyone/${x}`), '#/tree?person=p4', '#/person/p410']
const W = (p, n) => p.waitForTimeout(n), go = async (p, h, n = 800) => { await p.evaluate((x) => { location.hash = x }, h); await W(p, n) }
const all = (p) => p.evaluate(() => [document.title, document.body.innerText, ...[...document.body.querySelectorAll('*')].flatMap((e) => ['aria-label', 'aria-description', 'alt', 'title', 'placeholder'].map((a) => e.getAttribute(a) ?? '')), ...[...document.querySelectorAll('.sr')].map((e) => e.textContent)].join('\n'))
/** Every "?" that shows: whether it's on the line its last word is on, and how big a thumb's room it has. */
const marks = (p) => p.evaluate(() => [...document.querySelectorAll('.dw-unsure')].filter((e) => e.checkVisibility()).map((e) => {
  const btn = e.querySelector('button'), r = btn.getBoundingClientRect(), pad = getComputedStyle(btn, '::before'), kept = e.closest('.dw-kept'), text = kept && [...kept.childNodes].find((n) => n.nodeType === 3), range = document.createRange()
  let off = 0; if (text) { range.setStart(text, Math.max(0, text.length - 1)); range.setEnd(text, text.length); const t = [...range.getClientRects()].at(-1); off = Math.abs((t.top + t.bottom) / 2 - (r.top + r.bottom) / 2) / t.height }
  return { off: +off.toFixed(2), room: Math.min(parseFloat(pad.width), parseFloat(pad.height)), name: btn.getAttribute('aria-label') }
}))
const fresh = async (w, h, touch, text) => {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: !!touch, isMobile: !!touch && engine === 'chromium', reducedMotion: 'reduce' })).newPage(); p.setDefaultTimeout(9000); p.on('requestfailed', (r) => { if (process.env.LOUD) console.log(r.url(), r.failure()?.errorText) }); p.on('pageerror', (e) => ok(false, `an error: ${e.message.slice(0, 160)}`))
  if (text) await p.addInitScript((n) => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = `html{font-size:${n}% !important}`; document.head.append(s) }), text)
  await p.route(/\.json$/, async (r) => { const res = await r.fetch(), j = await res.json().catch(() => null); await (j ? r.fulfill({ response: res, json: labeled(j) }) : r.fulfill({ response: res })) }); return p
}
const part = async (name, fn) => { try { await fn() } catch (e) { ok(false, `${name}: stopped, ${e.message.split('\n').slice(0, 2).join(' ')}`) } }
const sweep = (w, h, touch, text) => part(`${w}x${h}`, async () => {
  const at = `${w}x${h}${text ? `, text at ${text}%` : ''}`, p = await fresh(w, h, touch, text), said = [], off = [], count = {}; await p.goto(`${url}?views`); await p.waitForSelector('.hud', { timeout: 30000 })
  for (const h of PAGES) {
    await go(p, h); for (const x of await p.locator('button', { hasText: /^(How We Know|The Whole Life|The Bet on Tremont Street|\d+ More|More)$/ }).all()) if (await x.isVisible()) await x.evaluate((e) => e.click()); await W(p, 150)
    const m = NEVER.exec(await all(p)); if (m) said.push(`${h} "${m[0]}"`)
    const got = await marks(p); count[h] = got.length; for (const x of got) if (x.off > .6 || x.room < 44 || x.name !== 'Why we aren’t sure') off.push(`${h} ${JSON.stringify(x)}`)
  }
  await go(p, '#/tree'); await p.locator('.find-open').first().click(); await p.keyboard.type('Merrow'); await W(p, 500); if (NEVER.test(await all(p))) said.push('Find Someone'); const found = await marks(p); if (found.length) off.push(`Find Someone has ${found.length}`)
  ok(!said.length, `${at}: ${PAGES.length} pages and Find Someone say nothing about how sure we are, and nothing about where a picture’s from (${said.join(', ') || 'none'})`)
  ok(!off.length, `${at}: every "?" is beside its last word, with 44px to press (${off.slice(0, 4).join(' ') || Object.values(count).reduce((x, y) => x + y)})`)
  const want = ['#/artifacts/merrow-directory', '#/places/crete', '#/timeline/m2', '#/summary', '#/everyone/p1', '#/everyone/p3', '#/everyone/p4', '#/everyone/p410', '#/everyone/p541', '#/everyone/p181'], none = want.filter((x) => !count[x]), extra = ['#/', '#/tree', '#/tree/fan', '#/artifacts', '#/everyone', '#/credits', '#/everyone/p315', '#/everyone/you'].filter((x) => count[x])
  ok(!none.length && !extra.length, `${at}: the mark is where a note is, and nowhere else (missing: ${none.join(' ') || 'none'}, extra: ${extra.join(' ') || 'none'})`); await p.context().close()
})
const bubble = (w, h, touch) => part(`the bubble at ${w}x${h}`, async () => {
  const at = `${w}x${h}`, p = await fresh(w, h, touch); await p.goto(`${url}?views#/tree?person=p4`); await p.waitForSelector('.sheet .years .dw-unsure'); await W(p, 900)
  const mark = p.locator('.sheet .years .dw-unsure button'), open = () => p.locator('.dw-why').count(), press = async () => { await (touch ? mark.tap() : mark.click()); await W(p, 200) }, hash = () => p.evaluate(() => location.hash), was = await hash()
  await press(); const box = await p.evaluate(() => { const r = document.querySelector('.dw-why').getBoundingClientRect(), on = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { in: r.left >= 8 && r.right <= innerWidth - 8 && r.top >= 0 && r.bottom <= innerHeight, top: !!on?.closest('.dw-why'), says: document.querySelector('.dw-why').innerText, heard: document.querySelector('.years .sr').textContent, open: document.querySelector('.years .dw-unsure button').getAttribute('aria-expanded') } })
  ok(box.in && box.top && box.open === 'true' && /Two lists.*The stone/s.test(box.says) && box.heard === box.says, `${at}: one mark opens a bubble with both reasons, inside the window and read aloud (${JSON.stringify(box)})`)
  await press(); ok(!await open(), `${at}: a second press closes it`)
  await press(); await p.keyboard.press('Escape'); await W(p, 200); ok(!await open() && await p.locator('.sheet .years').count() === 1 && await hash() === was, `${at}: Escape closes the bubble and leaves the page open`)
  await press(); const h2 = await p.locator('.sheet h2').boundingBox(); await (touch ? p.touchscreen.tap(h2.x + 4, h2.y + 4) : p.mouse.click(h2.x + 4, h2.y + 4)); await W(p, 200); ok(!await open() && await hash() === was, `${at}: so does a press outside, and it does nothing else`)
  await mark.focus(); await p.keyboard.press('Enter'); await W(p, 150); const by = await open(); await p.keyboard.press('Enter'); await W(p, 150); ok(by === 1 && !await open(), `${at}: Enter opens it and closes it`); await p.context().close()
})
const rest = () => part('the rest', async () => {
  const p = await fresh(1280, 800); await p.goto(`${url}?views#/summary`); await p.waitForSelector('.v-summary h1'); await W(p, 500)
  ok(/^Story\b/.test(await p.title()) && await p.locator('.views [aria-current=page]').innerText() === 'Story', `an address somebody saved as Summary opens Story (${await p.title()})`)
  // A photo kept off Artifacts: not on the wall, no address opens it there, and it's whole on the person's page.
  await go(p, '#/artifacts', 1000); ok(await p.locator('.ar-wall [data-id]').count() > 0 && !await p.locator('[data-id="merrow-porch"]').count(), 'a photo kept off Artifacts isn’t on the wall')
  await go(p, '#/artifacts/merrow-porch', 1200); ok(!await p.locator('.ar-open').count(), `and a link to it there opens nothing (${await p.evaluate(() => location.hash)})`)
  await p.locator('.find-open').first().click(); await p.keyboard.type('porch'); await W(p, 500); ok(!await p.locator('.found a[href*="merrow-porch"], .found [data-id="merrow-porch"]').count(), 'Find Someone doesn’t offer it'); await p.keyboard.press('Escape'); await W(p, 400)
  await go(p, '#/everyone/p181', 1000); ok(await p.locator('.sheet .who-face').count() === 1, 'it’s still their round face'); await p.locator('.sheet .who-face button').first().click(); await p.waitForSelector('.ar-open'); ok(true, 'and it opens from their page'); await p.keyboard.press('Escape'); await W(p, 500)
  await go(p, '#/everyone'); await p.locator('.every-out a', { hasText: 'Credits' }).click(); await W(p, 500); const c = await p.evaluate(() => ({ h: document.querySelector('h1').innerText, on: document.activeElement.tagName, links: [...document.querySelectorAll('.credits a')].map((a) => [a.getAttribute('href'), a.rel]) }))
  const local = ['./notices.txt', './fonts/OFL.txt']
  ok(c.h === 'Credits' && c.on === 'H1' && /^Credits/.test(await p.title()) && local.every((path) => c.links.some(([href]) => href === path)) && c.links.every(([href, rel]) => rel === 'noreferrer' && (href.startsWith('https://') || local.includes(href))), `Credits opens from the foot of Everyone (${JSON.stringify(c)})`)
  await p.context().close(); const q = await (await b.newContext()).newPage(); await q.goto(`${url}?views#/credits`); await q.waitForSelector('.credits') // a page nothing is changed on the way to, since Playwright drops /favicon.ico from one that has a route
  const icons = await q.evaluate(() => Promise.all([...document.querySelectorAll('link[rel="icon"]')].map(async (l) => { const r = await fetch(l.href), i = new Image(); i.src = l.href; await i.decode(); return `${r.status} ${r.headers.get('content-type')} ${i.naturalWidth > 0}` })))
  ok(icons.join() === '200 image/x-icon true,200 image/svg+xml true', `both icons are there, and this browser can draw them (${icons.join(', ')})`); await q.context().close()
})
try { await Promise.all([(async () => { await sweep(390, 844, true); await bubble(390, 844, true); await rest() })(), (async () => { await sweep(1280, 800); await bubble(1280, 800); await sweep(320, 640, true, 200) })()]) } finally { await b.close(); server.close?.() }
console.log(bad.length ? `${bad.length} wrong` : 'It says only what it knows, and a "?" says why it isn’t sure.'); process.exit(bad.length ? 1 : 0)
