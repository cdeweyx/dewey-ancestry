// The Artifacts view in a real browser, on the made-up family: node tests/artifacts.mjs [url] [chromium|webkit] [WxH[xt]]
// It needs a build on this Mac, where ?views shows every view. Pointed at a build with the real family, it prints only counts.
import * as pw from 'playwright'
import { startServer } from '../server/server.mjs'

const [urlIn, engine = 'chromium', size = '1440x900'] = process.argv.slice(2)
let server = null, url = urlIn
if (!url) { server = await startServer({ root: 'build/sample', port: 4331, stay: true }); url = 'http://localhost:4331/' }
const [width, height, touch] = size.split('x').map((x) => (x === 't' ? true : +x || x)), on = `${url}?views#/artifacts`
// Whoever opened a browser and is watching its memory can lend it.
const b = await (process.env.DEWEY_BROWSER ? pw[engine].connect(process.env.DEWEY_BROWSER) : pw[engine].launch()), bad = [], done = [], ok = (yes, what) => { (yes ? done : bad).push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }
const fresh = async (more = {}) => { const p = await (await b.newContext({ viewport: { width, height }, hasTouch: !!touch, deviceScaleFactor: 2, ...more })).newPage(); p.said = []; p.on('pageerror', (e) => p.said.push(e.message)); return p }
const W = (p, n) => p.waitForTimeout(n), hash = (p) => p.evaluate(() => location.hash)
const shut = (p) => p.waitForFunction(() => !document.querySelector('.open'), null, { timeout: 3000 }).then(() => true, () => false)

try {
  const p = await fresh(); await p.goto(on); await p.waitForSelector('.hung'); await W(p, 900)
  const wall = await p.evaluate(() => {
    const box = document.querySelector('.wall').getBoundingClientRect(), out = { over: 0, wide: 0, soft: 0, small: 0, n: 0 }
    for (const l of document.querySelectorAll('.line')) {
      let last = -1e9; for (const h of l.children) { const r = h.querySelector('.dw-print').getBoundingClientRect(); out.n++; if (r.left < last) out.over++; last = r.right; if (r.right > box.right + 1) out.wide++ }
    }
    for (const e of document.querySelectorAll('.open *, .wall *, .years *')) if (e.childNodes.length && [...e.childNodes].some((x) => x.nodeType === 3 && x.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 15) out.small++
    return out
  })
  ok(wall.n > 0 && !wall.over && !wall.wide && !wall.small, `the wall holds together (${JSON.stringify(wall)})`)
  ok(await p.evaluate(() => document.activeElement?.tagName) === 'H1', 'its title has the focus')
  ok(!(await p.evaluate(() => document.querySelector('.view-in').scrollWidth > innerWidth + 1)), 'nothing runs off the side')
  const first = p.locator('.hung button').first(), id = await first.getAttribute('data-id'), depth = () => p.evaluate(() => document.querySelector('.view-in').scrollTop), was = await depth()
  await first.click(); await p.waitForSelector('.open'); await W(p, 700)
  ok((await hash(p)).endsWith(`/${encodeURIComponent(id)}`) && await p.evaluate(() => document.activeElement?.tagName) === 'H2', 'a picture opens, with its title in focus and its own address')
  const tight = await p.evaluate(() => [...document.querySelectorAll('.open button, .open a')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.height < 43.5 || r.width < 24) }).length); ok(!tight, `everything to press in it is big enough (${tight})`)
  await p.keyboard.press('Escape'); ok(await shut(p) && !(await hash(p)).includes(encodeURIComponent(id)), 'Escape puts it back'); ok(await depth() === was, 'and the wall hasn’t moved'); ok(await first.evaluate((e) => e === document.activeElement), 'and what opened it has the focus')
  await p.goForward(); await p.waitForSelector('.open'); await W(p, 500); await p.goBack(); ok(await shut(p), 'Forward opens it and Back closes it')
  await first.click(); await W(p, 500); const steps = await p.evaluate(() => history.length)
  for (let i = 0; i < 3; i++) { await p.keyboard.press('ArrowRight'); await W(p, 60) } await W(p, 500)
  ok(await hash(p) !== `#/artifacts/${id}` && await p.evaluate(() => history.length) === steps, 'the arrow keys go on, without filling Back'); ok(await p.locator('.open .held').count() <= 1, 'and only one is there')
  // The keyboard, wherever a press has left the focus.
  const inside = () => p.evaluate(() => !!document.activeElement?.closest('.open') && document.activeElement !== document.body); ok(await inside(), 'after the arrows the focus is still in it')
  const here = await hash(p)
  if (!touch) {
    await p.locator('.open .held').click(); await W(p, 700); for (let i = 0; i < 40 && await hash(p) === here; i++) { await p.keyboard.press('ArrowRight'); await W(p, 60) }
    ok(await hash(p) !== here, 'after a press on the picture the arrows still get to the next one'); await W(p, 500)
    await p.locator('.open .words').click({ position: { x: 8, y: 8 } }); const a = await hash(p); await p.keyboard.press('ArrowLeft'); await W(p, 400); ok(await hash(p) !== a, 'and after a press on the words')
    await p.locator('.open .turns button').last().click(); await W(p, 400); const c = await hash(p); await p.keyboard.press('ArrowLeft'); await W(p, 400); ok(await hash(p) !== c, 'and after a press on an arrow')
  }
  const seen = new Set(); let left = 0; for (let i = 0; i < 40; i++) { await p.keyboard.press('Tab'); if (!await inside()) left++; seen.add(await p.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent)) }
  ok(!left && seen.has('Close') && seen.has('Previous') && seen.has('Next'), `Tab goes around everything in it and never out (${left} out)`); await p.keyboard.press('Shift+Tab'); ok(await inside(), 'and backward')
  const who = p.locator('.people button').first(); if (await who.count()) { await who.click(); await p.waitForSelector('.view .sheet h2'); await W(p, 500); await p.keyboard.press('Escape'); await W(p, 700); ok(await p.locator('.open').count() === 1, 'somebody’s page opens over it and closes back to it'); ok(await inside(), 'with the focus back on who was pressed') }
  await p.locator('.open .x').click({ clickCount: 2, delay: 20 }).catch(() => {}); ok(await shut(p) && /^#\/artifacts/.test(await hash(p)), `pressed twice, Close closes it once (${await hash(p)})`)
  if (!touch) for (const s of ['Records', 'Photos', 'Everything']) { await p.locator('.choices button', { hasText: s }).click(); await W(p, 250); ok(await p.locator('.choices [aria-pressed=true]').innerText() === s, `${s} is picked`) }
  ok(!p.said.length, `no errors ${[...new Set(p.said)].join(' | ')}`); await p.context().close()

  const l = await fresh({ reducedMotion: 'reduce' }); await l.goto(`${on}/${encodeURIComponent(id)}`); await l.waitForSelector('.open h2'); await W(l, 300); await l.locator('.open .x').click(); ok(await shut(l) && await l.locator('.hung').count() > 0, 'a shared link opens the picture, and closing it leaves the wall')
  await l.goto(`${on}/nothing-here`); await l.waitForSelector('.hung'); ok(!(await l.locator('.open').count()), 'an address that means nothing shows the wall'); await l.context().close()
  if (!touch) {
    const k = await fresh({ reducedMotion: 'reduce' }); await k.goto(on); await k.waitForSelector('.hung'); await W(k, 500)
    let hid = 0; for (let i = 0; i < 40; i++) { await k.keyboard.press('Tab'); hid += await k.evaluate(() => { const e = document.activeElement; if (!e?.closest('.wall')) return 0; const r = e.querySelector('.dw-print').getBoundingClientRect(); return +(r.bottom < 90 || r.top > innerHeight - 98) }) } ok(!hid, `Tab never leaves a picture under the controls (${hid})`)
    const y = k.locator('.years button').last(); if (await y.count()) { await y.focus(); await k.keyboard.press('Enter'); await W(k, 300); ok(await k.evaluate(() => !!document.activeElement?.closest('.wall')), 'a year pressed by key goes to its first picture') }
    await k.locator('.hung button').first().click(); await k.waitForSelector('.open'); for (let i = 0; i < 12; i++) { await k.keyboard.press('ArrowRight'); await W(k, 150) } await k.keyboard.press('Escape'); await shut(k); await W(k, 200)
    ok(await k.evaluate(() => { const e = document.activeElement, r = e?.getBoundingClientRect(); return !!e?.closest('.wall') && r.bottom > 0 && r.top < innerHeight }), 'closed far from where it opened, the wall shows the one you were on'); await k.context().close()
  }
  const n = await fresh(); await n.route(/\/img\//, (r) => r.abort()); await n.goto(on); await n.waitForSelector('.no-shot'); ok(true, 'a picture that doesn’t load says so'); await n.locator('.hung button').first().click(); await n.waitForSelector('.open h2'); ok(!n.said.length, 'and still opens to its words'); await n.context().close()
} catch (e) { ok(false, `stopped: ${e.message.split('\n')[0]}`) } finally { await b.close(); await server?.close?.() }
console.log(`${engine} ${size}: ${done.length} ok, ${bad.length} not`); process.exit(bad.length ? 1 : 0)
