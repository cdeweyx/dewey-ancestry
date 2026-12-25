// The Summary stays on the step somebody is on: node tests/same-step.mjs [site folder] [chromium|webkit]
// Out of Full Screen by Escape and by its button, a phone turned on its side and back, and the text made larger and smaller again.
// And by keyboard: Tab after the page is loaded again, Next pressed twice, and Next in Full Screen with large text. Then a story whose pictures don't load.
import * as pw from 'playwright'
import { startServer } from '../server/server.mjs'

const [root = 'build/sample', engine = 'chromium'] = process.argv.slice(2), port = +(process.env.PORT ?? 4349), server = await startServer({ root, port, stay: true }), url = `http://localhost:${port}/`
const b = await pw[engine].launch(), bad = [], ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }, TAB = engine === 'webkit' ? 'Alt+Tab' : 'Tab'

/** The step on the screen: the one with the most of it showing. */
const step = (p) => p.evaluate(() => { const v = document.querySelector('.v-summary').getBoundingClientRect(), shown = [...document.querySelectorAll('.su-room')].map((e) => { const r = e.getBoundingClientRect(); return Math.min(r.bottom, v.bottom) - Math.max(r.top, v.top) }); return shown.indexOf(Math.max(...shown)) + 1 })
const said = (p) => p.evaluate(() => location.hash), text = (p, px) => p.evaluate((x) => { document.documentElement.style.fontSize = x }, px ? `${px}px` : '')
/** The address of every step, so a check can open any of them. */
let all = []
async function open(width, height, touch, at = 0) {
  const c = await b.newContext({ viewport: { width, height }, hasTouch: !!touch, ...(touch && engine === 'chromium' ? { isMobile: true } : {}) }), p = await c.newPage(); p.setDefaultTimeout(9000)
  p.on('pageerror', (e) => /ResizeObserver loop/.test(e.message) || ok(false, e.message)); await p.route('**/visit', (r) => r.fulfill({ status: 204 }))
  await p.goto(`${url}?views${all[at] ?? '#/summary'}`); await p.waitForSelector('.su-step h2', { state: 'attached' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(900); return p
}
async function check(what, run) { try { await run() } catch (e) { ok(false, `${what}: stopped, ${e.message.split('\n')[0]}`) } }
const later = [], soon = (what, run) => later.push(() => check(what, run))

await check('addresses', async () => {
  const p = await open(1440, 900), n = await p.locator('.su-step').count(), found = [await said(p)]
  for (let i = 1; i < n; i++) { await p.keyboard.press('ArrowRight'); await p.waitForFunction((was) => location.hash !== was, found.at(-1)); await p.waitForTimeout(120); found.push(await said(p)) }
  all = found; ok(new Set(all).size === n && n > 12, `each of the ${n} steps has its own address`)
})
const last = all.length, middle = Math.min(12, last - 2)

for (const how of ['Escape', 'its button']) soon(`Full Screen, ${how}`, async () => {
  const p = await open(1440, 900); await p.locator('.su-present').click(); await p.waitForSelector('.su-keys'); await p.waitForTimeout(500)
  await p.keyboard.press('End'); await p.waitForFunction((to) => location.hash === to, all.at(-1)); await p.waitForTimeout(300)
  if (how === 'Escape') await p.keyboard.press('Escape'); else await p.locator('[aria-label="Leave Full Screen"]').click()
  await p.waitForSelector('.su-keys', { state: 'detached' }); await p.waitForTimeout(1500)
  const now = await step(p), on = await p.evaluate(() => document.activeElement.closest('.su-step')?.dataset.step); ok(now === last && await said(p) === all.at(-1) && +on === last, `out of Full Screen by ${how} on step ${last}: on step ${now}, and the keyboard on ${on}`)
})

for (const [w, h] of [[390, 844], [375, 667]]) soon(`a phone turned, ${w}x${h}`, async () => {
  const p = await open(w, h, true), off = []
  for (let i = 1; i <= last; i++) {
    await p.evaluate((x) => { location.hash = x }, all[i - 1]); await p.waitForTimeout(350)
    for (const [a, c] of [[h, w], [w, h]]) { await p.setViewportSize({ width: a, height: c }); await p.waitForTimeout(350); const now = await step(p); if (now !== i || await said(p) !== all[i - 1]) { off.push(`${i} became ${now} at ${a}x${c}`); break } }
  }
  ok(!off.length, `turned on its side and back, ${w}x${h}: ${off.slice(0, 5).join(', ') || `every one of ${last} steps stays`}`)
})
for (const [w, h, touch] of [[390, 844, true], [844, 390, true], [1440, 900]]) soon(`text, ${w}x${h}`, async () => {
  const p = await open(w, h, touch), off = []
  for (let i = 1; i <= last; i++) {
    await p.evaluate((x) => { location.hash = x }, all[i - 1]); await p.waitForTimeout(350)
    for (const z of [34, 0]) { await text(p, z); await p.waitForTimeout(350); const now = await step(p); if (now !== i || await said(p) !== all[i - 1]) { off.push(`${i} became ${now} at ${z ? 200 : 100}%`); await text(p, 0); await p.waitForTimeout(200); break } }
  }
  ok(!off.length, `text twice as large and back, ${w}x${h}: ${off.slice(0, 5).join(', ') || `every one of ${last} steps stays`}`)
})
soon('part of the way down', async () => {
  const p = await open(390, 844, true, middle - 1); await text(p, 34); await p.waitForTimeout(500)
  await p.evaluate((i) => { const v = document.querySelector('.v-summary'), r = document.querySelectorAll('.su-room')[i].getBoundingClientRect(); v.scrollTop += r.top - v.getBoundingClientRect().top + (r.height - v.clientHeight) * .7 }, middle - 1); await p.waitForTimeout(400)
  const was = await step(p); await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(500); const side = await step(p); await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(500); const back = await step(p); await text(p, 0); await p.waitForTimeout(500)
  ok([was, side, back, await step(p)].every((x) => x === middle), `large text, most of the way down step ${middle}: ${[was, side, back, await step(p)].join(', ')}`)
})

soon('the title', async () => {
  const p = await open(1440, 900, false), on = () => p.evaluate(() => { const e = document.activeElement; return `${e.tagName} ${e.closest('.su-step')?.dataset.step ?? ''}` }), first = await on()
  const c = p.context(), q = await c.newPage(); await q.goto(`${url}?views#/timeline`); await q.waitForSelector('.view[data-view=timeline] h1'); await q.waitForTimeout(500)
  // The story comes for the first time, and then again when it's here already.
  const at = async (hash) => { await q.evaluate((x) => { location.hash = x }, hash); await q.waitForSelector('.su-step h2', { state: 'attached' }); await q.waitForTimeout(1500); const r = `${await q.evaluate(() => { const e = document.activeElement; return `${e.tagName} ${e.closest('.su-step')?.dataset.step ?? ''}` })}, on step ${await step(q)}`; await q.evaluate(() => { location.hash = '#/timeline' }); await q.waitForTimeout(900); return r }
  const got = [await at(all[0]), await at(all[0]), await at(all[middle - 1])]
  ok(got.join() === ['H1 1, on step 1', 'H1 1, on step 1', `H2 ${middle}, on step ${middle}`].join(), `the keyboard starts on the title of the step it opens at: ${got.join('; ')} (straight from a link: ${first.trim()})`)
})
for (const [w, h, touch] of [[390, 844, true], [1440, 900]]) soon(`pressing, ${w}x${h}`, async () => {
  const p = await open(w, h, touch), off = []; let n = 0
  for (let i = 1; i <= last; i++) {
    await p.evaluate((x) => { location.hash = x }, all[i - 1]); await p.waitForTimeout(350)
    const r = await p.evaluate((i) => { const all = [...document.querySelectorAll(`[data-step="${i}"] :is(a[href], button)`)], under = all.filter((e) => { const b = e.getClientRects()[0], on = b && document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return !on || !(e === on || e.contains(on)) }); return [all.length, under.map((e) => e.getAttribute('aria-label') || e.textContent)] }, i); n += r[0]; for (const x of r[1]) off.push(`${x} on ${i}`)
  }
  ok(n > last && !off.length, `everything there is to press can be pressed, ${w}x${h}: ${off.join(', ') || `${n} names and pictures`}`)
})
for (const [w, h, touch] of [[390, 844, true], [1440, 900]]) soon(`a page closed, ${w}x${h}`, async () => {
  const p = await open(w, h, touch), got = []
  // From the title it opened on, by the keys and by a press on somebody: with the keyboard on the name, and without, since Safari leaves it where it was.
  for (const real of [false, true]) {
    await p.keyboard.press('Home'); await p.waitForTimeout(1300); await p.evaluate(() => document.querySelector('.su-page h1').focus({ preventScroll: true }))
    for (let i = 1; i < 7; i++) { await p.keyboard.press('ArrowRight'); await p.waitForFunction((to) => location.hash === to, all[i]); await p.waitForTimeout(150) }
    const was = await step(p); await p.evaluate(([i, real]) => { const e = document.querySelector(`[data-step="${i}"] a[href]`); if (real) e.focus(); e.click() }, [was, real]); await p.waitForFunction(() => /person=/.test(location.hash)); await p.waitForTimeout(900)
    await p.goBack(); await p.waitForTimeout(1500); got.push(`${was} and ${await step(p)}${await said(p) === all[was - 1] ? '' : ` at ${await said(p)}`}`)
  }
  ok(got.every((x) => x === '7 and 7'), `closing somebody's page leaves the story where it was, ${w}x${h}: ${got.join('; ')}`)
})
soon('Tab after a reload', async () => {
  const p = await open(1440, 900, false, middle - 1); await p.reload(); await p.waitForSelector('.su-step h2', { state: 'attached' }); await p.waitForTimeout(1200); const seen = []
  for (let i = 0; i < 40; i++) { await p.keyboard.press(TAB); await p.waitForTimeout(60); const on = await p.evaluate(() => document.activeElement.closest('.su-step')?.dataset.step); if (on) { seen.push(+on); break } }
  await p.waitForTimeout(1200); const now = await step(p); ok(seen[0] >= middle && seen[0] <= middle + 1 && now === seen[0], `Tab after a reload on step ${middle}: goes to what’s next, on step ${seen[0]}, with step ${now} on the screen`)
})
soon('Next twice', async () => {
  const p = await open(1440, 900, false, middle - 3); await p.locator('.su-next').focus(); const on = () => p.evaluate(() => document.activeElement.className.includes('su-next'))
  await p.keyboard.press('Enter'); await p.waitForTimeout(300); const during = await on(); await p.waitForTimeout(1300); const after = await on(); await p.keyboard.press('Enter'); await p.waitForTimeout(1600)
  ok(during && after && await step(p) === middle, `Next with Enter, twice: the keyboard stays on it, and it's on step ${await step(p)}`)
})
// A computer's window at 200% is as narrow as a phone, so the phone's row is there. In Full Screen it isn't over the buttons.
soon('Full Screen at 200%', async () => {
  const p = await open(1440, 900); await p.locator('.su-present').click(); await p.waitForSelector('.su-keys'); 
  // Chrome won't change the size of a window that's in full screen, so there the page is told it's zoomed.
  if (engine === 'chromium') await (await p.context().newCDPSession(p)).send('Emulation.setDeviceMetricsOverride', { width: 720, height: 450, deviceScaleFactor: 2, mobile: false }); else await p.setViewportSize({ width: 720, height: 450 })
  await p.waitForSelector('.row', { state: 'attached' }); await p.waitForTimeout(700)
  const under = await p.evaluate(() => [...document.querySelectorAll('.su-keys button')].map((e) => { const r = e.getBoundingClientRect(), on = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return [e.getAttribute('aria-label'), e.contains(on)] })), row = await p.locator('.row').isVisible()
  ok(under.length === 3 && under.every(([, free]) => free) && !row, `Full Screen at 200%: ${under.map(([n, free]) => `${n} ${free ? 'can be pressed' : 'is covered'}`).join(', ')}${row ? ', and the row is there' : ''}`)
  const r = await p.locator('[aria-label="Leave Full Screen"]').boundingBox(); await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await p.waitForTimeout(700); ok(!(await p.locator('.su-keys').count()) && await p.locator('.row').isVisible(), 'and out of it the row is back'); await p.context().close()
})
soon('Next in Full Screen', async () => {
  const p = await open(1280, 720); await text(p, 34); await p.waitForTimeout(500); await p.locator('.su-present').click(); await p.waitForSelector('.su-keys'); await p.waitForTimeout(600); await p.keyboard.press('Home'); await p.waitForTimeout(200)
  const r = await p.evaluate(async () => { const v = document.querySelector('.v-summary'), next = document.querySelector('.su-keys [aria-label="Next"]'), far = []; let at = v.scrollTop; for (let i = 0; i < 400; i++) { next.click(); await new Promise((y) => setTimeout(y, 30)); if (v.scrollTop === at) break; far.push(v.scrollTop - at); at = v.scrollTop } const rooms = [...document.querySelectorAll('.su-room')].map((e) => e.offsetHeight); return { most: Math.max(...far), presses: far.length, tall: rooms.filter((x) => x > v.clientHeight + 2).length, end: v.scrollHeight - v.clientHeight - at, high: v.clientHeight } })
  ok(r.tall > 0 && r.presses > last && r.most <= r.high + 2 && r.end < 3, `Next in Full Screen with large text reads on: ${r.presses} presses, ${r.tall} tall steps, never more than ${Math.round(r.most)} of ${r.high}`)
})
soon('no pictures', async () => {
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage(); await p.route(/\.(avif|webp|jpe?g|png)(\?|$)/, (r) => r.abort()); await p.goto(`${url}?views${all.at(-1)}`); await p.waitForSelector('.su-step h2', { state: 'attached' }); await p.waitForTimeout(2200)
  const r = await p.evaluate(() => { const shown = (e) => e.checkVisibility({ visibilityProperty: true }); return { empty: [...document.querySelectorAll('.su-step .su-round, .su-step .dw-print')].filter((e) => shown(e) && e.querySelector('img')).length, all: document.querySelectorAll('.su-step img').length, words: shown(document.querySelector('.su-photo figcaption')) } })
  ok(r.all > 0 && !r.empty && r.words, `with no pictures: ${r.empty} of ${r.all} empty frames, and the words under the photo ${r.words ? 'stay' : 'are gone'}`)
})
// A few at a time in the one browser.
await Promise.all([0, 1, 2, 3].map(async () => { for (let run; (run = later.shift());) await run() }))
await b.close(); await server?.close?.()
console.log(`${engine}: ${bad.length ? `${bad.length} not ok` : 'all ok'}`); process.exit(bad.length ? 1 : 0)
