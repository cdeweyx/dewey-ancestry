// The Summary stays on the step somebody is on: node tests/same-step.mjs [site folder] [chromium|webkit]
// Out of Full Screen by Escape and by its button, a phone turned on its side and back, and the text made larger and smaller again.
// And by keyboard: Tab after the page is loaded again, Next pressed twice, and Next in Full Screen with large text. Then pictures that don't load, Full Screen from any step, somebody, or anything else, pressed while a step is still sliding in, and the arrow pressed again before a slide is over.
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
const later = [], soon = (what, run) => { if (what.includes(process.env.ONLY ?? '')) later.push(() => check(what, run)) } // ONLY='the arrow' runs one of them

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
for (const [w, h, touch] of [[390, 844, true], [1440, 900]]) soon(`pictures, ${w}x${h}`, async () => {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: !!touch }), p = await c.newPage(); let off = true; p.setDefaultTimeout(9000)
  await p.route('**/visit', (r) => r.fulfill({ status: 204 })); await p.route(/\.(avif|webp|jpe?g|png)(\?|$)/, (r) => (off ? r.abort() : r.fallback()))
  const go = async () => { await p.goto('about:blank'); await p.goto(`${url}?views${all.at(-1)}`); await p.waitForSelector('.su-step h2', { state: 'attached' }); await p.waitForTimeout(2000); await p.evaluate(() => { window.same = true }) }
  const look = () => p.evaluate(() => { const shown = (e) => !!e?.checkVisibility({ visibilityProperty: true }), all = [...document.querySelectorAll('.su-step .su-round, .su-step .dw-print')], says = all.filter((e) => shown(e) && e.textContent.trim() === 'The picture didn’t open.'); return { all: all.length, says: says.length, out: says.filter((e) => { const r = e.getBoundingClientRect(), t = document.createRange(); t.selectNodeContents(e.querySelector('.su-lost')); return r.width < 40 || r.height < 14 || [...t.getClientRects()].some((x) => x.left < r.left || x.right > r.right || x.top < r.top || x.bottom > r.bottom) }).length, drawn: all.filter((e) => { const i = e.querySelector('img'); return shown(i) && i.naturalWidth > 0 }).length, words: shown(document.querySelector('.su-photo figcaption')), same: window.same === true } })
  await go(); const a = await look(); ok(a.all > 0 && a.says === a.all && !a.drawn && !a.out && a.words, `pictures that don't come say so in their frames, ${w}x${h}: ${JSON.stringify(a)}`)
  await c.setOffline(true); await p.waitForTimeout(200); off = false; await c.setOffline(false); await p.waitForTimeout(4500); const z = await look(); ok(z.drawn === z.all && !z.says && z.same, `and come by themselves when the connection is back, ${w}x${h}: ${JSON.stringify(z)}`)
  // The connection never said it was gone: then coming to the step asks again.
  off = true; await go(); off = false; await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(1500); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(2200)
  ok(await p.evaluate(() => { const i = document.querySelector('.su-photo img'); return i.naturalWidth > 0 && !document.querySelector('.su-photo .su-lost') }), `or when somebody comes back to the step, ${w}x${h}`)
})
for (const [w, h] of [[1440, 900], [900, 700]]) soon(`Full Screen from any step, ${w}x${h}`, async () => {
  const p = await open(w, h), spots = new Set(), off = []
  for (let i = 1; i <= last; i++) { await p.evaluate((x) => { location.hash = x }, all[i - 1]); await p.waitForTimeout(250); spots.add(JSON.stringify(await p.locator('.su-present').boundingBox())) }
  for (const i of [1, 6, middle, last]) {
    await p.evaluate((x) => { location.hash = x }, all[i - 1]); await p.waitForTimeout(400); await p.locator('.su-present').click(); await p.waitForSelector('.su-keys'); await p.waitForTimeout(700)
    const inside = `${await step(p)}, ${(await p.locator('.su-count').textContent())}`; await p.keyboard.press('Escape'); await p.waitForSelector('.su-keys', { state: 'detached' }); await p.waitForTimeout(700); const after = await step(p); if (inside !== `${i}, ${i} of ${last}` || after !== i) off.push(`${i}: ${inside}, then ${after}`)
  }
  ok(spots.size === 1 && !off.length, `Full Screen is in one place on every step, and opens on the step it's pressed on, ${w}x${h}: ${[...spots].join(' ')} ${off.join('; ')}`)
})
for (const [w, h, touch] of [[390, 844, true], [1440, 900]]) soon(`pressed on the way, ${w}x${h}`, async () => {
  const p = await open(w, h, touch), off = []; let n = 0
  for (let i = 1; i < last; i++) for (const wait of [250, 700]) {
    await p.evaluate((x) => { location.hash = x }, all[i - 1]); await p.waitForTimeout(400); if (!await p.locator(`[data-step="${i + 1}"] a[href]`).count()) continue; n++
    await p.keyboard.press('ArrowRight'); await p.waitForTimeout(wait); await p.evaluate(([k, touch]) => { const e = document.querySelector(`[data-step="${k}"] a[href]`); if (touch) { e.dispatchEvent(new Event('touchstart', { bubbles: true })); e.dispatchEvent(new Event('touchend', { bubbles: true })) } e.click() }, [i + 1, touch])
    await p.waitForFunction(() => /person=/.test(location.hash)); await p.waitForTimeout(500); await p.goBack(); await p.waitForTimeout(900); const now = await step(p); if (now !== i + 1 || await said(p) !== all[i]) off.push(`${i + 1} became ${now}`)
  }
  ok(n > 8 && !off.length, `somebody pressed while their step slides in, and Back, ${w}x${h}: ${off.join(', ') || `${n} times, always on that step`}`)
})
// Everything else there is to press while a step is still sliding in: it opens on the step they were going to, and comes back to it.
for (const [w, h, touch] of [[390, 844, true], [1440, 900]]) soon(`anything pressed on the way, ${w}x${h}`, async () => {
  const p = await open(w, h, touch), off = []; let n = 0; p.setDefaultTimeout(4000)
  const press = async (css) => { const r = await p.locator(css).first().boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2; await (touch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y)) }, away = () => p.waitForFunction(() => !/^#\/summary/.test(location.hash)), home = async () => { await p.waitForFunction(() => /^#\/summary/.test(location.hash) && document.querySelector('.su-step h2')); await p.waitForTimeout(900) }
  const menu = touch ? 'nav.words a:not([aria-current])' : 'nav.views a:not([aria-current])', find = async () => { await p.waitForSelector('.find-x:visible'); await p.waitForTimeout(1300) }, close = async () => { await press('.find-x:visible'); await p.waitForTimeout(700) }, count = () => p.locator('.su-count').textContent()
  const ways = {
    'the menu, and Back': async () => { await press(menu); await away(); await p.waitForTimeout(700); await p.goBack(); await home() },
    'the menu, and the menu again': async () => { await press(menu); await away(); await p.waitForTimeout(700); await press(touch ? 'nav.words a >> nth=-1' : 'nav.views a >> nth=-1'); await home() },
    'Find Someone': async () => { await press('.find-open'); await find(); await close() },
    'Find Someone by its key': async () => { await p.keyboard.press('/'); await find(); await close() },
    ...(touch ? {} : {
      'Full Screen': async (to) => { await press('.su-present'); await p.waitForSelector('.su-keys'); await p.waitForTimeout(1200); const said = await count(); await p.keyboard.press('Escape'); await p.waitForSelector('.su-keys', { state: 'detached' }); await p.waitForTimeout(700); return said === `${to} of ${last}` ? '' : `it said ${said}` },
    }),
  }
  for (const [what, run] of Object.entries(ways)) for (const [i, wait] of [[2, 200], [5, 700], [7, 450]]) {
    await p.evaluate((x) => { location.hash = x }, all[i - 1]); await p.waitForTimeout(500); const deep = await p.evaluate(() => history.length); n++
    await p.keyboard.press('ArrowRight'); await p.waitForTimeout(wait); const said_ = await run(i + 1).catch(() => 'it closed by itself, or never came')
    if (/never/.test(said_)) { off.push(`${what} from ${i}: ${said_}`); await p.goto('about:blank'); await p.goto(`${url}?views${all[0]}`); await home(); continue }
    const now = await step(p); if (said_ || now !== i + 1 || await said(p) !== all[i]) off.push(`${what} from ${i}: ${said_ || `on ${now} at ${await said(p)}`}`)
    if (/Find/.test(what) && !touch && await p.evaluate(() => history.length) !== deep) off.push(`${what} left a step behind`)
  }
  // On a computer the story goes on beside somebody's page. Closed once the next step is there, or on its way, the story stays on it.
  if (!touch) for (const how of ['Escape', 'its button']) for (const wait of [300, 1600]) {
    await p.evaluate((x) => { location.hash = x }, all[6]); await p.waitForTimeout(500); await p.evaluate(() => { const e = document.querySelector('[data-step="7"] a[href]'); e.focus(); e.click() }); await p.waitForSelector('.sheet-x'); await p.waitForTimeout(700); await press('.su-next'); await p.waitForTimeout(wait); n++
    if (how === 'Escape') await p.keyboard.press('Escape'); else await press('.sheet-x'); await p.waitForSelector('.sheet-x', { state: 'detached' }); await p.waitForTimeout(1500); if (await step(p) !== 8 || await said(p) !== all[7]) off.push(`somebody's page closed by ${how} ${wait} ms after going on: on ${await step(p)}`)
  }
  // Out of Full Screen while a step slides in there.
  if (!touch) for (const how of ['Escape', 'its button']) {
    await p.evaluate((x) => { location.hash = x }, all[2]); await p.waitForTimeout(500); await press('.su-present'); await p.waitForSelector('.su-keys'); await p.waitForTimeout(900); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(300); n++
    if (how === 'Escape') await p.keyboard.press('Escape'); else await press('[aria-label="Leave Full Screen"]'); await p.waitForSelector('.su-keys', { state: 'detached' }); await p.waitForTimeout(1300); if (await step(p) !== 4 || await said(p) !== all[3]) off.push(`out of Full Screen by ${how}: on ${await step(p)}`)
  }
  ok(n > 11 && !off.length, `anything pressed while a step slides in, ${w}x${h}: ${off.join('; ') || `${n} times, always the step it was going to`}`)
})
for (const [w, h, touch] of [[390, 844, true], [1440, 900]]) soon(`the arrow, ${w}x${h}`, async () => {
  const p = await open(w, h, touch), box = await p.locator('.su-next').boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2, press = () => (touch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y))
  // What's under the thumb on every frame, and each step that stood whole on the screen, and for how long.
  await p.evaluate(([x, y]) => {
    window.log = { gone: 0, frames: 0, seen: {} }; let last = performance.now()
    const look = (now) => { const e = document.querySelector('.su-next'), at = document.elementFromPoint(x, y), page = document.querySelector('.su-page'); log.frames++; if (!e.contains(at) || +getComputedStyle(e).opacity < 1) log.gone++
      const v = document.querySelector('.v-summary').getBoundingClientRect().top, i = [...document.querySelectorAll('.su-room')].findIndex((r) => Math.abs(r.getBoundingClientRect().top - v) < 2) + 1; if (i && !('flying' in page.dataset)) log.seen[i] = (log.seen[i] ?? 0) + now - last; last = now; requestAnimationFrame(look) }
    requestAnimationFrame(look)
  }, [x, y])
  const got = []
  // One more press on the way, then three more, which count as one. Between places, into the three names, and between names.
  for (const [i, extra] of [[1, 1], [5, 1], [7, 1], [3, 3]]) {
    await p.evaluate((to) => { location.hash = to }, all[i - 1]); await p.waitForTimeout(500); await p.evaluate(() => { log.seen = {} })
    await press(); for (let k = 0; k < extra; k++) { await p.waitForTimeout(k ? 90 : 300); await press() }
    await p.waitForTimeout(4200); const now = await step(p), seen = await p.evaluate((k) => Math.round(log.seen[k] ?? 0), i + 1); if (now !== i + 2 || seen < 200) got.push(`from ${i} with ${extra} more: on ${now}, ${i + 1} seen for ${seen} ms`)
  }
  const { gone, frames } = await p.evaluate(() => log)
  ok(!gone && frames > 100, `the arrow is there to press the whole way, ${w}x${h}: gone in ${gone} of ${frames} frames`)
  ok(!got.length, `a press during a slide counts once, and no step goes by unseen, ${w}x${h}: ${got.join('; ') || 'every time'}`)
})
// The arrow is never over a step's own words. On a tablet held upright it was, where the words reach the right edge.
for (const [w, h, touch] of [[820, 1180, true], [768, 1024, true], [390, 844, true], [1280, 720]]) soon(`the arrow beside the words, ${w}x${h}`, async () => {
  const p = await open(w, h, touch), under = []; let seen = 0
  for (const [i, to] of all.entries()) {
    await p.evaluate((to) => { location.hash = to }, to); await p.waitForTimeout(350)
    const [n, over] = await p.evaluate((i) => {
      const r = document.querySelector('.su-next').getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, walk = document.createTreeWalker(document.querySelectorAll('.su-step')[i], NodeFilter.SHOW_TEXT), over = []; let n = 0
      if (!r.width) return [0, over]
      for (let t; (t = walk.nextNode());) { if (!t.data.trim() || t.parentElement.closest('.sr') || !t.parentElement.checkVisibility({ visibilityProperty: true })) continue; const c = document.createRange(), half = parseFloat(getComputedStyle(t.parentElement).fontSize) * .36; c.selectNodeContents(t)
        for (const l of c.getClientRects()) { n++; const mid = (l.top + l.bottom) / 2, dx = Math.max(l.left - x, 0, x - l.right), dy = Math.max(mid - half - y, 0, y - mid - half); if (Math.hypot(dx, dy) < r.width / 2) over.push(t.data.trim().slice(0, 20)) } }
      return [n, over] }, i)
    seen += n; if (over.length) under.push(`${i + 1}: ${over[0]}`)
  }
  ok(seen > 50 && !under.length, `the arrow is over no words, ${w}x${h}: ${under.join('; ') || `${seen} lines`}`)
})
// A few at a time in the one browser.
await Promise.all([0, 1, 2, 3].map(async () => { for (let run; (run = later.shift());) await run() }))
await b.close(); await server?.close?.()
console.log(`${engine}: ${bad.length ? `${bad.length} not ok` : 'all ok'}`); process.exit(bad.length ? 1 : 0)
