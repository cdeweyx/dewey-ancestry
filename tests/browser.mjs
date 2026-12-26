// The whole visit, driven like a person would, in a real browser: node tests/browser.mjs [url] [chromium|webkit] [WxH[xt]]
// It finds its own people in the site's data, so it runs on the made-up sample or on the real site, and prints only ids.
import * as pw from 'playwright'
import sharp from 'sharp'
import { startServer } from '../server/server.mjs'

const [urlIn, engine = 'chromium', size = '1280x800'] = process.argv.slice(2)
let server = null, url = urlIn
if (!url) { server = await startServer({ root: 'build/sample', port: +(process.env.PORT ?? 4329), stay: true }); url = `http://localhost:${process.env.PORT ?? 4329}/` }
const [w, h, touch] = size.split('x').map((x) => (x === 't' ? true : +x || x))
const b = await pw[engine].launch(engine === 'chromium' ? { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } : {})
const bad = [], done = []
const ok = (yes, what) => { (yes ? done : bad).push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }
const site = await (await fetch(new URL('data/site.json', url))).json()
const P = site.people.filter((p) => p.id !== 'you')
const fresh = async (o = {}) => {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: !!touch, deviceScaleFactor: touch ? 2 : 1, ...o }), p = await c.newPage()
  p.said = []; p.outside = []
  p.on('pageerror', (e) => p.said.push(e.message)); p.on('console', (m) => m.type() === 'error' && p.said.push(m.text().slice(0, 200)))
  p.on('request', (r) => { if (!r.url().startsWith(url) && !/^(data|blob):/.test(r.url())) p.outside.push(r.url()) })
  return p
}
const ready = (p) => p.waitForSelector('.hud', { timeout: 45000 })
const hash = (p) => p.evaluate(() => location.hash)
/** Words cut off, buttons too small to hit or off the edge, and anything wider than the screen. */
const looks = (p) => p.evaluate(() => {
  const out = [], W = document.documentElement.clientWidth, H = innerHeight
  if (document.documentElement.scrollWidth > W + 1) out.push('the page scrolls sideways')
  for (const e of document.querySelectorAll('button, a, input, summary')) {
    const r = e.getBoundingClientRect(), s = getComputedStyle(e)
    if (!r.width || s.visibility === 'hidden' || +s.opacity === 0 || e.closest('[inert]') || e.classList.contains('skip')) continue
    const name = (e.getAttribute('aria-label') || e.labels?.[0]?.textContent || e.placeholder || e.textContent.trim() || [...e.querySelectorAll('img')].map((i) => i.alt).join(' ')).trim().slice(0, 40)
    if (!name) out.push('a button with no name')
    if (!e.closest('.sheet-scroll, .rows, .find-results, .menu, .page, .every') && (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1)) out.push(`off the edge: ${name}`)
    if (e.scrollWidth > e.clientWidth + 2 && s.overflow !== 'visible' && e.tagName === 'BUTTON') out.push(`cut off: ${name}`)
    const past = getComputedStyle(e, '::before'), high = past.position === 'absolute' && past.content !== 'none' ? Math.max(r.height, parseFloat(past.height) || 0) : r.height // a small word can be pressed a little outside itself
    if (e.tagName === 'BUTTON' && high < 30) out.push(`hard to hit (${Math.round(r.height)} px): ${name}`)
  }
  return [...new Set(out)]
})
/** Whether land is on screen: the picture under the labels and panels has many colors, and a blank canvas has about one. */
const drawn = async (p) => {
  const hide = await p.addStyleTag({ content: '.hud, .first, .skip, .flight-labels { visibility: hidden !important } .hud *, .first * { visibility: hidden !important }' })
  const { data } = await sharp(await p.screenshot()).removeAlpha().resize(40, 40, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true })
  await hide.evaluate((x) => x.remove())
  const seen = new Set(); for (let i = 0; i < data.length; i += 3) seen.add(`${data[i] >> 3},${data[i + 1] >> 3},${data[i + 2] >> 3}`)
  return seen.size
}
const tidy = async (p, where) => { const l = await looks(p); ok(!l.length, `${where}: nothing cut off or off the edge${l.length ? ` (${l.join('; ')})` : ''}`) }

try {
  const p = await fresh()
  await p.goto(url); await ready(p); await tidy(p, 'the first frame'); ok(await p.evaluate(() => ['.name', '.find', '.over-years, .row'].every((q) => document.querySelector(q)?.getClientRects().length) && !/start here/i.test(document.body.innerText)), 'a visit starts on the Overview, with its controls there and nothing to press first'); ok(await p.locator('.made-up').count() === (site.madeUp ? 1 : 0), site.madeUp ? 'the sample says its family is made up' : 'nothing says the family is made up'); await p.waitForTimeout(2500); await tidy(p, 'the first view')

  await p.keyboard.press('/'); await p.waitForSelector('.find.is-open'); await p.keyboard.type(P[3].name.short.split(' ')[0]); await p.waitForTimeout(400)
  ok(await p.locator('.find [role=option]').count(), 'finding someone by first name')
  await p.keyboard.press('Enter'); await p.waitForTimeout(3500); ok(/person/.test(await hash(p)), 'Enter opens them'); await tidy(p, 'a person')
  await p.goBack(); await p.waitForTimeout(1500); ok(!/person/.test(await hash(p)), 'Back closes the person')

  await p.keyboard.press('/'); await p.waitForSelector('.find.is-open'); await p.keyboard.type('zzzzqq'); await p.waitForTimeout(300); ok(/nothing found/i.test(await p.locator('.find-results').innerText()), 'a name that isn’t there says so'); await p.keyboard.press('Escape'); await p.waitForTimeout(400)
  await p.keyboard.press('Escape'); await p.waitForTimeout(400); ok(!(await p.locator('.find.is-open').count()), 'Escape clears it, then closes it')

  const by = (f) => P.find(f), odd = {
    'the longest name': [...P].sort((a, c) => c.name.full.length - a.name.full.length)[0],
    'nobody’s name': by((x) => !x.name.known), 'no picture': by((x) => !x.pictures.length), 'no place': by((x) => !x.places.some((s) => s.lat != null)),
    'the most lines': [...P].sort((a, c) => c.lines.length - a.lines.length)[0], 'the most pictures': [...P].sort((a, c) => c.pictures.length - a.pictures.length)[0],
    'the most records with names': [...P].sort((a, c) => (c.sections?.length ?? 0) - (a.sections?.length ?? 0))[0], 'the farthest back': [...P].sort((a, c) => (a.born?.year ?? 9999) - (c.born?.year ?? 9999))[0],
  }
  for (const [what, who] of Object.entries(odd)) if (who) {
    await p.evaluate((x) => { location.hash = `#/person/${x}` }, who.id); await p.waitForTimeout(1800); await tidy(p, `${what} (${who.id})`)
    await p.evaluate((x) => { location.hash = `#/list/${x}` }, who.id); await p.waitForTimeout(500); await tidy(p, `${what} as plain reading`)
  }

  const pic = by((x) => x.name.known && x.pictures.length > 1)
  if (pic) {
    await p.evaluate((x) => { location.hash = `#/person/${x}` }, pic.id); await p.waitForTimeout(2000)
    await p.locator('.sheet .print-of').first().click(); await p.waitForSelector('.ar-open h2', { timeout: 8000 }); await p.waitForTimeout(700); await tidy(p, 'a picture')
    for (let i = 1; i < pic.pictures.length && await p.locator('.ar-turns button:not([aria-disabled])').last().getAttribute('aria-label').catch(() => '') === 'Next'; i++) { await p.locator('.ar-turns button').last().click(); await p.waitForTimeout(350); const l = await looks(p); if (l.length) ok(false, `picture ${pic.pictures[i].id}: ${l.join('; ')}`) }
    await p.goBack(); await p.waitForTimeout(1000); ok(!(await p.locator('.ar-open').count()) && /person/.test(await hash(p)), 'Back closes the picture and keeps the person')
  }
  const place = Object.keys(site.landings)[0]
  if (place && site.parts.landing) {
    await p.evaluate((x) => { location.hash = `#/person/${x}` }, place); await p.waitForTimeout(3000); await p.locator('button:visible', { hasText: /go down to/i }).first().click()
    await p.waitForSelector('.ground.on', { timeout: 20000 }); await p.waitForTimeout(3000); await tidy(p, 'on the ground')
    await p.goBack(); await p.waitForTimeout(9000); ok(!(await p.locator('.ground').count()) && /person/.test(await hash(p)), 'Back climbs up to the same person')
    await p.locator('button:visible', { hasText: /go down to/i }).first().click(); await p.waitForTimeout(1200); await p.goBack(); await p.waitForTimeout(6000); ok(!(await p.locator('.ground').count()), 'leaving halfway down')
    await p.evaluate((x) => { location.hash = `#/home/${x}` }, place); await p.waitForTimeout(1500); await p.reload(); await p.waitForSelector('.ground.on', { timeout: 45000 }); ok(true, 'reloading on the ground comes back to the ground')
  }
  for (const [vw, vh] of [[844, 390], [390, 844], [820, 1180], [1920, 1080], [w, h]]) { await p.setViewportSize({ width: vw, height: vh }); await p.evaluate((x) => { location.hash = `#/person/${x}` }, P[3].id); await p.waitForTimeout(1600); await tidy(p, `turned or resized to ${vw}×${vh}`) }
  await p.evaluate(() => { location.hash = '#/person/nobody-here' }); await p.waitForTimeout(700); ok(/can.t find/i.test(await p.locator('.hud').innerText()), 'an old link says so and offers a way on')
  ok(!p.said.length, `no errors${p.said.length ? `: ${[...new Set(p.said)].join(' | ')}` : ''}`); ok(!p.outside.length, `nothing loaded from outside${p.outside.length ? `: ${p.outside[0]}` : ''}`)
  await p.context().close()

  // Names too long for the Timeline's list at 1280 stand further apart than their own two lines do, and short ones stay as close as they were.
  if (!touch) {
    const t = await fresh({ viewport: { width: 1280, height: 800 } }); await t.goto(`${url}?views#/timeline`); await t.waitForSelector('.tl-stories .tl-who li')
    const gaps = await t.evaluate(() => { const list = document.querySelector('.tl-stories .tl-who'), one = list.querySelector('li'); list.replaceChildren(...['Wilhelmina Wommelsmerrow Featherstonehaugh', 'Bartholomew Wommelsmerrow Featherstonehaugh', 'Ann', 'Bo'].map((n) => { const li = one.cloneNode(true); li.querySelector('.dw-name').textContent = n; return li })); const r = [...list.querySelectorAll('.dw-name')].map((e) => { const w = document.createRange(); w.selectNodeContents(e); const l = [...w.getClientRects()]; return { lines: new Set(l.map((x) => Math.round(x.top))).size, top: l[0].top, end: l.at(-1).bottom, own: l.length > 1 ? l.at(-1).top - l[0].bottom : 0 } }); return { lines: r[0].lines, between: Math.round(r[1].top - r[0].end), own: Math.round(r[0].own), short: Math.round(r[3].top - r[2].top) } })
    ok(gaps.lines === 2 && gaps.between >= gaps.own + 8 && gaps.short <= 36, `two long names in the Timeline's list have a gap between them (${JSON.stringify(gaps)})`); await t.context().close()
  }

  // Nothing but the keyboard, with less motion.
  const k = await fresh({ reducedMotion: 'reduce' }); await k.goto(url); await ready(k); await k.keyboard.press('Tab'); if (engine === 'chromium') ok(/everyone/i.test(await k.evaluate(() => document.activeElement?.textContent ?? '')), 'the first Tab offers everyone’s names') // Safari skips links unless its own setting is on
  await ready(k); await k.keyboard.press('/'); await k.keyboard.type(P[3].name.short); await k.waitForTimeout(300); await k.keyboard.press('Enter'); await k.waitForTimeout(1800)
  const at = await k.evaluate(() => { const e = document.activeElement; return `${e?.tagName} ${e?.className} ${location.hash}` }); ok(/^H2/.test(at), `the page that opens has the focus (${at})`); await k.keyboard.press('Escape'); await k.waitForTimeout(800); ok(!/person/.test(await hash(k)), 'Escape closes it')
  // The map has a mark of its own while the keyboard is on it, a small one in the middle and never a frame round the window.
  await k.locator('.flight').focus(); const mark = await k.evaluate(() => { const s = getComputedStyle(document.querySelector('.sky'), '::after'), n = (x) => parseFloat(s[x]), wide = n('width') + 2 * n('borderLeftWidth'); return { drawn: s.content !== 'none' && n('borderLeftWidth') === 2, wide, off: Math.max(Math.abs(n('left') + n('marginLeft') + wide / 2 - innerWidth / 2), Math.abs(n('top') + n('marginTop') + wide / 2 - innerHeight / 2)), frame: getComputedStyle(document.activeElement).outlineStyle } })
  ok(mark.drawn && mark.wide >= 20 && mark.wide <= 44 && mark.off < 1 && mark.frame === 'none', `with the keyboard on the map its mark is a small ring in the middle (${JSON.stringify(mark)})`)
  const ring = () => k.evaluate(() => [getComputedStyle(document.querySelector('.sky'), '::after').content !== 'none', document.activeElement?.className].join()), { width: kw, height: kh } = k.viewportSize(); await k.mouse.move(kw / 2, kh / 2); await k.mouse.down(); await k.mouse.move(kw / 2 + 30, kh / 2, { steps: 3 }); await k.mouse.up(); const dragged = await ring(); await k.keyboard.press('ArrowUp'); const flown = await ring()
  ok(dragged === 'false,flight' && flown === 'true,flight', `a drag with the mouse takes the ring away, and an arrow key brings it back (${dragged}, ${flown})`)
  // A page taller than the panel keeps its name at the top. At the end, nothing with words in it is under the fade.
  const tall = P.find((x) => x.story && x.pictures.length > 1 && x.lines.length > 2) ?? P[1]; await k.setViewportSize({ width: 1280, height: 620 }); await k.evaluate((id) => { location.hash = `#/person/${id}` }, tall.id); await k.waitForTimeout(1200)
  const top = await k.evaluate(async () => { const s = document.querySelector('.sheet-scroll'), at = () => /^linear-gradient\(rgba\(0, 0, 0, 0\) 0px, rgb\(0, 0, 0\) ([\d.]+)px/.exec(getComputedStyle(s).maskImage || getComputedStyle(s).webkitMaskImage)?.[1], out = [at()]; for (const y of [12, 48]) { s.scrollTop = y; await new Promise((r) => setTimeout(r, 150)); out.push(at()) } s.scrollTop = 0; await new Promise((r) => setTimeout(r, 150)); return out.join() })
  ok(top === '0,12,28', `a page's name fades at the top edge as soon as it's pushed up there, and is whole before that (${top})`)
  const ends = await k.evaluate(async () => { const s = document.querySelector('.sheet-scroll'), box = s.closest('.sheet'), start = box.classList.contains('is-past'); s.scrollTop = 1e5; await new Promise((r) => setTimeout(r, 300)); const last = [...s.querySelectorAll('p, button, li')].reduce((m, e) => Math.max(m, e.getBoundingClientRect().bottom), 0); return { tall: s.scrollHeight > s.clientHeight + 200, start, end: box.classList.contains('is-past'), clear: s.getBoundingClientRect().bottom - last, fade: parseFloat(getComputedStyle(s).paddingBottom) } })
  ok(ends.tall && !ends.start && ends.end, 'a tall page keeps its name at the top once it has scrolled off'); ok(ends.clear >= ends.fade - 1, `the last line is clear of the fade (${Math.round(ends.clear)} of ${ends.fade})`)
  await k.goto(`${url}#/everyone`); await k.waitForTimeout(1200); ok(await k.locator('.every a[href="/sign-out"]').count() === (site.hosted ? 1 : 0), 'Sign Out is on the hosted copy only')
  ok(!k.said.length, `no errors with less motion${k.said.length ? `: ${k.said[0]}` : ''}`); await k.context().close()

  // The biggest letters.
  const big = await fresh(); await big.goto(url); await big.evaluate(() => { for (const x of Object.keys(localStorage)) localStorage.removeItem(x) }); await ready(big)
  await big.addStyleTag({ content: 'html{font-size:142%!important}' }); await big.waitForTimeout(400); await tidy(big, 'the first view in the largest type')
  await big.evaluate((x) => { location.hash = `#/person/${x}` }, odd['the longest name'].id); await big.waitForTimeout(1800); await tidy(big, 'the longest name in the largest type'); await big.context().close()

  // A part that never arrives, and one that's slow.
  const f = await fresh(); await f.route(/parts\/(flight|landing)[^/]*\/.*\.(js|webp|png|jpg|bin)/, (r) => r.abort()); await f.goto(url)
  if (site.parts.flight) { await f.waitForSelector('[role=alert]', { timeout: 30000 }); ok(/everyone/i.test(await f.locator('[role=alert]').innerText()), 'a map that doesn’t load says so and offers everyone') }
  await f.context().close()

  // A map that starts and never draws. It tries again by itself, then lets people into everything else, from the front and from somebody's own link.
  const blank = `export const createFlight = async () => new Proxy({}, { get: (_, k) => (k === 'then' ? undefined : () => {}) })`
  const who = P.find((x) => x.name.known && x.lines.length)
  for (const at of ['', `#/person/${who.id}`]) {
    const n = await fresh(); let tries = 0
    await n.route(/data\/first-[^/]*\.json/, async (r) => { const x = await (await r.fetch()).json(); await r.fulfill({ json: { ...x, parts: { ...x.parts, flight: 'parts/blank/flight.js' } } }) }); await n.route(/parts\/blank\//, (r) => { tries++; return r.fulfill({ contentType: 'text/javascript', body: blank }) })
    await n.goto(url + at); await n.waitForSelector('[role=alert]', { timeout: 60000 }).catch(() => {})
    const from = at ? 'a person’s link' : 'the front'
    ok(tries === 3, `a map that draws nothing gets three tries, from ${from} (${tries})`); await tidy(n, `no map, from ${from}`)
    if (at) ok(await n.locator('h2', { hasText: who.name.short.split(' ')[0] }).first().isVisible(), 'their page reads without the map')
    if (at && w > 760) {
      const held = () => n.evaluate(() => document.activeElement?.textContent), again = n.locator('[role=alert] button', { hasText: 'Try Again' })
      await again.focus(); await n.keyboard.press('Enter'); await n.waitForTimeout(150); const during = await held(); await n.waitForFunction(() => /stopped/.test(document.querySelector('.center-say[role=alert]')?.textContent), null, { timeout: 60000 })
      ok(during === 'Try Again' && await held() === 'Try Again' && tries === 6, `Try Again keeps the keyboard on it while it tries and after (${during}, ${await held()}, ${tries})`)
    }
    if (at && w <= 760) { await n.keyboard.press('Escape'); await n.waitForTimeout(700) } // on a phone their page lies over what the map has to say
    await n.locator('[role=alert] button', { hasText: /everyone|as a list/i }).first().click(); await n.waitForTimeout(700); ok(/everyone|list/.test(await hash(n)), `the list opens without the map, from ${from}`)
    await n.context().close()
  }

  // The graphics connection dies while the map is opening, the way it did on a busy Mac. A new canvas brings it back with nobody pressing anything.
  if (site.parts.flight) for (const at of ['', `#/person/${who.id}`]) {
    const g = await fresh(); await g.addInitScript(() => {
      let left = 1; const real = HTMLCanvasElement.prototype.getContext; window.__asked = 0
      HTMLCanvasElement.prototype.getContext = function (t, ...a) { const c = real.call(this, t, ...a); if (t === 'webgl2' && c) { window.__asked++; if (left-- > 0) c.getExtension('WEBGL_lose_context').loseContext() } return c }
    })
    await g.goto(url + at); if (!at) await ready(g)
    const back = await g.waitForFunction(() => window.__asked > 1 && window.__flight?.gx && !window.__flight.gx()[0].isContextLost(), null, { timeout: 45000 }).then(() => true, () => false)
    await g.waitForTimeout(3000); const n = await drawn(g)
    ok(back && n > 60, `the map comes back after losing its graphics, from ${at ? 'a person’s link' : 'the front'} (${n} colors)`); await g.context().close()
  }

  // On the hosted copy a visit ends. The next thing it asks for brings the password page, once.
  const d = await fresh(); let shut = false, loads = 0; d.on('framenavigated', (x) => { if (x === d.mainFrame()) loads++ })
  await d.route('**/*', (r) => (!shut ? r.continue() : r.fulfill({ status: 401, contentType: 'text/html', body: '<title>Password</title>' })))
  await d.goto(url); await ready(d); loads = 0; shut = true; await d.evaluate(() => fetch('data/site.json').catch(() => {})); await d.waitForTimeout(2500)
  ok(await d.title() === 'Password' && loads === 1, `an ended visit goes to the password page, once (${loads})`); await d.context().close()
} catch (e) { ok(false, `stopped: ${e.message.split('\n')[0]}`) } finally { await b.close(); await server?.close?.() }
console.log(`${engine} ${size}: ${done.length} ok, ${bad.length} not`); process.exit(bad.length ? 1 : 0)
