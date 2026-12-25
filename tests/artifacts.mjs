// The Artifacts view in a real browser, on the made-up family: node tests/artifacts.mjs [url] [chromium|webkit] [WxH[xt]]
// It needs a build on this Mac, where ?views shows every view. Pointed at a build with the real family, it prints only counts.
import * as pw from 'playwright'
import { startServer } from '../server/server.mjs'

const [urlIn, engine = 'chromium', size = '1440x900'] = process.argv.slice(2)
let server = null, url = urlIn
if (!url) { server = await startServer({ root: 'build/sample', port: 4331, stay: true }); url = 'http://localhost:4331/' }
const [width, height, touch] = size.split('x').map((x) => (x === 't' ? true : +x || x)), on = `${url}?views#/artifacts`
const b = await pw[engine].launch(), bad = [], done = [], ok = (yes, what) => { (yes ? done : bad).push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }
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
  const who = p.locator('.people button').first(); if (await who.count()) { await who.click(); await p.waitForSelector('.view .sheet h2'); await W(p, 500); await p.keyboard.press('Escape'); await W(p, 700); ok(await p.locator('.open').count() === 1, 'somebody’s page opens over it and closes back to it') }
  await p.locator('.open .x').click({ clickCount: 2, delay: 20 }).catch(() => {}); ok(await shut(p) && /^#\/artifacts/.test(await hash(p)), `pressed twice, Close closes it once (${await hash(p)})`)
  if (!touch) for (const s of ['Records', 'Photos', 'Everything']) { await p.locator('.choices button', { hasText: s }).click(); await W(p, 250); ok(await p.locator('.choices [aria-pressed=true]').innerText() === s, `${s} is picked`) }
  ok(!p.said.length, `no errors ${[...new Set(p.said)].join(' | ')}`); await p.context().close()

  const l = await fresh({ reducedMotion: 'reduce' }); await l.goto(`${on}/${encodeURIComponent(id)}`); await l.waitForSelector('.open h2'); await W(l, 300); await l.locator('.open .x').click(); ok(await shut(l) && await l.locator('.hung').count() > 0, 'a shared link opens the picture, and closing it leaves the wall')
  await l.goto(`${on}/nothing-here`); await l.waitForSelector('.hung'); ok(!(await l.locator('.open').count()), 'an address that means nothing shows the wall'); await l.context().close()
  const n = await fresh(); await n.route(/\/img\//, (r) => r.abort()); await n.goto(on); await n.waitForSelector('.no-shot'); ok(true, 'a picture that doesn’t load says so'); await n.locator('.hung button').first().click(); await n.waitForSelector('.open h2'); ok(!n.said.length, 'and still opens to its words'); await n.context().close()
} catch (e) { ok(false, `stopped: ${e.message.split('\n')[0]}`) } finally { await b.close(); await server?.close?.() }
console.log(`${engine} ${size}: ${done.length} ok, ${bad.length} not`); process.exit(bad.length ? 1 : 0)
